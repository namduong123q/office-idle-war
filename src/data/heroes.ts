import {
  CountryId,
  DeskStyle,
  EquipmentItem,
  HeroAppearance,
  HeroDef,
  HeroRole,
  Rarity,
  RoomId,
  RoomRole,
} from '../types/game';
import { EXTRA_HEROES } from './heroesExtra';
import { HERO_PASSIVES, HERO_SKILLS, HeroSkillDef, ROLE_SKILLS } from './skills';

// Skill description with numbers substituted from skills.ts (the numeric
// source of truth) and wrapped in RichText markup so every screen that
// shows skillDesc renders the same colored numbers as the inspector.
function skillDescMarkup(skill: HeroSkillDef, lang: 'en' | 'vi'): string {
  const raw = lang === 'vi' ? skill.descVi : skill.descEn;
  const val = (token: string): string => {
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
  };
  const kind = (token: string): string => {
    if (token === 'dmg') return skill.dmgType === 'magic' ? 'magic' : 'dmg';
    if (token === 'heal') return 'heal';
    if (token === 'shield' || token === 'shieldSec') return 'shield';
    if (token === 'buff' || token === 'buffSec') return 'buff';
    if (token === 'dot' || token === 'dotSec') return skill.dmgType === 'magic' ? 'magic' : 'dmg';
    if (token === 'hits') return 'dmg';
    return 'debuff';
  };
  return raw.replace(/\{([a-zA-Z]+)\}/g, (_m, token) => `{${kind(token)}:${val(token)}}`);
}
import { HERO_STATS } from './heroStats';

interface RawHeroSpec {
  nameVi?: string;
  id: string;
  name: string;
  country: CountryId;
  role: HeroRole;
  roomRole: RoomRole;
  rarity: Rarity;
  specialtyRoom: RoomId;
  specialtyDesk: DeskStyle;
  unlockLevel: number;
  baseCost: number;
  skillName: string;
  skillNameVi: string;
  econPassive?: string;
  econPassiveVi?: string;
  combatPassive?: string;
  combatPassiveVi?: string;
  appearance: Partial<HeroAppearance>;
  // Skill-sheet overrides (roster 24): battle range / move speed / mana cap.
  rangeTiles?: number;
  moveTiles?: number;
  manaCap?: number;
}

const ROLE_BASE: Record<
  HeroRole,
  {
    hp: number;
    atk: number;
    range: number;
    aspd: number;
    moveSpeed: number;
    crit: number;
    income: number;
    item: HeroAppearance['deskItem'];
  }
> = {
  brawler: { hp: 165, atk: 24, range: 1.35, aspd: 1.15, moveSpeed: 1.4, crit: 0.14, income: 6, item: 'gauntlet' },
  marksman: { hp: 105, atk: 27, range: 3.8, aspd: 1.25, moveSpeed: 1.15, crit: 0.2, income: 7, item: 'printer' },
  mage: { hp: 112, atk: 30, range: 3.1, aspd: 0.92, moveSpeed: 1.05, crit: 0.12, income: 8, item: 'inkwell' },
  support: { hp: 135, atk: 16, range: 3.2, aspd: 1.0, moveSpeed: 1.15, crit: 0.08, income: 9, item: 'tea' },
  tank: { hp: 280, atk: 17, range: 1.25, aspd: 0.9, moveSpeed: 0.95, crit: 0.08, income: 5, item: 'shield' },
  assassin: { hp: 120, atk: 35, range: 1.45, aspd: 1.45, moveSpeed: 1.85, crit: 0.28, income: 7, item: 'blade' },
};

const SKILL_DESCRIPTIONS: Record<
  HeroRole,
  { en: string; vi: string; econ: string; econVi: string; combat: string; combatVi: string }
