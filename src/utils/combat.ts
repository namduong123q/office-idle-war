// Pure combat math — shared by the battle engine and the logic test script.
import { CharStats, CRIT_MULT } from '../data/combatStats';

export interface DamageResult {
  amount: number;
  isCrit: boolean;
  kind: 'physical' | 'magic';
}

/** Damage reduction from armor: armor / (armor + 100), penetration subtracts first. */
export function mitigation(armor: number, penetration: number): number {
  const eff = Math.max(0, armor - penetration);
  return eff / (eff + 100);
}

export function physicalDamage(
  atk: number,
  pctOfAtk: number,
  targetArmor: number,
  penetration: number,
  critChance: number,
  rng: () => number = Math.random,
  guaranteedCrit = false
): DamageResult {
  const isCrit = guaranteedCrit || rng() < critChance;
  const raw = atk * (pctOfAtk / 100) * (isCrit ? CRIT_MULT : 1);
  const amount = Math.max(1, Math.round(raw * (1 - mitigation(targetArmor, penetration))));
  return { amount, isCrit, kind: 'physical' };
}

export function magicDamage(
  matk: number,
  pctOfMatk: number,
  targetMr: number,
  magicPen: number,
  critChance: number,
  rng: () => number = Math.random,
  guaranteedCrit = false
): DamageResult {
  const isCrit = guaranteedCrit || rng() < critChance;
  const raw = matk * (pctOfMatk / 100) * (isCrit ? CRIT_MULT : 1);
  const amount = Math.max(1, Math.round(raw * (1 - mitigation(targetMr, magicPen))));
  return { amount, isCrit, kind: 'magic' };
}

export function healAmount(
  healerMatk: number,
  healPctMatk: number,
  targetMaxHp: number,
  targetHp: number,
  healPctMaxHp = 0,
  healPctMissingHp = 0
): number {
  const missing = Math.max(0, targetMaxHp - targetHp);
  return Math.round(
    healerMatk * (healPctMatk / 100) + targetMaxHp * (healPctMaxHp / 100) + missing * (healPctMissingHp / 100)
  );
}

export function shieldAmount(maxHp: number, baseHp: number, flatBase = 0, pctMaxHp = 0): number {
  const scaledFlat = flatBase > 0 ? Math.round(flatBase * (maxHp / Math.max(1, baseHp))) : 0;
  return scaledFlat + Math.round(maxHp * (pctMaxHp / 100));
}

/** Apply damage through shield first. Returns hp damage dealt. */
export function applyDamage(target: { hp: number; shield: number }, amount: number): number {
  let rem = amount;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, rem);
    target.shield -= absorbed;
    rem -= absorbed;
  }
  target.hp -= rem;
  return rem;
}

// ---------------------------------------------------------------------------
// Targeting
// ---------------------------------------------------------------------------

export interface Targetable {
  hp: number;
  role: string;
  gx: number;
  gy: number;
  stealthUntil?: number;
}

/**
 * Enemy targeting rule (owner): enemies always target non-assassin staff
 * first; assassins are targeted last, only when no other staff member in the
 * room is alive. Stealthed units are skipped while any visible target exists.
 */
export function pickEnemyTarget<T extends Targetable>(units: T[], fromGx: number, fromGy: number, now: number): T | null {
  const alive = units.filter((u) => u.hp > 0);
  if (alive.length === 0) return null;
  const visible = alive.filter((u) => !(u.stealthUntil && now < u.stealthUntil));
  const pool = visible.length > 0 ? visible : alive;
  const nonAssassins = pool.filter((u) => u.role !== 'assassin');
  const finalPool = nonAssassins.length > 0 ? nonAssassins : pool;
  let best: T | null = null;
  let bestD = Infinity;
  for (const u of finalPool) {
    const d = Math.hypot(u.gx - fromGx, u.gy - fromGy);
    if (d < bestD) {
      bestD = d;
      best = u;
    }
  }
  return best;
}

/** Staff targeting: assassins hunt the lowest-HP enemy; others nearest. */
export function pickStaffTarget<T extends { hp: number; gx: number; gy: number; stealthUntil?: number }>(
  enemies: T[],
  role: string,
  fromGx: number,
  fromGy: number,
  now: number
): T | null {
  const alive = enemies.filter((e) => e.hp > 0 && !(e.stealthUntil && now < e.stealthUntil));
  if (alive.length === 0) return null;
  if (role === 'assassin') {
    return alive.reduce((a, b) => (b.hp < a.hp ? b : a));
  }
  let best: T | null = null;
  let bestD = Infinity;
  for (const e of alive) {
    const d = Math.hypot(e.gx - fromGx, e.gy - fromGy);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Mana
// ---------------------------------------------------------------------------

export interface ManaState {
  mana: number;
  manaCap: number;
}

export function gainMana(u: ManaState, amount: number): boolean {
  u.mana = Math.min(u.manaCap, u.mana + amount);
  return u.mana >= u.manaCap;
}

/** Seconds to fill mana from empty with passive regen only. */
export function manaFillSeconds(manaCap: number, regenPerSec = 1): number {
  return manaCap / regenPerSec;
}

// ---------------------------------------------------------------------------
// Universal shards
// ---------------------------------------------------------------------------

export const UNIVERSAL_CONVERSION_RATE = 0.5;

export function isHeroMaxed(level: number, stars: number): boolean {
  return level >= 20 && stars >= 5;
}

/**
 * Shards gained for a maxed hero convert to universal shards at 50%.
 * Returns { heroShards, universalShards }.
 */
export function convertOverflowShards(gained: number, maxed: boolean): { heroShards: number; universalShards: number } {
  if (!maxed || gained <= 0) return { heroShards: gained, universalShards: 0 };
  const universal = Math.floor(gained * UNIVERSAL_CONVERSION_RATE);
  return { heroShards: 0, universalShards: universal };
}

/**
 * Spend shards for an upgrade: hero shards first, universal shards cover the
 * shortfall 1:1. Returns null when the player cannot afford it.
 */
export function spendShards(
  heroShardsOwned: number,
  universalOwned: number,
  needed: number
): { heroSpent: number; universalSpent: number } | null {
  if (heroShardsOwned + universalOwned < needed) return null;
  const heroSpent = Math.min(heroShardsOwned, needed);
  return { heroSpent, universalSpent: needed - heroSpent };
}

// ---------------------------------------------------------------------------
// Warning boards
// ---------------------------------------------------------------------------

/** Enemy types in a stage's waves that still need a first-appearance warning. */
export function pendingWarnings(
  waveEnemyTypes: string[],
  warningTypes: readonly string[],
  seen: Record<string, boolean>
): string[] {
  const out: string[] = [];
  for (const t of waveEnemyTypes) {
    if (warningTypes.includes(t) && !seen[t] && !out.includes(t)) out.push(t);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Power rating (for matchmaking / UI) from full stats
// ---------------------------------------------------------------------------

export function powerFromStats(s: CharStats): number {
  const dps = (s.atk * s.aspd + s.matk * s.aspd * 0.9) * (1 + s.crit * (CRIT_MULT - 1));
  const ehp = s.hp * (1 + mitigation(s.armor, 0) + mitigation(s.mr, 0)) * 0.5 + s.hp * 0.5;
  return Math.round(ehp * 0.35 + dps * 4.5 + s.aspd * 40);
}
