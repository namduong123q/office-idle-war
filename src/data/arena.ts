// Arena (TFT-style hex board) — data + rules.
// Spec: specs/arena-tft.md (Chu, 3/12/2026). Numbers that appear in UI text
// are read from these constants so text can never drift from behavior.

import { HeroDef, HeroRole, OwnedHero, RelicId, RoomId } from '../types/game';
import { HERO_BY_ID } from './heroes';
import { getHeroCombatStats } from '../utils/balance';
import { aggregatePassives } from '../utils/passives';

// ---------------------------------------------------------------------------
// Rank → team size (spec §2). Bench = round(20% of chosen), min 1.
// ---------------------------------------------------------------------------

export interface ArenaRankTeamRule {
  rankIndex: number; // 1..11
  maxHeroes: number;
}

export const ARENA_RANK_TEAM: ArenaRankTeamRule[] = [
  { rankIndex: 1, maxHeroes: 5 },
  { rankIndex: 2, maxHeroes: 5 },
  { rankIndex: 3, maxHeroes: 6 },
  { rankIndex: 4, maxHeroes: 7 },
  { rankIndex: 5, maxHeroes: 8 },
  { rankIndex: 6, maxHeroes: 9 },
  { rankIndex: 7, maxHeroes: 10 },
  { rankIndex: 8, maxHeroes: 11 },
  { rankIndex: 9, maxHeroes: 12 },
  { rankIndex: 10, maxHeroes: 13 },
  { rankIndex: 11, maxHeroes: 15 },
];

export function maxHeroesForRank(rankIndex: number): number {
  return ARENA_RANK_TEAM.find((r) => r.rankIndex === rankIndex)?.maxHeroes ?? 5;
}

/** 80/20 split for a chosen team size (spec §2). */
export function splitMainBench(chosen: number): { main: number; bench: number } {
  if (chosen <= 0) return { main: 0, bench: 0 };
  const bench = Math.max(1, Math.round(chosen * 0.2));
  return { main: chosen - bench, bench };
}

// ---------------------------------------------------------------------------
// Board geometry (spec §2, §4): pointy-top hexes, offset rows, squashed 0.55.
// ---------------------------------------------------------------------------

export interface BoardSize {
  cols: number;
  rows: number; // total rows; half per side
  hexPx: number; // nominal hex width at design scale
}

export function boardForMainCount(mainCount: number): BoardSize {
  if (mainCount <= 6) return { cols: 7, rows: 6, hexPx: 62 };
  if (mainCount <= 9) return { cols: 8, rows: 8, hexPx: 52 };
  return { cols: 9, rows: 8, hexPx: 46 };
}

export interface HexCoord {
  col: number; // 0..cols-1
  row: number; // 0..rows-1 (0 = enemy back row, rows-1 = player back row)
}

export const hexKey = (h: HexCoord) => `${h.col},${h.row}`;

// odd-r offset → cube
function toCube(h: HexCoord): { x: number; y: number; z: number } {
  const x = h.col - (h.row - (h.row & 1)) / 2;
  const z = h.row;
  return { x, y: -x - z, z };
}

export function hexDistance(a: HexCoord, b: HexCoord): number {
  const ca = toCube(a);
  const cb = toCube(b);
  return Math.max(Math.abs(ca.x - cb.x), Math.abs(ca.y - cb.y), Math.abs(ca.z - cb.z));
}

const ODD_R_DIRS: Record<number, [number, number][]> = {
  0: [
    [1, 0],
    [0, -1],
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, 1],
  ],
  1: [
    [1, 0],
    [1, -1],
    [0, -1],
    [-1, 0],
    [0, 1],
    [1, 1],
  ],
};

export function hexNeighbors(h: HexCoord, board: BoardSize): HexCoord[] {
  const dirs = ODD_R_DIRS[h.row & 1];
  const out: HexCoord[] = [];
  for (const [dc, dr] of dirs) {
    const n = { col: h.col + dc, row: h.row + dr };
    if (n.col >= 0 && n.col < board.cols && n.row >= 0 && n.row < board.rows) out.push(n);
  }
  return out;
}

/** All hexes within `radius` of center (inclusive), clipped to the board. */
export function hexesInRadius(center: HexCoord, radius: number, board: BoardSize): HexCoord[] {
  const out: HexCoord[] = [];
  for (let row = 0; row < board.rows; row++) {
    for (let col = 0; col < board.cols; col++) {
      if (hexDistance(center, { col, row }) <= radius) out.push({ col, row });
    }
  }
  return out;
}

