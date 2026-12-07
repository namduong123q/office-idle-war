import {
  ArenaRankDef,
  AuditChestTier,
  CountryId,
  GameState,
  HeroDef,
  Language,
  OwnedHero,
  Rarity,
  RelicDef,
  RelicId,
  RoomDef,
  RoomId,
  RoomRank,
  RoomState,
  UpgradeBatch,
} from '../types/game';
import { EQUIP_BY_ID, HEROES, HERO_BY_ID } from '../data/heroes';
import { COUNTRY_BY_ID, PET_BY_ID, countryFactor } from '../data/countries';
import { ROOMS, ROOM_BY_ID } from '../data/rooms';

// ============================================================
// TEST MODE SWITCH (added 6/12 for room-by-room visual QA):
// while TEST_UNLOCK_ALL is true, every save — fresh or loaded —
// has ALL rooms unlocked, and a FRESH save starts with
// TEST_STARTING_CASH cash (see createInitialState / loadSavedState
// in App.tsx). Set it to false before release: forcing stops and
// the game plays normally again (saves touched while it was on
// keep the rooms they unlocked).
// ============================================================
export const TEST_UNLOCK_ALL = true;
export const TEST_STARTING_CASH = 1_000_000;

export const RARITY_MULTIPLIER: Record<Rarity, number> = {
  common: 0.8,
  rare: 1.0,
  epic: 1.25,
  legendary: 1.6,
  heroic: 2.2,
};

// Room level cap is 50, so milestones/ranks live inside 1..50.
// Level 25 doubles cycle speed (rooms-redesign milestone).
export const ROOM_LEVEL_CAP = 50;
export const ROOM_MILESTONES = [10, 20, 30, 40, 50];

export function roomPrestigeRank(level: number): RoomRank {
  if (level >= 50) return 'platinum';
  if (level >= 30) return 'gold';
  if (level >= 15) return 'silver';
  return 'copper';
}

export function roomPrestigeMultiplier(level: number): number {
  let mult = 1;
  for (const m of ROOM_MILESTONES) {
    if (level >= m) mult *= 1.6;
  }
  return mult;
}

export function roomNotchProgress(level: number): {
  notchesFilled: number;
  totalNotches: number;
  nextMilestone: number;
  pctToNext: number;
} {
  let prev = 0;
  let next = ROOM_MILESTONES[ROOM_MILESTONES.length - 1];
  let filled = 0;
  for (const m of ROOM_MILESTONES) {
    if (level >= m) {
      filled += 1;
      prev = m;
    } else {
      next = m;
      break;
    }
  }
  const span = Math.max(1, next - prev);
  const pct = level >= next ? 100 : Math.min(100, Math.round(((level - prev) / span) * 100));
  return {
    notchesFilled: Math.min(5, filled),
    totalNotches: 5,
    nextMilestone: next,
    pctToNext: pct,
  };
}

export const ROOM_STAFF_CAP = 3;

export function roomStaffCap(def: RoomDef, level: number): number {
  // The company gate is outdoor entrance space — nobody is ever stationed
  // there (owner rule, 3 Dec). Staff only stand in the 8 indoor rooms,
  // at most 3 per room (Chu 16:14 + 17:06, 3/12).
  if (def.id === 'gate') return 0;
  return ROOM_STAFF_CAP;
}

// Rooms removed on 3/12 (Chu 17:06) and where their staff land in old
// saves. ('director' was removed then too, but the room came back on
// 6/12, so it is no longer a removed room and has no fallback.)
// Vice Director was removed on 6/12 on the owner's order; its staff
// land in the Pantry, the room right before it.
export const REMOVED_ROOM_FALLBACK: Record<string, RoomId> = {
  admin: 'reception',
  meeting: 'sales',
  vice_director: 'pantry',
};

export function getCostDiscountRatio(_state: Pick<GameState, 'relics' | 'vipLevel'>): number {
  // No standing cost discount: VIP perks (monetization §3.9) grant none.
  // Hero passive discounts are applied separately via the passive engine.
  return 0;
}

// ---- Relic effects (bought with Insurance Cash; modest, hard-capped) ----
export function relicIncomeMult(relics: Record<RelicId, number>): number {
  return 1 + Math.min(0.5, (relics.golden_charter ?? 0) * 0.05);
}
export function relicHpMult(relics: Record<RelicId, number>): number {
  return 1 + Math.min(0.4, (relics.iron_contract ?? 0) * 0.04);
}
export function relicAtkMult(relics: Record<RelicId, number>): number {
  return 1 + Math.min(0.4, (relics.audit_bounty ?? 0) * 0.04);
}
export function relicCritBonus(relics: Record<RelicId, number>): number {
  return Math.min(0.1, (relics.turbo_clock ?? 0) * 0.01);
}
export function relicOfflineRateBonus(relics: Record<RelicId, number>): number {
  return Math.min(0.25, (relics.midnight_vault ?? 0) * 0.05);
}
export function relicShardBonusPct(relics: Record<RelicId, number>): number {
  return Math.min(0.5, (relics.guild_discount ?? 0) * 0.05);
}
export function bonusShards(gained: number, relics: Record<RelicId, number>): number {
  const pct = relicShardBonusPct(relics);
  if (pct <= 0) return gained;
  const exact = gained * pct;
  return gained + Math.floor(exact) + (Math.random() < exact - Math.floor(exact) ? 1 : 0);
}

export function roomUpgradeCost(def: RoomDef, level: number, discountRatio = 0, countryId: CountryId = 'global'): number {
  const growth = Math.pow(1.16, Math.max(0, level - 1));
  return Math.max(5, Math.round(def.upgradeBaseCost * growth * countryCostMultiplierFor(countryId) * (1 - discountRatio)));
}


export interface RoomBatchUpgradePlan {
  /** Levels this press will buy (0 when the next level is unaffordable or the room is at cap). */
  levelsBought: number;
  /** Cumulative price of the bought levels: sum of roomUpgradeCost per level (discount + country multiplier included). */
  totalCost: number;
  /** Room level after the purchase: currentLevel + levelsBought. */
  targetLevel: number;
  /** Price of the next unbought level, or null at the level cap. */
  nextLevelCost: number | null;
  /** Cash still missing for the next level (0 when at cap or when a purchase goes through). */
  shortfall: number;
  /** True when targetLevel has reached ROOM_LEVEL_CAP. */
  atCap: boolean;
}

// Batch semantics (Chu chốt 4/12/2026):
//   ×1  = exactly 1 level
//   ×10 = up to 10 levels — as many as cash allows (cash for 4 levels buys 4)
//   MAX = every level cash allows
// All batches stop at ROOM_LEVEL_CAP and never spend more than `cash`:
// each next level is bought only while the running cumulative total fits.
export function roomBatchUpgradePlan(
  def: RoomDef,
  currentLevel: number,
  batch: UpgradeBatch,
  cash: number,
  discountRatio = 0, countryId: CountryId = 'global'
): RoomBatchUpgradePlan {
  const cur = Math.max(0, Math.floor(currentLevel));
  const budget = Number.isFinite(cash) ? Math.max(0, cash) : 0;
  const roomLeft = Math.max(0, ROOM_LEVEL_CAP - cur);
  const limit = batch === 'MAX' ? roomLeft : Math.min(batch, roomLeft);

  let levelsBought = 0;
  let totalCost = 0;
  let lv = cur;
  while (levelsBought < limit) {
    const stepCost = roomUpgradeCost(def, lv, discountRatio, countryId);
    if (totalCost + stepCost > budget) break;
    totalCost += stepCost;
    levelsBought += 1;
    lv += 1;
  }

  const targetLevel = cur + levelsBought;
  const atCap = targetLevel >= ROOM_LEVEL_CAP;
  const nextLevelCost = atCap ? null : roomUpgradeCost(def, targetLevel, discountRatio, countryId);
  const shortfall = levelsBought === 0 && nextLevelCost !== null ? Math.max(0, nextLevelCost - budget) : 0;
  return { levelsBought, totalCost, targetLevel, nextLevelCost, shortfall, atCap };
}