> = {
  brawler: {
    en: 'Unleashes a shockwave punch dealing 220% ATK & knocking enemies back.',
    vi: 'Tung cú đấm xung kích gây 220% sát thương và đẩy lùi địch.',
    econ: '+10% → 16% → 24% room $/s',
    econVi: '+10% → 16% → 24% $/s phòng',
    combat: '+10% → 16% → 25% close-range ATK',
    combatVi: '+10% → 16% → 25% sát thương cận chiến',
  },
  marksman: {
    en: 'Fires a rapid 3-file barrage hitting multiple auditors at 140% ATK.',
    vi: 'Bắn liên hoàn 3 tập hồ sơ trúng nhiều địch (140% ATK).',
    econ: '+8% → 14% → 22% bounty gold',
    econVi: '+8% → 14% → 22% vàng hạ địch',
    combat: '+6% → 10% → 16% Crit chance',
    combatVi: '+6% → 10% → 16% tỉ lệ chí mạng',
  },
  mage: {
    en: 'Drops a swirling ledger vortex dealing 190% AOE damage in 2.2 tiles.',
    vi: 'Thả xoáy sổ sách gây 190% sát thương diện rộng 2.2 ô.',
    econ: '+14% → 22% → 32% room cycle yield',
    econVi: '+14% → 22% → 32% sản lượng chu kỳ phòng',
    combat: '+12% → 20% → 30% skill splash',
    combatVi: '+12% → 20% → 30% sát thương chiêu',
  },
  support: {
    en: 'Brews energizing espresso, healing allies 24% HP & slowing enemies 35%.',
    vi: 'Pha cà phê hồi 24% máu đồng đội & làm chậm địch 35%.',
    econ: '+12% → 18% → 28% room cycle speed',
    econVi: '+12% → 18% → 28% tốc độ chu kỳ phòng',
    combat: '+10% → 16% → 24% ally attack speed aura',
    combatVi: '+10% → 16% → 24% tốc độ đánh đồng đội',
  },
  tank: {
    en: 'Raises an Audit Barrier gaining 40% shield and taunting nearby threats.',
    vi: 'Bật khiên hồ sơ tăng 40% giáp và hút đòn địch gần.',
    econ: '-5% → 8% → 12% room upgrade cost',
    econVi: '-5% → 8% → 12% chi phí nâng phòng',
    combat: '+10% → 16% → 25% damage reduction',
    combatVi: '+10% → 16% → 25% giảm sát thương nhận',
  },
  assassin: {
    en: 'Blinks behind the weakest auditor for a guaranteed 260% Crit strike.',
    vi: 'Lướt ra sau địch yếu máu nhất tung đòn chí mạng 260%.',
    econ: '+10% → 18% → 28% boss/elite gold',
    econVi: '+10% → 18% → 28% vàng trùm/tinh anh',
    combat: '+12% → 20% → 32% Crit damage',
    combatVi: '+12% → 20% → 32% sát thương chí mạng',
  },
};

const HAIR_PALETTES = [
  '#2E7DF6',
  '#F472B6',
  '#F97316',
  '#9333EA',
  '#7C4D33',
  '#FACC15',
  '#1E293B',
  '#E11D48',
  '#14B8A6',
];
const SHIRT_PALETTES = [
  '#F5C542',
  '#269E99',
  '#8B5CF6',
  '#3B82F6',
  '#76D18B',
  '#9CA3AF',
  '#EC4899',
  '#EA580C',
  '#0EA5E9',
];
const SKIN_PALETTES = ['#F9D2B4', '#F3C09A', '#E6A87C', '#FADAC3', '#C98A5F'];

// REBUILD 07/12/2026 (owner order): characters #1–#15, registered as staff.
// PLACEHOLDER until the owner decides the official unlock method:
// all 15 share the SAME defaults — role brawler, rarity common, skill
// label "X", stats from ROLE_BASE (no HERO_STATS entry) — no per-character
// stats/skills invented. Display name "#N · X" (name + nameVi); heroNames.ts
// has no entry for char-01..15, so getHeroLocalized falls back to these.
// Specialty rooms rotate across the 9 indoor rooms (gate has no staff).
const CHAR_SPECIALTY_ROOMS: RoomId[] = [
  'security', 'reception', 'accounting', 'hr', 'sales',
  'it', 'marketing', 'pantry', 'director',
];
const CHAR_HEROES: RawHeroSpec[] = Array.from({ length: 15 }, (_, i) => {
  const n = i + 1;
  return {
    id: `char-${String(n).padStart(2, '0')}`,
    name: `#${n} · X`,
    nameVi: `#${n} · X`,
    country: 'global',
    role: 'brawler',
    roomRole: 'fighter',
    rarity: 'common',
    specialtyRoom: CHAR_SPECIALTY_ROOMS[i % CHAR_SPECIALTY_ROOMS.length],
    specialtyDesk: 'oak',
    unlockLevel: 1,
    baseCost: 0,
    skillName: 'X',
    skillNameVi: 'X',
    appearance: {},
  };
});

const RAW_HEROES: RawHeroSpec[] = [...CHAR_HEROES];

