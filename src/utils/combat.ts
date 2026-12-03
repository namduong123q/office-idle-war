// Shared combat rules for BOTH combat engines (idle room sim in App.tsx and
// Campaign/Arena battles in BattleCanvas.tsx). One source of truth for
// mana, stacks, empowered attacks and enemy mechanics (balance.md §3,
// characters.md, enemies.md). Skill numbers come from data/skills.ts.

import { EnemyType, HeroRole } from '../types/game';

// ---- Mana (balance.md §3.3): +8 landed hit / +5 when hit / +2s in wave ----
export const MANA_ON_HIT = 8;
export const MANA_ON_HURT = 5;
export const MANA_PER_SEC = 2;

// ---- Stacks (characters.md): max 5; +6% damage and +10% mana gain per
// stack; decay 1 stack per 3s without landing a hit (support: heals count,
// tank: blocks count). At 5 stacks the NEXT basic attack is empowered and
// consumes all stacks. ----
export const STACK_MAX = 5;
export const STACK_DMG_PCT = 6;
export const STACK_MANA_PCT = 10;
export const STACK_DECAY_SEC = 3;

export interface StackState {
  stacks: number;
  empowered: boolean;
  lastHitAt: number; // seconds clock of the owning engine
}

export function stackDamageMult(stacks: number): number {
  return 1 + (stacks * STACK_DMG_PCT) / 100;
}

export function stackManaMult(stacks: number): number {
  return 1 + (stacks * STACK_MANA_PCT) / 100;
}

// Register a landed basic attack (or heal/block for support/tank).
// Returns true when this attack is the empowered one.
export function registerStackHit(s: StackState, nowSec: number, role: HeroRole, wasCrit: boolean): boolean {
  s.lastHitAt = nowSec;
  if (s.empowered) {
    s.empowered = false;
    s.stacks = 0;
    return true;
  }
  s.stacks += role === 'assassin' && wasCrit ? 2 : 1;
  if (s.stacks >= STACK_MAX) {
    s.stacks = STACK_MAX;
    s.empowered = true;
  }
  return false;
}

export function decayStacks(s: StackState, nowSec: number): void {
  if (s.stacks <= 0 || s.empowered) return;
  if (nowSec - s.lastHitAt >= STACK_DECAY_SEC) {
    s.stacks = Math.max(0, s.stacks - Math.floor((nowSec - s.lastHitAt) / STACK_DECAY_SEC));
    s.lastHitAt = nowSec;
  }
}

// Empowered basic-attack profile per role (characters.md).
export interface EmpoweredProfile {
  dmgMult: number;
  guaranteedCrit: boolean;
  splashPct: number; // % of damage splashed to neighbors
  splashRadiusTiles: number;
  knockback: boolean;
  healAoePct: number; // support: % max HP healed to allies in radius
  healRadiusTiles: number;
  selfShieldPct: number; // tank: % max HP shield on empowered hit
  pierce: boolean; // marksman: hits every enemy in line
  slowPct: number;
  slowSec: number;
}

export function empoweredProfile(role: HeroRole): EmpoweredProfile {
  const base: EmpoweredProfile = {
    dmgMult: 2.0,
    guaranteedCrit: false,
    splashPct: 0,
    splashRadiusTiles: 0,
    knockback: false,
    healAoePct: 0,
    healRadiusTiles: 0,
    selfShieldPct: 0,
    pierce: false,
    slowPct: 0,
    slowSec: 0,
  };
  switch (role) {
    case 'brawler':
      return { ...base, splashPct: 50, splashRadiusTiles: 1, knockback: true };
    case 'marksman':
      return { ...base, pierce: true };
    case 'mage':
      return { ...base, splashPct: 60, splashRadiusTiles: 1.5, slowPct: 30, slowSec: 2 };
    case 'support':
      return { ...base, dmgMult: 1.0, healAoePct: 25, healRadiusTiles: 3 };
    case 'tank':
      return { ...base, selfShieldPct: 20, splashPct: 50, splashRadiusTiles: 1 };
    case 'assassin':
      return { ...base, dmgMult: 2.5, guaranteedCrit: true };
  }
}