// Up to 3 staff per room (Chu 16:14 + 17:06, 3/12). The room's signature
// hero leads the formation; the rest rank by level, then stars. Anyone
// beyond the cap returns to the roster (unassigned) without being deleted.
// Staff left in removed rooms (old saves) move to their fallback room first.
export function pickRoomStaff(roomId: RoomId, assigned: OwnedHero[], ownedHeroes: Record<string, OwnedHero>): OwnedHero[] {
  if (roomId === 'gate') return []; // gate never holds staff
  const def = ROOM_BY_ID[roomId];
  const sorted = [...assigned].sort((a, b) => (b.level - a.level) || ((b.stars ?? 0) - (a.stars ?? 0)));
  const sig = def ? sorted.find((o) => o.heroId === def.signatureHeroId) : undefined;
  const ordered = sig ? [sig, ...sorted.filter((o) => o.heroId !== sig.heroId)] : sorted;
  return ordered.slice(0, ROOM_STAFF_CAP);
}

// The room's lead person (signature hero when present) — used for the
// room portrait / headline staff display.
export function pickRoomPerson(roomId: RoomId, assigned: OwnedHero[], ownedHeroes: Record<string, OwnedHero>): OwnedHero | null {
  return pickRoomStaff(roomId, assigned, ownedHeroes)[0] ?? null;
}

export function getRoomPerson(roomId: RoomId, ownedHeroes: Record<string, OwnedHero>): OwnedHero | null {
  return pickRoomPerson(roomId, Object.values(ownedHeroes).filter((o) => o.assignedRoomId === roomId), ownedHeroes);
}

export function normalizeRoomStaff(ownedHeroes: Record<string, OwnedHero>): Record<string, OwnedHero> {
  const next: Record<string, OwnedHero> = { ...ownedHeroes };
  // Old saves: staff assigned to removed rooms move to the fallback room.
  for (const o of Object.values(next)) {
    const fallback = o.assignedRoomId ? REMOVED_ROOM_FALLBACK[o.assignedRoomId as string] : undefined;
    if (fallback) next[o.heroId] = { ...o, assignedRoomId: fallback };
  }
  for (const def of ROOMS) {
    const assigned = Object.values(next).filter((o) => o.assignedRoomId === def.id);
    const keep = new Set(pickRoomStaff(def.id, assigned, next).map((o) => o.heroId));
    for (const o of assigned) {
      if (!keep.has(o.heroId)) next[o.heroId] = { ...o, assignedRoomId: null };
    }
  }
  return next;
}

export function getAssignedStaffForRoom(
  roomId: RoomId,
  ownedHeroes: Record<string, OwnedHero>
): OwnedHero[] {
  return pickRoomStaff(roomId, Object.values(ownedHeroes).filter((o) => o.assignedRoomId === roomId), ownedHeroes);
}

export interface PassiveBonuses {
  atkPct?: number; // +% damage (cap +50 from passives/synergy)
  hpPct?: number;
  critPct?: number; // +percentage points of crit chance (total cap 60%)
  critDmgPct?: number;
  aspdPct?: number;
  incomePct?: number; // +% hero $/s contribution
  healPct?: number;
  skillDmgPct?: number;
  manaPct?: number;
  dmgTakenPct?: number; // negative = takes less damage (armor cap -60%)
}

export function getHeroCombatStats(
  hero: HeroDef,
  owned?: Partial<OwnedHero>,
  relics?: Record<RelicId, number>,
  passive?: PassiveBonuses
): {
  hp: number;
  atk: number;
  income: number;
  crit: number;
  critDmg: number;
  range: number;
  aspd: number;
  moveSpeed: number;
  power: number;
  specialtyMatch: boolean;
  dmgTakenMult: number;
  healMult: number;
  skillDmgMult: number;
  manaGainMult: number;
} {
  const lv = owned?.level ?? 1;
  const stars = owned?.stars ?? 1;
  const rarityMult = RARITY_MULTIPLIER[hero.rarity];
  const starMult = 1 + (stars - 1) * 0.08; // +8% stats per star
  const specialtyMatch = owned?.assignedRoomId === hero.specialtyRoom;
  const homeMult = specialtyMatch ? 1.25 : 1.0;

  let eqHp = 0;
  let eqAtk = 0;
  let eqInc = 0;
  let eqCrit = 0;
  const tierMult = COUNTRY_BY_ID[hero.country]?.enemyMultiplier ?? 1;
  if (owned?.equipment) {
    for (const eqId of Object.values(owned.equipment)) {
      if (!eqId) continue;
      const item = EQUIP_BY_ID[eqId];
      if (!item) continue;
      eqHp += item.hpPct / 100;
      eqAtk += item.atkPct / 100;
      eqInc += item.incomePct / 100;
      eqCrit += item.critPct / 100;
    }
  }

  const hp = Math.round(
    hero.baseHp * Math.pow(1.12, lv - 1) * rarityMult * starMult * homeMult * (1 + eqHp) * tierMult * (relics ? relicHpMult(relics) : 1) * (1 + (passive?.hpPct ?? 0) / 100)
  );
  const atk = Math.round(
    hero.baseAtk * Math.pow(1.11, lv - 1) * rarityMult * starMult * homeMult * (1 + eqAtk) * tierMult * (relics ? relicAtkMult(relics) : 1) * (1 + Math.min(50, passive?.atkPct ?? 0) / 100)
  );
  const income = Number(
    (
      hero.baseIncome *
      Math.pow(1.1, lv - 1) *
      rarityMult *
      starMult *
      homeMult *
      (1 + eqInc) *
      (1 + (passive?.incomePct ?? 0) / 100)
    ).toFixed(1)
  );
  // Crit: base + 0.5%/level (level bonus capped +10%) + equipment + relic + passives; total cap 60%.
  const crit = Math.min(0.6, hero.critChance + Math.min(0.1, (lv - 1) * 0.005) + eqCrit + (relics ? relicCritBonus(relics) : 0) + (passive?.critPct ?? 0) / 100);
  const critDmg = (hero.role === 'assassin' ? 2.0 : 1.65) * (1 + (passive?.critDmgPct ?? 0) / 100);
  const aspd = Number((hero.attackSpeed * (1 + (passive?.aspdPct ?? 0) / 100)).toFixed(2));
  // Power (countries.md §2.3): Power_goc from base stats, then ×1.12^(Lv-1) × CTF.
  const healPerSec = hero.role === 'support' ? (0.35 * hero.baseHp) / 12 : 0;
  const powerGoc = (hero.baseHp * 0.5 + hero.baseAtk * hero.attackSpeed * 10 + hero.baseIncome * 20 + hero.critChance * 100 * 3 + healPerSec * 4) * rarityMult;
  const power = Math.round(powerGoc * Math.pow(1.12, lv - 1) * tierMult * starMult);

  return {
    hp,
    atk,
    income,
    crit,
    critDmg,
    range: hero.range,
    aspd,
    moveSpeed: hero.moveSpeed,
    power,
    specialtyMatch,
    dmgTakenMult: 1 + Math.max(-60, Math.min(0, passive?.dmgTakenPct ?? 0)) / 100,
    healMult: 1 + (passive?.healPct ?? 0) / 100,
    skillDmgMult: 1 + (passive?.skillDmgPct ?? 0) / 100,
    // Per-character mana (skill sheet): cap 30 = legacy pace; lower caps cast
    // sooner, tank caps (45-52) charge slower. Passive mana% still stacks.
    manaGainMult: (30 / Math.max(8, hero.manaCap ?? 30)) * (1 + (passive?.manaPct ?? 0) / 100),
  };
}

