// Passive engine: aggregates hero passives (skills.ts is the single source
// of numbers) with tier scaling and spec caps, plus team synergies.
// Tiers: Lv1 ×1.0, Lv5 ×1.5, Lv10 ×2.0 (balance.md §7.1).
// Caps: income +60%, damage +50%, crit 60%, gold +40%, discount −25%,
// armor (damage taken) −60%.

import { GameState, HeroDef, Language, OwnedHero, RoomId } from '../types/game';
import { HERO_BY_ID } from '../data/heroes';
import { HERO_PASSIVES, HERO_SKILLS, HeroSkillDef, PassiveEffect, PassiveKind, ROLE_SKILLS } from '../data/skills';
import { PassiveBonuses, getPetBonuses } from './balance';

export function passiveTierMult(level: number): number {
  if (level >= 10) return 2.0;
  if (level >= 5) return 1.5;
  return 1.0;
}

export function getHeroSkill(hero: HeroDef): HeroSkillDef {
  return HERO_SKILLS[hero.id] ?? ROLE_SKILLS[hero.role];
}

interface AggregatedPassives {
  incomePct: number; // company income bonus (capped +60 with synergy+pets by caller)
  goldPct: number;
  bossGoldPct: number;
  discountPct: number;
  offlinePct: number;
  shardPct: number;
  cycleSpeedPct: number;
  perHero: Record<string, PassiveBonuses>;
  perRoom: Record<string, { incomePct: number; cycleSpeedPct: number }>;
}

function addEffect(target: Record<string, number>, e: PassiveEffect, mult: number) {
  target[e.kind] = (target[e.kind] ?? 0) + e.value * mult;
}

// Aggregate passives for a set of heroes (battle team or room staff).
// scope 'self' applies to the hero, 'room' to its room, 'team' to everyone.
export function aggregatePassives(heroes: { def: HeroDef; owned: OwnedHero }[]): AggregatedPassives {
  const teamTotals: Record<string, number> = {};
  const selfTotals: Record<string, Record<string, number>> = {};
  const roomTotals: Record<string, Record<string, number>> = {};

  for (const { def, owned } of heroes) {
    const passive = HERO_PASSIVES[def.id];
    if (!passive) continue;
    const mult = passiveTierMult(owned.level);
    for (const e of [...passive.econ, ...passive.combat]) {
      if (e.scope === 'team') addEffect(teamTotals, e, mult);
      else if (e.scope === 'room') {
        const roomId = owned.assignedRoomId ?? def.specialtyRoom;
        roomTotals[roomId] = roomTotals[roomId] ?? {};
        addEffect(roomTotals[roomId], e, mult);
      } else {
        selfTotals[def.id] = selfTotals[def.id] ?? {};
        addEffect(selfTotals[def.id], e, mult);
      }
    }
  }

  // Synergies (characters.md): same role ×2 → +8% damage, ×3+ → +15%;
  // Tank+Support pair → Support heal +20%, Tank −5% damage taken;
  // full 6 roles → +10% income and +10% damage.
  const roleCounts: Record<string, number> = {};
  for (const { def } of heroes) roleCounts[def.role] = (roleCounts[def.role] ?? 0) + 1;
  const synergyAtkByHero: Record<string, number> = {};
  for (const { def } of heroes) {
    const n = roleCounts[def.role] ?? 0;
    synergyAtkByHero[def.id] = n >= 3 ? 15 : n === 2 ? 8 : 0;
  }
  const hasTank = (roleCounts.tank ?? 0) > 0;
  const hasSupport = (roleCounts.support ?? 0) > 0;
  const fullRoles = Object.keys(roleCounts).length >= 6;

  const perHero: Record<string, PassiveBonuses> = {};
  for (const { def } of heroes) {
    const self = selfTotals[def.id] ?? {};
    const room = roomTotals[def.specialtyRoom] ?? {};
    const get = (kind: PassiveKind) => (self[kind] ?? 0) + (teamTotals[kind] ?? 0);
    perHero[def.id] = {
      atkPct: Math.min(50, get('atkPct') + (synergyAtkByHero[def.id] ?? 0) + (fullRoles ? 10 : 0)),
      hpPct: get('hpPct'),
      critPct: get('critPct'),
      critDmgPct: get('critDmgPct'),
      aspdPct: get('aspdPct'),
      incomePct: get('incomePct'),
      healPct: get('healPct') + (def.role === 'support' && hasTank ? 20 : 0),
      skillDmgPct: get('skillDmgPct'),
      manaPct: get('manaPct'),
      dmgTakenPct: Math.max(-60, get('dmgTakenPct') + (def.role === 'tank' && hasSupport ? -5 : 0)),
    };
    void room;
  }

  const perRoom: Record<string, { incomePct: number; cycleSpeedPct: number }> = {};
  for (const [roomId, totals] of Object.entries(roomTotals)) {
    perRoom[roomId] = {
      incomePct: totals.incomePct ?? 0,
      cycleSpeedPct: totals.cycleSpeedPct ?? 0,
    };
  }

  return {
    incomePct: (teamTotals.incomePct ?? 0) + (fullRoles ? 10 : 0),
    goldPct: Math.min(40, teamTotals.goldPct ?? 0),
    bossGoldPct: teamTotals.bossGoldPct ?? 0,
    discountPct: Math.max(-25, -(teamTotals.discountPct ?? 0)),
    offlinePct: teamTotals.offlinePct ?? 0,
    shardPct: teamTotals.shardPct ?? 0,
    cycleSpeedPct: teamTotals.cycleSpeedPct ?? 0,
    perHero,
    perRoom,
  };
}