export const HEROES: HeroDef[] = [...RAW_HEROES, ...EXTRA_HEROES].map((spec, idx) => {
  const base = ROLE_BASE[spec.role];
  const table = HERO_STATS[spec.id];
  const skills = SKILL_DESCRIPTIONS[spec.role];
  const fullAppearance: HeroAppearance = {
    skin: SKIN_PALETTES[idx % SKIN_PALETTES.length],
    hair: spec.appearance.hair ?? HAIR_PALETTES[idx % HAIR_PALETTES.length],
    hairStyle: spec.appearance.hairStyle ?? 'short',
    shirt: spec.appearance.shirt ?? SHIRT_PALETTES[idx % SHIRT_PALETTES.length],
    pants: '#2D3A4B',
    chair: spec.appearance.chair ?? '#E5809A',
    glasses: spec.appearance.glasses ?? false,
    headphones: spec.appearance.headphones ?? false,
    hat: spec.appearance.hat ?? 'none',
    deskItem: spec.appearance.deskItem ?? base.item,
  };
  return {
    id: spec.id,
    name: spec.name,
    nameVi: spec.nameVi,
    country: spec.country,
    role: spec.role,
    roomRole: spec.roomRole,
    rarity: spec.rarity,
    specialtyRoom: spec.specialtyRoom,
    specialtyDesk: spec.specialtyDesk,
    unlockLevel: spec.unlockLevel,
    baseCost: spec.baseCost,
    baseHp: table?.hp ?? base.hp,
    baseAtk: table?.atk ?? base.atk,
    range: spec.rangeTiles ?? base.range,
    attackSpeed: table?.aspd ?? base.aspd,
    moveSpeed: spec.moveTiles ?? base.moveSpeed,
    manaCap: spec.manaCap ?? 30,
    critChance: table?.crit ?? base.crit,
    baseIncome: table?.income ?? base.income,
    skillName: spec.skillName,
    skillNameVi: spec.skillNameVi,
    skillDesc: skillDescMarkup(HERO_SKILLS[spec.id] ?? ROLE_SKILLS[spec.role], 'en'),
    skillDescVi: skillDescMarkup(HERO_SKILLS[spec.id] ?? ROLE_SKILLS[spec.role], 'vi'),
    econPassive: spec.econPassive ?? skills.econ,
    econPassiveVi: spec.econPassiveVi ?? skills.econVi,
    combatPassive: HERO_PASSIVES[spec.id]?.descEn ?? spec.combatPassive ?? skills.combat,
    combatPassiveVi: HERO_PASSIVES[spec.id]?.descVi ?? spec.combatPassiveVi ?? skills.combatVi,
    appearance: fullAppearance,
  };
});

export const HERO_BY_ID: Record<string, HeroDef> = HEROES.reduce(
  (acc, h) => {
    acc[h.id] = h;
    return acc;
  },
  {} as Record<string, HeroDef>
);

// === 3-SLOT STAFF EQUIPMENT CATALOG ===
export const EQUIPMENT_CATALOG: EquipmentItem[] = [
  { id: 'eq_stapler_brass', slot: 'weapon', name: 'Brass Heavy Stapler', rarity: 'rare', hpPct: 5, atkPct: 12, incomePct: 5, critPct: 2 },
  { id: 'eq_ruler_steel', slot: 'weapon', name: 'Tempered Steel Yardstick', rarity: 'epic', hpPct: 8, atkPct: 22, incomePct: 10, critPct: 5 },
  { id: 'eq_fountain_gold', slot: 'weapon', name: 'Gilded Ledger Fountain', rarity: 'legendary', hpPct: 12, atkPct: 35, incomePct: 20, critPct: 10 },

  { id: 'eq_mug_espresso', slot: 'accessory', name: 'Demon Roast Mug', rarity: 'rare', hpPct: 10, atkPct: 5, incomePct: 12, critPct: 2 },
  { id: 'eq_headset_cyber', slot: 'accessory', name: 'Overclock Headset', rarity: 'epic', hpPct: 14, atkPct: 14, incomePct: 20, critPct: 6 },
  { id: 'eq_hourglass_gold', slot: 'accessory', name: 'Overtime Hourglass', rarity: 'heroic', hpPct: 20, atkPct: 24, incomePct: 35, critPct: 12 },

  { id: 'eq_badge_union', slot: 'badge', name: 'Iron Guard Badge', rarity: 'rare', hpPct: 15, atkPct: 4, incomePct: 8, critPct: 0 },
  { id: 'eq_badge_auditor', slot: 'badge', name: 'Anti-Audit Seal', rarity: 'epic', hpPct: 22, atkPct: 12, incomePct: 15, critPct: 4 },
  { id: 'eq_badge_director', slot: 'badge', name: 'Obsidian Executive Pin', rarity: 'heroic', hpPct: 30, atkPct: 25, incomePct: 28, critPct: 10 },
];

export const EQUIP_BY_ID: Record<string, EquipmentItem> = EQUIPMENT_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, EquipmentItem>
);