export function roomEffectiveCycleSec(
  def: RoomDef,
  roomState: RoomState,
  assignedStaff: OwnedHero[],
  relics: Record<RelicId, number>,
  speedBoostActive: boolean,
  vipLevel: number
): number {
    const speedFactor0 = roomState.level >= 25 ? 2 : 1; // milestone 25: cycle speed ×2
    let speedFactor = speedFactor0;

  // Producer staff accelerate room cycle timers
  for (const s of assignedStaff) {
    const hero = HERO_BY_ID[s.heroId];
    if (!hero) continue;
    if (hero.roomRole === 'producer') {
      speedFactor *= 1.18 + Math.min(0.22, (s.level - 1) * 0.012);
    } else {
      speedFactor *= 1.05;
    }
  }
  if (speedBoostActive) speedFactor *= 2.0;

      return Math.max(0.7, Number(((def.baseCycleSec * 1.5) / speedFactor).toFixed(2)));
}

export function vipIncomeMult(vipLevel: number): number {
  // monetization §3.9: VIP2 +4%, VIP4 +8%, VIP6 +12%, VIP8 +16%, VIP10 +20%
  if (vipLevel >= 10) return 1.2;
  if (vipLevel >= 8) return 1.16;
  if (vipLevel >= 6) return 1.12;
  if (vipLevel >= 4) return 1.08;
  if (vipLevel >= 2) return 1.04;
  return 1;
}

export function vipDailyGems(vipLevel: number): number {
  if (vipLevel >= 8) return 20;
  if (vipLevel >= 3) return 10;
  if (vipLevel >= 1) return 5;
  return 0;
}

export function vipWaveWaitMult(vipLevel: number): number {
  if (vipLevel >= 7) return 0.9;
  if (vipLevel >= 4) return 0.95;
  return 1;
}

export function roomCyclePayout(
  def: RoomDef,
  roomState: RoomState,
  assignedStaff: OwnedHero[],
  state: Pick<
    GameState,
    | 'relics'
    | 'vipLevel'
    | 'monthlyCardExpiresAt'
    | 'motivationBoostUntil'
    | 'activeCountry'
  >,
  passiveIncomeMult = 1 // hero passives + synergy + pets (capped by caller)
): number {
  if (!roomState.unlocked) return 0;
  if (def.id === 'gate') return 0;

  const lvScale = Math.pow(1.11, roomState.level - 1);
  const rankMult = roomPrestigeMultiplier(roomState.level);

  let staffIncomeBoost = 1;
  let flatStaffContribution = 0;
  for (const s of assignedStaff) {
    const hero = HERO_BY_ID[s.heroId];
    if (!hero) continue;
    const stats = getHeroCombatStats(hero, s);
    flatStaffContribution += stats.income * def.baseCycleSec * 0.65;
    const roleBonus = hero.roomRole === 'producer' ? 0.35 : 0.15;
    const specBonus = s.assignedRoomId === hero.specialtyRoom ? 0.25 : 0;
    staffIncomeBoost += roleBonus + specBonus + (s.level - 1) * 0.03;
  }
  staffIncomeBoost = Math.min(3.8, staffIncomeBoost);

  const charterMult = relicIncomeMult(state.relics);
  const vipMult = vipIncomeMult(state.vipLevel);
  const monthlyMult = state.monthlyCardExpiresAt > Date.now() ? 1.2 : 1;
  const wheelMult = state.motivationBoostUntil > Date.now() ? 2.0 : 1;
  const countryMult = COUNTRY_BY_ID[state.activeCountry]?.incomeMultiplier ?? 1;

  const total =
    (def.basePayout * lvScale + flatStaffContribution) *
    rankMult *
    staffIncomeBoost *
    charterMult *
    vipMult *
    monthlyMult *
    wheelMult *
    passiveIncomeMult *
    countryMult * 0.375; // tuned 3 Dec: money generation halved (was 0.75)

  return Math.max(1, Math.round(total));
}

export function bossIncomePerSec(countryId: CountryId): number {
  return COUNTRY_BY_ID[countryId]?.incomeMultiplier ?? 1; // boss baseline $1/s × CTF
}

export function roomEffectiveIncomePerSec(
  def: RoomDef,
  roomState: RoomState,
  state: GameState,
  passiveIncomeMult = 1
): number {
  if (!roomState.unlocked) return 0;
  const speedBoost = state.motivationSpeedUntil > Date.now();
  const staff = getAssignedStaffForRoom(def.id, state.ownedHeroes);
  const cyc = roomEffectiveCycleSec(def, roomState, staff, state.relics, speedBoost, state.vipLevel);
  const pay = roomCyclePayout(def, roomState, staff, state, passiveIncomeMult);
    const bossBase = def.id === 'security' ? bossIncomePerSec(state.activeCountry) : 0;
  const inherited = def.id === 'gate' ? 0 : state.branches[state.activeCountry]?.inheritedSpeedPerRoom ?? 0;
  return Number((pay / cyc + bossBase + inherited).toFixed(2));
}

export function getCompanyIncomePerSec(state: GameState, passiveIncomeMult = 1): number {
  const now = Date.now();
  const speedBoost = state.motivationSpeedUntil > now;
  const inherited = state.branches[state.activeCountry]?.inheritedSpeedPerRoom ?? 0;
  let sum = bossIncomePerSec(state.activeCountry); // Boss baseline $1/s × CTF
  for (const r of state.rooms) {
    if (!r.unlocked) continue;
    const def = ROOM_BY_ID[r.id];
    const staff = getAssignedStaffForRoom(r.id, state.ownedHeroes);
    const cyc = roomEffectiveCycleSec(def, r, staff, state.relics, speedBoost, state.vipLevel);
    const pay = roomCyclePayout(def, r, staff, state, passiveIncomeMult);
    sum += pay / cyc + (def.id === 'gate' ? 0 : inherited);
  }
  return Number(sum.toFixed(1));
}