// Company-wide passive income multiplier for room payouts: team income
// passives + full-role synergy + pet income, total bonus capped at +60%.
export function computePassiveIncomeMult(state: GameState): number {
  const staff = Object.values(state.ownedHeroes)
    .filter((o) => o.assignedRoomId)
    .map((o) => ({ def: HERO_BY_ID[o.heroId], owned: o }))
    .filter((x): x is { def: HeroDef; owned: OwnedHero } => Boolean(x.def));
  const agg = aggregatePassives(staff);
  const pets = getPetBonuses(state);
  const roomIncome = Object.values(agg.perRoom).reduce((a, r) => a + r.incomePct, 0);
  const totalPct = Math.min(60, agg.incomePct + pets.incomePct + roomIncome / Math.max(1, Object.keys(agg.perRoom).length || 1));
  return 1 + totalPct / 100;
}

export function computeGoldBonusPct(state: GameState): { goldPct: number; bossGoldPct: number } {
  const staff = Object.values(state.ownedHeroes)
    .filter((o) => o.assignedRoomId)
    .map((o) => ({ def: HERO_BY_ID[o.heroId], owned: o }))
    .filter((x): x is { def: HeroDef; owned: OwnedHero } => Boolean(x.def));
  const agg = aggregatePassives(staff);
  return { goldPct: agg.goldPct, bossGoldPct: agg.bossGoldPct };
}

// ---- Skill description rendering with colored numbers (Chu 3/12) ----
// Heal = green, physical damage = red, magic = purple, shield = silver,
// buff = gold, debuff = cyan.
export const TOKEN_COLORS: Record<string, string> = {
  dmg: '#F87171',
  hits: '#F87171',
  heal: '#34D399',
  shield: '#E2E8F0',
  shieldSec: '#E2E8F0',
  slow: '#22D3EE',
  slowSec: '#22D3EE',
  stun: '#22D3EE',
  taunt: '#22D3EE',
  buff: '#FFD23F',
  buffSec: '#FFD23F',
  dot: '#C084FC',
  dotSec: '#C084FC',
  radius: '#FBBF24',
};

export interface DescSegment {
  text: string;
  color?: string;
  bold?: boolean;
}

function tokenValue(skill: HeroSkillDef, token: string): string {
  switch (token) {
    case 'dmg': return `${skill.dmgPct ?? 0}`;
    case 'hits': return `${skill.hits ?? 1}`;
    case 'radius': return `${skill.radius ?? 0}`;
    case 'heal': return `${skill.healPct ?? 0}`;
    case 'shield': return `${skill.shieldPct ?? 0}`;
    case 'shieldSec': return `${skill.shieldSec ?? 0}`;
    case 'slow': return `${skill.slowPct ?? 0}`;
    case 'slowSec': return `${skill.slowSec ?? 0}`;
    case 'stun': return `${skill.stunSec ?? 0}`;
    case 'taunt': return `${skill.tauntSec ?? 0}`;
    case 'buff': return `${skill.buffAspdPct ?? 0}`;
    case 'buffSec': return `${skill.buffSec ?? 0}`;
    case 'dot': return `${skill.dotPct ?? 0}`;
    case 'dotSec': return `${skill.dotSec ?? 0}`;
    default: return '';
  }
}

export function renderSkillDescSegments(skill: HeroSkillDef, lang: Language): DescSegment[] {
  const raw = lang === 'vi' ? skill.descVi : skill.descEn;
  const parts = raw.split(/(\{[a-zA-Z]+\})/g);
  return parts
    .filter((p) => p.length > 0)
    .map((p) => {
      const m = p.match(/^\{([a-zA-Z]+)\}$/);
      if (!m) return { text: p };
      const token = m[1];
      const color = token === 'dmg' && skill.dmgType === 'magic' ? '#C084FC' : TOKEN_COLORS[token];
      return { text: tokenValue(skill, token), color, bold: true };
    });
}

export function renderSkillDescText(skill: HeroSkillDef, lang: Language): string {
  return renderSkillDescSegments(skill, lang).map((s) => s.text).join('');
}

export function renderPassiveDesc(heroId: string, lang: Language): string {
  const passive = HERO_PASSIVES[heroId];
  if (!passive) return '';
  return lang === 'vi' ? passive.descVi : passive.descEn;
}

export function roomPassiveIncomePct(state: GameState, roomId: RoomId): number {
  const staff = Object.values(state.ownedHeroes)
    .filter((o) => o.assignedRoomId === roomId)
    .slice(0, 1) // one person per room, even before normalization runs
    .map((o) => ({ def: HERO_BY_ID[o.heroId], owned: o }))
    .filter((x): x is { def: HeroDef; owned: OwnedHero } => Boolean(x.def));
  if (staff.length === 0) return 0;
  const agg = aggregatePassives(staff);
  return agg.perRoom[roomId]?.incomePct ?? 0;
}