// Mage basic attacks splash 60% within 1 tile (characters.md).
export const MAGE_BASIC_SPLASH_PCT = 60;
export const MAGE_BASIC_SPLASH_TILES = 1;

// Support basic attacks also mend the weakest ally a little.
export const SUPPORT_BASIC_HEAL_PCT = 6; // % of support max HP per basic attack

// Tank aggro: enemies prefer a tank within this many tiles.
export const TANK_AGGRO_TILES = 3;

// ---- Enemy mechanics (enemies.md §2) ----
export interface EnemyMechanicState {
  armorTier: number; // senior_inspector crack tier 0..2
  shieldHp: number; // stamp_officer projectile shield
  enraged: boolean;
  stealthed: boolean; // undercover_auditor
  undergroundUntil: number; // tunnel_auditor
  bindCooldownAt: number; // red_tape_officer
  bindWarnAt: number;
  bindTargetUid: string | null;
  slamCooldownAt: number; // tax_officer Stamp Slam / boss phase-3 slam
  throwCooldownAt: number; // demolition_auditor mini-sprinter throw
  burstUntil: number; // tax_sprinter burst
  burstCooldownAt: number;
  healTickAt: number; // team_leader aura heal
  bossPhase: number; // 1..3
  elitePassive?: 'swift' | 'brutal' | 'regen' | 'armored';
}

export function freshMechanicState(type: EnemyType, maxHp: number, nowSec: number): EnemyMechanicState {
  return {
    armorTier: 0,
    shieldHp: type === 'stamp_officer' ? Math.round(maxHp * 0.4) : 0,
    enraged: false,
    stealthed: type === 'undercover_auditor',
    undergroundUntil: type === 'tunnel_auditor' ? nowSec + 0.8 : 0,
    bindCooldownAt: nowSec + 4,
    bindWarnAt: 0,
    bindTargetUid: null,
    slamCooldownAt: nowSec + 5,
    throwCooldownAt: nowSec + 6,
    burstUntil: 0,
    burstCooldownAt: nowSec + 3,
    healTickAt: nowSec + 1,
    bossPhase: 1,
  };
}

// senior_inspector armor: −30% damage above 66% HP, −15% at 33–66%, cracked below.
export function enemyArmorMult(type: EnemyType, hp: number, maxHp: number, elitePassive?: string): number {
  let mult = 1;
  if (type === 'senior_inspector') {
    const frac = maxHp > 0 ? hp / maxHp : 0;
    mult = frac > 0.66 ? 0.7 : frac > 0.33 ? 0.85 : 1;
  }
  if (elitePassive === 'armored') mult *= 0.8;
  return mult;
}

export function isFlying(type: EnemyType): boolean {
  return type === 'audit_drone';
}

// tax_sprinter resists slows: half strength, half duration.
export function slowResistMult(type: EnemyType): number {
  return type === 'tax_sprinter' ? 0.5 : 1;
}

export const ELITE_CHANCE = 0.1;
export const ELITE_MIN_STAGE = 6;
export const ELITE_PASSIVES: NonNullable<EnemyMechanicState['elitePassive']>[] = ['swift', 'brutal', 'regen', 'armored'];

export function rollElite(stageNum: number): EnemyMechanicState['elitePassive'] | undefined {
  if (stageNum < ELITE_MIN_STAGE) return undefined;
  if (Math.random() >= ELITE_CHANCE) return undefined;
  return ELITE_PASSIVES[Math.floor(Math.random() * ELITE_PASSIVES.length)];
}

// Emergency Shredder (enemies.md §10): auto-fires when an enemy reaches the
// boss desk line; clears the desk zone, boss takes 10% max HP + knockback.
export const SHREDDER_BOSS_HP_PCT = 0.1;
export const SHREDDER_KNOCKBACK_TILES = 3;
export function shredderRebuyCost(waveGoldRewardEstimate: number): number {
  return Math.max(30, Math.round(waveGoldRewardEstimate / 3));
}

// Boss desk HP for Campaign battles.
export function bossDeskHp(stageNum: number, countryMult: number): number {
  return Math.round((400 + stageNum * 40) * countryMult);
}