export function getCompanyCombatPower(state: GameState): number {
  const squad = Object.values(state.ownedHeroes)
    .map((o) => {
      const h = HERO_BY_ID[o.heroId];
      return h ? getHeroCombatStats(h, o, state.relics).power : 0;
    })
    .sort((a, b) => b - a)
    .slice(0, 8);
  return Math.max(120, squad.reduce((a, b) => a + b, 0));
}

export function getTeamPower(heroIds: string[], state: GameState): number {
  return heroIds.reduce((sum, id) => {
    const h = HERO_BY_ID[id];
    const o = state.ownedHeroes[id];
    return sum + (h && o ? getHeroCombatStats(h, o, state.relics).power : 0);
  }, 0);
}

// Equipped-pet bonuses (active branch): income cap +30%, ATK cap +30%.
export function getPetBonuses(state: GameState): { incomePct: number; atkPct: number } {
  const equipped = state.branches[state.activeCountry]?.equippedPets ?? [];
  let incomePct = 0;
  let atkPct = 0;
  for (const petId of equipped) {
    const pet = (PET_BY_ID as Record<string, { incomeBonusPct: number; atkBonusPct: number }>)[petId];
    if (!pet) continue;
    incomePct += pet.incomeBonusPct;
    atkPct += pet.atkBonusPct;
  }
  return { incomePct: Math.min(30, incomePct), atkPct: Math.min(30, atkPct) };
}

export function computeOfflineEarnings(
  incomePerSec: number,
  elapsedSeconds: number,
  state: Pick<GameState, 'monthlyCardExpiresAt' | 'relics' | 'vipLevel'>,
  passiveOfflinePct = 0
): { earned: number; cappedSeconds: number; rate: number } {
  const hasMonthly = state.monthlyCardExpiresAt > Date.now();
  // Caps: base 12h; VIP6 16h; VIP9 24h; Monthly Card 24h (Chu chốt 24h).
  const maxHours = hasMonthly || state.vipLevel >= 9 ? 24 : state.vipLevel >= 6 ? 16 : 12;
  const rate = Math.min(1.0, (hasMonthly ? 0.75 : 0.5) + relicOfflineRateBonus(state.relics) + passiveOfflinePct / 100);
  const cappedSeconds = Math.min(elapsedSeconds, maxHours * 3600);
  const earned = Math.floor(incomePerSec * cappedSeconds * rate);
  return { earned, cappedSeconds, rate };
}

export const ROLE_UPGRADE_FACTOR: Record<string, number> = {
  tank: 1.0,
  brawler: 1.0,
  marksman: 1.1,
  support: 1.15,
  mage: 1.25,
  assassin: 1.3,
};

export function heroUpgradeCost(hero: HeroDef, heroLevel: number): number {
  return Math.round(40 * Math.pow(1.42, heroLevel - 1) * (ROLE_UPGRADE_FACTOR[hero.role] ?? 1) * countryCostMultiplierFor(hero.country));
}

export const RARITY_PRICE_FACTOR: Record<Rarity, number> = {
  common: 0.6,
  rare: 1,
  epic: 1.5,
  legendary: 2.5,
  heroic: 4,
};

export function heroRecruitCost(hero: HeroDef, ownedInCompany = 0): number {
  return Math.round(hero.baseCost * RARITY_PRICE_FACTOR[hero.rarity] * countryCostMultiplierFor(hero.country) * Math.pow(1.16, ownedInCompany));
}

export function trapUpgradeCost(def: RoomDef, trapLevel: number, discountRatio = 0, countryId: CountryId = 'global'): number {
return Math.max(25, Math.round(def.upgradeBaseCost * 2.4 * Math.pow(1.18, trapLevel - 1) * countryCostMultiplierFor(countryId) * (1 - discountRatio)));
}


export function trapDamage(def: RoomDef, trapLevel: number): number {
  // Traps removed 2026-12-06: no room defines a trap anymore, so 0.
  if (!def.trap) return 0;
  return Math.round(def.trap.baseDamage * Math.pow(1.24, trapLevel - 1));
}

export function computeRestructureReward(rooms: RoomState[]): {
  totalLevels: number;
  insuranceEarned: number;
  } {
    const totalLevels = rooms.reduce((acc, r) => acc + (r.unlocked ? r.level : 0), 0);
    const insuranceEarned =
totalLevels < 120 ? 0 : Math.floor(Math.pow(totalLevels / 25, 1.38) * 3);
    return { totalLevels, insuranceEarned };
    }
    export function relicUpgradeCost(def: RelicDef, currentLevel: number): number {
    return Math.round(def.baseCost * Math.pow(1.55, currentLevel));
    }


export function xpRequiredForLevel(level: number): number {
    return Math.round(100 * Math.pow(1.38, level - 1));

}

export function getEnemyStats(
  baseHp: number,
  baseAtk: number,
  enemyLevel: number,
  country: CountryId,
  isElite?: boolean,
  isBoss?: boolean
): { hp: number; atk: number } {
  // Single country factor ×1.5^n (Chu chốt); level growth 1.075 HP / 1.125 ATK
  // (ATK growth tuned so an on-level stage-30 team wins in ~2-3 min, roster sim 4/12)
  // (roster-24 rebalance: keeps a stage-30 battle near ~3 minutes with an
  // on-level team instead of scaling the HP pool 74x by stage 30).
  const countryMult = COUNTRY_BY_ID[country]?.enemyMultiplier ?? 1;
  const el = Math.max(1, enemyLevel);
  const eliteHp = isElite ? 3 : 1;
  const eliteAtk = isElite ? 1.5 : 1;
  const bossHp = isBoss ? 4.2 : 1;
  const bossAtk = isBoss ? 1.7 : 1;
  const hp = Math.round(baseHp * Math.pow(1.075, el - 1) * countryMult * eliteHp * bossHp);
  const atk = Math.round(baseAtk * Math.pow(1.125, el - 1) * countryMult * eliteAtk * bossAtk);
  return { hp, atk };
}

export function getEnemyGold(
  baseGold: number,
  enemyLevel: number,
  country: CountryId,
  isElite?: boolean,
  isBoss?: boolean
): number {
  const countryMult = COUNTRY_BY_ID[country]?.incomeMultiplier ?? 1;
  const gold = baseGold * Math.pow(1.15, Math.max(0, enemyLevel - 1)) * countryMult * (isElite ? 5 : 1) * (isBoss ? 3 : 1);
  return Math.max(1, Math.round(gold));
}

// Stage XP (balance.md §4.1): base from kills + enemy HP pool, scaled by difficulty.
// The 5%-of-level floor is applied by the caller on victory.
export function stageXpReward(kills: number, totalEnemyHp: number, difficulty: 'normal' | 'hard' | 'elite' | 'boss'): number {
  const diffFactor = difficulty === 'boss' ? 2.3 : difficulty === 'elite' ? 1.7 : difficulty === 'hard' ? 1.3 : 1.0;
  return Math.max(1, Math.round((10 + kills * 1.5 + totalEnemyHp / 60) * diffFactor));
}

export function stageWinBonusGold(playerLevel: number, country: CountryId, isElite: boolean, isBoss: boolean): number {
  const countryMult = COUNTRY_BY_ID[country]?.incomeMultiplier ?? 1;
  return Math.round(30 * Math.pow(1.18, Math.max(0, playerLevel - 1)) * countryMult * (isBoss ? 3 : isElite ? 1.8 : 1));
}

