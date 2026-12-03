import {
  ArenaRank,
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
import { COUNTRY_BY_ID } from '../data/countries';
import { ROOMS, ROOM_BY_ID } from '../data/rooms';
import { CharStats, GROWTH, SHEET_ENEMIES, SHEET_STAFF, genericStats, statsAtLevel } from '../data/combatStats';
import { powerFromStats } from './combat';

export const RARITY_MULTIPLIER: Record<Rarity, number> = {
  rare: 1.0,
  epic: 1.25,
  legendary: 1.6,
  heroic: 2.2,
};

export const ROOM_MILESTONES = [30, 75, 135, 210, 300, 450, 640, 900];

export function roomPrestigeRank(level: number): RoomRank {
    if (level >= 450) return 'platinum';
  if (level >= 210) return 'gold';
  if (level >= 75) return 'silver';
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

export function roomStaffCap(def: RoomDef, level: number): number {
  return 1; // One person per room: the room's signature staff member.
}

export function getCostDiscountRatio(state: Pick<GameState, 'relics' | 'vipLevel'>): number {
  const vipDiscount = state.vipLevel >= 6 ? 0.1 : 0;
  return Math.min(0.6, vipDiscount);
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


export function roomBatchUpgradePlan(
  def: RoomDef,
  currentLevel: number,
  batch: UpgradeBatch,
  cash: number,
  discountRatio = 0, countryId: CountryId = 'global'
): { levelsBought: number; totalCost: number } {
  const limit = batch === 'MAX' ? 250 : batch;
  let levelsBought = 0;
  let totalCost = 0;
    let lv = currentLevel;

  for (let i = 0; i < limit; i++) {
    const stepCost = roomUpgradeCost(def, lv, discountRatio, countryId);
    if (batch === 'MAX') {
      if (totalCost + stepCost > cash) {
        if (levelsBought === 0) return { levelsBought: 0, totalCost: stepCost };
        break;
      }
    }
    totalCost += stepCost;
    levelsBought += 1;
    lv += 1;
    if (lv >= 50) break; // room level cap 50 (matches Prestige max-scale)
  }

  return { levelsBought, totalCost };
}

// One person per room: the room's signature staff member is its person.
// Legacy saves may hold several staff in one room: keep the signature hero
// (or the highest-level assigned hero) as the person and return the rest
// to the roster (unassigned) without deleting them.
export function pickRoomPerson(roomId: RoomId, assigned: OwnedHero[], ownedHeroes: Record<string, OwnedHero>): OwnedHero | null {
  const def = ROOM_BY_ID[roomId];
  const sig = def ? ownedHeroes[def.signatureHeroId] : undefined;
  if (sig && sig.assignedRoomId === roomId) return sig;
  if (assigned.length === 0) return null;
  return [...assigned].sort((a, b) => (b.level - a.level) || ((b.stars ?? 0) - (a.stars ?? 0)))[0];
}

export function getRoomPerson(roomId: RoomId, ownedHeroes: Record<string, OwnedHero>): OwnedHero | null {
  return pickRoomPerson(roomId, Object.values(ownedHeroes).filter((o) => o.assignedRoomId === roomId), ownedHeroes);
}

export function normalizeRoomStaff(ownedHeroes: Record<string, OwnedHero>): Record<string, OwnedHero> {
  const next: Record<string, OwnedHero> = { ...ownedHeroes };
  for (const def of ROOMS) {
        const assigned = Object.values(next).filter((o) => o.assignedRoomId === def.id);
        const person = pickRoomPerson(def.id, assigned, next);
    for (const o of assigned) {
      if (!person || o.heroId !== person.heroId) next[o.heroId] = { ...o, assignedRoomId: null };
    }
    if (person && next[person.heroId].assignedRoomId !== def.id) next[person.heroId] = { ...next[person.heroId], assignedRoomId: def.id };
  }
  return next;
}

export function getAssignedStaffForRoom(
  roomId: RoomId,
  ownedHeroes: Record<string, OwnedHero>
): OwnedHero[] {
  const assigned = Object.values(ownedHeroes).filter((o) => o.assignedRoomId === roomId); const person = pickRoomPerson(roomId, assigned, ownedHeroes); return person ? [person] : [];
}

export interface HeroCombatStats {
  hp: number;
  atk: number;
  matk: number;
  armor: number;
  mr: number;
  pen: number;
  mpen: number;
  manaCap: number;
  income: number;
  crit: number;
  range: number;
  aspd: number;
  moveSpeed: number;
  power: number;
  specialtyMatch: boolean;
  full: CharStats;
}

export function getHeroCombatStats(
  hero: HeroDef,
  owned?: Partial<OwnedHero>,
  relics?: Record<RelicId, number>
): HeroCombatStats {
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
  const focus = countryFocusMultipliers(hero.country);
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

  // Base stats: sheet characters use the owner's exact tables; other heroes
  // derive from role templates calibrated to the same scale. Per-level growth
  // follows the sheet (HP +9%, ATK/MATK +8%, Armor/MR +5%, Crit +0.5%/lv).
  const sheet = SHEET_STAFF[hero.id];
  const base: CharStats = sheet
    ? sheet.stats
    : genericStats(
        hero.role,
        hero.rarity,
        Math.max(0.6, Math.min(1.6, hero.baseHp / 150)),
        Math.max(0.6, Math.min(1.6, hero.baseAtk / 24))
      );
  const grown = statsAtLevel(base, lv);
  const combatMult = starMult * homeMult * tierMult;
  const full: CharStats = {
    ...grown,
    hp: Math.round(grown.hp * combatMult * (1 + eqHp) * focus.def * (relics ? relicHpMult(relics) : 1)),
    atk: Math.round(grown.atk * combatMult * (1 + eqAtk) * focus.atk * (relics ? relicAtkMult(relics) : 1)),
    matk: Math.round(grown.matk * combatMult * (1 + eqAtk) * focus.atk * (relics ? relicAtkMult(relics) : 1)),
    armor: Math.round(grown.armor * (0.85 + 0.15 * starMult) * focus.def),
    mr: Math.round(grown.mr * (0.85 + 0.15 * starMult) * focus.def),
    crit: Math.min(GROWTH.critCap, grown.crit + (stars - 1) * 0.02 + eqCrit + (relics ? relicCritBonus(relics) : 0)),
  };

  const income = Number(
    (
      hero.baseIncome *
      Math.pow(1.1, lv - 1) *
      rarityMult *
      starMult *
      homeMult *
      (1 + eqInc)
    ).toFixed(1)
  );
  const power = powerFromStats(full) + stars * 35;

  return {
    hp: full.hp,
    atk: full.atk,
    matk: full.matk,
    armor: full.armor,
    mr: full.mr,
    pen: full.pen,
    mpen: full.mpen,
    manaCap: full.manaCap,
    income,
    crit: full.crit,
    range: full.range,
    aspd: full.aspd,
    moveSpeed: full.moveSpeed,
    power,
    specialtyMatch,
    full,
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
    const speedHalvings = Math.floor(roomState.level / 40);
    let speedFactor = Math.pow(1.6, speedHalvings);

  // Producer staff & turbo clock relic accelerate room cycle timers
  for (const s of assignedStaff) {
    const hero = HERO_BY_ID[s.heroId];
    if (!hero) continue;
    if (hero.roomRole === 'producer') {
      speedFactor *= 1.18 + Math.min(0.22, (s.level - 1) * 0.012);
    } else {
      speedFactor *= 1.05;
    }
  }
  speedFactor *= 1 + (relics.turbo_clock ?? 0) * 0; // turbo_clock is a crit relic now
  if (vipLevel >= 7) speedFactor *= 1.15;
  if (speedBoostActive) speedFactor *= 2.0;

      return Math.max(0.7, Number(((def.baseCycleSec * 1.5) / speedFactor).toFixed(2)));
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
  >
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
  const vipMult =
    state.vipLevel >= 10
      ? 2.5
      : state.vipLevel >= 9
      ? 2.0
      : state.vipLevel >= 5
      ? 1.3
      : state.vipLevel >= 1
      ? 1.05 + (state.vipLevel - 1) * 0.05
      : 1;
  const monthlyMult = state.monthlyCardExpiresAt > Date.now() ? 1.1 : 1;
  const wheelMult = state.motivationBoostUntil > Date.now() ? 2.0 : 1;
  const countryMult = COUNTRY_BY_ID[state.activeCountry]?.incomeMultiplier ?? 1;
  const focusMult = countryFocusMultipliers(state.activeCountry).income;

  const total =
    (def.basePayout * lvScale + flatStaffContribution) *
    rankMult *
    staffIncomeBoost *
    charterMult *
    vipMult *
    monthlyMult *
    wheelMult *
    countryMult * focusMult * 0.375; // tuned 3 Dec: money generation halved (was 0.75)

  return Math.max(1, Math.round(total));
}

export const VAULT_MULT_OPTIONS = [2, 5, 50, 100] as const;

export function roomBaseVaultThreshold(def: RoomDef): number {
  if (def.order === 0) return 300;
    return Math.max(300, Math.round(def.basePayout * 26));
}

export function roomVaultThreshold(def: RoomDef, roomState: Pick<RoomState, 'vaultMult'>): number {
      return Math.max(300, Math.round(roomBaseVaultThreshold(def) * Math.max(1, roomState.vaultMult ?? 1)));
      

}
export function roomVaultUpgradeCost(
  def: RoomDef,
  roomState: Pick<RoomState, 'vaultMult'>,
  multFactor: number,
  discountRatio = 0
): number {
  const curThresh = roomVaultThreshold(def, roomState);
  const raw = curThresh * (multFactor === 2 ? 1.2 : multFactor === 5 ? 2.6 : multFactor === 50 ? 18 : 34);
  return Math.max(20, Math.round(raw * (1 - discountRatio)));
}

export function roomEffectiveIncomePerSec(
  def: RoomDef,
  roomState: RoomState,
  state: GameState
): number {
  if (!roomState.unlocked) return 0;
  const speedBoost = state.motivationSpeedUntil > Date.now();
  const staff = getAssignedStaffForRoom(def.id, state.ownedHeroes);
  const cyc = roomEffectiveCycleSec(def, roomState, staff, state.relics, speedBoost, state.vipLevel);
  const pay = roomCyclePayout(def, roomState, staff, state);
    const bossBase = def.id === 'security' ? 1 : 0;
  const inherited = def.id === 'gate' ? 0 : state.branches[state.activeCountry]?.inheritedSpeedPerRoom ?? 0;
  return Number((pay / cyc + bossBase + inherited).toFixed(2));
}

export function getCompanyIncomePerSec(state: GameState): number {
  const now = Date.now();
  const speedBoost = state.motivationSpeedUntil > now;
  const inherited = state.branches[state.activeCountry]?.inheritedSpeedPerRoom ?? 0;
  let sum = 1; // Boss baseline $1/s even when idle
  for (const r of state.rooms) {
    if (!r.unlocked) continue;
    const def = ROOM_BY_ID[r.id];
    const staff = getAssignedStaffForRoom(r.id, state.ownedHeroes);
    const cyc = roomEffectiveCycleSec(def, r, staff, state.relics, speedBoost, state.vipLevel);
    const pay = roomCyclePayout(def, r, staff, state);
    sum += pay / cyc + (def.id === 'gate' ? 0 : inherited);
  }
  return Number(sum.toFixed(1));
}

export function getCompanyCombatPower(state: GameState): number {
  const squad = Object.values(state.ownedHeroes)
    .map((o) => {
      const h = HERO_BY_ID[o.heroId];
      return h ? getHeroCombatStats(h, o).power : 0;
    })
    .sort((a, b) => b - a)
    .slice(0, 5);
  return Math.max(120, squad.reduce((a, b) => a + b, 0));
}

export function computeOfflineEarnings(
  incomePerSec: number,
  elapsedSeconds: number,
  state: Pick<GameState, 'monthlyCardExpiresAt' | 'relics' | 'vipLevel'>
): { earned: number; cappedSeconds: number; rate: number } {
  const hasMonthly = state.monthlyCardExpiresAt > Date.now();
  const maxHours = hasMonthly ? 24 : 12;
  const vipRate = state.vipLevel >= 2 ? 0.1 : 0;
  const rate = Math.min(1.0, (hasMonthly ? 0.75 : 0.5) + vipRate + relicOfflineRateBonus(state.relics));
  const cappedSeconds = Math.min(elapsedSeconds, maxHours * 3600);
  const earned = Math.floor(incomePerSec * cappedSeconds * rate);
  return { earned, cappedSeconds, rate };
}

export function heroUpgradeCost(heroLevel: number, rarity: Rarity, countryId: CountryId = 'global'): number {
return Math.round(45 * Math.pow(1.18, heroLevel - 1) * RARITY_MULTIPLIER[rarity] * countryCostMultiplierFor(countryId));
}

export function heroRecruitCost(hero: HeroDef): number {
    return Math.round(hero.baseCost * countryCostMultiplierFor(hero.country));
}

export function trapUpgradeCost(def: RoomDef, trapLevel: number, discountRatio = 0, countryId: CountryId = 'global'): number {
return Math.max(25, Math.round(def.upgradeBaseCost * 2.4 * Math.pow(1.18, trapLevel - 1) * countryCostMultiplierFor(countryId) * (1 - discountRatio)));
}


export function trapDamage(def: RoomDef, trapLevel: number): number {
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
    return Math.round(100 * Math.pow(1.32, level - 1));

}

export function getEnemyStats(
  baseHp: number,
  baseAtk: number,
  enemyLevel: number,
  country: CountryId,
  isElite?: boolean,
  isBoss?: boolean
): { hp: number; atk: number } {
  const full = getEnemyFullStats(null, baseHp, baseAtk, enemyLevel, country, isElite, isBoss);
  return { hp: full.hp, atk: full.atk };
}

/**
 * Full enemy stats from the sheet tables. Enemy level EL = stage + 5×country
 * index; growth follows the sheet (HP +9%, ATK/MATK +8%, Armor/MR +5%,
 * Crit +0.5%/lv) times the country factor 1.5^index. ENEMY_SCALE is the
 * global calibration constant tuned by the progression simulation so a
 * free squad clears stage 30 while waves still pressure the formation.
 */
export const ENEMY_HP_SCALE = 0.6;
export const ENEMY_ATK_SCALE = 0.34;
export const ENEMY_SCALE = ENEMY_HP_SCALE;

export function getEnemyFullStats(
  enemyType: string | null,
  fallbackHp: number,
  fallbackAtk: number,
  enemyLevel: number,
  country: CountryId,
  isElite?: boolean,
  isBoss?: boolean
): CharStats {
  const el = Math.max(1, enemyLevel + 5 * getCountryOrder(country));
  const sheet = enemyType ? SHEET_ENEMIES[enemyType] : undefined;
  const base: CharStats = sheet
    ? sheet.stats
    : {
        hp: fallbackHp * 8, atk: fallbackAtk * 4, matk: 0, armor: 10, mr: 8, crit: 0.05,
        pen: 0, mpen: 0, manaCap: 30, aspd: 1, range: 1, moveSpeed: 3, hpGrowth: GROWTH.hp,
      };
  const grown = statsAtLevel(base, el);
  const countryFactor = Math.pow(1.5, getCountryOrder(country));
  const eliteMult = isElite ? 1.85 : 1;
  const bossMult = isBoss ? 1.0 : 1; // sheet boss table is already boss-scale
  return {
    ...grown,
    hp: Math.round(grown.hp * countryFactor * eliteMult * bossMult * ENEMY_HP_SCALE),
    atk: Math.round(grown.atk * countryFactor * (isBoss ? 1.0 : isElite ? 1.3 : 1) * ENEMY_ATK_SCALE),
    matk: Math.round(grown.matk * countryFactor * ENEMY_ATK_SCALE),
    armor: Math.round(grown.armor * (0.7 + 0.3 * countryFactor)),
    mr: Math.round(grown.mr * (0.7 + 0.3 * countryFactor)),
  };
}

export function getArenaRank(cups: number): ArenaRank {
  if (cups >= 2500) return 'Legend';
  if (cups >= 1800) return 'Diamond';
  if (cups >= 1200) return 'Platinum';
  if (cups >= 700) return 'Gold';
  if (cups >= 300) return 'Silver';
  return 'Bronze';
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
  return ROOMS.map((r, idx) => ({
    id: r.id,
    unlocked: idx === 0, // Fresh Career starts ONLY with Room #1 Security Gate open
    level: 1,
    cycleProgressSec: 0,
    trapLevel: 1,
    storedCash: 0,
    vaultMult: 1,
  }));
}
;export function countryCostMultiplierFor(countryId: CountryId): number { return (COUNTRY_BY_ID[countryId] as any)?.costMultiplier ?? 1; } export function countryFocusMultipliers(countryId: CountryId): {income:number;atk:number;def:number} { return countryId==='global'?{income:1,atk:1,def:1}:{income:1.1,atk:1.1,def:1.05}; } export function roomUnlockCost(def: RoomDef, state: GameState): number { return Math.round(def.unlockCost * countryCostMultiplierFor(state.activeCountry)); }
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
export const SHARD_PER_CARD: Record<Rarity, number> = { rare: 5, epic: 10, legendary: 25, heroic: 50 };
export const UNLOCK_SHARDS: Record<Rarity, number> = { rare: 10, epic: 20, legendary: 50, heroic: 100 };
export const UNLOCK_CASH: Record<Rarity, number> = { rare: 500, epic: 2000, legendary: 10000, heroic: 50000 };
export const UNLOCK_GEMS: Record<Rarity, number> = { rare: 20, epic: 60, legendary: 200, heroic: 500 };
export const LEVEL_SHARD_FACTOR: Record<Rarity, number> = { rare: 1, epic: 2, legendary: 4, heroic: 8 };
export const STAR_SHARDS: number[] = [10, 20, 40, 80];
export const STAR_CASH_MULT: number[] = [5, 10, 20, 40];
export const EVENT_PACK_GEMS = 300;
export const EVENT_PACK_CARDS = 10;
export const EVENT_SEASON_MS = 30 * 24 * 60 * 60 * 1000;
export const EVENT_MILESTONES: number[] = [20, 50, 100];

export function heroUnlockCash(rarity: Rarity, countryId: CountryId): number {
  return Math.round(UNLOCK_CASH[rarity] * countryCostMultiplierFor(countryId));
  }

  export function heroLevelUpShards(level: number, rarity: Rarity): number {
    return Math.ceil(level * LEVEL_SHARD_FACTOR[rarity]);
    }

    export function heroStarUpShards(stars: number): number {
      return STAR_SHARDS[stars - 1] ?? 0;
      }

      export function heroStarUpCash(rarity: Rarity, stars: number, countryId: CountryId): number {
        return Math.round(UNLOCK_CASH[rarity] * (STAR_CASH_MULT[stars - 1] ?? 0) * countryCostMultiplierFor(countryId));
        }

        export function gemsForCash(cash: number, countryId: CountryId): number {
          return Math.ceil(cash / (50 * countryCostMultiplierFor(countryId)));
          }

          // Regular pack: weights Rare 69 / Epic 22 / Legendary 9 (normalized).
          // Soft pity +3%/card from card 35; Legendary guaranteed on card 45.
          // (Raised from L7/pity50 after 2026-12-03 balance simulation: F2P
          // median time to first Legendary unlock was ~80 days — too slow.)
          export function rollRegularRarity(pity: number): { rarity: Rarity; pity: number } {
            const cardNo = pity + 1;
              if (cardNo >= 45) return { rarity: 'legendary', pity: 0 };
                let pLeg = 9 / 100;
                  if (cardNo >= 35) pLeg += 0.03 * (cardNo - 34);
                    const roll = Math.random();
                      if (roll < pLeg) return { rarity: 'legendary', pity: 0 };
                        const rest = (roll - pLeg) / (1 - pLeg);
                          return { rarity: rest < 22 / 91 ? 'epic' : 'rare', pity: pity + 1 };
                          }

                          // Event Pack: limited Heroic 2% / Legendary 12% / Epic 26% / Rare 60%.
                          // Soft pity +2%/card from card 60; limited Heroic guaranteed on card 80.
                          export function rollEventRarity(pity: number): { rarity: Rarity; pity: number } {
                            const cardNo = pity + 1;
                              if (cardNo >= 80) return { rarity: 'heroic', pity: 0 };
                                let pHero = 0.02;
                                  if (cardNo >= 60) pHero += 0.02 * (cardNo - 59);
                                    const roll = Math.random();
                                      if (roll < pHero) return { rarity: 'heroic', pity: 0 };
                                        const rest = (roll - pHero) / (1 - pHero);
                                          if (rest < 12 / 98) return { rarity: 'legendary', pity: pity + 1 };
                                            if (rest < 38 / 98) return { rarity: 'epic', pity: pity + 1 };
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
export const MAX_SCALE = 770; // 11 rooms × 50 + 11 staff × 20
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
    const person = getRoomPerson(r.id, ownedHeroes);
    if (person) scale += Math.min(20, person.level);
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
export function getBranchIncomePerSec(state: GameState, branch: { country: CountryId; rooms: RoomState[]; inheritedSpeedPerRoom: number }): number {
  const speedBoost = state.motivationSpeedUntil > Date.now();
  const branchState = { ...state, activeCountry: branch.country } as GameState;
  let sum = 1;
  for (const r of branch.rooms) {
    if (!r.unlocked) continue;
    const def = ROOM_BY_ID[r.id];
    if (!def) continue;
    const staff = getAssignedStaffForRoom(r.id, state.ownedHeroes);
    const cyc = roomEffectiveCycleSec(def, r, staff, state.relics, speedBoost, state.vipLevel);
    const pay = roomCyclePayout(def, r, staff, branchState);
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