/** A* path from `from` to any hex within `range` of `target` (inclusive). */
export function findPath(
  from: HexCoord,
  target: HexCoord,
  range: number,
  board: BoardSize,
  blocked: Set<string>
): HexCoord[] | null {
  const isGoal = (h: HexCoord) => hexDistance(h, target) <= range;
  if (isGoal(from)) return [];
  const open = new Map<string, { h: HexCoord; g: number; f: number; parent: string | null }>();
  const came = new Map<string, { h: HexCoord; g: number; parent: string | null }>();
  const startKey = hexKey(from);
  open.set(startKey, { h: from, g: 0, f: hexDistance(from, target), parent: null });
  let guard = 0;
  while (open.size > 0 && guard++ < 2000) {
    let bestKey: string | null = null;
    let bestF = Infinity;
    for (const [k, v] of open) {
      if (v.f < bestF) {
        bestF = v.f;
        bestKey = k;
      }
    }
    if (!bestKey) break;
    const cur = open.get(bestKey)!;
    open.delete(bestKey);
    came.set(bestKey, { h: cur.h, g: cur.g, parent: cur.parent });
    if (isGoal(cur.h)) {
      const path: HexCoord[] = [];
      let k: string | null = bestKey;
      while (k && k !== startKey) {
        const node: { h: HexCoord; g: number; parent: string | null } = came.get(k)!;
        path.unshift(node.h);
        k = node.parent;
      }
      return path;
    }
    for (const n of hexNeighbors(cur.h, board)) {
      const nk = hexKey(n);
      if (blocked.has(nk) && !isGoal(n)) continue;
      if (came.has(nk)) continue;
      const g = cur.g + 1;
      const prev = open.get(nk);
      if (!prev || g < prev.g) {
        open.set(nk, { h: n, g, f: g + hexDistance(n, target), parent: bestKey });
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Arena stats: account progression counts, capped at +20% over base (spec §2).
// ---------------------------------------------------------------------------

export interface ArenaUnitStats {
  hp: number;
  atk: number;
  crit: number;
  critDmg: number;
  aspd: number;
  range: number; // hexes
  moveSpeed: number; // hexes per second
  power: number;
  dmgTakenMult: number;
  healMult: number;
  skillDmgMult: number;
  manaGainMult: number;
}

export const ARENA_ACCOUNT_CAP = 0.2;

export function arenaAccountBonus(owned?: Partial<OwnedHero>): number {
  if (!owned) return 0;
  const lv = owned.level ?? 1;
  const stars = owned.stars ?? 1;
  const equipCount = owned.equipment ? Object.values(owned.equipment).filter(Boolean).length : 0;
  return Math.min(ARENA_ACCOUNT_CAP, (lv - 1) * 0.008 + (stars - 1) * 0.02 + equipCount * 0.015);
}

export function getArenaStats(
  hero: HeroDef,
  owned?: Partial<OwnedHero>,
  relics?: Record<RelicId, number>,
  passive?: ReturnType<typeof aggregatePassives>['perHero'][string]
): ArenaUnitStats {
  // Base = level 1 / 1 star / no equipment (rarity multiplier included).
  const base = getHeroCombatStats(
    hero,
    { heroId: hero.id, level: 1, stars: 1, shards: 0, assignedRoomId: null, equipment: {} },
    relics,
    passive
  );
  const bonus = arenaAccountBonus(owned);
  const hp = Math.round(base.hp * (1 + bonus));
  const atk = Math.round(base.atk * (1 + bonus));
  const power = Math.round(base.power * (1 + bonus));
  return {
    hp,
    atk,
    crit: base.crit,
    critDmg: base.critDmg,
    aspd: base.aspd,
    range: Math.max(1, Math.min(3, hero.range)),
    moveSpeed: Math.max(0.7, Math.min(2.2, hero.moveSpeed)),
    power,
    dmgTakenMult: base.dmgTakenMult,
    healMult: base.healMult,
    skillDmgMult: base.skillDmgMult,
    manaGainMult: base.manaGainMult,
  };
}

export function arenaTeamPower(
  heroIds: string[],
  ownedHeroes: Record<string, OwnedHero>,
  relics?: Record<RelicId, number>
): number {
  return heroIds.reduce((sum, id) => {
    const h = HERO_BY_ID[id];
    return h ? sum + getArenaStats(h, ownedHeroes[id], relics).power : sum;
  }, 0);
}

// ---------------------------------------------------------------------------
// Hidden prep packs (spec §5) — pick 2. Numbers live here only.
// ---------------------------------------------------------------------------

export type PrepPackId = 'opening_shield' | 'opening_haste' | 'mana_flow' | 'gear_up' | 'bench_armor' | 'riposte';

export interface PrepPackDef {
  id: PrepPackId;
  icon: string;
  nameKey: string;
  descKey: string;
  // effect numbers
  shieldPct?: number;
  shieldSec?: number;
  aspdPct?: number;
  aspdSec?: number;
  manaPct?: number;
  gearPct?: number;
  benchShieldPct?: number;
  benchShieldSec?: number;
  reflectPct?: number;
}

export const PREP_PACKS: PrepPackDef[] = [
  { id: 'opening_shield', icon: '🛡', nameKey: 'arenaPackOpeningShield', descKey: 'arenaPackOpeningShieldDesc', shieldPct: 15, shieldSec: 5 },
  { id: 'opening_haste', icon: '⚡', nameKey: 'arenaPackOpeningHaste', descKey: 'arenaPackOpeningHasteDesc', aspdPct: 20, aspdSec: 6 },
  { id: 'mana_flow', icon: '🔋', nameKey: 'arenaPackManaFlow', descKey: 'arenaPackManaFlowDesc', manaPct: 25 },
  { id: 'gear_up', icon: '🔨', nameKey: 'arenaPackGearUp', descKey: 'arenaPackGearUpDesc', gearPct: 15 },
  { id: 'bench_armor', icon: '🧥', nameKey: 'arenaPackBenchArmor', descKey: 'arenaPackBenchArmorDesc', benchShieldPct: 30, benchShieldSec: 4 },
  { id: 'riposte', icon: '↩', nameKey: 'arenaPackRiposte', descKey: 'arenaPackRiposteDesc', reflectPct: 50 },
];

export const PREP_PACK_BY_ID: Record<string, PrepPackDef> = Object.fromEntries(PREP_PACKS.map((p) => [p.id, p]));

// ---------------------------------------------------------------------------
// In-battle support buttons (spec §6).
// ---------------------------------------------------------------------------

export type SupportId = 'team_heal' | 'team_shield' | 'team_haste' | 'floor_freeze';

export interface SupportDef {
  id: SupportId;
  icon: string;
  nameKey: string;
  cooldownSec: number;
  charges: number;
  healPct?: number;
  shieldPct?: number;
  shieldSec?: number;
  aspdPct?: number;
  aspdSec?: number;
  freezeSec?: number;
}

export const SUPPORT_BUTTONS: SupportDef[] = [
  { id: 'team_heal', icon: '✚', nameKey: 'arenaSupportHeal', cooldownSec: 30, charges: 2, healPct: 15 },
  { id: 'team_shield', icon: '🛡', nameKey: 'arenaSupportShield', cooldownSec: 35, charges: 2, shieldPct: 20, shieldSec: 5 },
  { id: 'team_haste', icon: '⚡', nameKey: 'arenaSupportHaste', cooldownSec: 45, charges: 1, aspdPct: 30, aspdSec: 6 },
  { id: 'floor_freeze', icon: '❄', nameKey: 'arenaSupportFreeze', cooldownSec: 60, charges: 1, freezeSec: 1.5 },
];

// ---------------------------------------------------------------------------
// Synergies (spec §4) — locked from the starting main team.
// ---------------------------------------------------------------------------

export interface SynergyBonus {
  hpPct: number;
  atkPct: number;
  aspdPct: number;
  critPct: number; // percentage points
  skillDmgPct: number;
  healPct: number;
  manaPct: number;
  shieldStartPct: number; // % max HP shield at battle start
  rangeBonus: number;
  skillRadiusBonus: number;
  lifestealPct: number;
  executePct: number; // bonus dmg vs targets below 35% HP
  highHpDmgPct: number; // bonus dmg vs targets above 50% HP
  backlineDmgPct: number; // bonus dmg vs enemy back rows
  manaOnKill: number;
  slowOnHitPct: number;
  slowOnHitSec: number;
  openingAspdPct: number;
  openingAspdSec: number;
  reviveOnce: boolean;
}

export const emptySynergy = (): SynergyBonus => ({
  hpPct: 0,
  atkPct: 0,
  aspdPct: 0,
  critPct: 0,
  skillDmgPct: 0,
  healPct: 0,
  manaPct: 0,
  shieldStartPct: 0,
  rangeBonus: 0,
  skillRadiusBonus: 0,
  lifestealPct: 0,
  executePct: 0,
  highHpDmgPct: 0,
  backlineDmgPct: 0,
  manaOnKill: 0,
  slowOnHitPct: 0,
  slowOnHitSec: 0,
  openingAspdPct: 0,
  openingAspdSec: 0,
  reviveOnce: false,
});

export interface SynergyLine {
  kind: 'room' | 'role' | 'diversity';
  id: string;
  nameKey: string;
  count: number;
  tier: 0 | 1 | 2; // 0 = not reached, 1 = first breakpoint, 2 = second
  nextAt: number | null;
  descKey: string;
}

const ROOM_SYNERGY: { room: RoomId; nameKey: string; descKey: string; apply: (b: SynergyBonus, tier: 1 | 2) => void }[] = [
  { room: 'security', nameKey: 'arenaSynSecurity', descKey: 'arenaSynSecurityDesc', apply: (b, t) => { b.shieldStartPct += t === 1 ? 10 : 20; } },
  { room: 'accounting', nameKey: 'arenaSynAccounting', descKey: 'arenaSynAccountingDesc', apply: (b, t) => { b.highHpDmgPct += t === 1 ? 8 : 15; if (t === 2) b.manaOnKill += 8; } },
  { room: 'sales', nameKey: 'arenaSynSales', descKey: 'arenaSynSalesDesc', apply: (b, t) => { b.executePct += t === 1 ? 10 : 20; } },
  { room: 'it', nameKey: 'arenaSynIt', descKey: 'arenaSynItDesc', apply: (b, t) => { if (t === 1) b.skillDmgPct += 10; else b.skillRadiusBonus += 1; } },
  { room: 'hr', nameKey: 'arenaSynHr', descKey: 'arenaSynHrDesc', apply: (b, t) => { b.healPct += t === 1 ? 10 : 20; if (t === 2) b.reviveOnce = true; } },
  { room: 'marketing', nameKey: 'arenaSynMarketing', descKey: 'arenaSynMarketingDesc', apply: (b, t) => { b.critPct += t === 1 ? 6 : 12; } },
  { room: 'reception', nameKey: 'arenaSynReception', descKey: 'arenaSynReceptionDesc', apply: (b, t) => { b.openingAspdPct += t === 1 ? 10 : 20; b.openingAspdSec = Math.max(b.openingAspdSec, 5); if (t === 2) { b.slowOnHitPct = Math.max(b.slowOnHitPct, 15); b.slowOnHitSec = Math.max(b.slowOnHitSec, 1); } } },
];

const ROLE_SYNERGY: { role: HeroRole; nameKey: string; descKey: string; apply: (b: SynergyBonus, tier: 1 | 2) => void }[] = [
  { role: 'tank', nameKey: 'arenaSynTank', descKey: 'arenaSynTankDesc', apply: (b, t) => { b.hpPct += t === 1 ? 10 : 20; } },
  { role: 'brawler', nameKey: 'arenaSynBrawler', descKey: 'arenaSynBrawlerDesc', apply: (b, t) => { b.atkPct += t === 1 ? 8 : 15; if (t === 2) b.lifestealPct += 10; } },
  { role: 'marksman', nameKey: 'arenaSynMarksman', descKey: 'arenaSynMarksmanDesc', apply: (b, t) => { if (t === 1) b.aspdPct += 10; else b.rangeBonus += 1; } },
  { role: 'mage', nameKey: 'arenaSynMage', descKey: 'arenaSynMageDesc', apply: (b, t) => { if (t === 1) b.manaPct += 15; else b.skillDmgPct += 20; } },
  { role: 'support', nameKey: 'arenaSynSupport', descKey: 'arenaSynSupportDesc', apply: (b, t) => { b.healPct += t === 1 ? 15 : 25; } },
  { role: 'assassin', nameKey: 'arenaSynAssassin', descKey: 'arenaSynAssassinDesc', apply: (b, t) => { b.backlineDmgPct += t === 1 ? 15 : 30; } },
];

/** Leadership (the Vice Director room, final room) counts as its own axis. */
function roomKeyOf(hero: HeroDef): string {
  return hero.specialtyRoom === 'vice_director' ? 'leadership' : hero.specialtyRoom;
}

export function computeSynergies(mainHeroIds: string[]): { bonus: SynergyBonus; lines: SynergyLine[] } {
  const heroes = mainHeroIds.map((id) => HERO_BY_ID[id]).filter(Boolean) as HeroDef[];
  const bonus = emptySynergy();
  const lines: SynergyLine[] = [];

  const roomCounts = new Map<string, number>();
  const roleCounts = new Map<HeroRole, number>();
  for (const h of heroes) {
    roomCounts.set(roomKeyOf(h), (roomCounts.get(roomKeyOf(h)) ?? 0) + 1);
    roleCounts.set(h.role, (roleCounts.get(h.role) ?? 0) + 1);
  }

  for (const def of ROOM_SYNERGY) {
    const count = roomCounts.get(def.room) ?? 0;
    if (count === 0) continue;
    const tier = count >= 3 ? 2 : count >= 2 ? 1 : 0;
    if (tier > 0) def.apply(bonus, tier as 1 | 2);
    lines.push({ kind: 'room', id: def.room, nameKey: def.nameKey, count, tier: tier as 0 | 1 | 2, nextAt: tier === 0 ? 2 : tier === 1 ? 3 : null, descKey: def.descKey });
  }
  // Leadership line (vice_director + director)
  const leadCount = roomCounts.get('leadership') ?? 0;
  if (leadCount > 0) {
    const tier = leadCount >= 3 ? 2 : leadCount >= 2 ? 1 : 0;
    if (tier > 0) bonus.atkPct += tier === 1 ? 8 : 15;
    lines.push({ kind: 'room', id: 'leadership', nameKey: 'arenaSynLeadership', count: leadCount, tier: tier as 0 | 1 | 2, nextAt: tier === 0 ? 2 : tier === 1 ? 3 : null, descKey: 'arenaSynLeadershipDesc' });
  }

  for (const def of ROLE_SYNERGY) {
    const count = roleCounts.get(def.role) ?? 0;
    if (count === 0) continue;
    const tier = count >= 3 ? 2 : count >= 2 ? 1 : 0;
    if (tier > 0) def.apply(bonus, tier as 1 | 2);
    lines.push({ kind: 'role', id: def.role, nameKey: def.nameKey, count, tier: tier as 0 | 1 | 2, nextAt: tier === 0 ? 2 : tier === 1 ? 3 : null, descKey: def.descKey });
  }

  const distinctRooms = roomCounts.size;
  if (distinctRooms >= 4) {
    const tier = distinctRooms >= 6 ? 2 : 1;
    if (tier === 1) bonus.aspdPct += 10;
    else {
      bonus.hpPct += 15;
      bonus.atkPct += 15;
    }
    lines.push({ kind: 'diversity', id: 'diversity', nameKey: 'arenaSynDiversity', count: distinctRooms, tier: tier as 1 | 2, nextAt: tier === 1 ? 6 : null, descKey: 'arenaSynDiversityDesc' });
  }

  // Hard caps (spec §4 / staff-system-full).
  bonus.atkPct = Math.min(50, bonus.atkPct);
  bonus.critPct = Math.min(60, bonus.critPct);
  return { bonus, lines };
}

// ---------------------------------------------------------------------------
// Cups (spec §7).
// ---------------------------------------------------------------------------

export function arenaCupDelta(won: boolean, myPower: number, oppPower: number): number {
  const ratio = myPower > 0 ? oppPower / myPower : 1;
  if (won) return Math.max(15, Math.min(25, Math.round(20 * ratio)));
  return -Math.max(8, Math.min(15, Math.round(12 / Math.max(0.4, ratio))));
}

// ---------------------------------------------------------------------------
// Bot opponents (disguised humans) + chat lines.
// ---------------------------------------------------------------------------

export const ARENA_BOT_NAMES = [
  'Lucas_BR', 'MinaSeoul99', 'AlexV_NY', 'KenjiDev', 'HanoiBoss', 'ChloeParis',
  'MaxMunich', 'SoraTokyo', 'IvanMoscow', 'PriyaDelhi', 'DiegoLima', 'EmmaBerlin',
  'YukiOsaka', 'MateoMadrid', 'ZoeSydney', 'OmarCairo', 'NinaWarsaw', 'LeoToronto',
];

export const ARENA_CHAT_EMOTES = ['👍', '😂', '😱', '🔥', '❤️', '👏'];

export const ARENA_CHAT_QUICK_KEYS = [
  'arenaChatQ1',
  'arenaChatQ2',
  'arenaChatQ3',
  'arenaChatQ4',
  'arenaChatQ5',
  'arenaChatQ6',
];

export const ARENA_BOT_CHAT_KEYS = {
  scout: ['arenaBotChatScout1', 'arenaBotChatScout2', 'arenaBotChatScout3'],
  winning: ['arenaBotChatWinning1', 'arenaBotChatWinning2'],
  losing: ['arenaBotChatLosing1', 'arenaBotChatLosing2'],
  endWin: ['arenaBotChatEndWin'],
  endLose: ['arenaBotChatEndLose'],
};

const PROFANITY = ['fuck', 'shit', 'bitch', 'đụ', 'đéo', 'lồn', 'cặc', 'chó chết', 'ngu vl'];

export function filterChatText(text: string): string {
  let out = text.slice(0, 80);
  for (const w of PROFANITY) {
    out = out.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '***');
  }
  return out.trim();
}