// Arena (SERVER-PVP): cups +30/−20; winner steals 10% of loser's accumulating cash.
export const ARENA_CUP_WIN = 30;
export const ARENA_CUP_LOSS = 20;
export const ARENA_STEAL_PCT = 0.1;

// Idle audit cadence: first wave at 60s, then every 150s (balance.md §3.5).
export const AUDIT_FIRST_DELAY_SEC = 60;
export const AUDIT_INTERVAL_SEC = 150;

export type { ArenaRankDef } from '../types/game';

/** Arena rank ladder: 11 office titles (Chu, 3/12) replacing Bronze→Legend. */
export const ARENA_RANKS: ArenaRankDef[] = [
  { id: 'janitor', index: 1, cupsRequired: 0, nameEn: 'Janitor', nameVi: 'Lao Công', material: 'brick', icon: '🧹' },
  { id: 'intern', index: 2, cupsRequired: 1, nameEn: 'Intern', nameVi: 'Thực Tập Sinh', material: 'bronze', icon: '🪪' },
  { id: 'junior', index: 3, cupsRequired: 150, nameEn: 'Junior Staff', nameVi: 'Nhân Viên Mới', material: 'bronze', icon: '📎' },
  { id: 'staff', index: 4, cupsRequired: 350, nameEn: 'Staff', nameVi: 'Nhân Viên Chính Thức', material: 'silver', icon: '🖊️' },
  { id: 'team-leader', index: 5, cupsRequired: 600, nameEn: 'Team Leader', nameVi: 'Tổ Trưởng', material: 'silver', icon: '📋' },
  { id: 'dept-manager', index: 6, cupsRequired: 1000, nameEn: 'Department Manager', nameVi: 'Trưởng Phòng', material: 'gold', icon: '🗂️' },
  { id: 'deputy-director', index: 7, cupsRequired: 1500, nameEn: 'Deputy Director', nameVi: 'Phó Giám Đốc', material: 'gold', icon: '💼' },
  { id: 'director', index: 8, cupsRequired: 2200, nameEn: 'Director', nameVi: 'Giám Đốc', material: 'platinum', icon: '🏢' },
  { id: 'ceo', index: 9, cupsRequired: 3200, nameEn: 'CEO', nameVi: 'Tổng Giám Đốc', material: 'diamond', icon: '👔' },
  { id: 'chairman', index: 10, cupsRequired: 4600, nameEn: 'Chairman', nameVi: 'Chủ Tịch', material: 'royal', icon: '👑' },
  { id: 'overlord', index: 11, cupsRequired: 6500, nameEn: 'TRÙM', nameVi: 'TRÙM', material: 'legendary', icon: '🔥' },
];

export function getArenaRank(cups: number): ArenaRankDef {
  let current = ARENA_RANKS[0];
  for (const rank of ARENA_RANKS) {
    if (cups >= rank.cupsRequired) current = rank;
  }
  return current;
}

/** Art slot for final rank shield icons: /rank-icons/rank-01.png … rank-11.png. */
export function rankIconPath(index: number): string {
  return `/rank-icons/rank-${String(index).padStart(2, '0')}.png`;
}

const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'AA', 'BB', 'CC', 'DD', 'EE', 'FF', 'GG', 'HH', 'XX'];

export function formatMoney(val: number): string {
  if (!Number.isFinite(val) || val < 0) return '$0';
  if (val < 1000) return `$${Math.floor(val)}`;
  const tier = Math.min(SUFFIXES.length - 1, Math.floor(Math.log10(val) / 3));
  const scaled = val / Math.pow(10, tier * 3);
  const decimals = tier === 1 && scaled >= 100 ? 1 : 2;
  return `$${scaled.toFixed(decimals)} ${SUFFIXES[tier]}`;
}

export function formatExactMoney(val: number, lang: Language = 'en'): string {
  const locale =
    lang === 'vi'
      ? 'vi-VN'
      : lang === 'ja'
      ? 'ja-JP'
      : lang === 'ko'
      ? 'ko-KR'
      : lang === 'zh'
      ? 'zh-CN'
      : lang === 'de'
      ? 'de-DE'
      : lang === 'fr'
      ? 'fr-FR'
      : lang === 'es'
      ? 'es-ES'
      : lang === 'pt'
      ? 'pt-BR'
      : 'en-US';
  return `$${Math.floor(val).toLocaleString(locale)}`;
}

export function formatCycleTimer(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem}s`;
}

export function createDefaultRooms(): RoomState[] {
  return ROOMS.map((r) => ({
    id: r.id,
    // Owner order 07/12/2026: ALL 10 rooms open from the start — every fresh
    // company, new branch and reset uses this factory, so unlocking lives
    // here at the data layer (not in any test switch).
    unlocked: true,
    level: 1,
    cycleProgressSec: 0,
    trapLevel: 1,
    storedCash: 0,
    moneyBarAccrued: 0,
    vaultMult: 1,
  }));
}
;export function countryCostMultiplierFor(countryId: CountryId): number { return (COUNTRY_BY_ID[countryId] as any)?.costMultiplier ?? 1; } export function roomUnlockCost(def: RoomDef, state: GameState): number { return Math.round(def.unlockCost * countryCostMultiplierFor(state.activeCountry)); }
// Branch opening price: round(50,000 × CTF of the CURRENT company) = 50,000 × 1.5^(order-1).
export function branchOpenCost(countryId: CountryId): number { const order = getCountryOrder(countryId); return order <= 0 ? 0 : Math.round(50000 * countryFactor(order - 1)); }
export const ADVENTURE_UNLOCK_STAGE = 30; export interface CountryUnlockProgress { previousCountryId: CountryId | null; requiredStage: number; clearedStage: number; canUnlock: boolean; } export function getPreviousCountryId(countryId: CountryId): CountryId | null { const order = getCountryOrder(countryId); const prev = Object.values(COUNTRY_BY_ID).find((c) => c.order === order - 1); return prev ? prev.id : null; } export function getCountryUnlockProgress(state: GameState, countryId: CountryId): CountryUnlockProgress { const previousCountryId = getPreviousCountryId(countryId); if (!previousCountryId) return { previousCountryId: null, requiredStage: ADVENTURE_UNLOCK_STAGE, clearedStage: ADVENTURE_UNLOCK_STAGE, canUnlock: true }; const clearedStage = Math.min(ADVENTURE_UNLOCK_STAGE, state.branches[previousCountryId]?.highestStageCleared ?? 0); const alreadyUnlocked = !!state.branches[countryId]?.unlocked; return { previousCountryId, requiredStage: ADVENTURE_UNLOCK_STAGE, clearedStage, canUnlock: alreadyUnlocked || clearedStage >= ADVENTURE_UNLOCK_STAGE }; } export function isCountryGateOpen(state: GameState, countryId: CountryId): boolean { return getCountryUnlockProgress(state, countryId).canUnlock; }
export function getCountryUnlockProgressForBranches(branches: GameState['branches'], countryId: CountryId): CountryUnlockProgress { return getCountryUnlockProgress({ branches } as GameState, countryId); }
// Hard gate for OPENING a new branch: previous country must be cleared 30/30.
// Unlike canUnlock, this ignores alreadyUnlocked — it answers "may a NEW branch open now".
export function canOpenNewBranch(branches: GameState['branches'], countryId: CountryId): boolean { const prev = getPreviousCountryId(countryId); if (!prev) return true; return (branches[prev]?.highestStageCleared ?? 0) >= ADVENTURE_UNLOCK_STAGE; }
// Legacy-save repair: a branch marked unlocked before its gate was earned AND never
// actually played (zero progress) gets re-locked. Branches with real progress are kept.
export function shouldRelockBranch(branches: GameState['branches'], countryId: CountryId): boolean { const b = branches[countryId]; if (!b?.unlocked || b.sold) return false; if (canOpenNewBranch(branches, countryId)) return false; const zeroProgress = (b.highestStageCleared ?? 0) === 0 && (b.cash ?? 0) === 0 && (b.branchLevel ?? 1) <= 1 && (b.prestigeEarned ?? 0) === 0 && (b.rooms ?? []).every((r) => (r.level ?? 1) <= 1); return zeroProgress; }
export function getCountryOrder(countryId: CountryId): number { return COUNTRY_BY_ID[countryId]?.order ?? 0; }

// ---- Shard economy (packs, unlock, level-up, star-up) ----
export const SHARD_PER_CARD: Record<Rarity, number> = { common: 2, rare: 5, epic: 10, legendary: 25, heroic: 50 };
export const UNLOCK_SHARDS: Record<Rarity, number> = { common: 5, rare: 10, epic: 20, legendary: 50, heroic: 100 };
export const UNLOCK_CASH: Record<Rarity, number> = { common: 100, rare: 500, epic: 2000, legendary: 10000, heroic: 50000 };
export const UNLOCK_GEMS: Record<Rarity, number> = { common: 5, rare: 20, epic: 60, legendary: 200, heroic: 500 };
export const LEVEL_SHARD_FACTOR: Record<Rarity, number> = { common: 1, rare: 1, epic: 2, legendary: 4, heroic: 8 };

// ---- Chests (owner design 07/12/2026) ----
// Final-card odds per chest tier. The chest reveal is a flip sequence:
// the LAST card is rolled from this table; every earlier card is a lower
// rarity, dealt in ascending order. Chests have NO pity of their own
// (the old "Legendary by pull 50" line was display text only — pack pity
// above is a separate system and is untouched).
export const CHEST_RARITY_LADDER: Rarity[] = ['common', 'rare', 'epic', 'legendary', 'heroic'];
export const CHEST_ODDS: Record<AuditChestTier, { rarity: Rarity; pct: number }[]> = {
  wooden: [
    { rarity: 'common', pct: 90 },
    { rarity: 'rare', pct: 10 },
  ],
  metallic: [
    { rarity: 'rare', pct: 70 },
    { rarity: 'epic', pct: 30 },
  ],
  golden: [
    { rarity: 'epic', pct: 60 },
    { rarity: 'legendary', pct: 40 },
  ],
  super: [
    { rarity: 'heroic', pct: 3 },
    { rarity: 'legendary', pct: 60 },
    { rarity: 'epic', pct: 37 },
  ],
};
export const CHEST_CARD_COUNT: Record<AuditChestTier, number> = {
  wooden: 8,
  metallic: 12,
  golden: 16,
  super: 20,
};

export function rollChestRarity(tier: AuditChestTier): Rarity {
  const table = CHEST_ODDS[tier];
  const total = table.reduce((s, e) => s + e.pct, 0);
  let roll = Math.random() * total;
  for (const e of table) {
    roll -= e.pct;
    if (roll < 0) return e.rarity;
  }
  return table[table.length - 1].rarity;
}

// Build the flip sequence for one chest opening: N-1 filler cards drawn
// uniformly from the rarities BELOW the rolled final rarity (all 'common'
// when the final itself is Common), sorted ascending, then the final card.
export function buildChestSequence(tier: AuditChestTier): Rarity[] {
  const count = CHEST_CARD_COUNT[tier];
  const finalRarity = rollChestRarity(tier);
  const finalIdx = CHEST_RARITY_LADDER.indexOf(finalRarity);
  const lower = CHEST_RARITY_LADDER.slice(0, Math.max(finalIdx, 1));
  const fillers: Rarity[] = [];
  for (let i = 0; i < count - 1; i++) {
    fillers.push(lower[Math.floor(Math.random() * lower.length)]);
  }
  fillers.sort((a, b) => CHEST_RARITY_LADDER.indexOf(a) - CHEST_RARITY_LADDER.indexOf(b));
  return [...fillers, finalRarity];
}
export const STAR_SHARDS: number[] = [10, 20, 40, 80];
export const STAR_CASH_MULT: number[] = [5, 10, 20, 40];
export const EVENT_PACK_GEMS = 400;
export const EVENT_PACK_CARDS = 5;
export const STANDARD_PACK_GEMS = 100;
export const STANDARD_PACK_CARDS = 5;
export const STANDARD_X10_GEMS = 900;
export const PREMIUM_PACK_GEMS = 300;
export const PREMIUM_PACK_CARDS = 5;
export const COUNTRY_PACK_GEMS = 250;
export const COUNTRY_PACK_CARDS = 5;
export const FREE_DAILY_CARDS = 3;
export const EVENT_SEASON_MS = 30 * 24 * 60 * 60 * 1000;
export const EVENT_MILESTONES: number[] = [20, 50, 100];

export function heroUnlockCash(rarity: Rarity, countryId: CountryId): number {
  return Math.round(UNLOCK_CASH[rarity] * countryCostMultiplierFor(countryId));
  }

// Rare (R) heroes sit OUTSIDE the shard economy (Bo chot 06/12/2026): they are
// unlocked and upgraded with in-game money only, so every shard requirement
// for them is 0. UNLOCK_SHARDS itself is NOT changed by this rule — campaign
// stages still grant that many shards of a hero as a reward.
export function heroUnlockShardsNeeded(rarity: Rarity): number {
  return rarity === 'rare' ? 0 : UNLOCK_SHARDS[rarity];
}

  export function heroLevelUpShards(level: number, rarity: Rarity): number {
    return rarity === 'rare' ? 0 : Math.ceil(level * LEVEL_SHARD_FACTOR[rarity]);
    }

    export function heroStarUpShards(stars: number, rarity?: Rarity): number {
      return rarity === 'rare' ? 0 : (STAR_SHARDS[stars - 1] ?? 0);
      }

      export function heroStarUpCash(rarity: Rarity, stars: number, countryId: CountryId): number {
        return Math.round(UNLOCK_CASH[rarity] * (STAR_CASH_MULT[stars - 1] ?? 0) * countryCostMultiplierFor(countryId));
        }

        export function gemsForCash(cash: number, countryId: CountryId): number {
          return Math.ceil(cash / (50 * countryCostMultiplierFor(countryId)));
          }

          // Pack pity — single source of truth. The shop UI imports these
        // constants for its counters; never retype 50/80 in components.
        export const PITY_LEGENDARY_HARD = 50; // Legendary guaranteed on this card
        export const PITY_LEGENDARY_SOFT_START = 40; // +3%/card from this card
        export const PITY_LEGENDARY_SOFT_STEP = 0.03;
        export const PITY_EVENT_HARD = 80; // limited Heroic guaranteed on this card
        export const PITY_EVENT_SOFT_START = 60; // +2%/card from this card
        export const PITY_EVENT_SOFT_STEP = 0.02;

        // Regular pack: weights Rare 70 / Epic 22 / Legendary 7 (normalized).
          // Soft pity +3%/card from card 40; Legendary guaranteed on card 50.
          // The regular pity counter is shared by Standard, Premium, Country and
          // Free Daily packs (monetization §2.1). Heroic never appears here.
          export function rollRegularRarity(pity: number): { rarity: Rarity; pity: number } {
            const cardNo = pity + 1;
              if (cardNo >= PITY_LEGENDARY_HARD) return { rarity: 'legendary', pity: 0 };
                let pLeg = 7 / 99;
                  if (cardNo >= PITY_LEGENDARY_SOFT_START) pLeg += PITY_LEGENDARY_SOFT_STEP * (cardNo - (PITY_LEGENDARY_SOFT_START - 1));
                    const roll = Math.random();
                      if (roll < pLeg) return { rarity: 'legendary', pity: 0 };
                        const rest = (roll - pLeg) / (1 - pLeg);
                          return { rarity: rest < 22 / 92 ? 'epic' : 'rare', pity: pity + 1 };
                          }

          // Premium Pack: slot 1 guaranteed Epic 60 / Legendary 40; other slots
          // Rare 50 / Epic 32 / Legendary 18. No Heroic (Chu chốt 2/12).
          export function rollPremiumRarity(pity: number, guaranteedSlot: boolean): { rarity: Rarity; pity: number } {
            const cardNo = pity + 1;
            if (cardNo >= PITY_LEGENDARY_HARD) return { rarity: 'legendary', pity: 0 };
            const roll = Math.random();
            if (guaranteedSlot) {
              return roll < 0.4 ? { rarity: 'legendary', pity: 0 } : { rarity: 'epic', pity: pity + 1 };
            }
            let pLeg = 0.18;
            if (cardNo >= PITY_LEGENDARY_SOFT_START) pLeg += PITY_LEGENDARY_SOFT_STEP * (cardNo - (PITY_LEGENDARY_SOFT_START - 1));
            if (roll < pLeg) return { rarity: 'legendary', pity: 0 };
            const rest = (roll - pLeg) / (1 - pLeg);
            return { rarity: rest < 32 / 82 ? 'epic' : 'rare', pity: pity + 1 };
          }

          // Country Pack: Rare 55 / Epic 32 / Legendary 13, pool = that country only,
          // with a guaranteed Epic-or-better card enforced by the caller.
          export function rollCountryRarity(pity: number): { rarity: Rarity; pity: number } {
            const cardNo = pity + 1;
            if (cardNo >= PITY_LEGENDARY_HARD) return { rarity: 'legendary', pity: 0 };
            let pLeg = 0.13;
            if (cardNo >= PITY_LEGENDARY_SOFT_START) pLeg += PITY_LEGENDARY_SOFT_STEP * (cardNo - (PITY_LEGENDARY_SOFT_START - 1));
            const roll = Math.random();
            if (roll < pLeg) return { rarity: 'legendary', pity: 0 };
            const rest = (roll - pLeg) / (1 - pLeg);
            return { rarity: rest < 32 / 87 ? 'epic' : 'rare', pity: pity + 1 };
          }

          // Free Daily Pack: Rare 85 / Epic 13 / Legendary 2 (Heroic removed per Chu chốt).
          export function rollFreeDailyRarity(pity: number): { rarity: Rarity; pity: number } {
            const cardNo = pity + 1;
            if (cardNo >= PITY_LEGENDARY_HARD) return { rarity: 'legendary', pity: 0 };
            let pLeg = 0.02;
            if (cardNo >= PITY_LEGENDARY_SOFT_START) pLeg += PITY_LEGENDARY_SOFT_STEP * (cardNo - (PITY_LEGENDARY_SOFT_START - 1));
            const roll = Math.random();
            if (roll < pLeg) return { rarity: 'legendary', pity: 0 };
            const rest = (roll - pLeg) / (1 - pLeg);
            return { rarity: rest < 13 / 98 ? 'epic' : 'rare', pity: pity + 1 };
          }

                          // Event Pack: Rare 40 / Epic 35 / Legendary 20 / Heroic 5.
                          // Soft pity +2%/card from card 60; Heroic guaranteed on card 80.
                          // A Heroic card is the season's limited Heroic with 50% chance.
                          export function rollEventRarity(pity: number): { rarity: Rarity; pity: number } {
                            const cardNo = pity + 1;
                              if (cardNo >= PITY_EVENT_HARD) return { rarity: 'heroic', pity: 0 };
                                let pHero = 0.05;
                                  if (cardNo >= PITY_EVENT_SOFT_START) pHero += PITY_EVENT_SOFT_STEP * (cardNo - (PITY_EVENT_SOFT_START - 1));
                                    const roll = Math.random();
                                      if (roll < pHero) return { rarity: 'heroic', pity: 0 };
                                        const rest = (roll - pHero) / (1 - pHero);
                                          if (rest < 20 / 95) return { rarity: 'legendary', pity: pity + 1 };
                                            if (rest < 55 / 95) return { rarity: 'epic', pity: pity + 1 };
                                              return { rarity: 'rare', pity: pity + 1 };
                                              }

                                              // Season 1 limited Heroic is the Shadow Executive (aegis_director,
                                              // the global heroic assassin of the Director room); later seasons
                                              // rotate through the remaining heroic roster.
                                              export const SHADOW_EXECUTIVE_ID = 'aegis_director';
                                              export function getLimitedHeroicId(seasonIndex: number): string {
                                                const heroics = HEROES.filter((h) => h.rarity === 'heroic');
                                                  if (heroics.length === 0) return '';
                                                    const idx = Math.abs(seasonIndex);
                                                    if (idx === 0) return HERO_BY_ID[SHADOW_EXECUTIVE_ID] ? SHADOW_EXECUTIVE_ID : heroics[0].id;
                                                    const rest = heroics.filter((h) => h.id !== SHADOW_EXECUTIVE_ID);
                                                    return (rest.length > 0 ? rest[(idx - 1) % rest.length] : heroics[0]).id;
                                                    }
                                                    
// ---- Companies: Sell/Keep, Prestige, speed-split, Insurance ----
// Owner spec (2-3 Dec 2026):
//  Prestige = round(scale × 0.5 × 2.2^(chapter−1) × repeatFactor)
//  Insurance = round(scale × 5 × 2.2^(chapter−1) × repeatFactor)
//  scale = total room levels (cap 50/room) + total staff levels (cap 20)
//  repeat decay ×1.0/×0.5/×0.25/×0.1; per-chapter Prestige cap = 3× max-scale sale
//  speed-split: V = sold $/s ÷ opened rooms × repeat-decay, split equally
//  among remaining companies, added to every room.
export const MAX_SCALE = 880; // 8 rooms × 50 + 24 staff (3/room) × 20
export const REPEAT_DECAY = [1.0, 0.5, 0.25, 0.1];

export function chapterOf(countryId: CountryId): number {
  return getCountryOrder(countryId) + 1; // Global = chapter 1
}

export function repeatFactor(sellCount: number): number {
  return REPEAT_DECAY[Math.min(sellCount, REPEAT_DECAY.length - 1)];
}

export function companyScale(rooms: RoomState[], ownedHeroes: Record<string, OwnedHero>): number {
  let scale = 0;
  for (const r of rooms) {
    if (!r.unlocked || r.id === 'gate') continue;
    scale += Math.min(50, r.level);
    for (const person of getAssignedStaffForRoom(r.id, ownedHeroes)) {
      scale += Math.min(20, person.level);
    }
  }
  return scale;
}

export function prestigeForSale(scale: number, chapter: number, sellCount: number): number {
  return Math.round(scale * 0.5 * Math.pow(2.2, chapter - 1) * repeatFactor(sellCount));
}

export function prestigeChapterCap(chapter: number): number {
  return 3 * Math.round(MAX_SCALE * 0.5 * Math.pow(2.2, chapter - 1));
}

export function insuranceForSale(scale: number, chapter: number, sellCount: number): number {
  return Math.round(scale * 5 * Math.pow(2.2, chapter - 1) * repeatFactor(sellCount));
}

export function openedRoomCount(rooms: RoomState[]): number {
  return rooms.filter((r) => r.unlocked && r.id !== 'gate').length;
}

// Income $/s of an arbitrary company (used for passive accrual + sale math).
// Uses that branch's own hero levels (per-company progression).
export function getBranchIncomePerSec(state: GameState, branch: { country: CountryId; rooms: RoomState[]; inheritedSpeedPerRoom: number; heroLevels?: Record<string, number> }, passiveIncomeMult = 1): number {
  const speedBoost = state.motivationSpeedUntil > Date.now();
  const branchState = { ...state, activeCountry: branch.country } as GameState;
  const effectiveOwned: Record<string, OwnedHero> = {};
  for (const [id, o] of Object.entries(state.ownedHeroes)) {
    effectiveOwned[id] = { ...o, level: branch.heroLevels?.[id] ?? o.level };
  }
  let sum = bossIncomePerSec(branch.country);
  for (const r of branch.rooms) {
    if (!r.unlocked) continue;
    const def = ROOM_BY_ID[r.id];
    if (!def) continue;
    const staff = getAssignedStaffForRoom(r.id, effectiveOwned);
    const cyc = roomEffectiveCycleSec(def, r, staff, state.relics, speedBoost, state.vipLevel);
    const pay = roomCyclePayout(def, r, staff, branchState, passiveIncomeMult);
    sum += pay / cyc + (def.id === 'gate' ? 0 : branch.inheritedSpeedPerRoom ?? 0);
  }
  return Number(sum.toFixed(1));
}

export interface SalePreview {
  scale: number;
  prestige: number; // after chapter-cap clamp
  prestigeRaw: number;
  insurance: number;
  speedPerRoomEach: number; // $/s added to every room of each remaining company
  remainingCount: number;
  sellable: boolean;
}

export function previewSale(state: GameState, countryId: CountryId): SalePreview {
  const branch = state.branches[countryId];
  const rooms = countryId === state.activeCountry ? state.rooms : branch?.rooms ?? [];
  const scale = companyScale(rooms, state.ownedHeroes);
  const chapter = chapterOf(countryId);
  const sellCount = branch?.sellCount ?? 0;
  const prestigeRaw = prestigeForSale(scale, chapter, sellCount);
  const capLeft = Math.max(0, prestigeChapterCap(chapter) - (branch?.prestigeEarned ?? 0));
  const prestige = Math.min(prestigeRaw, capLeft);
  const insurance = insuranceForSale(scale, chapter, sellCount);
  const remaining = Object.values(state.branches).filter(
    (b) => b.unlocked && !b.sold && b.country !== countryId
  );
  const soldRate = getBranchIncomePerSec(state, {
    country: countryId,
    rooms,
    inheritedSpeedPerRoom: branch?.inheritedSpeedPerRoom ?? 0,
  });
  const opened = Math.max(1, openedRoomCount(rooms));
  const v = (soldRate / opened) * repeatFactor(sellCount);
  const speedPerRoomEach = remaining.length > 0 ? v / remaining.length : 0;
  return {
    scale,
    prestige,
    prestigeRaw,
    insurance,
    speedPerRoomEach: Number(speedPerRoomEach.toFixed(2)),
    remainingCount: remaining.length,
    sellable: Boolean(branch?.unlocked && !branch.sold && (branch.highestStageCleared ?? 0) >= 30),
  };
}

// ---- Prestige leaderboard (simulated bots in the web build) ----
export function mondayWeekKey(ts: number): string {
  const d = new Date(ts);
  const day = (d.getDay() + 6) % 7; // 0 = Monday
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d.toISOString().slice(0, 10);
}

function seededRand(seedStr: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h ^= h >>> 13;
    return ((h >>> 0) % 100000) / 100000;
  };
}

const BOT_NAMES = [
  'KenjiDev', 'MartaOps', 'PixelBoss', 'QuietQuinn', 'LedgerFox', 'NoodleNina',
  'CaptainCash', 'SofiaRuns', 'DeskDragon', 'TuanTrade', 'MomoWorks', 'IvyInc',
  'RaviBuilds', 'LenaLoops', 'OmarOffice', 'GretaGold', 'PiotrPro', 'AnaAudit',
  'FelixFloor', 'YukiYield', 'CarlosCorp', 'MinaMint', 'HugoHQ', 'ZaraZen',
  'BenBalance', 'ClaraCoin', 'DarioDesk', 'ElinEmpire', 'FaridFunds', 'GwenGrowth',
];

export interface LeaderboardEntry {
  name: string;
  prestige: number;
  isPlayer: boolean;
}

export function leaderboardBots(seedKey: string, allTime: boolean): LeaderboardEntry[] {
  const rand = seededRand(seedKey + (allTime ? ':all' : ':week'));
  const bots: LeaderboardEntry[] = [];
  const count = 120;
  for (let i = 0; i < count; i++) {
    const name = BOT_NAMES[i % BOT_NAMES.length] + (i >= BOT_NAMES.length ? `_${Math.floor(i / BOT_NAMES.length)}` : '');
    // Long-tail distribution: a few whales, many small scores.
    const u = rand();
    const base = allTime ? 26000 : 4200;
    const prestige = Math.max(1, Math.round(base * Math.pow(u, 3.2) * (0.55 + rand() * 0.9)));
    bots.push({ name, prestige, isPlayer: false });
  }
  return bots.sort((a, b) => b.prestige - a.prestige);
}

export function playerRank(playerPrestige: number, bots: LeaderboardEntry[]): number {
  return 1 + bots.filter((b) => b.prestige > playerPrestige).length;
}

export function weeklyRewardForRank(rank: number, weeklyPrestige: number): { gems: number; frame?: 'gold' | 'silver'; titleId?: string } {
  if (rank === 1) return { gems: 1000, frame: 'gold', titleId: 'weekly_tycoon' };
  if (rank <= 10) return { gems: 500, frame: 'silver' };
  if (rank <= 100) return { gems: 200 };
  if (rank <= 1000) return { gems: 50 };
  if (weeklyPrestige > 0) return { gems: 10 };
  return { gems: 0 };
}
