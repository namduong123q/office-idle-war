// sync checkpoint 2026-12-05
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveModal,
  AuditChestTier,
  AuthProvider,
  BillingProduct,
  CountryBranchState,
  CountryId,
  EnemyType,
  EquipSlot,
  GameState,
  HeroDef,
  Language,
  OwnedHero,
  PackCardResult,
  PetId,
  Rarity,
  RelicId,
  RoomId,
  RoomState,
  StageDef,
  UpgradeBatch,
} from './types/game';
import { COUNTRIES, COUNTRY_BY_ID, PET_BY_ID } from './data/countries';
import { getStageDisplayName, stageEnemyCounts } from './data/stages';
import { EQUIPMENT_CATALOG, HEROES, HERO_BY_ID } from './data/heroes';
import { ROOMS, ROOM_BY_ID } from './data/rooms';
import { ENEMIES, ENEMY_BY_ID, buildScheduledAuditSquad, getScheduledChestTier } from './data/enemies';
import {
  BATTLE_PASS_DAILY_MISSIONS,
  BATTLE_PASS_TIERS,
  BATTLE_PASS_WEEKLY_POINTS,
  BATTLE_PASS_WEEKLY_TARGET,
  BOOSTS,
  DAILY_GEM_MISSIONS,
  GEM_PACKS,
  LOGIN_REWARDS,
  RELIC_BY_ID,
  SHARD_SHOP_PER_BUY,
  SHARD_SHOP_PRICES,
  SHARD_SHOP_WEEKLY_LIMIT,
  VIP_GEM_THRESHOLDS,
  WheelSlice,
  computeVipLevelFromGems,
  vipGemsForProduct,
} from './data/shop';
import {
  ARENA_CUP_LOSS,
  ARENA_CUP_WIN,
  ARENA_STEAL_PCT,
  AUDIT_FIRST_DELAY_SEC,
  AUDIT_INTERVAL_SEC,
  COUNTRY_PACK_CARDS,
  COUNTRY_PACK_GEMS,
  FREE_DAILY_CARDS,
  PREMIUM_PACK_CARDS,
  PREMIUM_PACK_GEMS,
  STANDARD_PACK_CARDS,
  STANDARD_PACK_GEMS,
  STANDARD_X10_GEMS,
  bossIncomePerSec,
  branchOpenCost,
  computeOfflineEarnings,
  createDefaultRooms,
  TEST_STARTING_CASH,
  TEST_UNLOCK_ALL,
  formatCycleTimer,
  formatExactMoney,
  formatMoney,
  getAssignedStaffForRoom,
  getArenaRank,
  getEnemyGold,
  getRoomPerson,
  normalizeRoomStaff,
  REMOVED_ROOM_FALLBACK,
  countryCostMultiplierFor,
  getCompanyIncomePerSec,
  getCostDiscountRatio,
  getEnemyStats,
  getHeroCombatStats,
  getPetBonuses,
  heroRecruitCost,
  heroUpgradeCost,
  roomBatchUpgradePlan,
  roomCyclePayout,
  roomEffectiveCycleSec,
  roomEffectiveIncomePerSec,
  roomUnlockCost,
  stageWinBonusGold,
  stageXpReward,
  vipDailyGems,
  vipWaveWaitMult,
  xpRequiredForLevel,
  // Shard economy
  EVENT_MILESTONES,
  EVENT_PACK_CARDS,
  EVENT_PACK_GEMS,
  EVENT_SEASON_MS,
  SHARD_PER_CARD,
  buildChestSequence,
  UNLOCK_GEMS,
  UNLOCK_SHARDS,
  gemsForCash,
  getLimitedHeroicId,
  heroLevelUpShards,
  heroStarUpCash,
  heroStarUpShards,
  heroUnlockCash,
  heroUnlockShardsNeeded,
  rollCountryRarity,
  rollEventRarity,
  rollFreeDailyRarity,
  rollPremiumRarity,
  rollRegularRarity,
  // Companies / Prestige / Relics
  bonusShards,
  canOpenNewBranch,
  getBranchIncomePerSec,
  getPreviousCountryId,
  shouldRelockBranch,
  leaderboardBots,
  mondayWeekKey,
  playerRank,
  previewSale,
  relicUpgradeCost,
  weeklyRewardForRank,
} from './utils/balance';
import { detectDeviceLanguage, formatLocaleNumber, getCountryName, getHeroLocalized, getRoomName, t } from './utils/i18n';
import { sfx } from './utils/sound';
import {
  aggregatePassives,
  computeGoldBonusPct,
  computePassiveIncomeMult,
  getHeroSkill,
} from './utils/passives';
import {
  MANA_ON_HIT,
  MANA_ON_HURT,
  MANA_PER_SEC,
  MAGE_BASIC_SPLASH_PCT,
  MAGE_BASIC_SPLASH_TILES,
  SHREDDER_BOSS_HP_PCT,
  SUPPORT_BASIC_HEAL_PCT,
  decayStacks,
  empoweredProfile,
  enemyArmorMult,
  freshMechanicState,
  isFlying,
  registerStackHit,
  rollElite,
  shredderRebuyCost,
  slowResistMult,
  stackDamageMult,
  stackManaMult,
} from './utils/combat';
import {
  LiveEnemySim,
  LiveStaffSim,
  ROOM_STRIDE,
  ROOM_W,
  RoomFloatText,
  RoomFxRing,
  TrapSim,
  STAGE_BASELINE_Y,
  STAGE_STAFF_X,
  StageProjectile,
  roomFloorY,
} from './canvas/roomsRenderer';
import { ENEMY_LANES, approachDepth, assignRoomFormation, separation } from './canvas/staging';
import {
  BanknoteIcon,
  DiamondIcon,
  GameIcon,
  GameIconName,
  ResourceChip,
  SkullCoinIcon,
  SpinWheelIcon,
  TactileButton,
  WoodModal,
} from './components/ChunkyUI';
import { RoomsViewport } from './components/RoomsViewport';
import { EntryFlow } from './components/EntryFlow';
import { WheelModal } from './components/WheelModal';
import { AuditModal } from './components/AuditModal';
import { RosterModal } from './components/RosterModal';
import { CampaignModal } from './components/CampaignModal';
import { BattleLaunchConfig, BattleScreen } from './components/BattleScreen';
import { ArenaModal } from './components/ArenaModal';
import { ArenaResultInput, ArenaResultOutput } from './components/ArenaScreen';
import { arenaCupDelta } from './data/arena';
import { ArenaTeamPreset } from './types/game';
import { ShopModal, type ShopTab } from './components/ShopModal';
import {
  BattlePassModal,
  CashExchangeModal,
  DealsPanelModal,
  GemsPanelModal,
  OffersPanelModal,
  PacksPanelModal,
  VipPanelModal,
  type VipQuickLink,
} from './components/ShopPanels';
import { VipAvatar } from './components/VipFrames';
import { AlmanacModal } from './components/AlmanacModal';
import { SettingsModal } from './components/SettingsModal';
import { BranchChoiceModal, CompanyModal } from './components/CompanyModal';
import { SecretaryGuide } from './components/SecretaryGuide';
import { isKnownSecretaryScript, pruneSecretarySeen } from './data/secretary';
import { ShieldAlert } from 'lucide-react';

const SAVE_KEY = 'office_idle_war_rooms_v3';
export const SAVE_BACKUP_KEY = `${SAVE_KEY}_backup`;
export const SAVE_CORRUPT_KEY = `${SAVE_KEY}_corrupt`;
export const SAVE_VERSION = 5;

// Local calendar day key (daily systems reset at local midnight, not UTC).
export function localDayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function freshBranchFields() {
  return {
    heroLevels: {} as Record<string, number>,
    levelShardsSpent: {} as Record<string, number>,
  };
}

// PLACEHOLDER (07/12/2026): characters #1–#15 start as owned starter
// staff (level 1, 1 star) until the owner decides the official unlock
// method (free / shards / hire). Owner rule 08/12/2026: exactly one
// person per room, so #1–#9 take the 9 indoor rooms in order and
// #10–#15 start owned but unassigned in the roster/library.
const STARTER_ROOM_BY_HERO: Partial<Record<string, RoomId>> = {
  'char-01': 'security',
  'char-02': 'reception',
  'char-03': 'accounting',
  'char-04': 'hr',
  'char-05': 'sales',
  'char-06': 'it',
  'char-07': 'marketing',
  'char-08': 'pantry',
  'char-09': 'director',
};

/**
 * Guarantee the 15 starter heroes exist (10/12/2026: preview save had
 * 0/15 heroes, so hero #1 never showed in Security). Fresh saves seed
 * through here; loaded saves backfill only the missing starters at
 * Lv1/1 star — existing heroes keep level/stars/shards/equipment and
 * nobody is displaced: a starter takes its room only while that room
 * is empty. Cash/progress are untouched.
 */
export function ensureStarterHeroes(
  ownedHeroes: Record<string, OwnedHero>
): Record<string, OwnedHero> {
  const next = { ...ownedHeroes };
  const occupiedRooms = new Set(
    Object.values(next).map((o) => o.assignedRoomId).filter(Boolean)
  );
  for (const h of HEROES) {
    if (!h.id.startsWith('char-')) continue;
    const targetRoom = STARTER_ROOM_BY_HERO[h.id] ?? null;
    const existing = next[h.id];
    if (!existing) {
      const assignedRoomId =
        targetRoom && !occupiedRooms.has(targetRoom) ? targetRoom : null;
      next[h.id] = {
        heroId: h.id,
        level: 1,
        stars: 1,
        shards: 0,
        assignedRoomId,
        equipment: {},
      };
      if (assignedRoomId) occupiedRooms.add(assignedRoomId);
    } else if (
      !existing.assignedRoomId &&
      targetRoom &&
      !occupiedRooms.has(targetRoom)
    ) {
      next[h.id] = { ...existing, assignedRoomId: targetRoom };
      occupiedRooms.add(targetRoom);
    }
  }
  return next;
}

export function createInitialState(testMode: boolean, lang: Language = detectDeviceLanguage()): GameState {
  let ownedHeroes: Record<string, OwnedHero> = {};
  if (testMode) {
    const indoorRooms = ROOMS.filter((r) => r.id !== 'gate');
    HEROES.forEach((h, idx) => {
      // Nobody is stationed at the company gate — test assignments put
      // one person in each of the 9 indoor rooms; everyone else waits
      // in the roster (owner rule, 08/12/2026).
      const targetRoom = idx < indoorRooms.length ? indoorRooms[idx].id : null;
      ownedHeroes[h.id] = {
        heroId: h.id,
        level: 8,
        stars: 2,
        shards: 0,
        assignedRoomId: targetRoom,
        equipment: {},
      };
    });
  }

  ownedHeroes = ensureStarterHeroes(ownedHeroes);

  const rooms = createDefaultRooms().map((r, idx) =>
    testMode
      ? {
          ...r,
          unlocked: true,
          level: Math.max(1, 28 - idx * 2),
          trapLevel: 4,
        }
      : TEST_UNLOCK_ALL
        ? { ...r, unlocked: true } // TEST MODE: all rooms open from the start
        : r
  );

  const branches = {} as Record<CountryId, CountryBranchState>;
  for (const c of COUNTRIES) {
    branches[c.id] = {
      country: c.id,
      // Owner order 07/12/2026: every country/branch of Global HQ is open
      // from the start — the branch `unlocked` flag is the game's own
      // mechanism, set here at creation (load path forces it too).
      unlocked: true,
      branchLevel: testMode ? 10 : 1,
      branchXp: 0,
      equippedPets: testMode && c.id === 'global' ? ['pepper', 'pico'] : [],
      highestStageCleared: testMode ? 6 : 0,
      rooms:
        c.id === 'global'
          ? rooms
          : createDefaultRooms().map((r) => (TEST_UNLOCK_ALL ? { ...r, unlocked: true } : r)),
      cash: c.id === 'global' ? (testMode ? 1_000_000_000 : TEST_UNLOCK_ALL ? TEST_STARTING_CASH : 0) : 0,
      sold: false,
      inheritedSpeedPerRoom: 0,
      lastSeenAt: Date.now(),
      sellCount: 0,
      prestigeEarned: 0,
      ...freshBranchFields(),
    };
  }

  return {
    saveVersion: SAVE_VERSION,
    legacyWipeApplied: true,
    legacyHeroes: {},
    languageChosen: false,
    language: lang,
    introSeen: testMode,
    // Heroes are wiped (07/12/2026): the step-0 "hire a guard" beat can
    // never complete, so fresh careers start at the collect-money step.
    tutorialStep: testMode ? 3 : 1,
    soundEnabled: true,
    sfxVolume: 80,
    musicVolume: 0, // nhạc nền tắt mặc định (Chu: đau đầu) — tự bật trong Cài đặt
    musicOffDefaultApplied: true,
    notificationsEnabled: true,
    testMode,

    account: {
      loggedIn: testMode,
      provider: 'guest',
      managerName: testMode ? 'Sandbox CEO' : 'Boss',
      avatarId: '🦁',
      cloudStatus: 'saved',
      lastSyncAt: Date.now(),
    },

    cash: testMode ? 1_000_000_000 : TEST_UNLOCK_ALL ? TEST_STARTING_CASH : 0,
    accumulatedCash: testMode ? 4850 : 0,
    gems: testMode ? 99999 : 50,
    insuranceCash: testMode ? 500 : 0,
    keys: {
      wooden: testMode ? 3 : 0,
      metallic: testMode ? 2 : 0,
      golden: testMode ? 1 : 0,
      super: testMode ? 1 : 0,
    },
    playerLevel: testMode ? 100 : 1,
    playerXp: 0,

    rooms,
    activeRoomIndex: 0,
    upgradeBatch: 1,

    prestigeCount: 0,
    prestige: 0,
    prestigeWeekly: 0,
    prestigeWeekKey: mondayWeekKey(Date.now()),
    profileFrame: 'none',
    titleId: '',
    mail: [],
    secretary: { seen: {}, skipped: testMode },
    relics: {
      golden_charter: 0,
      midnight_vault: 0,
      turbo_clock: 0,
      iron_contract: 0,
      audit_bounty: 0,
      guild_discount: 0,
    },

    auditStreak: 0,
    nextAuditAt: Date.now() + AUDIT_FIRST_DELAY_SEC * 1000,
    homeAuditDefeatedCount: 0,
    motivationBoostUntil: 0,
    motivationSpeedUntil: 0,
    wheelSpinsToday: 0,
    wheelLastDay: localDayKey(Date.now()),

    totalSpentUsd: 0,
    purchasedGemsTotal: 0,
    vipGemsBaseOnly: true,
    vipLevel: 0,
    vipFrameId: 0,
    monthlyCardExpiresAt: 0,
    monthlyCardLastClaimDay: '',
    starterPackBought: false,
    purchasedProducts: [],
    dailyDealsPurchased: [],
    pityLegendary: 0,
    pityHeroic: 0,
    heroShards: {},
    levelShardsSpent: {},
    universalShards: { common: 0, rare: 0, epic: 0, legendary: 0, heroic: 0 },
    seenEnemies: [],
    login: { lastDay: '', streak: 0 },
    dailyMissions: { day: localDayKey(Date.now()), counts: {}, claimed: [] },
    starterOfferExpiresAt: 0,
    freePacks: { standard: 0, premium: 0, country: 0, event: 0 },
    freeDailyLastDay: '',
    shardShop: { weekKey: mondayWeekKey(Date.now()), buys: {} },
    arenaSeason: { startAt: Date.now(), index: 0 },
    lastBossPackDay: '',
    dailyDealsDay: localDayKey(Date.now()),
    vipDailyLastDay: '',
    defenseSimLastAt: Date.now(),
    offlineDoubleArmed: false,
    eventPity: 0,
    eventPacksOpened: 0,
    eventSeasonStart: Date.now(),
    eventSeasonIndex: 0,
    eventMilestonesClaimed: [],
    eventFreePacks: 0,
    battlePass: {
      premiumUnlocked: false,
      points: 0,
      claimedFreeLevels: [],
      claimedPremiumLevels: [],
      missionsCompleted: {},
      missionsClaimed: [],
      seasonStart: Date.now(),
      daily: { day: localDayKey(Date.now()), wavePts: 0, arenaPts: 0 },
      weeklyClaimed: [],
    },

    arenaCups: testMode ? 1250 : 0,
    arenaDefenseLogs: testMode
      ? [
          {
            id: 'log_init',
            attackerName: 'KenjiDev',
            attackerPower: 940,
            wonDefense: true,
            cupsDelta: 18,
            cashReward: 1200,
            stolenCash: 0,
            claimed: false,
            timestamp: Date.now() - 3600_000,
          },
        ]
      : [],

    arenaTeams: [
      { heroIds: [], mainCells: {}, benchOrder: [], packs: [] },
      { heroIds: [], mainCells: {}, benchOrder: [], packs: [] },
      { heroIds: [], mainCells: {}, benchOrder: [], packs: [] },
    ],
    arenaTeamIdx: 0,
    arenaHistory: [],
    arenaRun: { active: false, hearts: 7, trophies: 0, wins: 0, losses: 0 },
    arenaChatEnabled: true,

    lastActiveTimestamp: Date.now(),
    activeCountry: 'global',
    ownedHeroes,
    unlockedEquipment: testMode ? { eq_stapler_brass: 2, eq_mug_espresso: 2, eq_badge_union: 2 } : {},
    unlockedPets: testMode ? ['biscuit', 'pepper', 'pico'] : [],
    branches,
  };
}

// Write the active company's live rooms/cash/levels back into its branch record.
function snapshotActive(state: GameState): GameState {
  const b = state.branches[state.activeCountry];
  if (!b) return state;
  const heroLevels: Record<string, number> = { ...(b.heroLevels ?? {}) };
  for (const o of Object.values(state.ownedHeroes)) heroLevels[o.heroId] = o.level;
  return {
    ...state,
    branches: {
      ...state.branches,
      [state.activeCountry]: {
        ...b,
        rooms: state.rooms,
        cash: state.cash,
        branchLevel: state.playerLevel,
        branchXp: state.playerXp,
        heroLevels,
        levelShardsSpent: { ...state.levelShardsSpent },
        lastSeenAt: Date.now(),
      },
    },
  };
}

// Switch the live view to another company: rooms, cash, company level (LLv),
// per-company hero levels and level-shard ledger all swap with the branch.
function switchCompanyState(state: GameState, country: CountryId): GameState {
  const target = state.branches[country];
  if (!target?.unlocked || target.sold || country === state.activeCountry) return state;
  const snap = accruePassiveIncome(snapshotActive(state), Date.now());
  const t = snap.branches[country];
  const ownedHeroes: Record<string, OwnedHero> = {};
  for (const [id, o] of Object.entries(snap.ownedHeroes)) {
    ownedHeroes[id] = { ...o, level: t.heroLevels?.[id] ?? 1 };
  }
  return {
    ...snap,
    activeCountry: country,
    rooms: t.rooms,
    cash: t.cash,
    playerLevel: t.branchLevel ?? 1,
    playerXp: t.branchXp ?? 0,
    ownedHeroes,
    levelShardsSpent: { ...(t.levelShardsSpent ?? {}) },
    activeRoomIndex: 1,
    branches: { ...snap.branches, [country]: { ...t, lastSeenAt: Date.now() } },
  };
}

// Kept companies earn 50% of their $/s while the player is elsewhere,
// capped at 12h of absence (24h with an active Monthly Card).
function accruePassiveIncome(state: GameState, now: number): GameState {
  const hasMonthly = state.monthlyCardExpiresAt > now;
  const capSec = (hasMonthly ? 24 : 12) * 3600;
  let changed = false;
  const branches = { ...state.branches };
  for (const c of COUNTRIES) {
    if (c.id === state.activeCountry) continue;
    const b = branches[c.id];
    if (!b || !b.unlocked || b.sold) continue;
    const elapsedSec = Math.floor((now - (b.lastSeenAt ?? now)) / 1000);
    if (elapsedSec < 30) continue;
    const rate = getBranchIncomePerSec(state, b);
    const earned = Math.floor(rate * Math.min(elapsedSec, capSec) * 0.5);
    branches[c.id] = { ...b, cash: (b.cash ?? 0) + earned, lastSeenAt: now };
    changed = true;
  }
  return changed ? { ...state, branches } : state;
}

// Sell a company: grants Prestige + Insurance Cash, splits its earning
// speed among the remaining companies, refunds level-up shards 100%.
// Caller guarantees another company remains (or one is being opened).
function sellCompanyState(state: GameState, countryId: CountryId): GameState {
  const snap = snapshotActive(state);
  const preview = previewSale(snap, countryId);
  if (!preview.sellable) return state;
  const branches = { ...snap.branches };
  const soldBranch = branches[countryId];
  // Selling closes the company: a later re-open must re-grind 30/30 stages
  // and hero levels reset to 1 (level-up shards are refunded 100% below).
  branches[countryId] = {
    ...soldBranch,
    sold: true,
    cash: 0,
    rooms: createDefaultRooms(),
    highestStageCleared: 0,
    branchLevel: 1,
    branchXp: 0,
    heroLevels: {},
    levelShardsSpent: {},
    sellCount: (soldBranch.sellCount ?? 0) + 1,
    prestigeEarned: (soldBranch.prestigeEarned ?? 0) + preview.prestige,
  };
  for (const c of COUNTRIES) {
    const b = branches[c.id];
    if (b && b.unlocked && !b.sold && c.id !== countryId) {
      branches[c.id] = { ...b, inheritedSpeedPerRoom: (b.inheritedSpeedPerRoom ?? 0) + preview.speedPerRoomEach };
    }
  }
  const heroShards = { ...snap.heroShards };
  const refundLedger = countryId === snap.activeCountry ? snap.levelShardsSpent : soldBranch.levelShardsSpent ?? {};
  for (const [heroId, spent] of Object.entries(refundLedger)) {
    heroShards[heroId] = (heroShards[heroId] ?? 0) + spent;
  }
  const ownedHeroes = { ...snap.ownedHeroes };
  for (const o of Object.values(ownedHeroes)) {
    ownedHeroes[o.heroId] = { ...o, shards: heroShards[o.heroId] ?? o.shards };
  }
  return {
    ...snap,
    branches,
    heroShards,
    ownedHeroes,
    levelShardsSpent: countryId === snap.activeCountry ? {} : snap.levelShardsSpent,
    prestige: snap.prestige + preview.prestige,
    prestigeWeekly: snap.prestigeWeekly + preview.prestige,
    prestigeCount: snap.prestigeCount + 1,
    insuranceCash: snap.insuranceCash + preview.insurance,
  };
}

const ARENA_SEASON_MS = 30 * 24 * 3600 * 1000;
const BP_SEASON_MS = 30 * 24 * 3600 * 1000;

// Arena season rewards by rank tier (monetization §3.7): 50–600 gems.
function arenaSeasonRewardGems(rankIndex: number): number {
  return [50, 80, 120, 180, 250, 320, 400, 480, 550, 600][Math.min(9, Math.max(0, rankIndex - 1))];
}

// Battle Pass 30-day season rollover: points/claims/premium reset.
function rollBattlePassSeason(state: GameState, now: number): GameState {
  const bp = state.battlePass;
  if (now - (bp.seasonStart ?? now) < BP_SEASON_MS) return state;
  const elapsed = Math.floor((now - bp.seasonStart) / BP_SEASON_MS);
  return {
    ...state,
    battlePass: {
      premiumUnlocked: false,
      points: 0,
      claimedFreeLevels: [],
      claimedPremiumLevels: [],
      missionsCompleted: {},
      missionsClaimed: [],
      seasonStart: bp.seasonStart + elapsed * BP_SEASON_MS,
      daily: { day: localDayKey(now), wavePts: 0, arenaPts: 0 },
      weeklyClaimed: [],
    },
  };
}

// Arena 30-day season rollover: reward mail by rank, cups soft-reset to 50%.
function rollArenaSeason(state: GameState, now: number): GameState {
  const season = state.arenaSeason ?? { startAt: now, index: 0 };
  if (now - season.startAt < ARENA_SEASON_MS) return state;
  const elapsed = Math.floor((now - season.startAt) / ARENA_SEASON_MS);
  const rank = getArenaRank(state.arenaCups);
  const gems = state.arenaCups > 0 ? arenaSeasonRewardGems(rank.index) : 0;
  return {
    ...state,
    arenaCups: Math.floor(state.arenaCups * 0.5),
    arenaSeason: { startAt: season.startAt + elapsed * ARENA_SEASON_MS, index: season.index + elapsed },
    mail:
      gems > 0
        ? [
            ...state.mail,
            {
              id: `arena_season_${season.index}`,
              titleEn: 'Arena Season Reward',
              titleVi: 'Thưởng Mùa Arena',
              bodyEn: `Season ${season.index + 1} ended at ${rank.nameEn}. Cups soft-reset to 50%.`,
              bodyVi: `Mùa ${season.index + 1} kết thúc ở hạng ${rank.nameVi}. Cúp được giữ lại 50%.`,
              gems,
              claimed: false,
              ts: now,
            },
          ]
        : state.mail,
  };
}

// Offline Arena raids: roughly one raid per 3h of absence (max 3 per check).
// Defense power = top-5 heroes; losses steal 10% of stored cash.
function simulateDefenseRaids(state: GameState, now: number): GameState {
  if (state.testMode) return { ...state, defenseSimLastAt: now };
  const elapsedH = (now - (state.defenseSimLastAt ?? now)) / 3600000;
  if (elapsedH < 2 || Object.keys(state.ownedHeroes).length === 0) return state;
  const raids = Math.min(3, Math.floor(elapsedH / 3));
  if (raids <= 0) return { ...state, defenseSimLastAt: now };
  const defensePower =
    Object.values(state.ownedHeroes)
      .map((o) => {
        const h = HERO_BY_ID[o.heroId];
        return h ? getHeroCombatStats(h, o, state.relics).power : 0;
      })
      .sort((a, b) => b - a)
      .slice(0, 5)
      .reduce((a, b) => a + b, 0);
  const names = ['KenjiDev', 'MartaOps', 'PixelBoss', 'LedgerFox', 'NoodleNina', 'CaptainCash', 'SofiaRuns', 'DeskDragon', 'TuanTrade', 'MomoWorks'];
  const logs = [...state.arenaDefenseLogs];
  let cups = state.arenaCups;
  let rooms = state.rooms;
  for (let i = 0; i < raids; i++) {
    const attackerPower = Math.max(60, Math.round(defensePower * (0.7 + Math.random() * 0.6)));
    const won = defensePower >= attackerPower * (0.92 + Math.random() * 0.16);
    let stolen = 0;
    if (!won) {
      const totalStored = rooms.reduce((a, r) => a + (r.unlocked ? Math.floor(r.storedCash ?? 0) : 0), 0);
      stolen = Math.floor(totalStored * ARENA_STEAL_PCT);
      if (stolen > 0 && totalStored > 0) {
        rooms = rooms.map((r) => {
          if (!r.unlocked) return r;
          const share = Math.floor(((r.storedCash ?? 0) / totalStored) * stolen);
          return { ...r, storedCash: Math.max(0, (r.storedCash ?? 0) - share) };
        });
      }
      cups = Math.max(0, cups - ARENA_CUP_LOSS);
    } else {
      cups += 12;
    }
    logs.unshift({
      id: `raid_${now}_${i}`,
      attackerName: names[Math.floor(Math.random() * names.length)],
      attackerPower,
      wonDefense: won,
      cupsDelta: won ? 12 : -ARENA_CUP_LOSS,
      cashReward: won ? Math.round(120 + attackerPower * 0.4) : 0,
      stolenCash: stolen,
      claimed: false,
      timestamp: now - Math.floor(Math.random() * elapsedH * 3600000),
    });
  }
  return { ...state, rooms, arenaCups: cups, arenaDefenseLogs: logs.slice(0, 30), defenseSimLastAt: now };
}

// Daily grants on local-day rollover: login reward, Monthly Card 60 gems,
// VIP daily gems (+ key at VIP4+ via gems table), deal/mission resets.
function applyDailySystems(state: GameState, now: number): { state: GameState; notices: string[] } {
  const today = localDayKey(now);
  const notices: string[] = [];
  let next = state;
  // Login streak (7-day cycle)
  if (next.login.lastDay !== today && !next.testMode) {
    const yesterday = localDayKey(now - 86400000);
    const streak = next.login.lastDay === yesterday ? (next.login.streak % 7) + 1 : 1;
    const gems = LOGIN_REWARDS[streak - 1];
    next = { ...next, gems: next.gems + gems, login: { lastDay: today, streak } };
    notices.push(`login:${gems}`);
  }
  // Monthly Card daily gems (catch-up for missed days, max 30 grants per card)
  if (next.monthlyCardExpiresAt > now && next.monthlyCardLastClaimDay !== today) {
    const last = next.monthlyCardLastClaimDay ? new Date(`${next.monthlyCardLastClaimDay}T00:00:00`).getTime() : now - 86400000;
    const days = Math.min(30, Math.max(1, Math.round((now - last) / 86400000)));
    next = { ...next, gems: next.gems + 60 * days, monthlyCardLastClaimDay: today };
    notices.push(`monthly:${60 * days}`);
  }
  // VIP daily gems
  const vipGems = vipDailyGems(next.vipLevel);
  if (vipGems > 0 && next.vipDailyLastDay !== today) {
    next = { ...next, gems: next.gems + vipGems, vipDailyLastDay: today };
    notices.push(`vip:${vipGems}`);
  }
  // Resets
  if (next.dailyDealsDay !== today) {
    next = { ...next, dailyDealsDay: today, dailyDealsPurchased: [] };
  }
  if (next.dailyMissions.day !== today) {
    next = { ...next, dailyMissions: { day: today, counts: {}, claimed: [] } };
  }
  if (next.battlePass.daily.day !== today) {
    next = { ...next, battlePass: { ...next.battlePass, daily: { day: today, wavePts: 0, arenaPts: 0 }, missionsCompleted: {}, missionsClaimed: [] } };
  }
  if (next.wheelLastDay !== today) {
    next = { ...next, wheelSpinsToday: 0, wheelLastDay: today };
  }
  const wk = mondayWeekKey(now);
  if (next.shardShop.weekKey !== wk) {
    next = { ...next, shardShop: { weekKey: wk, buys: {} } };
  }
  return { state: next, notices };
}

// Rooms removed on 3/12 (Chu 17:06): Clerical, Meeting Room, Director's
// Office. Old saves get the removed rooms' stored cash back plus a full
// refund of their unlock + room-upgrade + trap investment at the old
// prices, paid into the company cash pool. Staff assigned there move to
// the fallback room (REMOVED_ROOM_FALLBACK via normalizeRoomStaff).
// The Director's Office came back on 6/12, so it is no longer refunded
// here — migrateRoomList simply carries its old state over again.
// Vice Director was removed on 6/12 on the owner's order and is
// refunded the same way (its own last prices below); its staff fall
// back to the Pantry.
const REMOVED_ROOM_OLD_PRICES: Record<string, { unlockCost: number; upgradeBaseCost: number }> = {
  admin: { unlockCost: 420, upgradeBaseCost: 240 },
  meeting: { unlockCost: 2400000, upgradeBaseCost: 920000 },
  vice_director: { unlockCost: 42000000, upgradeBaseCost: 14500000 },
};

function migrateRoomList(
  oldRooms: RoomState[] | undefined,
  countryId: CountryId
): { rooms: RoomState[]; refundCash: number } {
  const ctf = countryCostMultiplierFor(countryId);
  let refundCash = 0;
  const rooms = createDefaultRooms().map((d) => {
    const old = (oldRooms ?? []).find((r) => r.id === d.id);
    return old ? { ...d, ...old, id: d.id, storedCash: old.storedCash ?? 0, vaultMult: old.vaultMult ?? 1 } : d;
  });
  for (const old of oldRooms ?? []) {
    const prices = REMOVED_ROOM_OLD_PRICES[old.id as string];
    if (!prices) continue;
    refundCash += old.storedCash ?? 0;
    if (old.unlocked) {
      refundCash += Math.round(prices.unlockCost * ctf);
      for (let lv = 1; lv < (old.level ?? 1); lv++) {
        refundCash += Math.max(5, Math.round(prices.upgradeBaseCost * Math.pow(1.16, lv - 1) * ctf));
      }
      for (let tl = 1; tl < (old.trapLevel ?? 0); tl++) {
        refundCash += Math.max(25, Math.round(prices.upgradeBaseCost * 2.4 * Math.pow(1.18, tl - 1) * ctf));
      }
    }
  }
  return { rooms, refundCash };
}

export function loadSavedState(): GameState {
  return loadSaveInternal(false);
}

function loadSaveInternal(fromBackup: boolean): GameState {
  let rawSave: string | null = null;
  try {
    rawSave = localStorage.getItem(fromBackup ? SAVE_BACKUP_KEY : SAVE_KEY);
    if (!rawSave) return createInitialState(false); // Fresh Career by default!
    const parsed = JSON.parse(rawSave) as GameState;
    // Accepted room counts: 9/11/12 = legacy layouts, 11 = the layout
    // with Vice Director (removed 6/12 — migrateRoomList drops it by id
    // and refunds it), 10 = current (Director is the final room).
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.rooms) || ![9, 10, 11, 12].includes(parsed.rooms.length)) {
      throw new Error('invalid save shape');
    }
      const freshState = createInitialState(false);
      const activeCountryForRooms = (parsed.activeCountry ?? 'global') as CountryId;
      const mainMigration = migrateRoomList(parsed.rooms, activeCountryForRooms);
      const migratedRooms = mainMigration.rooms.map((r) =>
        r.id === 'gate' ? { ...r, storedCash: (r.storedCash ?? 0) + (parsed.accumulatedCash ?? 0) } : r
      );
      const removedRoomRefund = mainMigration.refundCash;
      // Keep the player looking at the same room: map the old active index
      // through its room id (removed rooms land on their fallback room).
      const oldActiveRoomId = parsed.rooms[Math.min(Math.max(0, parsed.activeRoomIndex ?? 0), parsed.rooms.length - 1)]?.id as string | undefined;
      const newActiveRoomId = oldActiveRoomId ? REMOVED_ROOM_FALLBACK[oldActiveRoomId] ?? oldActiveRoomId : undefined;
      const migratedActiveRoomIndex = Math.max(0, migratedRooms.findIndex((r) => r.id === newActiveRoomId));
const branches = { ...freshState.branches, ...(parsed.branches ?? {})
          };
// --- Branch gate: REMOVED 07/12/2026 (owner order) ---
// Branches are never re-locked anymore: every country of Global HQ stays
// open (the finalization pass below forces `unlocked` on every branch).
const relockedActive = false;
          // Roster-24 migration: retired Global hero ids map to their
          // designed successors, keeping level/stars/shards/room.
          const HERO_ID_MIGRATION: Record<string, string> = {
            inkjet_lady: 'visitor_badge',
            timber_wall: 'little_safe',
            neon_scissors: 'network_cable',
            violet_shot: 'billboard',
            bright_mentor: 'first_aid_kit',
            coffee_storm: 'sale_sign',
            chot_cong: 'gate_latch',
          };
          const remapHeroId = (id: string) => HERO_ID_MIGRATION[id] ?? id;
          const remappedOwned: Record<string, OwnedHero> = {};
          for (const [id, o] of Object.entries(parsed.ownedHeroes ?? {})) {
            const nid = remapHeroId(id);
            const prev = remappedOwned[nid];
            const next: OwnedHero = { ...o, heroId: nid };
            remappedOwned[nid] = prev
              ? { ...prev, level: Math.max(prev.level, next.level), stars: Math.max(prev.stars, next.stars), shards: (prev.shards ?? 0) + (next.shards ?? 0), assignedRoomId: prev.assignedRoomId ?? next.assignedRoomId }
              : next;
          }
          const migratedOwned = normalizeRoomStaff(remappedOwned);
const heroShards: Record<string, number> = {};
for (const [id, n] of Object.entries(parsed.heroShards ?? {})) {
  const nid = remapHeroId(id);
  heroShards[nid] = (heroShards[nid] ?? 0) + (n as number);
}
if (Array.isArray(parsed.arenaTeams)) {
  for (const team of parsed.arenaTeams) {
    if (Array.isArray(team.heroIds)) team.heroIds = [...new Set(team.heroIds.map(remapHeroId))];
  }
}
for (const c of COUNTRIES) {
  const b = branches[c.id] as CountryBranchState | undefined;
  if (!b) continue;
  if (b.heroLevels) {
    const hl: Record<string, number> = {};
    for (const [id, lv] of Object.entries(b.heroLevels)) hl[remapHeroId(id)] = Math.max(hl[remapHeroId(id)] ?? 0, lv as number);
    b.heroLevels = hl;
  }
  if (b.levelShardsSpent) {
    const ls: Record<string, number> = {};
    for (const [id, n] of Object.entries(b.levelShardsSpent)) ls[remapHeroId(id)] = (ls[remapHeroId(id)] ?? 0) + (n as number);
    b.levelShardsSpent = ls;
  }
}
for (const o of Object.values(migratedOwned)) {
  if (heroShards[o.heroId] === undefined) heroShards[o.heroId] = o.shards ?? 0;
}
const nowTs = Date.now();
let eventSeasonStart = parsed.eventSeasonStart ?? nowTs;
let eventSeasonIndex = parsed.eventSeasonIndex ?? 0;
let eventPity = parsed.eventPity ?? 0;
let eventPacksOpened = parsed.eventPacksOpened ?? 0;
let eventMilestonesClaimed = parsed.eventMilestonesClaimed ?? [];
let eventFreePacks = parsed.eventFreePacks ?? 0;
if (nowTs - eventSeasonStart >= EVENT_SEASON_MS) {
  const elapsedSeasons = Math.floor((nowTs - eventSeasonStart) / EVENT_SEASON_MS);
  eventSeasonStart += elapsedSeasons * EVENT_SEASON_MS;
  eventSeasonIndex += elapsedSeasons;
  eventPity = 0;
  eventPacksOpened = 0;
  eventMilestonesClaimed = [];
  eventFreePacks = 0;
}
// --- Company system migration: every branch owns rooms + cash ---
const activeCountryId = (relockedActive ? 'global' : parsed.activeCountry ?? 'global') as CountryId;
for (const c of COUNTRIES) {
  const b = branches[c.id] as CountryBranchState;
  if (c.id === activeCountryId) {
    // The active company's rooms are the main migrated list (refund below).
    b.rooms = migratedRooms;
  } else if (Array.isArray(b.rooms) && b.rooms.length > 0) {
    const branchMigration = migrateRoomList(b.rooms, c.id);
    b.rooms = branchMigration.rooms;
    b.cash = (typeof b.cash === 'number' ? b.cash : 0) + branchMigration.refundCash;
  } else {
    b.rooms = createDefaultRooms();
  }
  if (typeof b.cash !== 'number') b.cash = c.id === activeCountryId ? parsed.cash ?? 0 : 0;
  b.sold = b.sold ?? false;
  b.inheritedSpeedPerRoom = b.inheritedSpeedPerRoom ?? 0;
  b.lastSeenAt = b.lastSeenAt ?? nowTs;
  b.sellCount = b.sellCount ?? 0;
  b.prestigeEarned = b.prestigeEarned ?? 0;
  b.equippedPets = b.equippedPets ?? [];
  b.highestStageCleared = b.highestStageCleared ?? 0;
  b.branchLevel = b.branchLevel ?? 1;
  b.branchXp = b.branchXp ?? 0;
  b.heroLevels = b.heroLevels ?? {};
  b.levelShardsSpent = b.levelShardsSpent ?? {};
}
// --- Roster sanitize: drop owned heroes whose id no longer exists in
// HERO_BY_ID (old saves from before roster renames, beyond the id
// migration map above). Without this, battle prep / arena renderers
// read .appearance of undefined and black-screen.
const sanitizeOwned = (rec: Record<string, OwnedHero> | undefined) => {
  if (!rec) return rec;
  const out: Record<string, OwnedHero> = {};
  for (const [id, o] of Object.entries(rec)) {
    if (HERO_BY_ID[id] && o && HERO_BY_ID[o.heroId]) out[id] = o;
  }
  return out;
};
const sanitizeLevels = (rec: Record<string, number> | undefined) => {
  if (!rec) return rec;
  const out: Record<string, number> = {};
  for (const [id, v] of Object.entries(rec)) if (HERO_BY_ID[id]) out[id] = v;
  return out;
};
parsed.ownedHeroes = sanitizeOwned(parsed.ownedHeroes) ?? parsed.ownedHeroes;
for (const c of COUNTRIES) {
  const b = branches[c.id] as CountryBranchState;
  b.heroLevels = sanitizeLevels(b.heroLevels) ?? b.heroLevels;
  b.levelShardsSpent = sanitizeLevels(b.levelShardsSpent) ?? b.levelShardsSpent;
  const snap = (b as unknown as { snap?: { ownedHeroes?: Record<string, OwnedHero> } }).snap;
  if (snap?.ownedHeroes) {
    const remappedSnapOwned: Record<string, OwnedHero> = {};
    for (const [id, o] of Object.entries(snap.ownedHeroes)) {
      const nid = remapHeroId(id);
      if (!remappedSnapOwned[nid]) remappedSnapOwned[nid] = { ...o, heroId: nid };
    }
    snap.ownedHeroes = sanitizeOwned(remappedSnapOwned) ?? remappedSnapOwned;
  }
}
if (parsed.heroShards) {
  parsed.heroShards = sanitizeLevels(parsed.heroShards) ?? parsed.heroShards;
}
// --- Prestige weekly rollover: last week's reward arrives by mail ---
let prestigeWeekly = parsed.prestigeWeekly ?? 0;
let prestigeWeekKey = parsed.prestigeWeekKey ?? mondayWeekKey(nowTs);
const mail = [...(parsed.mail ?? [])];
const currentWeekKey = mondayWeekKey(nowTs);
if (prestigeWeekKey !== currentWeekKey) {
  const lastBots = leaderboardBots(prestigeWeekKey, false);
  const lastRank = playerRank(prestigeWeekly, lastBots);
  const reward = weeklyRewardForRank(lastRank, prestigeWeekly);
  if (reward.gems > 0) {
    mail.push({
      id: `weekly_${prestigeWeekKey}`,
      titleEn: 'Weekly Prestige Reward',
      titleVi: 'Thưởng Prestige Tuần',
      bodyEn: `You finished rank #${lastRank} with ${prestigeWeekly} Prestige last week.`,
      bodyVi: `Tuần trước sếp đạt hạng #${lastRank} với ${prestigeWeekly} Prestige.`,
      gems: reward.gems,
      frame: reward.frame,
      titleId: reward.titleId,
      claimed: false,
      ts: nowTs,
    });
  }
  prestigeWeekly = 0;
  prestigeWeekKey = currentWeekKey;
}
// --- VIP recalibration: progress counts BASE purchased gems only ---
// Legacy saves counted first-buy double gems twice; subtract that overcount once
// (each gem pack in purchasedProducts had exactly one doubled first purchase).
// VIP level is then recomputed under the new thresholds; the equipped frame
// clamps to the recomputed level so the UI never shows a locked frame.
const seededPurchasedGems =
  parsed.purchasedGemsTotal ??
  (parsed.vipLevel && parsed.vipLevel > 0 ? VIP_GEM_THRESHOLDS[parsed.vipLevel - 1] : Math.round((parsed.totalSpentUsd ?? 0) * 120));
const doubleBonusOvercount =
  parsed.vipGemsBaseOnly || parsed.purchasedGemsTotal == null
    ? 0
    : GEM_PACKS.filter((p) => (parsed.purchasedProducts ?? []).includes(p.id)).reduce((sum, p) => sum + (p.gems ?? 0), 0);
const basePurchasedGems = Math.max(0, seededPurchasedGems - doubleBonusOvercount);
const recomputedVipLevel = computeVipLevelFromGems(basePurchasedGems);
const migratedState: GameState = {
  ...freshState,
  ...parsed,
  saveVersion: SAVE_VERSION,
  legacyWipeApplied: parsed.legacyWipeApplied ?? false,
  legacyHeroes: { ...(parsed.legacyHeroes ?? {}) },
  // Nhạc nền tắt mặc định: bản lưu cũ chưa qua chuyển đổi này bị đặt về 0 một lần;
  // người chơi tự kéo thanh nhạc trong Cài đặt nếu muốn nghe.
  musicVolume: parsed.musicOffDefaultApplied ? parsed.musicVolume ?? 0 : 0,
  musicOffDefaultApplied: true,
  // Deep-merged nested records (shallow spread would drop new sub-fields).
  account: { ...freshState.account, ...(parsed.account ?? {}) },
  keys: { ...freshState.keys, ...(parsed.keys ?? {}) },
  relics: { ...freshState.relics, ...(parsed.relics ?? {}) },
  secretary: { seen: { ...(parsed.secretary?.seen ?? {}) }, skipped: parsed.secretary?.skipped ?? false },
  battlePass: {
    ...freshState.battlePass,
    ...(parsed.battlePass ?? {}),
    daily: { ...freshState.battlePass.daily, ...(parsed.battlePass?.daily ?? {}) },
    seasonStart: parsed.battlePass?.seasonStart ?? nowTs,
    weeklyClaimed: parsed.battlePass?.weeklyClaimed ?? [],
  },
  universalShards: { ...freshState.universalShards, ...(parsed.universalShards ?? {}) },
  seenEnemies: parsed.seenEnemies ?? [],
  login: { ...freshState.login, ...(parsed.login ?? {}) },
  dailyMissions: { ...freshState.dailyMissions, ...(parsed.dailyMissions ?? {}) },
  starterOfferExpiresAt: parsed.starterOfferExpiresAt ?? 0,
  freePacks: { ...freshState.freePacks, ...(parsed.freePacks ?? {}) },
  freeDailyLastDay: parsed.freeDailyLastDay ?? '',
  shardShop: { ...freshState.shardShop, ...(parsed.shardShop ?? {}) },
  arenaSeason: { ...freshState.arenaSeason, ...(parsed.arenaSeason ?? {}) },
  lastBossPackDay: parsed.lastBossPackDay ?? '',
  dailyDealsDay: parsed.dailyDealsDay ?? localDayKey(nowTs),
  vipDailyLastDay: parsed.vipDailyLastDay ?? '',
  defenseSimLastAt: parsed.defenseSimLastAt ?? nowTs,
  offlineDoubleArmed: parsed.offlineDoubleArmed ?? false,
  arenaDefenseLogs: (parsed.arenaDefenseLogs ?? []).map((l) => ({ ...l, stolenCash: l.stolenCash ?? 0, claimed: l.claimed ?? (l.cashReward ?? 0) <= 0 })),
  arenaTeams: Array.isArray(parsed.arenaTeams) && parsed.arenaTeams.length > 0 ? parsed.arenaTeams : freshState.arenaTeams,
  arenaTeamIdx: Math.min(2, Math.max(0, parsed.arenaTeamIdx ?? 0)),
  arenaHistory: Array.isArray(parsed.arenaHistory) ? parsed.arenaHistory.slice(0, 20) : [],
  arenaRun: { ...freshState.arenaRun, ...(parsed.arenaRun ?? {}) },
  arenaChatEnabled: parsed.arenaChatEnabled ?? true,
  // Legacy accumulatedCash was folded into the gate room above; zero it so
  // the fold does not repeat (and multiply money) on every load.
  accumulatedCash: 0,
  wheelSpinsToday: (parsed.wheelLastDay ?? '') === localDayKey(nowTs) ? parsed.wheelSpinsToday ?? 0 : 0,
  wheelLastDay: localDayKey(nowTs),
  rooms: relockedActive ? branches.global.rooms : migratedRooms,
  cash: relockedActive ? branches.global.cash ?? 0 : (parsed.cash ?? freshState.cash) + removedRoomRefund,
  activeCountry: activeCountryId,
  branches,
  activeRoomIndex: relockedActive ? 0 : migratedActiveRoomIndex,
  ownedHeroes: migratedOwned,
  heroShards,
  levelShardsSpent: parsed.levelShardsSpent ?? {},
  eventPity,
  eventPacksOpened,
  eventSeasonStart,
  eventSeasonIndex,
  eventMilestonesClaimed,
  eventFreePacks,
  prestige: parsed.prestige ?? 0,
  prestigeWeekly,
  prestigeWeekKey,
  profileFrame: parsed.profileFrame ?? 'none',
  // VIP counts base purchased gems only (see recalibration above).
  purchasedGemsTotal: basePurchasedGems,
  vipGemsBaseOnly: true,
  vipLevel: recomputedVipLevel,
  vipFrameId: Math.min(parsed.vipFrameId ?? recomputedVipLevel, recomputedVipLevel),
  titleId: parsed.titleId ?? '',
  mail,
};
// --- Per-company progression migration: seed branch hero levels / LLv ---
{
  const activeBranch = migratedState.branches[migratedState.activeCountry];
  if (activeBranch && Object.keys(activeBranch.heroLevels ?? {}).length === 0) {
    const seeded: Record<string, number> = {};
    for (const o of Object.values(migratedState.ownedHeroes)) seeded[o.heroId] = o.level;
    activeBranch.heroLevels = seeded;
    activeBranch.branchLevel = parsed.playerLevel ?? 1;
    activeBranch.branchXp = parsed.playerXp ?? 0;
    activeBranch.levelShardsSpent = { ...(parsed.levelShardsSpent ?? {}) };
  }
  for (const c of COUNTRIES) {
    const b = migratedState.branches[c.id];
    if (!b) continue;
    b.heroLevels = b.heroLevels ?? {};
    b.levelShardsSpent = b.levelShardsSpent ?? {};
    if (c.id !== migratedState.activeCountry && b.unlocked && !b.sold && Object.keys(b.heroLevels).length === 0) {
      // Legacy saves earned with global hero levels everywhere: seed them so
      // kept companies do not collapse to level 1 on migration.
      const seeded: Record<string, number> = {};
      for (const o of Object.values(migratedState.ownedHeroes)) seeded[o.heroId] = o.level;
      b.heroLevels = seeded;
    }
  }
  migratedState.playerLevel = activeBranch?.branchLevel ?? migratedState.playerLevel;
  migratedState.playerXp = activeBranch?.branchXp ?? migratedState.playerXp;
  migratedState.levelShardsSpent = { ...(activeBranch?.levelShardsSpent ?? {}) };
}
// Season rollovers + daily grants + offline Arena raids, then passive income.
let finalState = rollArenaSeason(rollBattlePassSeason(migratedState, nowTs), nowTs);
finalState = applyDailySystems(finalState, nowTs).state;
finalState = simulateDefenseRaids(finalState, nowTs);
// Kept (non-active) companies earned 50% while away, capped 12h (24h with Monthly Card).
// --- Owner orders 07/12/2026: open world + legacy hero/enemy wipe ---
// Unconditional (NOT the TEST_UNLOCK_ALL switch): every loaded save gets
// all 10 rooms open in the active company and in every branch, and every
// country/branch of Global HQ open. Legacy heroes and enemies are wiped
// from the save. The rebuilt characters #1–#15 are the new roster, so
// they (and only they) survive loading with their levels, stars, shards
// and equipment intact; normalizeRoomStaff then enforces the owner's
// 08/12/2026 one-person-per-room rule by returning extras to the roster.
const isRebuiltCharacter = (id: string) => /^char-(0[1-9]|1[0-5])$/.test(id) && Boolean(HERO_BY_ID[id]);
const wipeAlreadyApplied = parsed.legacyWipeApplied === true || (parsed.saveVersion ?? 0) >= 5;
for (const r of finalState.rooms) r.unlocked = true;
for (const b of Object.values(finalState.branches)) {
  b.unlocked = true;
  for (const r of b.rooms ?? []) r.unlocked = true;
}
if (!wipeAlreadyApplied) {
  // One-time legacy wipe (save v5): snapshot removed heroes into
  // legacyHeroes and refund their shards as Universal Shards instead of
  // silently deleting progress. The flag below makes this run exactly
  // once — future characters (char-16+) are never filtered out again.
  const removedHeroes = Object.fromEntries(
    Object.entries(finalState.ownedHeroes).filter(([id]) => !isRebuiltCharacter(id))
  );
  finalState.legacyHeroes = { ...(finalState.legacyHeroes ?? {}), ...removedHeroes };
  const universal = { ...finalState.universalShards };
  for (const [id, owned] of Object.entries(removedHeroes)) {
    const rarity = (HERO_BY_ID[id]?.rarity ?? 'common') as Rarity;
    const refund = Math.max(finalState.heroShards[id] ?? 0, owned.shards ?? 0)
      + (finalState.levelShardsSpent[id] ?? 0);
    if (refund > 0) universal[rarity] = (universal[rarity] ?? 0) + refund;
  }
  finalState.universalShards = universal;
  const preservedCharacters = normalizeRoomStaff(
    Object.fromEntries(Object.entries(finalState.ownedHeroes).filter(([id]) => isRebuiltCharacter(id)))
  );
  finalState.ownedHeroes = preservedCharacters;
  finalState.heroShards = Object.fromEntries(
    Object.entries(finalState.heroShards).filter(([id]) => isRebuiltCharacter(id))
  );
  finalState.levelShardsSpent = Object.fromEntries(
    Object.entries(finalState.levelShardsSpent).filter(([id]) => isRebuiltCharacter(id))
  );
  for (const b of Object.values(finalState.branches)) {
    b.heroLevels = Object.fromEntries(Object.entries(b.heroLevels ?? {}).filter(([id]) => isRebuiltCharacter(id)));
    b.levelShardsSpent = Object.fromEntries(Object.entries(b.levelShardsSpent ?? {}).filter(([id]) => isRebuiltCharacter(id)));
    for (const o of Object.values(preservedCharacters)) {
      if (b.heroLevels[o.heroId] === undefined) b.heroLevels[o.heroId] = o.level;
    }
  }
  finalState.seenEnemies = [];
  finalState.arenaTeams = freshState.arenaTeams;
  finalState.arenaDefenseLogs = [];
  finalState.arenaHistory = [];
  finalState.arenaRun = { ...freshState.arenaRun };
  if (finalState.tutorialStep === 0) finalState.tutorialStep = 1;
} else {
  // Wipe already applied in a previous save: keep every owned hero
  // (including future char-16+), only enforce one-person-per-room.
  finalState.ownedHeroes = normalizeRoomStaff(finalState.ownedHeroes);
}
finalState.legacyWipeApplied = true;
// --- Starter backfill (10/12/2026): saves created/wiped before the
// starter seed (preview showed Nhân sự 0/15, hero #1 missing from
// Security) get the missing char-01..15 at Lv1, #1–#9 into their
// rooms while empty. Existing progress/cash untouched.
finalState.ownedHeroes = normalizeRoomStaff(ensureStarterHeroes(finalState.ownedHeroes));
for (const b of Object.values(finalState.branches)) {
  b.heroLevels = b.heroLevels ?? {};
  for (const o of Object.values(finalState.ownedHeroes)) {
    if (b.heroLevels[o.heroId] === undefined) b.heroLevels[o.heroId] = o.level;
  }
}
// --- Sanitize: pets + numeric fields (hand-edited/corrupt saves) ---
{
  const finiteNonNeg = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
  finalState.cash = finiteNonNeg(finalState.cash);
  finalState.gems = finiteNonNeg(finalState.gems);
  for (const k of Object.keys(finalState.keys) as AuditChestTier[]) {
    finalState.keys[k] = Math.floor(finiteNonNeg(finalState.keys[k]));
  }
  for (const r of Object.keys(finalState.universalShards) as Rarity[]) {
    finalState.universalShards[r] = Math.floor(finiteNonNeg(finalState.universalShards[r]));
  }
  const knownPets = new Set(Object.keys(PET_BY_ID));
  finalState.unlockedPets = [...new Set((finalState.unlockedPets ?? []).filter((id) => knownPets.has(id)))];
  const unlockedSet = new Set<string>(finalState.unlockedPets);
  const maxPets = finalState.vipLevel >= 5 ? 3 : 2;
  for (const b of Object.values(finalState.branches)) {
    b.equippedPets = [...new Set((b.equippedPets ?? []).filter((id) => knownPets.has(id) && unlockedSet.has(id)))].slice(0, maxPets);
    b.cash = finiteNonNeg(b.cash);
  }
}
return accruePassiveIncome(finalState, nowTs);
  } catch {
    if (!fromBackup) {
      // Never silently overwrite a broken save: stash the raw payload
      // under _corrupt first, then fall back to the _backup copy.
      try {
        if (rawSave) localStorage.setItem(SAVE_CORRUPT_KEY, rawSave);
      } catch { /* storage full/blocked: still try backup */ }
      try {
        if (localStorage.getItem(SAVE_BACKUP_KEY)) return loadSaveInternal(true);
      } catch { /* fall through to fresh */ }
    }
    return createInitialState(false);
  }
}

export default function App() {
  const [state, setState] = useState<GameState>(loadSavedState);
  // Exactly one staff member per room: return any extra assigned staff
  // to the roster after hires/assignments or loading an older save.
  useEffect(() => {
    const normalized = normalizeRoomStaff(state.ownedHeroes);
    const changed = Object.values(state.ownedHeroes).some((o) => normalized[o.heroId]?.assignedRoomId !== o.assignedRoomId);
    if (changed) setState((prev) => ({ ...prev, ownedHeroes: normalizeRoomStaff(prev.ownedHeroes) }));
  }, [state.ownedHeroes]);
  const [enteredGame, setEnteredGame] = useState<boolean>(
    // Returning players still pass the splash → title → Continue screen;
    // only the optional sandbox test mode jumps straight in.
    () => state.testMode
  );

  const [modalStack, setModalStack] = useState<ActiveModal[]>([]);
  const activeModal: ActiveModal = modalStack[modalStack.length - 1] ?? null;
  const setActiveModal = (m: ActiveModal) => {
    if (m === null) setModalStack((s) => s.slice(0, -1));
    else setModalStack((s) => (s[s.length - 1] === m ? s : [...s, m]));
  };
  // The full shop (cart button) still opens pre-focused on one tab.
  const [shopFocus, setShopFocus] = useState<{
    tab: ShopTab;
    packSubTab?: 'standard' | 'event' | 'shards';
    vip: boolean;
    nonce: number;
  }>({ tab: 'packs', vip: false, nonce: 0 });
  const openShopAt = (
    tab: ShopTab,
    opts?: { packSubTab?: 'standard' | 'event' | 'shards'; vip?: boolean }
  ) => {
    sfx.click();
    setShopFocus((f) => ({
      tab,
      packSubTab: opts?.packSubTab,
      vip: opts?.vip ?? false,
      nonce: f.nonce + 1,
    }));
    setActiveModal('shop');
  };
  // Standalone shortcut panels (Bố 07/12/2026, mở rộng): every shortcut —
  // HUD cash / gems / avatar, the stage-edge Battle Pass cell and the VIP
  // panel's quick links — opens its OWN panel with only that section's
  // content, never the whole shop.
  type ShopPanelKind = 'cash' | 'gems' | 'vip' | 'pass' | 'deals' | 'offers' | 'packs' | 'shards';
  const [shopPanel, setShopPanel] = useState<ShopPanelKind | null>(null);
  const openPanel = (p: ShopPanelKind) => {
    sfx.click();
    setShopPanel(p);
  };
  const handlePanelQuickLink = (target: VipQuickLink) => {
    if (target === 'freeDaily') setShopPanel('packs');
    else if (target === 'starter' || target === 'monthly') setShopPanel('offers');
    else setShopPanel(target);
  };
  const [activeBattle, setActiveBattle] = useState<BattleLaunchConfig | null>(null);
  const [battleSeenBefore, setBattleSeenBefore] = useState<EnemyType[]>([]);
  const activeBattleRef = useRef<BattleLaunchConfig | null>(null);
  activeBattleRef.current = activeBattle;
  const [offlinePopup, setOfflinePopup] = useState<{
    earned: number;
    hours: number;
    ratePct: number;
  } | null>(null);
  const [chestResult, setChestResult] = useState<{
    tier: AuditChestTier;
    // Flip sequence (ascending rarities); the LAST entry is the prize.
    sequence: Rarity[];
    rarity: Rarity;
    shardsGained: number;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Real-time room-by-room simulation refs
  const staffSimsRef = useRef<LiveStaffSim[]>([]);
  const spawnLaneRef = useRef(0);
  const enemySimsRef = useRef<LiveEnemySim[]>([]);
  const projectilesRef = useRef<StageProjectile[]>([]);
  const trapSimsRef = useRef<Record<string, TrapSim>>({});
  const floatsRef = useRef<RoomFloatText[]>([]);
  const roomRatesRef = useRef<number[]>([]);
  const ringsRef = useRef<RoomFxRing[]>([]);
  const activeAuditWaveRef = useRef<{
    active: boolean;
    pendingSubWaves: { delay: number; enemies: { type: keyof typeof ENEMY_BY_ID; count: number }[] }[];
    isMega: boolean;
    streakTarget: number;
    goldEarned: number;
    kills: number;
    totalEnemyHp: number;
    earlyCall: boolean;
    shredderCharges: number;
    waveGoldEstimate: number;
    // Campaign waves (Bố 09/12/2026): choosing a stage sends stronger
    // waves into the real company rooms — no formation screen.
    kind: 'audit' | 'campaign';
    enemyLevel: number;
    stageNum: number;
    stageCountry: CountryId;
    unlockHeroId?: string;
  }>({
    active: false,
    pendingSubWaves: [],
    isMega: false,
    streakTarget: 1,
    goldEarned: 0,
    kills: 0,
    totalEnemyHp: 0,
    earlyCall: false,
    shredderCharges: 1,
    waveGoldEstimate: 100,
    kind: 'audit',
    enemyLevel: 1,
    stageNum: 0,
    stageCountry: 'global' as CountryId,
  });

  const stateRef = useRef(state);
  stateRef.current = state;
  const lastPassiveRef = useRef(0);

  const lang = state.language;
  const branch = state.branches[state.activeCountry];
  const incomePerSec = useMemo(() => getCompanyIncomePerSec(state, computePassiveIncomeMult(state)), [state]);
  const totalStoredCash = useMemo(
    () => state.rooms.reduce((sum, r) => sum + (r.unlocked ? Math.floor(r.storedCash ?? 0) : 0), 0),
    [state.rooms]
  );

  useEffect(() => {
    sfx.setEnabled(state.soundEnabled);
    sfx.sfxVolume = state.sfxVolume / 100;
    sfx.setMusicVolume(state.musicVolume / 100);
  }, [state.soundEnabled, state.sfxVolume, state.musicVolume]);

  // Background music starts once the player enters the game (autoplay-safe:
  // the Continue tap is the user gesture that unlocks the AudioContext).
  useEffect(() => {
    if (enteredGame && state.soundEnabled && state.musicVolume > 0) {
      sfx.startMusic();
    } else {
      sfx.stopMusic();
    }
  }, [enteredGame, state.soundEnabled, state.musicVolume]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2500);
  };

  // Room-frame guard (07/12/2026, phase 2): rebuilt-character sprites
  // are wide — measured visible half-width at room height 124px:
  // #12 88, #13 76, #15 72, #10 69, #11 54, #08 52, #05/#09 50,
  // #07 49, #03/#06/#14 44, #01/#04 40, #02 33 (from
  // public/sprites/char-NN/office-facing-left.webp alpha bounds).
  // Formation centres must stay inside the 460px room or the sprite
  // paints over the gold frame into the next room (#10 overflow in
  // Security, phase-1 QC). Other heroes default to 64px.
  const ROOM_STAFF_HALF_WIDTH: Record<string, number> = {
    'char-01': 40, 'char-02': 33, 'char-03': 44, 'char-04': 40, 'char-05': 50,
    'char-06': 44, 'char-07': 49, 'char-08': 52, 'char-09': 50, 'char-10': 69,
    'char-11': 54, 'char-12': 88, 'char-13': 76, 'char-14': 44, 'char-15': 72,
  };
  // Sync live patrolling staff objects whenever ownedHeroes / rooms change.
  // Combat stats include passive bonuses (team aggregation) + pet ATK.
  useEffect(() => {
    const existingMap = new Map(staffSimsRef.current.map((s) => [s.heroId, s]));
    const nextList: LiveStaffSim[] = [];
    const assignedStaff = ROOMS.flatMap((r) => getAssignedStaffForRoom(r.id, state.ownedHeroes));
    const staffEntries = assignedStaff
      .map((o) => ({ def: HERO_BY_ID[o.heroId], owned: o }))
      .filter((x): x is { def: HeroDef; owned: OwnedHero } => Boolean(x.def));
    const agg = aggregatePassives(staffEntries);
    const petAtkPct = getPetBonuses(state).atkPct;
    for (const owned of assignedStaff) {
      if (!owned.assignedRoomId) continue;
      const roomDef = ROOM_BY_ID[owned.assignedRoomId];
      const heroDef = HERO_BY_ID[owned.heroId];
      if (!roomDef || !heroDef) continue;
      const bonuses = { ...(agg.perHero[owned.heroId] ?? {}), atkPct: Math.min(50, (agg.perHero[owned.heroId]?.atkPct ?? 0) + petAtkPct) };
      const stats = getHeroCombatStats(heroDef, owned, state.relics, bonuses);
      const maxHp = stats.hp;
      const atk = stats.atk;

      const prev = existingMap.get(owned.heroId);
      if (prev && prev.roomId === owned.assignedRoomId) {
        const slotInRoom = nextList.filter((s) => s.roomId === owned.assignedRoomId).length;
        nextList.push({
          ...prev,
          patrolHomeX: STAGE_STAFF_X - slotInRoom * 44,
          maxHp,
          hp: Math.min(maxHp, prev.hp > 0 ? prev.hp : maxHp),
          atk,
          rangePx: Math.max(46, stats.range * 54),
          aspd: stats.aspd,
          crit: stats.crit,
          critDmg: stats.critDmg,
          manaGainMult: stats.manaGainMult,
          dmgTakenMult: stats.dmgTakenMult,
          healMult: stats.healMult,
          skillDmgMult: stats.skillDmgMult,
          isSacrifice: heroDef.roomRole === 'sacrifice',
        });
      } else {
        // Formation slot: the room's one staff member stands on the floor
        // (lead at the front line, the rest stepped back) instead of stacking.
        const slotInRoom = nextList.filter((s) => s.roomId === owned.assignedRoomId).length;
        nextList.push({
          heroId: owned.heroId,
          roomId: owned.assignedRoomId,
          x: STAGE_STAFF_X - slotInRoom * 44,
          y: STAGE_BASELINE_Y,
          depth: 0.5,
          homeDepth: 0.5,
          homeX: STAGE_STAFF_X,
          vx: 0,
          dir: -1,
          hp: maxHp,
          maxHp,
          atk,
          rangePx: Math.max(46, stats.range * 54),
          aspd: stats.aspd,
          crit: stats.crit,
          critDmg: stats.critDmg,
          mana: 0,
          stacks: 0,
          empowered: false,
          lastHitAt: 0,
          cooldown: 0.2,
          knockedOut: false,
          isSacrifice: heroDef.roomRole === 'sacrifice',
          hitFlashUntil: 0,
          attackAnimUntil: 0,
          castUntil: 0,
          stunUntil: 0,
          boundUntil: 0,
          shield: 0,
          shieldUntil: 0,
          tauntUntil: 0,
          buffAspdPct: 0,
          buffUntil: 0,
          manaGainMult: stats.manaGainMult,
          dmgTakenMult: stats.dmgTakenMult,
          healMult: stats.healMult,
          skillDmgMult: stats.skillDmgMult,
          patrolHomeX: STAGE_STAFF_X - slotInRoom * 44,
        });
      }
    }
    // Floor formation per room: one staff member at the classic post.
    // (assignRoomFormation still spreads safely if data ever contains
    // extras before normalization runs.)
    const byRoom = new Map<string, LiveStaffSim[]>();
    for (const s of nextList) {
      const arr = byRoom.get(s.roomId) ?? [];
      arr.push(s);
      byRoom.set(s.roomId, arr);
    }
    for (const arr of byRoom.values()) {
      // Width-aware spread (08/12): centres spaced by each sprite's
      // real half-width so nobody hides behind a teammate and nobody
      // paints over the 460px frame — see assignRoomFormation.
      const slots = assignRoomFormation(
        arr.map((s) => ({
          role: HERO_BY_ID[s.heroId]?.role,
          halfWidth: ROOM_STAFF_HALF_WIDTH[s.heroId] ?? 64,
        })),
        ROOM_W
      );
      arr.forEach((s, i) => {
        const cx = slots[i].x;
        s.homeX = cx;
        s.homeDepth = slots[i].depth;
        s.patrolHomeX = cx;
        if (!existingMap.has(s.heroId)) {
          s.x = cx;
          s.depth = slots[i].depth;
          s.y = roomFloorY(s.depth);
        }
      });
    }
    staffSimsRef.current = nextList;
  }, [state.ownedHeroes, state.relics, state.branches]);

  // Offline earnings are granted immediately at boot (closing the popup can
  // never lose them); the popup is informational only.
  const offlineGrantedRef = useRef(false);
  useEffect(() => {
    if (!enteredGame || offlineGrantedRef.current) return;
    offlineGrantedRef.current = true;
    const now = Date.now();
    const elapsedSec = Math.floor((now - state.lastActiveTimestamp) / 1000);
    if (elapsedSec >= 30) {
      const { earned, cappedSeconds, rate } = computeOfflineEarnings(incomePerSec, elapsedSec, state);
      const total = state.offlineDoubleArmed ? earned * 2 : earned;
      if (total >= 5) {
        setState((p) => ({ ...p, cash: p.cash + total, offlineDoubleArmed: false }));
        setOfflinePopup({
          earned: total,
          hours: Number((cappedSeconds / 3600).toFixed(1)),
          ratePct: Math.round(rate * 100),
        });
      }
    }
  }, [enteredGame]);

  // Autosave (7s, only when state changed) with _backup rotation:
  // the previous main save is copied to _backup before each overwrite,
  // so a corrupt write never destroys the only copy. Save on hide/close.
  const lastSavedStateRef = useRef<GameState | null>(null);
  const saveNow = (force = false) => {
    if (!force && lastSavedStateRef.current === stateRef.current) return;
    try {
      const snap = snapshotActive(stateRef.current);
      const json = JSON.stringify({
        ...snap,
        lastActiveTimestamp: Date.now(),
        account: { ...snap.account, cloudStatus: 'saved', lastSyncAt: Date.now() },
      });
      const prev = localStorage.getItem(SAVE_KEY);
      if (prev && prev !== json) {
        try {
          JSON.parse(prev);
          localStorage.setItem(SAVE_BACKUP_KEY, prev);
        } catch { /* previous save already corrupt: keep older backup */ }
      }
      localStorage.setItem(SAVE_KEY, json);
      lastSavedStateRef.current = stateRef.current;
    } catch {
      showToast(t(stateRef.current.language, 'err_save_failed'));
    }
  };
  useEffect(() => {
    const saveTimer = setInterval(() => saveNow(), 7000);
    const onVis = () => {
      if (document.visibilityState === 'hidden') saveNow(true);
    };
    document.addEventListener('visibilitychange', onVis);
    const onUnload = () => saveNow(true);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      clearInterval(saveTimer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, []);

  const grantXp = (prev: GameState, xpGain: number): GameState => {
    let lv = prev.playerLevel;
    let xp = prev.playerXp + xpGain;
    while (xp >= xpRequiredForLevel(lv)) {
      xp -= xpRequiredForLevel(lv);
      lv += 1;
    }
    return { ...prev, playerLevel: lv, playerXp: xp };
  };

  // Daily counters drive Battle Pass daily missions (auto-granted points)
  // and daily gem missions (auto-granted gems). Legacy mission ids map onto
  // counters so older call sites keep working.
  const LEGACY_MISSION_COUNTER: Record<string, string> = {
    m_collect: 'collect',
    m_upgrade: 'upgrade',
    m_audit: 'auditWin',
    m_stage: 'stageWin',
    m_wheel: 'wheel',
  };

  const grantBpPoints = (prev: GameState, points: number): GameState => ({
    ...prev,
    battlePass: { ...prev.battlePass, points: prev.battlePass.points + points },
  });

  const bumpDaily = (prev: GameState, counter: string, delta: number): GameState => {
    const today = localDayKey(Date.now());
    let next: GameState =
      prev.dailyMissions.day === today
        ? prev
        : { ...prev, dailyMissions: { day: today, counts: {}, claimed: [] } };
    const counts = { ...next.dailyMissions.counts, [counter]: (next.dailyMissions.counts[counter] ?? 0) + delta };
    const claimed = [...next.dailyMissions.claimed];
    let gems = next.gems;
    for (const m of DAILY_GEM_MISSIONS) {
      if (m.counter === counter && counts[counter] >= m.target && !claimed.includes(m.id)) {
        claimed.push(m.id);
        gems += m.gems;
      }
    }
    next = { ...next, gems, dailyMissions: { day: today, counts, claimed } };
    // Battle Pass daily missions: points granted once when the target is met.
    const wk = mondayWeekKey(Date.now());
    const weeklyKey = `weekly:${wk}`;
    const bpCounts = {
      ...next.battlePass.missionsCompleted,
      [counter]: (next.battlePass.missionsCompleted[counter] ?? 0) + delta,
    };
    const bpClaimed = [...next.battlePass.missionsClaimed];
    let points = next.battlePass.points;
    for (const m of BATTLE_PASS_DAILY_MISSIONS) {
      if (m.counter === counter && bpCounts[counter] >= m.target && !bpClaimed.includes(m.id)) {
        bpClaimed.push(m.id);
        points += m.points;
        bpCounts[weeklyKey] = (bpCounts[weeklyKey] ?? 0) + 1;
      }
    }
    // Weekly mission: 15 daily-mission completions in the week → +300 once.
    let weeklyClaimed = next.battlePass.weeklyClaimed ?? [];
    if ((bpCounts[weeklyKey] ?? 0) >= BATTLE_PASS_WEEKLY_TARGET && !weeklyClaimed.includes(wk)) {
      weeklyClaimed = [...weeklyClaimed, wk];
      points += BATTLE_PASS_WEEKLY_POINTS;
    }
    next = {
      ...next,
      battlePass: { ...next.battlePass, missionsCompleted: bpCounts, missionsClaimed: bpClaimed, points, weeklyClaimed },
    };
    return next;
  };

  const bumpMission = (prev: GameState, missionId: string, delta: number): GameState =>
    bumpDaily(prev, LEGACY_MISSION_COUNTER[missionId] ?? missionId, delta);

  // Battle Pass activity points: wave wins +10 (cap 100/day), Arena +15 (cap 75/day).
  const grantBpActivity = (prev: GameState, kind: 'wave' | 'arena'): GameState => {
    const today = localDayKey(Date.now());
    const daily = prev.battlePass.daily.day === today ? prev.battlePass.daily : { day: today, wavePts: 0, arenaPts: 0 };
    if (kind === 'wave' && daily.wavePts >= 100) return { ...prev, battlePass: { ...prev.battlePass, daily } };
    if (kind === 'arena' && daily.arenaPts >= 75) return { ...prev, battlePass: { ...prev.battlePass, daily } };
    const pts = kind === 'wave' ? 10 : 15;
    const nextDaily = kind === 'wave' ? { ...daily, wavePts: daily.wavePts + pts } : { ...daily, arenaPts: daily.arenaPts + pts };
    return {
      ...prev,
      battlePass: { ...prev.battlePass, points: prev.battlePass.points + pts, daily: nextDaily },
    };
  };

  const [waveActive, setWaveActive] = useState(false);
  const [waveLabel, setWaveLabel] = useState('');
  const [shredderUsed, setShredderUsed] = useState(false);

  const launchAuditWave = (earlyCall = false) => {
    if (ENEMIES.length === 0) return;
    const cur = stateRef.current;
    if (activeAuditWaveRef.current.active) return;
    const streakTarget = cur.auditStreak + 1;
    const unlockedCount = cur.rooms.filter((r) => r.unlocked).length;
    const squad = buildScheduledAuditSquad(Math.max(1, cur.playerLevel), cur.auditStreak, unlockedCount);
    const pendingSubWaves = Array.from({ length: squad.wavesCount }, (_, idx) => ({
      delay: idx === 0 ? 0.4 : 7.5 * idx,
      enemies: squad.enemies,
    }));
    activeAuditWaveRef.current = {
      active: true,
      pendingSubWaves,
      isMega: squad.isMega,
      streakTarget,
      goldEarned: 0,
      kills: 0,
      totalEnemyHp: 0,
      earlyCall,
      shredderCharges: 1,
      waveGoldEstimate: Math.max(60, Math.round(getCompanyIncomePerSec(cur) * 12)),
      kind: 'audit',
      enemyLevel: streakTarget,
      stageNum: 0,
      stageCountry: cur.activeCountry,
    };
    setWaveLabel('');
    setWaveActive(true);
    setShredderUsed(false);
    sfx.skill();
    showToast(squad.isMega ? `${t(lang,'megaAuditWave')} #${streakTarget} ${t(lang,'atSecurityGate')}` : `${t(lang,'taxAuditIncoming')} #${streakTarget}`);
    if (!cur.secretary.seen.audit_warning && !cur.secretary.skipped && !cur.testMode) {
      setSecretaryScript('audit_warning');
    }
  };

  const handleCallAuditNow = () => {
    if (activeAuditWaveRef.current.active) return;
    if (ENEMIES.length === 0) return;
    if (state.gems < 10) {
      showToast(t(lang, 'err_insufficient_gems'));
      return;
    }
    setState((p) => ({ ...p, gems: p.gems - 10 }));
    launchAuditWave(true);
  };

  const handleRebuyShredder = () => {
    const waveCtrl = activeAuditWaveRef.current;
    if (!waveCtrl.active || waveCtrl.shredderCharges > 0) return;
    const cost = shredderRebuyCost(waveCtrl.waveGoldEstimate);
    if (state.cash < cost) {
      showToast(t(lang, 'err_insufficient_cash'));
      return;
    }
    setState((p) => ({ ...p, cash: p.cash - cost }));
    waveCtrl.shredderCharges = 1;
    setShredderUsed(false);
    sfx.coin();
  };

  // Main loop: room production cycles + room-by-room audit combat.
  // Income uses real elapsed time (background tabs keep accruing); combat
  // uses a clamped step so throttled timers cannot teleport actors.
  const lastTickRef = useRef(Date.now());
  // Tick/render split (goi A): simulation still steps every 150ms in
  // refs, but React state (rooms + clock) flushes at most once per
  // second — ~85% fewer full-tree renders. roomsSimRef is the sim's
  // source of truth between flushes; external room changes (collect,
  // upgrade, branch switch) are adopted when state.rooms identity
  // differs from both the sim copy and the last flushed copy.
  const roomsSimRef = useRef<RoomState[] | null>(null);
  const lastFlushedRoomsRef = useRef<RoomState[] | null>(null);
  const lastUiFlushRef = useRef(0);
  const lastNowMsRef = useRef(0);
  useEffect(() => {
    const interval = setInterval(() => {
      const cur = stateRef.current;
      const now = Date.now();
      const elapsed = Math.max(0, (now - lastTickRef.current) / 1000);
      lastTickRef.current = now;
      const incomeDt = Math.min(3600, elapsed);
      const dt = Math.min(0.3, Math.max(0.001, elapsed));
      const timeSec = performance.now() / 1000;
      if (now - lastNowMsRef.current >= 1000) {
        lastNowMsRef.current = now;
        setNowMs(now);
      }
      if (!roomsSimRef.current || (cur.rooms !== roomsSimRef.current && cur.rooms !== lastFlushedRoomsRef.current)) {
        roomsSimRef.current = cur.rooms;
      }

      // 1. Scheduled idle audits: first at 60s, then every 150s (VIP-shortened).
      //    Held back until at least one staff member is on duty.
      const waveCtrl0 = activeAuditWaveRef.current;
      if (enteredGame && !waveCtrl0.active && !activeBattleRef.current && now >= cur.nextAuditAt) {
        const hasStaff = Object.values(cur.ownedHeroes).some((o) => o.assignedRoomId);
        if (hasStaff) {
          launchAuditWave(false);
        } else {
          setState((p) => ({ ...p, nextAuditAt: now + 30_000 }));
        }
      }

      // 2. Per-room production cycles + boss $1/s×CTF baseline → uncapped stored cash.
      const passiveMult = computePassiveIncomeMult(cur);
      const nextRooms = (roomsSimRef.current ?? cur.rooms).map((r, rIdx) => {
        if (!r.unlocked) {
          roomRatesRef.current[rIdx] = 0;
          return r;
        }
        const def = ROOM_BY_ID[r.id];
        const staff = getAssignedStaffForRoom(r.id, cur.ownedHeroes);
        const speedBoost = cur.motivationSpeedUntil > now;
        const cyc = roomEffectiveCycleSec(def, r, staff, cur.relics, speedBoost, cur.vipLevel);
        const pay = roomCyclePayout(def, r, staff, cur, passiveMult);
        const inheritedSpeed = def.id === 'gate' ? 0 : cur.branches[cur.activeCountry]?.inheritedSpeedPerRoom ?? 0;
        const roomRatePerSec = pay / cyc + (def.id === 'security' ? bossIncomePerSec(cur.activeCountry) : 0) + inheritedSpeed;
        roomRatesRef.current[rIdx] = roomRatePerSec;
        let prog = r.cycleProgressSec + incomeDt;
        if (prog >= cyc) prog = prog % cyc;
        // Money bar: accrue this room's $/s toward its FIXED payout cap
        // (def.basePayout — never changes with upgrades; upgrades only
        // raise the rate, so the bar fills faster). Bar period = cap /
        // rate. Each full bar pays out exactly the cap as a float (in
        // saturation, several bars can complete per tick and batch into
        // one float). Cash itself still accrues continuously into
        // storedCash at the same rate — total $/s is unchanged; only
        // the payout rhythm + the Pixi bar display changed, and both
        // read this same moneyBarAccrued field so they never drift.
        const cap = def.basePayout;
        let barAccrued = r.moneyBarAccrued ?? 0;
        if (cap > 0 && roomRatePerSec > 0) {
          barAccrued += roomRatePerSec * incomeDt;
          const bars = Math.floor(barAccrued / cap);
          if (bars >= 1) {
            barAccrued -= bars * cap;
            // Payout float only pops in the Accounting room (Bố's order
            // 06/12/2026). Other rooms still pay into storedCash at the
            // same rate — they just don't show the float.
            if (r.id === 'accounting') {
              floatsRef.current.push({
                worldX: rIdx * ROOM_STRIDE + ROOM_W * 0.55,
                y: 120,
                text: `+${formatMoney(bars * cap)}`,
                color: '#FFD23F',
                age: 0,
              });
            }
          }
        } else {
          barAccrued = 0;
        }
        return {
          ...r,
          cycleProgressSec: prog,
          moneyBarAccrued: barAccrued,
          storedCash: (r.storedCash ?? 0) + roomRatePerSec * incomeDt,
        };
      });

      roomsSimRef.current = nextRooms;

      // 3. Advance Room-by-Room Tax Audit Combat
      const waveCtrl = activeAuditWaveRef.current;
      const highestUnlockedIdx = cur.rooms.reduce((m, r, i) => (r.unlocked ? i : m), 0);
      const TILE_PX = 54;

      if (waveCtrl.active) {
        // Spawn pending sub-waves from Room #1 left entrance
        const toSpawn = waveCtrl.pendingSubWaves.filter((pw) => pw.delay <= 0);
        waveCtrl.pendingSubWaves = waveCtrl.pendingSubWaves
          .filter((pw) => pw.delay > 0)
          .map((pw) => ({ ...pw, delay: pw.delay - dt }));

        const spawnEnemy = (type: EnemyType, roomIndex: number, worldX: number, hpScale = 1) => {
          const eDef = ENEMY_BY_ID[type];
          const elitePassive = eDef.isBoss || waveCtrl.kind === 'campaign' ? undefined : rollElite(waveCtrl.streakTarget);
          const stats = getEnemyStats(eDef.baseHp, eDef.baseAtk, Math.max(1, waveCtrl.enemyLevel), cur.activeCountry, Boolean(elitePassive), eDef.isBoss);
          const hp = Math.round(stats.hp * hpScale);
          waveCtrl.totalEnemyHp += hp;
          const lane = eDef.isBoss ? 1 : spawnLaneRef.current % ENEMY_LANES.length;
          spawnLaneRef.current += 1;
          const depth = eDef.isBoss ? 0.46 : ENEMY_LANES[lane];
          enemySimsRef.current.push({
            uid: `aud_${Date.now()}_${Math.random()}`,
            type,
            roomIndex,
            worldX,
            y: roomFloorY(depth),
            depth,
            lane,
            hp,
            maxHp: hp,
            atk: Math.round(stats.atk * (elitePassive === 'brutal' ? 1.2 : 1)),
            speedPx: eDef.speed * 42 * (elitePassive === 'swift' ? 1.2 : 1),
            rangePx: Math.max(40, eDef.range * 42),
            cooldown: 0.4,
            hitFlashUntil: 0,
            attackAnimUntil: 0,
            castUntil: 0,
            dyingUntil: 0,
            slowUntil: 0,
            slowPct: 0,
            stunUntil: 0,
            burnUntil: 0,
            burnDps: 0,
            isBoss: Boolean(eDef.isBoss),
            isElite: Boolean(elitePassive),
            gold: getEnemyGold(eDef.goldReward, Math.max(1, waveCtrl.enemyLevel), cur.activeCountry, Boolean(elitePassive), eDef.isBoss),
            mech: { ...freshMechanicState(type, hp, timeSec), elitePassive },
            tauntedBy: null,
          });
        };

        for (const sw of toSpawn) {
          let offset = 0;
          for (const g of sw.enemies) {
            for (let c = 0; c < g.count; c++) {
              const tunnel = g.type === 'tunnel_auditor';
              spawnEnemy(g.type, tunnel ? Math.min(highestUnlockedIdx, 2) : 1, tunnel ? ROOM_STRIDE * 1.6 : ROOM_STRIDE + 16 - offset * 26);
              offset += 1;
            }
          }
        }

        // Traps removed 2026-12-06: no trap logic runs in rooms anymore.

// Shared damage application: staff taking hits (shield absorb, mana +5,
// tank block stacks) and enemies taking hits (armor, stamp shield, reflect).
const goldBonus = computeGoldBonusPct(cur);
const damageStaffSim = (target: (typeof staffSimsRef.current)[number], rawDmg: number) => {
  const tRoomIdx = ROOM_BY_ID[target.roomId]?.order ?? 0;
  const tRoomStart = tRoomIdx * ROOM_STRIDE;
  const tRoomDef = ROOMS[tRoomIdx];
  let dmg = rawDmg * (target.dmgTakenMult ?? 1);
  if (target.shield > 0 && timeSec < target.shieldUntil) {
    const absorb = Math.min(target.shield, dmg);
    target.shield -= absorb;
    dmg -= absorb;
    const heroDef = HERO_BY_ID[target.heroId];
    if (heroDef?.role === 'tank') {
      target.lastHitAt = timeSec; // blocks refresh stack decay
    }
  }
  dmg = Math.max(0, Math.round(dmg));
  target.hp -= dmg;
  target.hitFlashUntil = timeSec + 0.14;
  target.mana = Math.min(100, target.mana + MANA_ON_HURT * (target.manaGainMult ?? 1) * stackManaMult(target.stacks));
  if (dmg > 0) {
    floatsRef.current.push({
      worldX: tRoomStart + target.x,
      y: target.y - 54,
      text: `-${dmg}`,
      color: '#FB7185',
      age: 0,
    });
  }
  if (target.hp <= 0 && !target.knockedOut) {
    target.hp = 0;
    target.knockedOut = true;
    if (target.isSacrifice) {
      const sacBonus = Math.max(40, Math.round(tRoomDef.basePayout * 4));
      waveCtrl.goldEarned += sacBonus;
      floatsRef.current.push({
        worldX: tRoomStart + target.x,
        y: target.y - 72,
        text: `SACRIFICE +${formatMoney(sacBonus)}!`,
        color: '#FF8EC4',
        age: 0,
      });
      for (const mate of staffSimsRef.current) {
        if (mate !== target && !mate.knockedOut && mate.hp > 0 && mate.roomId === target.roomId) {
          mate.atk = Math.round(mate.atk * 1.25);
        }
      }
    }
  }
};

const damageEnemySim = (
  target: (typeof enemySimsRef.current)[number],
  rawDmg: number,
  opts: { ranged?: boolean; empowered?: boolean; skill?: boolean; crit?: boolean; attacker?: (typeof staffSimsRef.current)[number] } = {}
) => {
  if (target.hp <= 0) return;
  // Stamp officer projectile shield blocks ranged basics (not empowered/skills).
  if (target.type === 'stamp_officer' && opts.ranged && !opts.empowered && !opts.skill && target.mech.shieldHp > 0) {
    target.mech.shieldHp -= rawDmg;
    floatsRef.current.push({ worldX: target.worldX, y: target.y - 60, text: 'BLOCKED', color: '#E2E8F0', age: 0 });
    return;
  }
  const dmg = Math.max(1, Math.round(rawDmg * enemyArmorMult(target.type, target.hp, target.maxHp, target.mech.elitePassive)));
  target.hp -= dmg;
  target.hitFlashUntil = timeSec + 0.14;
  // Copycat reflects 35% of marksman basic damage (empowered/skills pierce).
  if (
    target.type === 'copycat_auditor' &&
    opts.attacker &&
    HERO_BY_ID[opts.attacker.heroId]?.role === 'marksman' &&
    !opts.empowered &&
    !opts.skill
  ) {
    damageStaffSim(opts.attacker, Math.round(dmg * 0.35));
  }
  floatsRef.current.push({
    worldX: target.worldX,
    y: target.y - 44,
    text: opts.empowered ? `-${dmg}★` : opts.crit ? `-${dmg}!` : `-${dmg}`,
    color: opts.empowered ? '#FF7A00' : opts.crit ? '#FFD23F' : '#FFFFFF',
    age: 0,
  });
  if (target.hp <= 0 && target.dyingUntil === 0) {
    target.dyingUntil = timeSec + 0.5;
    waveCtrl.kills += 1;
    const tankKill = opts.attacker && HERO_BY_ID[opts.attacker.heroId]?.role === 'tank';
    let gold = target.gold * (tankKill ? 1.25 : 1);
    gold *= 1 + goldBonus.goldPct / 100 + (target.isBoss || target.isElite ? goldBonus.bossGoldPct / 100 : 0);
    if (waveCtrl.earlyCall) gold *= 1.1;
    waveCtrl.goldEarned += Math.round(gold);
    // Audit robot death: signal loss stuns every other enemy briefly.
    if (target.type === 'audit_robot') {
      for (const o of enemySimsRef.current) {
        if (o !== target && o.hp > 0) o.stunUntil = Math.max(o.stunUntil, timeSec + 0.5);
      }
    }
  }
};

// Enemies move room-by-room & fight defending staff
let breachedCompany = false;
const robotAura = enemySimsRef.current.some((e) => e.type === 'audit_robot' && e.hp > 0);
// Floor staging: per room, the front 3 enemies engage; the rest hold queue
// slots behind on staggered lanes and step up when a front slot frees.
const ROOM_ENGAGED_CAP = 3;
const queueAnchor = new Map<string, number>();
{
  const byRoomE = new Map<number, typeof enemySimsRef.current>();
  for (const e of enemySimsRef.current) {
    if (e.hp <= 0 || timeSec < e.mech.undergroundUntil) continue;
    const arr = byRoomE.get(e.roomIndex) ?? [];
    arr.push(e);
    byRoomE.set(e.roomIndex, arr);
  }
  for (const arr of byRoomE.values()) {
    const sorted = [...arr].sort((a, b) => b.worldX - a.worldX);
    sorted.forEach((e, i) => {
      if (i >= ROOM_ENGAGED_CAP) queueAnchor.set(e.uid, sorted[i - 1].worldX - 58);
    });
    // Separation: rear enemy yields so nobody is fully hidden.
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const front = sorted[i];
        const rear = sorted[j];
        const sep = separation({ x: front.worldX, depth: front.depth }, { x: rear.worldX, depth: rear.depth });
        if (sep.pushX !== 0) rear.worldX += sep.pushX * Math.min(1, dt * 6);
        // Engaged inspectors hold their target's floor line (owner rule:
        // the intruder stands on the same line as the hero it faces) —
        // only queued inspectors still take the depth nudge.
        if (sep.depthTarget !== null && queueAnchor.has(rear.uid)) rear.depth = approachDepth(rear.depth, sep.depthTarget, 0.5, dt);
      }
    }
  }
}
for (const e of enemySimsRef.current) {
  if (e.hp <= 0) continue;
  if (e.burnUntil > timeSec) e.hp -= e.burnDps * dt;
  if (e.mech.elitePassive === 'regen') e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.01 * dt);
  if (e.hp <= 0) continue;
  if (timeSec < e.mech.undergroundUntil) continue; // tunnel: still underground
  if (e.stunUntil > timeSec) continue;
  e.y = roomFloorY(e.depth);

  // Boss phases: P2 shield + summon, P3 slam cadence.
  if (e.isBoss) {
    const frac = e.hp / e.maxHp;
    if (e.mech.bossPhase === 1 && frac < 0.66) {
      e.mech.bossPhase = 2;
      e.mech.shieldHp = Math.round(e.maxHp * 0.25);
      for (let i = 0; i < 3; i++) spawnEnemy('tax_officer', e.roomIndex, e.worldX - 30 - i * 24, 0.6);
      floatsRef.current.push({ worldX: e.worldX, y: e.y - 80, text: 'PHASE 2!', color: '#FB7185', age: 0 });
    } else if (e.mech.bossPhase === 2 && frac < 0.33) {
      e.mech.bossPhase = 3;
      e.speedPx *= 1.3;
      floatsRef.current.push({ worldX: e.worldX, y: e.y - 80, text: 'FINAL PHASE!', color: '#FB7185', age: 0 });
    }
  }
  // Stamp officer enrage
  if (e.type === 'stamp_officer' && !e.mech.enraged && e.hp < e.maxHp * 0.3) {
    e.mech.enraged = true;
    e.speedPx *= 1.4;
    e.atk = Math.round(e.atk * 1.4);
  }
  // Sprinter burst
  let speedMult = 1;
  if (e.type === 'tax_sprinter') {
    if (timeSec >= e.mech.burstCooldownAt) {
      e.mech.burstUntil = timeSec + 1;
      e.mech.burstCooldownAt = timeSec + 4;
    }
    if (timeSec < e.mech.burstUntil) speedMult = 1.6;
  }
  if (robotAura && e.type !== 'audit_robot') speedMult *= 1.3;
  const slowF = e.slowUntil > timeSec ? 1 - (e.slowPct || 45) / 100 : 1;

  // Team leader aura heal
  if (e.type === 'team_leader' && timeSec >= e.mech.healTickAt) {
    e.mech.healTickAt = timeSec + 1;
    for (const ally of enemySimsRef.current) {
      if (ally !== e && ally.hp > 0 && ally.roomIndex === e.roomIndex && Math.abs(ally.worldX - e.worldX) < 150) {
        ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * 0.04);
      }
    }
  }
  // Demolition: throw a mini sprinter
  if (e.type === 'demolition_auditor' && timeSec >= e.mech.throwCooldownAt) {
    e.mech.throwCooldownAt = timeSec + 6;
    spawnEnemy('tax_sprinter', e.roomIndex, e.worldX + 40, 0.5);
  }

  // Queued enemies hold their slot behind the front layer (still visible
  // on their lane) instead of piling onto the defenders.
  const anchor = queueAnchor.get(e.uid);
  if (anchor !== undefined && e.worldX < anchor) {
    e.worldX = Math.min(anchor, e.worldX + e.speedPx * slowF * speedMult * dt);
    e.depth = approachDepth(e.depth, ENEMY_LANES[e.lane], 0.6, dt);
    e.y = roomFloorY(e.depth);
    continue;
  }

  const rIdx = Math.min(highestUnlockedIdx, Math.max(0, e.roomIndex));
  const roomDef = ROOMS[rIdx];
  const roomStart = rIdx * ROOM_STRIDE;
  const defenders = staffSimsRef.current.filter(
    (s) => s.roomId === roomDef.id && !s.knockedOut && s.hp > 0
  );

  // Emergency Shredder: fires when an enemy first enters the final room.
  if (rIdx === highestUnlockedIdx && highestUnlockedIdx > 0 && waveCtrl.shredderCharges > 0 && e.worldX > roomStart + 20) {
    waveCtrl.shredderCharges -= 1;
    setShredderUsed(true);
    sfx.skill();
    ringsRef.current.push({ worldX: roomStart + ROOM_W / 2, y: STAGE_BASELINE_Y - 10, r: 30, color: '#FB7185', age: 0 });
    floatsRef.current.push({ worldX: roomStart + ROOM_W / 2, y: STAGE_BASELINE_Y - 90, text: 'SHREDDER!', color: '#FB7185', age: 0 });
    for (const victim of enemySimsRef.current) {
      if (victim.roomIndex !== rIdx || victim.hp <= 0) continue;
      if (victim.isBoss) {
        victim.hp -= Math.round(victim.maxHp * SHREDDER_BOSS_HP_PCT);
        victim.worldX = Math.max(roomStart + 10, victim.worldX - 3 * TILE_PX);
      } else {
        victim.hp = 0;
        victim.dyingUntil = timeSec + 0.4;
        waveCtrl.kills += 1;
        waveCtrl.goldEarned += victim.gold;
      }
    }
    continue;
  }

  if (defenders.length === 0) {
    // Room cleared/unstaffed -> march rightward to next room!
    e.worldX += e.speedPx * slowF * speedMult * dt;
    e.depth = approachDepth(e.depth, ENEMY_LANES[e.lane], 0.5, dt);
    e.y = roomFloorY(e.depth);
    const nextRoomStart = (rIdx + 1) * ROOM_STRIDE;
    if (e.worldX >= nextRoomStart + 18) {
      if (rIdx < highestUnlockedIdx) {
        e.roomIndex = rIdx + 1;
      } else if (e.worldX >= highestUnlockedIdx * ROOM_STRIDE + ROOM_W - 24) {
        breachedCompany = true;
      }
    }
  } else {
    // Target selection: taunt first, then tank aggro, undercover prefers
    // backline. Assassins are targeted LAST (skill sheet): while any
    // non-assassin defender stands, enemies pick from that pool.
    const nonAssassinDefenders = defenders.filter((d) => HERO_BY_ID[d.heroId]?.role !== 'assassin');
    const targetPool = nonAssassinDefenders.length > 0 ? nonAssassinDefenders : defenders;
    let nearest = targetPool[0];
    const taunter = e.tauntedBy ? defenders.find((d) => d.heroId === e.tauntedBy && timeSec < d.tauntUntil) : undefined;
    if (taunter) {
      nearest = taunter;
    } else if (e.type === 'undercover_auditor') {
      const backline = targetPool.filter((d) => ['support', 'mage', 'marksman'].includes(HERO_BY_ID[d.heroId]?.role ?? ''));
      nearest = backline[0] ?? targetPool[0];
      if (Math.abs(roomStart + nearest.x - e.worldX) < 70) e.mech.stealthed = false;
    } else {
      const tank = targetPool.find((d) => HERO_BY_ID[d.heroId]?.role === 'tank');
      if (tank && Math.abs(roomStart + tank.x - e.worldX) < 3 * TILE_PX) {
        nearest = tank;
      } else {
        let minDist = Math.abs(roomStart + nearest.x - e.worldX);
        for (const d of targetPool) {
          const dist = Math.abs(roomStart + d.x - e.worldX);
          if (dist < minDist) {
            minDist = dist;
            nearest = d;
          }
        }
      }
    }
    const targetWorldX = roomStart + nearest.x;
    const distToTarget = Math.abs(targetWorldX - e.worldX);

    // Red-tape bind: 1s warning, then bind 3s (no attacks, stacks frozen).
    if (e.type === 'red_tape_officer') {
      if (e.mech.bindWarnAt > 0 && timeSec >= e.mech.bindWarnAt) {
        nearest.boundUntil = timeSec + 3;
        e.mech.bindWarnAt = 0;
        e.mech.bindCooldownAt = timeSec + 6;
        floatsRef.current.push({ worldX: targetWorldX, y: nearest.y - 70, text: 'BOUND!', color: '#22D3EE', age: 0 });
      } else if (timeSec >= e.mech.bindCooldownAt && distToTarget <= e.rangePx) {
        e.mech.bindWarnAt = timeSec + 1;
        e.castUntil = timeSec + 1;
        floatsRef.current.push({ worldX: e.worldX, y: e.y - 70, text: '!', color: '#22D3EE', age: 0 });
      }
    }
    // Tax officer Stamp Slam / boss phase-3 slam: AoE around the officer.
    const slamReady =
      (e.type === 'tax_officer' && timeSec >= e.mech.slamCooldownAt) ||
      (e.isBoss && e.mech.bossPhase === 3 && timeSec >= e.mech.slamCooldownAt);
    if (slamReady && distToTarget < 70) {
      e.mech.slamCooldownAt = timeSec + (e.isBoss ? 4 : 5);
      e.castUntil = timeSec + 0.4;
      for (const d of defenders) {
        if (Math.abs(roomStart + d.x - e.worldX) < 70) {
          damageStaffSim(d, Math.round(e.atk * (e.isBoss ? 2.0 : 1.5)));
          if (!e.isBoss) d.stunUntil = Math.max(d.stunUntil, timeSec + 0.5);
        }
      }
      ringsRef.current.push({ worldX: e.worldX, y: e.y - 8, r: 16, color: '#FB7185', age: 0 });
    }

    // Owner rule: the intruder closes until BOTH sides can hit — a ranged
    // inspector may not camp outside a melee defender's reach — and it
    // steps onto the exact floor line (depth) of the hero it faces, so
    // the pair shares one baseY.
    const stopDist = Math.min(e.rangePx, nearest.rangePx + 30);
    if (distToTarget > stopDist) {
      e.worldX += Math.sign(targetWorldX - e.worldX) * e.speedPx * slowF * speedMult * dt;
      e.depth = approachDepth(e.depth, nearest.depth, 0.8, dt);
      e.y = roomFloorY(e.depth);
    } else {
      // Holding/attacking: keep settling onto the target's line.
      e.depth = approachDepth(e.depth, nearest.depth, 0.8, dt);
      e.y = roomFloorY(e.depth);
      e.cooldown -= dt * (robotAura && e.type !== 'audit_robot' ? 1.25 : 1);
      if (e.cooldown <= 0) {
        e.cooldown = 1.1;
        e.attackAnimUntil = timeSec + 0.18;
        e.mech.stealthed = false;
        let atkNow = e.atk;
        if (robotAura && e.type !== 'audit_robot') atkNow = Math.round(atkNow * 1.25);
        if (e.type === 'team_leader') atkNow = Math.round(atkNow * 1.1);
        if (e.type === 'tax_officer') {
          const mates = enemySimsRef.current.filter((o) => o !== e && o.type === 'tax_officer' && o.hp > 0 && Math.abs(o.worldX - e.worldX) < 80).length;
          atkNow = Math.round(atkNow * (1 + Math.min(0.25, mates * 0.05)));
        }
        if (e.rangePx > 60) {
          projectilesRef.current.push({
            id: String(Date.now() + Math.random()),
            x: e.worldX + 18,
            y: e.y - 62,
            dir: 1,
            speed: 260,
            dmg: atkNow,
            crit: false,
            kind: 'staff',
            targetId: nearest.heroId,
            roomIndex: e.roomIndex,
            color: '#FF5A5A',
          });
        } else {
          damageStaffSim(nearest, atkNow);
          if (e.type === 'demolition_auditor') {
            for (const d of defenders) {
              if (d !== nearest && Math.abs(d.x - nearest.x) < 50) damageStaffSim(d, Math.round(atkNow * 0.5));
            }
          }
        }
      }
    }
  }
}

        // Staff AI: defend the room from fixed formation posts — heroes
        // never move in room defense (owner rule); intruders come to them.
        // Combat numbers come from utils/combat.ts + data/skills.ts
        // (single source of truth).
        const castSkill = (s: (typeof staffSimsRef.current)[number], roomStart: number, roomFoes: (typeof enemySimsRef.current)) => {
          const heroDef = HERO_BY_ID[s.heroId];
          if (!heroDef) return;
          const skill = getHeroSkill(heroDef);
          s.mana = 0;
          s.castUntil = timeSec + 0.45;
          s.attackAnimUntil = timeSec + 0.3;
          sfx.skill();
          const skillName = lang === 'vi' ? heroDef.skillNameVi : heroDef.skillName;
          floatsRef.current.push({
            worldX: roomStart + s.x,
            y: s.y - 84,
            text: skillName.toUpperCase(),
            color: '#FFD23F',
            age: 0,
          });
          ringsRef.current.push({ worldX: roomStart + s.x, y: s.y - 12, r: 14, color: '#FFD23F', age: 0 });
          const staffWorldX = roomStart + s.x;
          const dmgOf = (pct: number) => Math.round(s.atk * (pct / 100) * (s.skillDmgMult ?? 1));
          const applyDebuffs = (e: (typeof enemySimsRef.current)[number]) => {
            if (skill.slowPct) {
              e.slowUntil = timeSec + (skill.slowSec ?? 3) * slowResistMult(e.type);
              e.slowPct = skill.slowPct * slowResistMult(e.type);
            }
            if (skill.stunSec) e.stunUntil = Math.max(e.stunUntil, timeSec + skill.stunSec);
            if (skill.dotPct) {
              e.burnUntil = timeSec + (skill.dotSec ?? 3);
              e.burnDps = Math.max(1, Math.round(s.atk * (skill.dotPct / 100)));
            }
            if (skill.knockback) e.worldX = Math.max(roomStart + 8, e.worldX - 2 * TILE_PX);
          };
          const foesInRadius = (centerX: number, tiles: number) =>
            roomFoes.filter((e) => e.hp > 0 && Math.abs(e.worldX - centerX) <= tiles * TILE_PX);
          const weakest = [...roomFoes].filter((e) => e.hp > 0).sort((a, b) => a.hp - b.hp)[0];
          const strongest = [...roomFoes].filter((e) => e.hp > 0).sort((a, b) => b.hp - a.hp)[0];
          const frontmost = [...roomFoes].filter((e) => e.hp > 0).sort((a, b) => b.worldX - a.worldX)[0];

          if (skill.kind === 'heal' || skill.healPct) {
            const healAmt = Math.round(s.maxHp * ((skill.healPct ?? 35) / 100) * (s.healMult ?? 1));
            for (const ally of staffSimsRef.current) {
              if (ally.knockedOut || ally.hp <= 0) continue;
              if (Math.abs(ROOM_BY_ID[ally.roomId]!.order * ROOM_STRIDE + ally.x - staffWorldX) <= (skill.radius ?? 3) * TILE_PX) {
                ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
                if (skill.buffAspdPct) {
                  ally.buffAspdPct = skill.buffAspdPct;
                  ally.buffUntil = timeSec + (skill.buffSec ?? 5);
                }
                floatsRef.current.push({ worldX: ROOM_BY_ID[ally.roomId]!.order * ROOM_STRIDE + ally.x, y: ally.y - 60, text: `+${healAmt}`, color: '#34D399', age: 0 });
              }
            }
          }
          if (skill.shieldPct) {
            s.shield = Math.round(s.maxHp * (skill.shieldPct / 100));
            s.shieldUntil = timeSec + (skill.shieldSec ?? 4);
          }
          if (skill.tauntSec) {
            s.tauntUntil = timeSec + skill.tauntSec;
            for (const e of foesInRadius(staffWorldX, skill.tauntRadius ?? skill.radius ?? 3)) e.tauntedBy = s.heroId;
          }
          if (!skill.dmgPct) {
            if (skill.kind === 'aoe' || skill.slowPct || skill.dotPct) {
              for (const e of foesInRadius(staffWorldX, skill.radius ?? 2)) applyDebuffs(e);
            }
            return;
          }
          const dmg = dmgOf(skill.dmgPct);
          if (skill.kind === 'dash') {
            const target = heroDef.role === 'assassin' ? weakest : strongest ?? weakest;
            if (target) {
              // Owner rule: heroes never move in room defense — the dash
              // strikes from the hero's post; damage/debuffs unchanged.
              const crit = skill.critGuaranteed ? true : Math.random() < s.crit;
              damageEnemySim(target, crit ? Math.round(dmg * s.critDmg) : dmg, { skill: true, crit, attacker: s });
              applyDebuffs(target);
              if (target.hp <= 0) {
                if ((skill.manaRefundPctOnKill ?? 0) > 0) s.mana = Math.min(100, s.mana + (skill.manaRefundPctOnKill ?? 0));
                if ((skill.healOnKillPctMaxHp ?? 0) > 0) s.hp = Math.min(s.maxHp, s.hp + (s.maxHp * (skill.healOnKillPctMaxHp ?? 0)) / 100);
              }
            }
          } else if (skill.kind === 'multi') {
            const hits = skill.hits ?? 3;
            for (let i = 0; i < hits; i++) {
              const pool = roomFoes.filter((e) => e.hp > 0 && staffWorldX - e.worldX <= s.rangePx + 40);
              if (pool.length === 0) break;
              const target = pool[Math.floor(Math.random() * pool.length)];
              const hitDmg = Math.round(dmg * (i === hits - 1 ? (skill.lastHitMult ?? 1) : 1) * (skill.critGuaranteed ? s.critDmg : 1));
              damageEnemySim(target, hitDmg, { skill: true, ranged: true, attacker: s, crit: Boolean(skill.critGuaranteed) });
              applyDebuffs(target);
              if (target.hp <= 0) {
                if ((skill.manaRefundPctOnKill ?? 0) > 0) s.mana = Math.min(100, s.mana + (skill.manaRefundPctOnKill ?? 0));
                if ((skill.healOnKillPctMaxHp ?? 0) > 0) s.hp = Math.min(s.maxHp, s.hp + (s.maxHp * (skill.healOnKillPctMaxHp ?? 0)) / 100);
              }
            }
          } else if (skill.kind === 'aoe' || skill.kind === 'shield') {
            const center = frontmost ? frontmost.worldX : staffWorldX - TILE_PX;
            for (const e of foesInRadius(center, skill.radius ?? 1.5)) {
              damageEnemySim(e, dmg, { skill: true, ranged: heroDef.role === 'mage' || heroDef.role === 'marksman', attacker: s });
              applyDebuffs(e);
            }
          } else {
            const target = frontmost ?? weakest;
            if (target) {
              const crit = skill.critGuaranteed ? true : Math.random() < s.crit;
              damageEnemySim(target, crit ? Math.round(dmg * s.critDmg) : dmg, { skill: true, crit, ranged: s.rangePx > 60, attacker: s });
              applyDebuffs(target);
            }
          }
        };

        for (const s of staffSimsRef.current) {
          if (s.knockedOut) continue;
          const heroDef = HERO_BY_ID[s.heroId];
          if (!heroDef) continue;
          const rIdx = ROOM_BY_ID[s.roomId]?.order ?? 0;
          const roomStart = rIdx * ROOM_STRIDE;
          // Owner rule: in room defense only intruders move. Heroes hold
          // their assigned formation post (x + depth) and fight in place.
          s.x = s.homeX || s.patrolHomeX || STAGE_STAFF_X;
          s.depth = s.homeDepth;
          s.vx = 0;
          s.y = roomFloorY(s.depth);
          s.dir = -1; // default: face the door (left) where inspectors enter

          const roomFoes = enemySimsRef.current.filter(
            (e) => e.roomIndex === rIdx && e.hp > 0 && timeSec >= e.mech.undergroundUntil && !e.mech.stealthed
          );
          const meleeCapable = s.rangePx <= 60;
          const targetable = roomFoes.filter((e) => !(meleeCapable && isFlying(e.type)));

          // Stack decay (frozen while bound)
          if (timeSec >= s.boundUntil) {
            const stackState = { stacks: s.stacks, empowered: s.empowered, lastHitAt: s.lastHitAt };
            decayStacks(stackState, timeSec);
            s.stacks = stackState.stacks;
          }

          if (roomFoes.length > 0) {
            s.mana = Math.min(100, s.mana + MANA_PER_SEC * dt * (s.manaGainMult ?? 1) * stackManaMult(s.stacks));
          }

          // Full mana casts immediately — even without a target in range for
          // heal/shield skills (support heals, tank shields proactively).
          if (s.mana >= 100 && timeSec >= s.stunUntil && timeSec >= s.boundUntil) {
            const skill = getHeroSkill(heroDef);
            const needsTarget = Boolean(skill.dmgPct) && skill.kind !== 'heal' && skill.kind !== 'shield';
            if (!needsTarget || targetable.length > 0) {
              castSkill(s, roomStart, targetable.length > 0 ? targetable : roomFoes);
              continue;
            }
          }

          if (targetable.length === 0) {
            // No foes: hold the post (heroes never move in room defense).
            continue;
          }

          // Target: assassin hunts the weakest; others take the frontmost.
          let target = targetable[0];
          if (heroDef.role === 'assassin') {
            for (const f of targetable) if (f.hp < target.hp) target = f;
          } else {
            for (const f of targetable) if (f.worldX > target.worldX) target = f;
          }
          const dist = roomStart + s.x - target.worldX;

          // Facing law: always face the opponent being fought.
          s.dir = target.worldX >= roomStart + s.x ? 1 : -1;
          // Heroes hold their formation post: no patrol, no advance, no
          // lane-stepping (owner rule — only intruders move). The intruder
          // closes to mutual range on the hero's line instead.
          s.vx = 0;

          if (dist <= s.rangePx + 30 && timeSec >= s.stunUntil && timeSec >= s.boundUntil) {
            const aspdNow = s.aspd * (timeSec < s.buffUntil ? 1 + (s.buffAspdPct ?? 0) / 100 : 1);
            s.cooldown -= dt;
            if (s.cooldown <= 0) {
              s.cooldown = 1 / Math.max(0.2, aspdNow);
              s.attackAnimUntil = timeSec + 0.18;
              sfx.hit();
              const crit = Math.random() < s.crit;
              const stackState = { stacks: s.stacks, empowered: s.empowered, lastHitAt: s.lastHitAt };
              const empowered = registerStackHit(stackState, timeSec, heroDef.role, crit);
              s.stacks = stackState.stacks;
              s.empowered = stackState.empowered;
              s.lastHitAt = stackState.lastHitAt;
              s.mana = Math.min(100, s.mana + MANA_ON_HIT * (s.manaGainMult ?? 1) * stackManaMult(s.stacks));

              const profile = empoweredProfile(heroDef.role);
              const baseDmg = s.atk * stackDamageMult(s.stacks);
              let dmg = baseDmg;
              if (empowered) dmg = baseDmg * profile.dmgMult;
              const isCrit = empowered && profile.guaranteedCrit ? true : crit;
              if (isCrit) dmg *= s.critDmg;
              dmg = Math.round(dmg);
              const ranged = s.rangePx > 60;

              const landHit = (t: (typeof enemySimsRef.current)[number], amount: number, emp: boolean) => {
                if (ranged) {
                  projectilesRef.current.push({
                    id: String(Date.now() + Math.random()),
                    x: roomStart + s.x - 14,
                    y: s.y - 62,
                    dir: -1,
                    speed: 300,
                    dmg: amount,
                    crit: isCrit,
                    kind: 'enemy',
                    targetId: t.uid,
                    roomIndex: rIdx,
                    color: emp ? '#FF7A00' : isCrit ? '#FFD23F' : '#38BDF8',
                  });
                } else {
                  damageEnemySim(t, amount, { empowered: emp, crit: isCrit, attacker: s });
                }
              };

              if (empowered && profile.healAoePct > 0) {
                // Support empowered: AoE heal instead of damage.
                const healAmt = Math.round(s.maxHp * (profile.healAoePct / 100) * (s.healMult ?? 1));
                for (const ally of staffSimsRef.current) {
                  if (ally.knockedOut || ally.hp <= 0) continue;
                  if (Math.abs(ROOM_BY_ID[ally.roomId]!.order * ROOM_STRIDE + ally.x - (roomStart + s.x)) <= profile.healRadiusTiles * TILE_PX) {
                    ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
                    floatsRef.current.push({ worldX: ROOM_BY_ID[ally.roomId]!.order * ROOM_STRIDE + ally.x, y: ally.y - 60, text: `+${healAmt}`, color: '#34D399', age: 0 });
                  }
                }
                ringsRef.current.push({ worldX: roomStart + s.x, y: s.y - 12, r: 14, color: '#34D399', age: 0 });
              } else if (empowered && profile.pierce) {
                for (const t of targetable) landHit(t, dmg, true);
              } else {
                landHit(target, dmg, empowered);
                if (empowered && profile.selfShieldPct > 0) {
                  s.shield = Math.round(s.maxHp * (profile.selfShieldPct / 100));
                  s.shieldUntil = timeSec + 4;
                }
                if (empowered && profile.knockback) {
                  target.worldX = Math.max(roomStart + 8, target.worldX - 2 * TILE_PX);
                }
                if (empowered && profile.slowPct > 0) {
                  target.slowUntil = timeSec + profile.slowSec * slowResistMult(target.type);
                  target.slowPct = profile.slowPct * slowResistMult(target.type);
                }
                // Splash: empowered splash, or mage basic splash 60% r1.
                const splashPct = empowered ? profile.splashPct : heroDef.role === 'mage' ? MAGE_BASIC_SPLASH_PCT : 0;
                const splashTiles = empowered ? profile.splashRadiusTiles : MAGE_BASIC_SPLASH_TILES;
                if (splashPct > 0) {
                  for (const t of targetable) {
                    if (t !== target && Math.abs(t.worldX - target.worldX) <= splashTiles * TILE_PX) {
                      damageEnemySim(t, Math.round(dmg * (splashPct / 100)), { empowered, ranged, attacker: s });
                    }
                  }
                }
              }

              // Support basics also mend the weakest ally.
              if (heroDef.role === 'support') {
                const allies = staffSimsRef.current.filter((a) => !a.knockedOut && a.hp > 0);
                const weakestAlly = allies.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
                if (weakestAlly && weakestAlly.hp < weakestAlly.maxHp) {
                  const healAmt = Math.round(s.maxHp * (SUPPORT_BASIC_HEAL_PCT / 100) * (s.healMult ?? 1));
                  weakestAlly.hp = Math.min(weakestAlly.maxHp, weakestAlly.hp + healAmt);
                }
              }
            }
          }
        }

// Stage projectiles: shots travel from the thrower's floor position to
// the victim's chest on the victim's lane.
projectilesRef.current = projectilesRef.current.filter((p) => {
  p.x += p.dir * p.speed * dt;
  const pRoomStart = p.roomIndex * ROOM_STRIDE;
  if (p.kind === 'enemy') {
    const t = enemySimsRef.current.find((e) => e.uid === p.targetId);
    if (!t || t.hp <= 0) return false;
    p.y += (t.y - 60 - p.y) * Math.min(1, dt * 10);
    if (p.x <= t.worldX + 18) {
      damageEnemySim(t, p.dmg, { ranged: true, crit: p.crit });
      return false;
    }
    return p.x > pRoomStart - 24;
  }
  const tStaff = staffSimsRef.current.find((s) => s.heroId === p.targetId);
  if (!tStaff || tStaff.knockedOut || tStaff.hp <= 0) return false;
  p.y += (tStaff.y - 60 - p.y) * Math.min(1, dt * 10);
  if (p.x >= pRoomStart + tStaff.x - 10) {
    damageStaffSim(tStaff, p.dmg);
    return false;
  }
  return p.x < pRoomStart + ROOM_W + 24;
});

// Remove defeated enemies after their death-pose window
enemySimsRef.current = enemySimsRef.current.filter((e) => !(e.hp <= 0 && e.dyingUntil > 0 && timeSec >= e.dyingUntil) && !(e.hp <= 0 && e.dyingUntil === 0));

const winWave = waveCtrl.pendingSubWaves.length === 0 && enemySimsRef.current.length === 0;
if (breachedCompany || winWave) {
  waveCtrl.active = false;
  setWaveActive(false);
  enemySimsRef.current = [];
  projectilesRef.current = [];
  // Revive all staff cleanly after the audit concludes
  for (const s of staffSimsRef.current) {
    s.hp = s.maxHp;
    s.knockedOut = false;
    s.mana = 0;
    s.stacks = 0;
    s.empowered = false;
    s.shield = 0;
    s.x = s.homeX || s.patrolHomeX || STAGE_STAFF_X;
    s.depth = s.homeDepth;
    s.y = roomFloorY(s.depth);
  }

  const nextAuditAt = Date.now() + AUDIT_INTERVAL_SEC * 1000 * vipWaveWaitMult(cur.vipLevel);
  if (waveCtrl.kind === 'campaign') {
    // Campaign stage resolved in the real company (Bố 09/12/2026):
    // rewards/progress keep the old stage data, no audit streak/chest.
    const stageNum = waveCtrl.stageNum;
    const stageCountry = waveCtrl.stageCountry;
    if (winWave) {
      sfx.victory();
      const bonusCash = stageWinBonusGold(cur.playerLevel, stageCountry, stageNum === 10 || stageNum === 20, stageNum === 30);
      showToast(lang === 'vi' ? `🏆 Thắng màn ${stageNum}! +${formatMoney(waveCtrl.goldEarned + bonusCash)}` : `🏆 Stage ${stageNum} cleared! +${formatMoney(waveCtrl.goldEarned + bonusCash)}`);
      setState((p) => {
        const curB = p.branches[stageCountry];
        const firstClear = stageNum > curB.highestStageCleared;
        let next: GameState = {
          ...p,
          cash: p.cash + waveCtrl.goldEarned + bonusCash,
          branches: { ...p.branches, [stageCountry]: { ...curB, highestStageCleared: Math.max(curB.highestStageCleared, stageNum) } },
        };
        const minXp = Math.ceil(xpRequiredForLevel(next.playerLevel) * 0.05);
        const difficulty = stageNum === 30 ? 'boss' : stageNum === 10 || stageNum === 20 ? 'elite' : stageNum % 5 === 0 ? 'hard' : 'normal';
        next = grantXp(next, Math.max(minXp, stageXpReward(waveCtrl.kills, waveCtrl.totalEnemyHp, difficulty)));
        next = bumpMission(next, 'm_stage', 1);
        next = bumpDaily(next, 'kills', waveCtrl.kills);
        next = grantBpActivity(next, 'wave');
        if (firstClear && waveCtrl.unlockHeroId) {
          const hero = HERO_BY_ID[waveCtrl.unlockHeroId];
          if (hero) {
            const shards = UNLOCK_SHARDS[hero.rarity];
            next = { ...next, heroShards: { ...next.heroShards, [hero.id]: (next.heroShards[hero.id] ?? 0) + shards } };
          }
        }
        return next;
      });
    } else {
      sfx.defeat();
      showToast(lang === 'vi' ? `💥 Thua màn ${stageNum} — địch tràn qua công ty!` : `💥 Stage ${stageNum} failed — the wave breached the company!`);
      setState((p) => bumpDaily({ ...p, cash: p.cash + waveCtrl.goldEarned }, 'kills', waveCtrl.kills));
    }
  } else if (winWave) {
    sfx.victory();
    const tier = getScheduledChestTier(waveCtrl.streakTarget, waveCtrl.isMega);
    const bonusCash = stageWinBonusGold(cur.playerLevel, cur.activeCountry, waveCtrl.isMega, false);
    const totalCash = waveCtrl.goldEarned + bonusCash;
    showToast(`${t(lang, 'auditRepelled')} #${waveCtrl.streakTarget}! +1 ${tier.toUpperCase()} ${t(lang, 'keyWord')}!`);
    setState((p) => {
      let next: GameState = {
        ...p,
        cash: p.cash + totalCash,
        auditStreak: waveCtrl.streakTarget,
        homeAuditDefeatedCount: p.homeAuditDefeatedCount + 1,
        nextAuditAt,
        keys: { ...p.keys, [tier]: (p.keys[tier] ?? 0) + 1 },
        starterOfferExpiresAt:
          p.starterOfferExpiresAt === 0 && !p.starterPackBought ? Date.now() + 48 * 3600 * 1000 : p.starterOfferExpiresAt,
      };
      const minXp = Math.ceil(xpRequiredForLevel(next.playerLevel) * 0.05);
      const xpGain = Math.max(minXp, stageXpReward(waveCtrl.kills, waveCtrl.totalEnemyHp, waveCtrl.isMega ? 'elite' : 'normal'));
      next = grantXp(next, xpGain);
      next = bumpMission(next, 'm_audit', 1);
      next = bumpDaily(next, 'kills', waveCtrl.kills);
      next = grantBpActivity(next, 'wave');
      return next;
    });
    if (!cur.secretary.seen.audit_win && !cur.secretary.skipped && !cur.testMode) {
      setSecretaryScript('audit_win');
    }
  } else {
    sfx.defeat();
    showToast(t(lang, 'auditBreached'));
    setState((p) => {
      let next: GameState = {
        ...p,
        cash: p.cash + waveCtrl.goldEarned, // gold from kills is kept on defeat
        auditStreak: 0,
        nextAuditAt,
      };
      next = bumpDaily(next, 'kills', waveCtrl.kills);
      return next;
    });
  }
}
      } else {
        // Flat stage: staff hold the right side, facing left
        for (const s of staffSimsRef.current) {
          s.x = s.homeX || s.patrolHomeX || STAGE_STAFF_X;
          s.depth = s.homeDepth;
          s.y = roomFloorY(s.depth);
          s.vx = 0;
          s.dir = -1;
        }
      }

      // Age float texts & FX rings
      floatsRef.current = floatsRef.current
        .map((ft) => ({ ...ft, age: ft.age + dt, y: ft.y - dt * 24 }))
        .filter((ft) => ft.age < 0.85);
      ringsRef.current = ringsRef.current
        .map((rg) => ({ ...rg, age: rg.age + dt, r: rg.r + dt * 65 }))
        .filter((rg) => rg.age < 0.45);

      // Persist cycle progress + per-room stored cash — flushed to
      // React at most 1x/second (sim copy lives in roomsSimRef).
      if (enteredGame && now - lastUiFlushRef.current >= 1000) {
        lastUiFlushRef.current = now;
        lastFlushedRoomsRef.current = nextRooms;
        setState((prev) => {
          // Preserve external room edits made since the sim snapshot
          // (collect/upgrade) by only taking sim accrual fields when
          // the room list was replaced underneath us.
          const rooms = prev.rooms === lastFlushedRoomsRef.current || prev.rooms.length !== nextRooms.length
            ? nextRooms
            : prev.rooms.map((r, i) => ({
                ...r,
                cycleProgressSec: nextRooms[i].cycleProgressSec,
                moneyBarAccrued: nextRooms[i].moneyBarAccrued,
                storedCash: (r.storedCash ?? 0) < (nextRooms[i].storedCash ?? 0) * 0.5 ? (r.storedCash ?? 0) : nextRooms[i].storedCash,
              }));
          let next: GameState = { ...prev, rooms };
          // Every ~30s: daily systems, season rollovers, defense raids,
          // kept-company passive income, weekly Prestige mail.
          if (now - lastPassiveRef.current >= 30_000) {
            lastPassiveRef.current = now;
            next = applyDailySystems(next, now).state;
            next = rollArenaSeason(rollBattlePassSeason(next, now), now);
            next = simulateDefenseRaids(next, now);
            next = accruePassiveIncome(next, now);
            const wk = mondayWeekKey(now);
            if (next.prestigeWeekKey !== wk) {
              const lastBots = leaderboardBots(next.prestigeWeekKey, false);
              const lastRank = playerRank(next.prestigeWeekly, lastBots);
              const reward = weeklyRewardForRank(lastRank, next.prestigeWeekly);
              next = {
                ...next,
                prestigeWeekly: 0,
                prestigeWeekKey: wk,
                mail:
                  reward.gems > 0
                    ? [
                        ...next.mail,
                        {
                          id: `weekly_${next.prestigeWeekKey}`,
                          titleEn: 'Weekly Prestige Reward',
                          titleVi: 'Thưởng Prestige Tuần',
                          bodyEn: `You finished rank #${lastRank} with ${next.prestigeWeekly} Prestige last week.`,
                          bodyVi: `Tuần trước sếp đạt hạng #${lastRank} với ${next.prestigeWeekly} Prestige.`,
                          gems: reward.gems,
                          frame: reward.frame,
                          titleId: reward.titleId,
                          claimed: false,
                          ts: now,
                        },
                      ]
                    : next.mail,
              };
            }
          }
          return next;
        });
      }
    }, 150);

    return () => clearInterval(interval);
  }, [enteredGame]);

  // === HANDLERS ===
  const handleCollectRoomCash = (roomId: RoomId) => {
    const rIdx = state.rooms.findIndex((r) => r.id === roomId);
    if (rIdx < 0) return;
    const room = state.rooms[rIdx];
    // Money accrues uncapped and can be collected at any time (Chu: capacity
    // cap and its upgrades were cancelled — no threshold gate).
    const collectable = Math.floor(room.storedCash ?? 0);
    if (collectable < 1) return;
    sfx.coin();
    floatsRef.current.push({
      worldX: rIdx * ROOM_STRIDE + ROOM_W * 0.5,
      y: 230,
      text: `+${formatMoney(collectable)} COLLECTED!`,
      color: '#34D399',
      age: 0,
    });
    setState((prev) => {
      let next: GameState = {
        ...prev,
        cash: prev.cash + collectable,
        tutorialStep: prev.tutorialStep === 1 ? 2 : prev.tutorialStep,
        rooms: prev.rooms.map((r) =>
          r.id === roomId ? { ...r, storedCash: Math.max(0, (r.storedCash ?? 0) - collectable) } : r
        ),
      };
      next = bumpMission(next, 'm_collect', 1);
      return next;
    });
  };

  const handleCollectAllCash = () => {
    const total = state.rooms.reduce((sum, r) => sum + (r.unlocked ? Math.floor(r.storedCash ?? 0) : 0), 0);
    if (total < 1) return;
    sfx.coin();
    setState((prev) => {
      let collected = 0;
      let roomsCollected = 0;
      const rooms = prev.rooms.map((r) => {
        if (!r.unlocked) return r;
        const amt = Math.floor(r.storedCash ?? 0);
        if (amt < 1) return r;
        collected += amt;
        roomsCollected += 1;
        return { ...r, storedCash: Math.max(0, (r.storedCash ?? 0) - amt) };
      });
      if (collected < 1) return prev;
      let next: GameState = {
        ...prev,
        cash: prev.cash + collected,
        tutorialStep: prev.tutorialStep === 1 ? 2 : prev.tutorialStep,
        rooms,
      };
      next = bumpMission(next, 'm_collect', roomsCollected);
      return next;
    });
  };

  const handleUpgradeRoom = (roomId: RoomId) => {
    const roomDef = ROOM_BY_ID[roomId];
    if (!roomDef) return;
    // Gate on the plan for the CURRENT state (×1/×10/MAX buy only the levels
    // cash covers; 0 levels = unaffordable or at cap -> no-op).
    const curRoom = state.rooms.find((r) => r.id === roomId);
    if (!curRoom) return;
    const gate = roomBatchUpgradePlan(roomDef, curRoom.level, state.upgradeBatch, state.cash, getCostDiscountRatio(state), state.activeCountry);
    if (gate.levelsBought <= 0) return;

    sfx.place();
    setState((prev) => {
      // Recompute against prev: cash/level may have ticked since render, and
      // the deduction must always equal the cumulative price actually bought.
      const prevRoom = prev.rooms.find((r) => r.id === roomId);
      if (!prevRoom) return prev;
      const plan = roomBatchUpgradePlan(roomDef, prevRoom.level, prev.upgradeBatch, prev.cash, getCostDiscountRatio(prev), prev.activeCountry);
      if (plan.levelsBought <= 0) return prev;
      let next: GameState = {
        ...prev,
        cash: prev.cash - plan.totalCost,
        tutorialStep: prev.tutorialStep === 2 ? 3 : prev.tutorialStep,
        rooms: prev.rooms.map((r) =>
          r.id === roomId ? { ...r, level: plan.targetLevel } : r
        ),
      };
      // XP comes only from winning waves (balance.md §4.1) — no upgrade XP.
      next = bumpMission(next, 'm_upgrade', plan.levelsBought);
      return next;
    });
  };

  const handleUnlockNextRoom = (roomId?: RoomId) => {
    const firstLockedIdx = state.rooms.findIndex((r) => !r.unlocked);
    if (firstLockedIdx <= 0) return;
    const targetIdx = roomId ? state.rooms.findIndex((r) => r.id === roomId) : firstLockedIdx;
    if (targetIdx !== firstLockedIdx) {
      // Rooms unlock in order; tapping a deeper locked room just selects it.
      if (targetIdx > 0) setState((p) => ({ ...p, activeRoomIndex: targetIdx }));
      showToast(t(lang, 'unlockInOrder'));
      return;
    }
    const prevRoom = state.rooms[firstLockedIdx - 1];
    const nextDef = ROOMS[firstLockedIdx];
    if (getAssignedStaffForRoom(prevRoom.id, state.ownedHeroes).length === 0) {
      showToast(t(lang, 'needStaffToUnlock'));
      return;
    }
    const cost = roomUnlockCost(nextDef, state);
    if (state.cash < cost) {
      showToast(t(lang, 'err_insufficient_cash'));
      return;
    }
    sfx.victory();
    setState((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      activeRoomIndex: firstLockedIdx,
      rooms: prev.rooms.map((r, i) => (i === firstLockedIdx ? { ...r, unlocked: true } : r)),
    }));
    showToast(`${t(lang, 'unlockedRoom')} ${getRoomName(lang, nextDef.id, nextDef.defaultName)}!`);
  };

  const handleRecruitHero = (heroId: string, _cost: number, autoAssignRoom?: RoomId) => {
    const hero = HERO_BY_ID[heroId];
    if (!hero || state.ownedHeroes[heroId]) return;
    const ownedInCompany = Object.values(state.ownedHeroes).filter(
      (o) => HERO_BY_ID[o.heroId]?.country === state.activeCountry
    ).length;
    const cost = heroRecruitCost(hero, ownedInCompany);
    if (state.cash < cost) {
      showToast(t(lang, 'err_insufficient_cash'));
      return;
    }
    const autoRoomOccupied = Boolean(
      autoAssignRoom && autoAssignRoom !== 'gate' &&
      Object.values(state.ownedHeroes).some((o) => o.assignedRoomId === autoAssignRoom)
    );
    sfx.victory();
    setState((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      tutorialStep: prev.tutorialStep === 0 ? 1 : prev.tutorialStep,
      ownedHeroes: {
        ...prev.ownedHeroes,
        [heroId]: {
          heroId,
          level: 1,
          stars: 1,
          shards: prev.heroShards[heroId] ?? 0,
          assignedRoomId: autoAssignRoom && autoAssignRoom !== 'gate' && !autoRoomOccupied ? autoAssignRoom : null,
          equipment: {},
        },
      },
    }));
    if (autoRoomOccupied) showToast(t(lang, 'roomOccupied'));
  };

  const handleAssignToRoom = (heroId: string, roomId: RoomId | null) => {
    if (roomId === 'gate') return; // the gate never holds staff
    if (
      roomId &&
      Object.values(state.ownedHeroes).some((o) => o.heroId !== heroId && o.assignedRoomId === roomId)
    ) {
      showToast(t(lang, 'roomOccupied'));
      return;
    }
    setState((prev) => {
      const cur = prev.ownedHeroes[heroId];
      if (!cur) return prev;
      return {
        ...prev,
        ownedHeroes: normalizeRoomStaff({ ...prev.ownedHeroes, [heroId]: { ...cur, assignedRoomId: roomId } }),
      };
    });
  };

  // ---- Shard economy: unlock / level-up / star-up (shards + Cash OR Gems) ----
  // Universal Shards (from maxed-hero cards) fill gaps at same-or-higher rarity.
  const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary', 'heroic'];
  const spendShards = (
    prev: GameState,
    hero: HeroDef,
    needed: number
  ): { heroShards: Record<string, number>; universalShards: Record<Rarity, number> } | null => {
    const have = prev.heroShards[hero.id] ?? 0;
    let remaining = needed - Math.min(have, needed);
    const universal = { ...prev.universalShards };
    if (remaining > 0) {
      const startIdx = RARITY_ORDER.indexOf(hero.rarity);
      for (let i = startIdx; i < RARITY_ORDER.length && remaining > 0; i++) {
        const take = Math.min(universal[RARITY_ORDER[i]] ?? 0, remaining);
        universal[RARITY_ORDER[i]] -= take;
        remaining -= take;
      }
      if (remaining > 0) return null;
    }
    return {
      heroShards: { ...prev.heroShards, [hero.id]: have - Math.min(have, needed) },
      universalShards: universal,
    };
  };
  const shardsAvailable = (hero: HeroDef): number => {
    const startIdx = RARITY_ORDER.indexOf(hero.rarity);
    let total = state.heroShards[hero.id] ?? 0;
    for (let i = startIdx; i < RARITY_ORDER.length; i++) total += state.universalShards[RARITY_ORDER[i]] ?? 0;
    return total;
  };

  const handleUnlockHero = (heroId: string, payWith: 'cash' | 'gems', assignRoom?: RoomId) => {
    const hero = HERO_BY_ID[heroId];
    if (!hero || state.ownedHeroes[heroId]) return;
    const shardsNeeded = heroUnlockShardsNeeded(hero.rarity);
    if (shardsAvailable(hero) < shardsNeeded) { showToast(t(lang, 'err_insufficient_shards')); return; }
    const cashCost = heroUnlockCash(hero.rarity, hero.country);
    const gemCost = UNLOCK_GEMS[hero.rarity];
    if (payWith === 'cash' ? state.cash < cashCost : state.gems < gemCost) return;
    const assignRoomOccupied = Boolean(
      assignRoom && assignRoom !== 'gate' &&
      Object.values(state.ownedHeroes).some((o) => o.assignedRoomId === assignRoom)
    );
    sfx.victory();
    setState((prev) => {
      const spent = spendShards(prev, hero, shardsNeeded);
      if (!spent) return prev;
      return {
        ...prev,
        cash: payWith === 'cash' ? prev.cash - cashCost : prev.cash,
        gems: payWith === 'gems' ? prev.gems - gemCost : prev.gems,
        tutorialStep: prev.tutorialStep === 0 ? 1 : prev.tutorialStep,
        heroShards: spent.heroShards,
        universalShards: spent.universalShards,
        ownedHeroes: {
          ...prev.ownedHeroes,
          [heroId]: {
            heroId,
            level: 1,
            stars: 1,
            shards: spent.heroShards[heroId] ?? 0,
            assignedRoomId: assignRoom && assignRoom !== 'gate' && !assignRoomOccupied ? assignRoom : null,
            equipment: {},
          },
        },
      };
    });
    if (assignRoomOccupied) showToast(t(lang, 'roomOccupied'));
  };

  const handleLevelUpHero = (heroId: string, payWith: 'cash' | 'gems') => {
    const hero = HERO_BY_ID[heroId];
    const owned = state.ownedHeroes[heroId];
    if (!hero || !owned || owned.level >= 20) return;
    const shardsNeeded = heroLevelUpShards(owned.level, hero.rarity);
    if (shardsAvailable(hero) < shardsNeeded) { showToast(t(lang, 'err_insufficient_shards')); return; }
    const cashCost = heroUpgradeCost(hero, owned.level);
    const gemCost = gemsForCash(cashCost, hero.country);
    if (payWith === 'cash' ? state.cash < cashCost : state.gems < gemCost) return;
    sfx.place();
    setState((prev) => {
      const cur = prev.ownedHeroes[heroId];
      if (!cur) return prev;
      const spent = spendShards(prev, hero, shardsNeeded);
      if (!spent) return prev;
      return {
        ...prev,
        cash: payWith === 'cash' ? prev.cash - cashCost : prev.cash,
        gems: payWith === 'gems' ? prev.gems - gemCost : prev.gems,
        heroShards: spent.heroShards,
        universalShards: spent.universalShards,
        levelShardsSpent: {
          ...prev.levelShardsSpent,
          [heroId]: (prev.levelShardsSpent[heroId] ?? 0) + shardsNeeded,
        },
        ownedHeroes: {
          ...prev.ownedHeroes,
          [heroId]: { ...cur, level: cur.level + 1, shards: spent.heroShards[heroId] ?? 0 },
        },
      };
    });
  };

  const handleStarUpHero = (heroId: string, payWith: 'cash' | 'gems') => {
    const hero = HERO_BY_ID[heroId];
    const owned = state.ownedHeroes[heroId];
    if (!hero || !owned || owned.stars >= 5) return;
    const shardsNeeded = heroStarUpShards(owned.stars, hero.rarity);
    if (shardsAvailable(hero) < shardsNeeded) { showToast(t(lang, 'err_insufficient_shards')); return; }
    const cashCost = heroStarUpCash(hero.rarity, owned.stars, hero.country);
    const gemCost = gemsForCash(cashCost, hero.country);
    if (payWith === 'cash' ? state.cash < cashCost : state.gems < gemCost) return;
    sfx.victory();
    setState((prev) => {
      const cur = prev.ownedHeroes[heroId];
      if (!cur) return prev;
      const spent = spendShards(prev, hero, shardsNeeded);
      if (!spent) return prev;
      return {
        ...prev,
        cash: payWith === 'cash' ? prev.cash - cashCost : prev.cash,
        gems: payWith === 'gems' ? prev.gems - gemCost : prev.gems,
        heroShards: spent.heroShards,
        universalShards: spent.universalShards,
        ownedHeroes: {
          ...prev.ownedHeroes,
          [heroId]: { ...cur, stars: Math.min(5, cur.stars + 1), shards: spent.heroShards[heroId] ?? 0 },
        },
      };
    });
  };

  const handleEquipItem = (heroId: string, slot: EquipSlot, equipId: string | undefined) => {
    setState((prev) => {
      const owned = prev.ownedHeroes[heroId];
      if (!owned) return prev;
      return {
        ...prev,
        ownedHeroes: {
          ...prev.ownedHeroes,
          [heroId]: {
            ...owned,
            equipment: { ...owned.equipment, [slot]: equipId },
          },
        },
      };
    });
  };

  // Spin count is consumed the moment the spin starts (prevents closing
  // and reopening the modal mid-animation to spin twice); the reward is
  // granted when the wheel stops. Daily reset by LOCAL calendar day.
  const handleSpinStart = () => {
    const today = localDayKey(Date.now());
    setState((prev) => ({
      ...prev,
      wheelSpinsToday: (prev.wheelLastDay === today ? prev.wheelSpinsToday : 0) + 1,
      wheelLastDay: today,
    }));
  };

  const handleSpinReward = (slice: WheelSlice) => {
    setState((prev) => {
      let next: GameState = { ...prev };
      if (slice.kind === 'income_2x') {
        next.motivationBoostUntil = Math.max(Date.now(), prev.motivationBoostUntil) + slice.value * 1000;
      } else if (slice.kind === 'speed_2x') {
        next.motivationSpeedUntil = Math.max(Date.now(), prev.motivationSpeedUntil) + slice.value * 1000;
      } else if (slice.kind === 'gems') {
        next.gems += slice.value;
      } else if (slice.kind === 'cash_burst') {
        next.cash += Math.max(150, Math.round(getCompanyIncomePerSec(prev) * slice.value));
      } else if (slice.kind === 'key_metallic') {
        next.keys = { ...prev.keys, metallic: prev.keys.metallic + 1 };
      } else if (slice.kind === 'key_golden') {
        next.keys = { ...prev.keys, golden: prev.keys.golden + 1 };
      }
      next = bumpMission(next, 'm_wheel', 1);
      return next;
    });
  };

  // Card pool (monetization §2.1): heroes of the active company whose unlock
  // level is within reach (LLv ≤ playerLevel + 2); widened only if empty.
  const cardPool = (rarity: Rarity, country: CountryId = state.activeCountry): HeroDef[] => {
    const inCountry = HEROES.filter((h) => h.country === country && h.rarity === rarity);
    const reachable = inCountry.filter((h) => h.unlockLevel <= state.playerLevel + 2);
    if (reachable.length > 0) return reachable;
    if (inCountry.length > 0) return inCountry;
    return HEROES.filter((h) => h.rarity === rarity);
  };

  const pickHeroByRarity = (rarity: Rarity, country?: CountryId): HeroDef => {
    const pool = cardPool(rarity, country);
    return pool[Math.floor(Math.random() * pool.length)] ?? HEROES[0];
  };

  const handleOpenChest = (tier: AuditChestTier) => {
    if ((state.keys[tier] ?? 0) <= 0) return;
    // Chest redesign (owner, 07/12/2026): opening deals a flip sequence of
    // cards in ascending rarity; the LAST card is rolled from CHEST_ODDS
    // and is the prize. Heroes are wiped pending the rebuild, so the prize
    // is paid as Universal Shards of the final card's rarity
    // (SHARD_PER_CARD value, relic bonus applies as for pack shards).
    // Costs exactly 1 key of the chest's tier. No chest pity.
    const sequence = buildChestSequence(tier);
    const rarity = sequence[sequence.length - 1];
    const shardsGained = bonusShards(SHARD_PER_CARD[rarity], state.relics);
    sfx.coin();

    setState((prev) => ({
      ...prev,
      keys: { ...prev.keys, [tier]: prev.keys[tier] - 1 },
      universalShards: {
        ...prev.universalShards,
        [rarity]: (prev.universalShards[rarity] ?? 0) + shardsGained,
      },
    }));

    setChestResult({ tier, sequence, rarity, shardsGained });
  };

  // Cards always yield shards of the drawn hero — never the hero itself.
  // Maxed heroes (5★ Lv20) convert to Universal Shards at 50% value.
  const applyCardShards = (
    wallet: Record<string, number>,
    universal: Record<Rarity, number>,
    ownedHeroes: Record<string, OwnedHero>,
    hero: HeroDef
  ): PackCardResult => {
    const gained = bonusShards(SHARD_PER_CARD[hero.rarity], state.relics);
    const owned = ownedHeroes[hero.id];
    const maxed = owned && owned.stars >= 5 && owned.level >= 20;
    if (maxed) {
      const universalGained = Math.max(1, Math.floor(gained / 2));
      universal[hero.rarity] = (universal[hero.rarity] ?? 0) + universalGained;
      return {
        heroId: hero.id,
        rarity: hero.rarity,
        shardsGained: universalGained,
        shardsTotal: universal[hero.rarity],
        shardsNeeded: UNLOCK_SHARDS[hero.rarity],
        owned: true,
        universal: true,
      };
    }
    wallet[hero.id] = (wallet[hero.id] ?? 0) + gained;
    if (owned) ownedHeroes[hero.id] = { ...owned, shards: wallet[hero.id] };
    return {
      heroId: hero.id,
      rarity: hero.rarity,
      shardsGained: gained,
      shardsTotal: wallet[hero.id],
      shardsNeeded: UNLOCK_SHARDS[hero.rarity],
      owned: Boolean(owned),
    };
  };

  type PackKind = 'standard' | 'standard10' | 'premium' | 'country' | 'freeDaily' | 'event';

  const PACK_DEFS: Record<Exclude<PackKind, 'event'>, { gems: number; cards: number; credit?: 'standard' | 'premium' | 'country' }> = {
    standard: { gems: STANDARD_PACK_GEMS, cards: STANDARD_PACK_CARDS, credit: 'standard' },
    standard10: { gems: STANDARD_X10_GEMS, cards: STANDARD_PACK_CARDS * 10 },
    premium: { gems: PREMIUM_PACK_GEMS, cards: PREMIUM_PACK_CARDS, credit: 'premium' },
    country: { gems: COUNTRY_PACK_GEMS, cards: COUNTRY_PACK_CARDS, credit: 'country' },
    freeDaily: { gems: 0, cards: FREE_DAILY_CARDS },
  };

  const handleOpenPackKind = (kind: PackKind): PackCardResult[] => {
    // Heroes are wiped (07/12/2026): packs only ever yielded hero cards /
    // hero shards — with no heroes defined a pack opens nothing and
    // charges nothing.
    if (HEROES.length === 0) return [];
    if (kind === 'event') return handleOpenEventPack();
    const def = PACK_DEFS[kind];
    const today = localDayKey(Date.now());
    if (kind === 'freeDaily' && state.freeDailyLastDay === today) return [];
    const useCredit = def.credit ? (state.freePacks[def.credit] ?? 0) > 0 : false;
    if (!useCredit && state.gems < def.gems) return [];

    const results: PackCardResult[] = [];
    let pity = state.pityLegendary;
    const wallet = { ...state.heroShards };
    const universal = { ...state.universalShards };
    const nextOwned = { ...state.ownedHeroes };
    const rolledRarities: Rarity[] = [];

    for (let i = 0; i < def.cards; i++) {
      let roll: { rarity: Rarity; pity: number };
      if (kind === 'premium') roll = rollPremiumRarity(pity, i === 0);
      else if (kind === 'country') roll = rollCountryRarity(pity);
      else if (kind === 'freeDaily') roll = rollFreeDailyRarity(pity);
      else roll = rollRegularRarity(pity);
      pity = roll.pity;
      rolledRarities.push(roll.rarity);
      results.push(applyCardShards(wallet, universal, nextOwned, pickHeroByRarity(roll.rarity)));
    }
    // Country Pack guarantees at least one Epic-or-better card.
    if (kind === 'country' && !rolledRarities.some((r) => r !== 'rare')) {
      const last = results[results.length - 1];
      const hero = pickHeroByRarity('epic');
      results[results.length - 1] = applyCardShards(wallet, universal, nextOwned, hero);
      void last;
    }

    setState((prev) => {
      let next: GameState = {
        ...prev,
        gems: useCredit ? prev.gems : prev.gems - def.gems,
        pityLegendary: pity,
        heroShards: wallet,
        universalShards: universal,
        ownedHeroes: nextOwned,
        freeDailyLastDay: kind === 'freeDaily' ? today : prev.freeDailyLastDay,
        freePacks:
          useCredit && def.credit
            ? { ...prev.freePacks, [def.credit]: prev.freePacks[def.credit] - 1 }
            : prev.freePacks,
      };
      next = bumpDaily(next, 'pack', 1);
      return next;
    });

    return results;
  };

  // Legacy signature kept for ShopModal compatibility (standard pack).
  const handleOpenPack = (packCostGems: number, count: number): PackCardResult[] => {
    void packCostGems;
    return handleOpenPackKind(count >= 50 ? 'standard10' : 'standard');
  };

  const handleOpenEventPack = (): PackCardResult[] => {
    // Heroes are wiped (07/12/2026): event packs yield hero cards only.
    if (HEROES.length === 0) return [];
    const now = Date.now();
    // Season rollover while playing
    let seasonStart = state.eventSeasonStart;
    let seasonIndex = state.eventSeasonIndex;
    let pity = state.eventPity;
    let packsOpened = state.eventPacksOpened;
    let milestonesClaimed = [...state.eventMilestonesClaimed];
    let freePacks = state.eventFreePacks;
    if (now - seasonStart >= EVENT_SEASON_MS) {
      const elapsed = Math.floor((now - seasonStart) / EVENT_SEASON_MS);
      seasonStart += elapsed * EVENT_SEASON_MS;
      seasonIndex += elapsed;
      pity = 0;
      packsOpened = 0;
      milestonesClaimed = [];
      freePacks = 0;
    }
    const useFree = freePacks > 0;
    if (!useFree && state.gems < EVENT_PACK_GEMS) return [];

    const limitedId = getLimitedHeroicId(seasonIndex);
    const wallet = { ...state.heroShards };
    const universal = { ...state.universalShards };
    const nextOwned = { ...state.ownedHeroes };
    const results: PackCardResult[] = [];
    for (let i = 0; i < EVENT_PACK_CARDS; i++) {
      const roll = rollEventRarity(pity);
      pity = roll.pity;
      // Heroic card: 50% the season's limited Heroic, else a random Heroic.
      const hero =
        roll.rarity === 'heroic' && HERO_BY_ID[limitedId] && Math.random() < 0.5
          ? HERO_BY_ID[limitedId]
          : pickHeroByRarity(roll.rarity);
      results.push(applyCardShards(wallet, universal, nextOwned, hero));
    }

    packsOpened += 1;
    if (useFree) freePacks -= 1;
    // Season milestones: 20 packs -> 2 free Event Packs; 50 -> 50 limited shards; 100 -> 100
    for (const m of EVENT_MILESTONES) {
      if (packsOpened >= m && !milestonesClaimed.includes(m)) {
        milestonesClaimed.push(m);
        if (m === 20) freePacks += 2;
        if (m === 50 && limitedId) wallet[limitedId] = (wallet[limitedId] ?? 0) + 50;
        if (m === 100 && limitedId) wallet[limitedId] = (wallet[limitedId] ?? 0) + 100;
      }
    }
    if (limitedId && nextOwned[limitedId]) {
      nextOwned[limitedId] = { ...nextOwned[limitedId], shards: wallet[limitedId] ?? 0 };
    }

    setState((prev) => {
      let next: GameState = {
        ...prev,
        gems: useFree ? prev.gems : prev.gems - EVENT_PACK_GEMS,
        heroShards: wallet,
        universalShards: universal,
        ownedHeroes: nextOwned,
        eventPity: pity,
        eventPacksOpened: packsOpened,
        eventSeasonStart: seasonStart,
        eventSeasonIndex: seasonIndex,
        eventMilestonesClaimed: milestonesClaimed,
        eventFreePacks: freePacks,
      };
      next = bumpDaily(next, 'pack', 1);
      return next;
    });

    return results;
  };

  const handleCompleteBilling = (product: BillingProduct) => {
    // VIP progress counts BASE purchased gems only: first-buy double gems and
    // pack bonus gems are spendable but do not advance VIP.
    const vipGemsNow = vipGemsForProduct(product);
    const newPurchasedGems = state.purchasedGemsTotal + vipGemsNow;
    const newVip = computeVipLevelFromGems(newPurchasedGems);
    setState((prev) => {
      const nextSpend = Number((prev.totalSpentUsd + product.priceUsd).toFixed(2));
      const isFirstGemBuy = product.kind === 'gems' && !prev.purchasedProducts.includes(product.id);
      const gemsAdded = (product.gems ?? 0) * (isFirstGemBuy ? 2 : 1);
      const purchasedGemsTotal = prev.purchasedGemsTotal + vipGemsForProduct(product);
      const vipLevel = computeVipLevelFromGems(purchasedGemsTotal);

      const next: GameState = {
        ...prev,
        gems: prev.gems + gemsAdded,
        totalSpentUsd: nextSpend,
        purchasedGemsTotal,
        vipLevel,
        // Auto-equip the newest frame on VIP-up; keep manual choice otherwise.
        vipFrameId: vipLevel > prev.vipLevel ? vipLevel : Math.min(prev.vipFrameId, vipLevel),
        purchasedProducts: Array.from(new Set([...prev.purchasedProducts, product.id])),
      };

      if (product.kind === 'starter') {
        next.starterPackBought = true;
        // 300 Gems (product.gems) + 15 minutes of income (min $500) +
        // 10 Visitor Badge shards + 1 free Standard Pack + 2 Metallic Keys.
        next.cash += Math.max(500, Math.round(getCompanyIncomePerSec(prev, computePassiveIncomeMult(prev)) * 900));
        next.heroShards = { ...next.heroShards, visitor_badge: (next.heroShards.visitor_badge ?? 0) + 10 };
        next.freePacks = { ...next.freePacks, standard: next.freePacks.standard + 1 };
        next.keys = { ...next.keys, metallic: next.keys.metallic + 2 };
      } else if (product.kind === 'monthly') {
        // Stackable up to 90 days; 300 Gems now (product.gems), 60/day granted
        // by the daily system (lastClaimDay cleared so today grants too).
        const base = Math.max(Date.now(), prev.monthlyCardExpiresAt);
        next.monthlyCardExpiresAt = Math.min(Date.now() + 90 * 24 * 3600 * 1000, base + 30 * 24 * 3600 * 1000);
        next.monthlyCardLastClaimDay = '';
      } else if (product.kind === 'pass_premium') {
        next.battlePass = { ...next.battlePass, premiumUnlocked: true };
      } else if (product.kind === 'pass_premium_plus') {
        next.battlePass = {
          ...next.battlePass,
          premiumUnlocked: true,
          points: next.battlePass.points + 1000,
        };
      }
      return next;
    });
    showToast(`${t(lang, 'purchasedToast')}: ${product.title}!`);
    if (newVip > state.vipLevel) {
      sfx.victory();
      setVipUpLevel(newVip);
    }
  };

  const handleSelectVipFrame = (frameId: number) => {
    setState((prev) => ({ ...prev, vipFrameId: Math.max(0, Math.min(frameId, prev.vipLevel)) }));
  };

  // Shared by ShopModal and the standalone Deals panel (Bố 07/12/2026).
  const handleBuyDailyDeal = (dealId: string, gemCost: number, kind: 'standard' | 'premium' | 'country' | 'event' | 'boost24h' | 'cash' | 'shards') => {
    if (state.gems < gemCost || state.dailyDealsPurchased.includes(dealId)) return;
    sfx.coin();
    setState((p) => {
      let next: GameState = {
        ...p,
        gems: p.gems - gemCost,
        dailyDealsPurchased: [...p.dailyDealsPurchased, dealId],
      };
      if (kind === 'standard') next.freePacks = { ...next.freePacks, standard: next.freePacks.standard + 1 };
      else if (kind === 'premium') next.freePacks = { ...next.freePacks, premium: next.freePacks.premium + 1 };
      else if (kind === 'country') next.freePacks = { ...next.freePacks, country: next.freePacks.country + 1 };
      else if (kind === 'event') next.eventFreePacks = next.eventFreePacks + 1;
      else if (kind === 'boost24h') next.motivationBoostUntil = Math.max(Date.now(), next.motivationBoostUntil) + 24 * 3600 * 1000;
      else if (kind === 'cash') next.cash += Math.round(getCompanyIncomePerSec(next, computePassiveIncomeMult(next)) * 1800);
      else if (kind === 'shards') {
        // Shards for the hero closest to an unlock/upgrade.
        let best: string | null = null;
        let bestGap = Infinity;
        for (const h of HEROES) {
          if (h.country !== next.activeCountry) continue;
          const owned = next.ownedHeroes[h.id];
          const have = next.heroShards[h.id] ?? 0;
          const need = owned ? heroLevelUpShards(owned.level, h.rarity) : heroUnlockShardsNeeded(h.rarity);
          const gap = need - have;
          if (gap > 0 && gap < bestGap) {
            bestGap = gap;
            best = h.id;
          }
        }
        if (best) next.heroShards = { ...next.heroShards, [best]: (next.heroShards[best] ?? 0) + 5 };
      }
      return next;
    });
  };

  // Shared by ShopModal and the standalone Battle Pass panel.
  const handleClaimBattlePassTier = (level: number, track: 'free' | 'premium') => {
    const tierDef = BATTLE_PASS_TIERS.find((x) => x.level === level);
    if (!tierDef) return;
    sfx.coin();
    setState((p) => {
      const next = { ...p };
      if (track === 'free') {
        next.battlePass = {
          ...p.battlePass,
          claimedFreeLevels: [...p.battlePass.claimedFreeLevels, level],
        };
        next.gems += tierDef.freeGems ?? 0;
        next.cash += (tierDef.freeCash ?? 0) * (COUNTRY_BY_ID[p.activeCountry]?.costMultiplier ?? 1);
        if (tierDef.freeKey) next.keys = { ...p.keys, [tierDef.freeKey]: p.keys[tierDef.freeKey] + 1 };
        if (tierDef.freePack === 'standard') next.freePacks = { ...p.freePacks, standard: p.freePacks.standard + 1 };
      } else {
        next.battlePass = {
          ...p.battlePass,
          claimedPremiumLevels: [...p.battlePass.claimedPremiumLevels, level],
        };
        next.gems += tierDef.premiumGems ?? 0;
        if (tierDef.premiumKey) next.keys = { ...p.keys, [tierDef.premiumKey]: p.keys[tierDef.premiumKey] + 1 };
        if (tierDef.premiumPack === 'premium') next.freePacks = { ...p.freePacks, premium: p.freePacks.premium + 1 };
        if (tierDef.premiumPack === 'event2') next.eventFreePacks = p.eventFreePacks + 2;
        // Shards only — Heroic characters come solely from Event Packs.
        if (tierDef.premiumShards) {
          next.heroShards = {
            ...(p.heroShards ?? {}),
            [tierDef.premiumShards.heroId]:
              ((p.heroShards ?? {})[tierDef.premiumShards.heroId] ?? 0) + tierDef.premiumShards.shards,
          };
        }
      }
      return next;
    });
  };

  const handleLaunchStage = (stage: StageDef) => {
    // Campaign = real waves in the company (Bố 09/12/2026): no formation
    // screen, no BattleScreen. Picking a stage closes the board and sends
    // stronger-than-normal waves through the real rooms; staff already
    // placed in rooms (1 per room) defend in place.
    if (ENEMIES.length === 0) return;
    if (activeAuditWaveRef.current.active) {
      showToast(lang === 'vi' ? 'Đang có sóng địch trong công ty!' : 'A wave is already in the company!');
      return;
    }
    setActiveModal(null);
    setBattleSeenBefore(state.seenEnemies);
    const stageTypes = stageEnemyCounts(stage).map((e) => e.type);
    setState((p) => ({
      ...p,
      seenEnemies: Array.from(new Set([...p.seenEnemies, ...stageTypes])),
    }));
    activeAuditWaveRef.current = {
      active: true,
      // Company defense cap: stage wave budgets were tuned for the old
      // formation battle; trim each wave so 9 room staff can hold it.
      pendingSubWaves: stage.waves.map((w, idx) => {
        const cap = 6 + Math.ceil(stage.stageNum / 2);
        let total = w.enemies.reduce((a, e) => a + e.count, 0);
        const enemies = w.enemies.map((e) => ({ ...e }));
        while (total > cap) {
          const biggest = enemies.reduce((m, e) => (e.count > m.count ? e : m), enemies[0]);
          if (!biggest || biggest.count <= 1) break;
          biggest.count -= 1;
          total -= 1;
        }
        return { delay: idx === 0 ? 0.4 : idx * 7, enemies: enemies.filter((e) => e.count > 0) };
      }),
      isMega: Boolean(stage.isBoss),
      streakTarget: stage.stageNum,
      goldEarned: 0,
      kills: 0,
      totalEnemyHp: 0,
      earlyCall: false,
      shredderCharges: 1,
      waveGoldEstimate: Math.max(60, Math.round(getCompanyIncomePerSec(stateRef.current) * 12)),
      kind: 'campaign',
      // Stage strength: count/budget comes from stage.waves; per-enemy
      // level grows slower so late stages stay beatable with leveled staff.
      enemyLevel: 1 + Math.floor((stage.stageNum - 1) / 2),
      stageNum: stage.stageNum,
      stageCountry: stage.country,
      unlockHeroId: stage.unlockHeroId,
    };
    setWaveLabel(lang === 'vi' ? `⚔️ Chiến Dịch màn ${stage.stageNum} — sóng địch vào công ty!` : `⚔️ Campaign stage ${stage.stageNum} — wave incoming!`);
    setWaveActive(true);
    setShredderUsed(false);
    sfx.skill();
    showToast(lang === 'vi' ? `⚔️ Màn ${stage.stageNum}: địch tràn vào công ty, nhân viên giữ phòng!` : `⚔️ Stage ${stage.stageNum}: enemies are invading — hold the rooms!`);
  };

  const handleFinishBattle = (result: {
    won: boolean;
    goldEarned: number;
    kills?: number;
    totalEnemyHp?: number;
    config: BattleLaunchConfig;
  }) => {
    const { won, goldEarned, config } = result;
    const kills = result.kills ?? 0;
    const totalEnemyHp = result.totalEnemyHp ?? 0;
    setState((prev) => {
      let next: GameState = { ...prev, cash: prev.cash + goldEarned };

      if (config.mode === 'arena' || config.mode === 'bot') {
        next = bumpDaily(next, 'arena', 1);
        next = grantBpActivity(next, 'arena');
      }
      if (kills > 0) next = bumpDaily(next, 'kills', kills);

      if (config.mode === 'arena') {
        // Ranked Arena: cups only (no XP). Winner steals 10% of the loser's
        // accumulating cash; on defeat the player loses 10% of stored cash.
        next.arenaCups = Math.max(0, prev.arenaCups + (won ? ARENA_CUP_WIN : -ARENA_CUP_LOSS));
        if (won) {
          next.cash += config.arenaStealAmount ?? 0;
        } else {
          const totalStored = next.rooms.reduce((a, r) => a + (r.unlocked ? Math.floor(r.storedCash ?? 0) : 0), 0);
          const stolen = Math.floor(totalStored * ARENA_STEAL_PCT);
          if (stolen > 0 && totalStored > 0) {
            next.rooms = next.rooms.map((r) => {
              if (!r.unlocked) return r;
              const share = Math.floor(((r.storedCash ?? 0) / totalStored) * stolen);
              return { ...r, storedCash: Math.max(0, (r.storedCash ?? 0) - share) };
            });
          }
        }
        return next;
      }

      if (won) {
        const minXp = Math.ceil(xpRequiredForLevel(prev.playerLevel) * 0.05);
        const difficulty = config.mode === 'bot' ? 'normal' : config.stageNum === 30 ? 'boss' : config.stageNum === 10 || config.stageNum === 20 ? 'elite' : (config.stageNum ?? 1) % 5 === 0 ? 'hard' : 'normal';
        const xpGain = Math.max(minXp, stageXpReward(kills, totalEnemyHp, difficulty));
        next = grantXp(next, xpGain);
        next = bumpMission(next, 'm_stage', 1);
        next = grantBpActivity(next, 'wave');

        if (config.mode === 'campaign' && config.stageNum) {
          const curB = next.branches[config.country];
          const firstClear = config.stageNum > curB.highestStageCleared;
          next.cash += stageWinBonusGold(prev.playerLevel, config.country, config.stageNum === 10 || config.stageNum === 20, config.stageNum === 30);
          // 20% bonus chest: triples the win bonus (extra ×2).
          if (Math.random() < 0.2) {
            next.cash += stageWinBonusGold(prev.playerLevel, config.country, config.stageNum === 10 || config.stageNum === 20, config.stageNum === 30) * 2;
          }
          next = {
            ...next,
            branches: {
              ...next.branches,
              [config.country]: {
                ...curB,
                highestStageCleared: Math.max(curB.highestStageCleared, config.stageNum),
              },
            },
          };
          // Unlock stages grant SHARDS on first clear (never full heroes).
          if (firstClear && config.unlockHeroId) {
            const hero = HERO_BY_ID[config.unlockHeroId];
            if (hero) {
              const shards = UNLOCK_SHARDS[hero.rarity];
              next.heroShards = { ...next.heroShards, [hero.id]: (next.heroShards[hero.id] ?? 0) + shards };
              showToast(`+${shards} ${getHeroLocalized(lang, hero).name} ${t(lang, 'shardsWord')}`);
            }
          }
          // Boss: first clear → free Standard Pack; repeats 20% (max 1/day).
          if (config.stageNum === 30) {
            const today = localDayKey(Date.now());
            if (firstClear) {
              next.freePacks = { ...next.freePacks, standard: next.freePacks.standard + 1 };
            } else if (next.lastBossPackDay !== today && Math.random() < 0.2) {
              next.freePacks = { ...next.freePacks, standard: next.freePacks.standard + 1 };
              next.lastBossPackDay = today;
            }
          }
        }
      }
      return next;
    });
    setActiveBattle(null);
    if (config.mode === 'campaign' && !state.secretary.skipped && !state.testMode) {
      const scriptId = won ? 'victory' : 'defeat';
      if (!state.secretary.seen[scriptId]) setSecretaryScript(scriptId);
    }
  };

  // ---- Companies: switch / open branch (Sell or Keep) / sell ----
  const [branchChoice, setBranchChoice] = useState<{ newCountry: CountryId; oldCountry: CountryId } | null>(null);
  const [vipUpLevel, setVipUpLevel] = useState<number | null>(null);
  const [secretaryScript, setSecretaryScript] = useState<string | null>(null);

  const handleSwitchCompany = (country: CountryId) => {
    setState((prev) => switchCompanyState(prev, country));
    sfx.click();
  };

  // Open a fresh branch: the CURRENT company pays round(50,000 × its CTF);
  // the new company starts at $0 / Lv1 with fresh hero levels, and receives
  // one free Country Pack (monetization §2.5).
  const openFreshBranch = (prev: GameState, country: CountryId): GameState => {
    const cost = branchOpenCost(country);
    const snap = snapshotActive(prev);
    if (snap.cash < cost) return prev;
    const paid: GameState = {
      ...snap,
      cash: snap.cash - cost,
      branches: {
        ...snap.branches,
        [snap.activeCountry]: { ...snap.branches[snap.activeCountry], cash: snap.cash - cost },
      },
    };
    const freshRooms = createDefaultRooms();
    const opened: GameState = {
      ...paid,
      branches: {
        ...paid.branches,
        [country]: {
          ...paid.branches[country],
          unlocked: true,
          sold: false,
          rooms: freshRooms,
          cash: 0,
          branchLevel: 1,
          branchXp: 0,
          heroLevels: {},
          levelShardsSpent: {},
          highestStageCleared: 0,
          lastSeenAt: Date.now(),
        },
      },
      freePacks: { ...paid.freePacks, country: paid.freePacks.country + 1 },
    };
    return switchCompanyState(opened, country);
  };

  const handleOpenBranchChoice = (country: CountryId) => {
    // Hard gate: a new branch opens ONLY after the previous country is cleared 30/30.
    if (!state.branches[country]?.unlocked && !canOpenNewBranch(state.branches, country)) {
      const prevId = getPreviousCountryId(country);
      const prevDef = prevId ? COUNTRIES.find((c) => c.id === prevId) : null;
      const cleared = prevId ? state.branches[prevId]?.highestStageCleared ?? 0 : 0;
      showToast(`${t(lang, 'campaignRequirement')} ${prevDef ? getCountryName(lang, prevDef) : ''} (${cleared}/30)`);
      return;
    }
    if (state.branches[country]?.unlocked && !state.branches[country]?.sold) {
      handleSwitchCompany(country);
      return;
    }
    const cost = branchOpenCost(country);
    if (state.cash < cost) {
      showToast(`${t(lang, 'branchOpenCost')} ${formatMoney(cost)}`);
      return;
    }
    const prevCountry = getPreviousCountryId(country);
    const oldBranch = prevCountry ? state.branches[prevCountry] : null;
    if (prevCountry && oldBranch?.unlocked && !oldBranch.sold) {
      setBranchChoice({ newCountry: country, oldCountry: prevCountry });
    } else {
      setState((p) => openFreshBranch(p, country));
    }
  };

  const handleSellCompany = (country: CountryId) => {
    const preview = previewSale(state, country);
    if (!preview.sellable) return;
    const remaining = Object.values(state.branches).filter((b) => b.unlocked && !b.sold && b.country !== country);
    if (remaining.length === 0) {
      showToast(t(lang, 'sellNeedsCompany'));
      return;
    }
    sfx.victory();
    setState((prev) => {
      const sold = sellCompanyState(prev, country);
      if (sold.activeCountry === country) {
        return switchCompanyState(sold, remaining[0].country);
      }
      return sold;
    });
    showToast(`★ +${preview.prestige} · +${preview.insurance}`);
  };

  const handleBuyRelic = (relicId: RelicId) => {
    const def = RELIC_BY_ID[relicId];
    if (!def) return;
    const lv = state.relics[relicId] ?? 0;
    if (lv >= def.maxLevel) return;
    const cost = relicUpgradeCost(def, lv);
    if (state.insuranceCash < cost) return;
    sfx.victory();
    setState((prev) => ({
      ...prev,
      insuranceCash: prev.insuranceCash - cost,
      relics: { ...prev.relics, [relicId]: (prev.relics[relicId] ?? 0) + 1 },
    }));
  };

  const handleBuyPet = (petId: PetId) => {
    const pet = PET_BY_ID[petId];
    if (!pet || state.unlockedPets.includes(petId)) return;
    if (state.playerLevel < pet.unlockLevel) return;
    const cost = Math.round(pet.priceCash * (COUNTRY_BY_ID[state.activeCountry]?.costMultiplier ?? 1));
    if (state.cash < cost) {
      showToast(t(lang, 'err_insufficient_cash'));
      return;
    }
    sfx.victory();
    setState((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      unlockedPets: [...prev.unlockedPets, petId],
    }));
  };

  const handleTogglePet = (petId: PetId) => {
    setState((prev) => {
      const cur = prev.branches[prev.activeCountry];
      const maxPets = prev.vipLevel >= 5 ? 3 : 2;
      const has = cur.equippedPets.includes(petId);
      const nextPets = has
        ? cur.equippedPets.filter((p) => p !== petId)
        : cur.equippedPets.length < maxPets
        ? [...cur.equippedPets, petId]
        : cur.equippedPets;
      return {
        ...prev,
        branches: { ...prev.branches, [prev.activeCountry]: { ...cur, equippedPets: nextPets } },
      };
    });
  };

  const handleBuyBoost = (boostId: string) => {
    const boost = BOOSTS.find((b) => b.id === boostId);
    if (!boost || state.gems < boost.gems) return;
    sfx.coin();
    setState((prev) => {
      if (boost.kind === 'income2x') {
        return {
          ...prev,
          gems: prev.gems - boost.gems,
          motivationBoostUntil: Math.max(Date.now(), prev.motivationBoostUntil) + boost.durationSec * 1000,
        };
      }
      return { ...prev, gems: prev.gems - boost.gems, offlineDoubleArmed: true };
    });
  };

  // Cash exchange: 1 Gem = 5 seconds of current income (monetization §3.6).
  const handleExchangeCash = (gems: number) => {
    if (gems <= 0 || state.gems < gems) return;
    const cashGain = Math.round(gems * 5 * incomePerSec);
    sfx.coin();
    setState((prev) => ({ ...prev, gems: prev.gems - gems, cash: prev.cash + cashGain }));
  };

  const handleBuyShards = (heroId: string) => {
    const hero = HERO_BY_ID[heroId];
    if (!hero) return;
    const price = SHARD_SHOP_PRICES[hero.rarity];
    const wk = mondayWeekKey(Date.now());
    const buys = state.shardShop.weekKey === wk ? state.shardShop.buys[heroId] ?? 0 : 0;
    if (buys >= SHARD_SHOP_WEEKLY_LIMIT || state.gems < price) return;
    sfx.coin();
    setState((prev) => ({
      ...prev,
      gems: prev.gems - price,
      heroShards: { ...prev.heroShards, [heroId]: (prev.heroShards[heroId] ?? 0) + SHARD_SHOP_PER_BUY },
      shardShop: {
        weekKey: wk,
        buys: { ...(prev.shardShop.weekKey === wk ? prev.shardShop.buys : {}), [heroId]: buys + 1 },
      },
    }));
  };

  const handleClaimDefenseRewards = () => {
    const total = state.arenaDefenseLogs
      .filter((l) => l.wonDefense && !l.claimed && l.cashReward > 0)
      .reduce((a, b) => a + b.cashReward, 0);
    if (total <= 0) return;
    sfx.coin();
    setState((p) => ({
      ...p,
      cash: p.cash + total,
      arenaDefenseLogs: p.arenaDefenseLogs.map((l) => (l.wonDefense && !l.claimed ? { ...l, claimed: true } : l)),
    }));
  };

  // --- Arena hex-board (specs/arena-tft.md) ---
  const [arenaRevenge, setArenaRevenge] = useState<{ name: string; power: number } | null>(null);

  const handleSaveArenaTeam = (idx: number, preset: ArenaTeamPreset) => {
    setState((p) => {
      const teams = [...p.arenaTeams];
      while (teams.length < 3) teams.push({ heroIds: [], mainCells: {}, benchOrder: [], packs: [] });
      teams[idx] = preset;
      return { ...p, arenaTeams: teams, arenaTeamIdx: idx };
    });
  };

  const handleSelectArenaTeam = (idx: number) => {
    setState((p) => ({ ...p, arenaTeamIdx: Math.min(2, Math.max(0, idx)) }));
  };

  const handleToggleArenaChat = (enabled: boolean) => {
    setState((p) => ({ ...p, arenaChatEnabled: enabled }));
  };

  const handleArenaResult = (r: ArenaResultInput): ArenaResultOutput => {
    const rankBefore = getArenaRank(state.arenaCups);
    let cups = state.arenaCups + arenaCupDelta(r.won, r.myPower, r.opponentPower);
    // Rank floor holds until Trưởng Phòng (rank 5): no demotion below it.
    if (!r.won && rankBefore.index < 5) cups = Math.max(rankBefore.cupsRequired, cups);
    cups = Math.max(0, cups);
    const cupsDelta = cups - state.arenaCups;
    const rankAfter = getArenaRank(cups);
    const ctf = COUNTRY_BY_ID[state.activeCountry]?.costMultiplier ?? 1;
    let stolenCash = 0;
    let runRewardCups = 0;
    let runRewardGems = 0;
    setState((prev) => {
      let next: GameState = { ...prev, arenaCups: cups };
      next = bumpDaily(next, 'arena', 1);
      next = grantBpActivity(next, 'arena');
      if (r.won) {
        // Quick match: steal 10% of the rival's accumulating cash, capped at
        // 5 minutes of the winner's production (spec §7).
        const rivalStored = Math.round(r.opponentPower * 25 * ctf);
        stolenCash = Math.min(Math.round(rivalStored * ARENA_STEAL_PCT), Math.round(incomePerSec * 300));
        if (stolenCash > 0) next.cash += stolenCash;
      } else {
        const totalStored = next.rooms.reduce((a, rm) => a + (rm.unlocked ? Math.floor(rm.storedCash ?? 0) : 0), 0);
        const stolen = Math.floor(totalStored * ARENA_STEAL_PCT);
        if (stolen > 0 && totalStored > 0) {
          next.rooms = next.rooms.map((rm) => {
            if (!rm.unlocked) return rm;
            const share = Math.floor(((rm.storedCash ?? 0) / totalStored) * stolen);
            return { ...rm, storedCash: Math.max(0, (rm.storedCash ?? 0) - share) };
          });
        }
      }
      // Tournament run progression.
      if (r.mode === 'run') {
        const run = next.arenaRun.active
          ? { ...next.arenaRun }
          : { active: true, hearts: 7, trophies: 0, wins: 0, losses: 0 };
        if (r.won) {
          run.trophies += 1;
          run.wins += 1;
        } else {
          run.losses += 1;
          if (run.losses > 3) run.hearts -= 1; // first 3 losses are free
        }
        if (run.trophies >= 10 || run.hearts <= 0) {
          run.active = false;
          runRewardCups = run.trophies >= 10 ? 120 : run.trophies >= 7 ? 70 : run.trophies >= 4 ? 35 : 10;
          runRewardGems = run.trophies >= 10 ? 120 : run.trophies >= 6 ? 60 : run.trophies >= 3 ? 30 : 0;
          next.arenaCups = Math.max(0, next.arenaCups + runRewardCups);
          next.gems += runRewardGems;
        }
        next.arenaRun = run;
      }
      next.arenaHistory = [
        {
          id: `arena_${Date.now()}`,
          ts: Date.now(),
          opponentName: r.opponentName,
          opponentPower: r.opponentPower,
          won: r.won,
          cupsDelta,
          stolenCash,
          mode: r.mode,
        },
        ...prev.arenaHistory,
      ].slice(0, 20);
      return next;
    });
    if (rankAfter.index > rankBefore.index) {
      showToast(`🎉 ${t(lang, 'arenaRankUp')}: ${lang === 'vi' ? rankAfter.nameVi : rankAfter.nameEn}!`);
    }
    return { cupsDelta, stolenCash, rankUp: rankAfter.index > rankBefore.index, runRewardCups, runRewardGems };
  };

  const handleClaimMail = (mailId: string) => {
    const item = state.mail.find((m) => m.id === mailId);
    if (!item || item.claimed) return;
    sfx.coin();
    setState((prev) => ({
      ...prev,
      gems: prev.gems + item.gems,
      profileFrame:
        item.frame === 'gold' ? 'gold' : item.frame === 'silver' && prev.profileFrame !== 'gold' ? 'silver' : prev.profileFrame,
      titleId: item.titleId ?? prev.titleId,
      mail: prev.mail.map((m) => (m.id === mailId ? { ...m, claimed: true } : m)),
    }));
  };

  // ---- Secretary triggers: teach each mechanic on first encounter ----
  useEffect(() => {
    if (!enteredGame || secretaryScript || state.secretary.skipped || state.testMode) return;
    const seen = state.secretary.seen;
    const show = (id: string) => {
      if (!seen[id]) setSecretaryScript(id);
    };
    if (!seen.greeting) return show('greeting');
    if (branchChoice) return show('branch');
    if (activeModal === 'campaign') {
      const clearedStages = state.branches[state.activeCountry]?.highestStageCleared ?? 0;
      if (clearedStages >= 9 && !seen.warning_boss) return show('warning_boss');
      if (seen.defeat && !seen.low_hp) return show('low_hp');
      return show('campaign');
    }
    if (activeModal === 'shop') return show('pack');
    if (activeModal === 'arena') return show('arena');
    if (state.tutorialStep === 0) return show('hire');
    if (state.tutorialStep === 1) return show('collect');
    if (state.tutorialStep === 2) return show('upgrade');
  }, [enteredGame, secretaryScript, state.secretary, state.tutorialStep, activeModal, branchChoice, state.testMode, state.branches, state.activeCountry]);

  const handleSecretaryDone = (scriptId: string) => {
    setSecretaryScript(null);
    // Unknown script ids (guard in SecretaryGuide) are deleted from `seen`,
    // never marked seen — a strange key must not wedge the secretary queue
    // or the offline popup behind it. Known ids prune any stale keys too.
    setState((p) => ({
      ...p,
      secretary: {
        ...p.secretary,
        seen: isKnownSecretaryScript(scriptId)
          ? { ...pruneSecretarySeen(p.secretary.seen), [scriptId]: true }
          : pruneSecretarySeen(p.secretary.seen),
      },
    }));
  };

  const handleSecretarySkipAll = () => {
    setSecretaryScript(null);
    setState((p) => ({ ...p, secretary: { ...p.secretary, skipped: true } }));
  };

  const totalKeys =
    (state.keys.wooden ?? 0) +
    (state.keys.metallic ?? 0) +
    (state.keys.golden ?? 0) +
    (state.keys.super ?? 0);
  const activeRoom = state.rooms[state.activeRoomIndex];

  return (
    <div className="relative w-screen h-[100dvh] flex flex-col overflow-hidden bg-[#0F081A] pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      {/* ENTRY FLOW (LANGUAGE -> SPLASH -> TITLE -> AUTH -> INTRO) */}
      {!enteredGame && (
        <EntryFlow
          state={state}
          onSelectLanguage={(l) => setState((p) => ({ ...p, language: l, languageChosen: true }))}
          onFinishLogin={(provider: AuthProvider, managerName: string, avatarId: string, avatarImage?: string) =>
            setState((p) => ({
              ...p,
              account: {
                loggedIn: true,
                provider,
                managerName,
                avatarId,
                avatarImage,
                cloudStatus: 'saved',
                lastSyncAt: Date.now(),
              },
            }))
          }
          onFinishIntro={() => setState((p) => ({ ...p, introSeen: true }))}
          onOpenSettings={() => setActiveModal('settings')}
          onReadyToPlay={() => setEnteredGame(true)}
        />
      )}

      {/* SLIM TOP HUD BAR */}
      <header className="hud-header shrink-0 z-20 px-2.5 sm:px-3 py-1 bg-gradient-to-b from-[#1A0D2E] to-[#11081D] border-b-[2px] border-[#09040F] flex flex-nowrap items-center justify-between gap-2">
        {/* Top-Left: Clickable Avatar with Lv badge (Opens Settings) + Simple Cash & Ruby */}
        <div className="hud-left flex flex-nowrap items-center gap-2 min-w-0">
          <button
            onClick={() => openPanel('vip')}
            className="hud-avatar-btn flex items-center px-2.5 py-1 bg-[#12081F] border-[2px] border-[#09040F] rounded-[10px] shadow-[0_2px_0_#09040F] cursor-pointer hover:brightness-120 transition shrink-0 overflow-visible"
            title={t(lang, 'vipFrameTitle')}
            aria-label={t(lang, 'vipFrameTitle')}
          >
            <span className="hud-avatar-wrap relative inline-flex shrink-0">
              <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={state.vipFrameId} size={46} />
              <span className="hud-lv-badge absolute -bottom-1 -right-1.5 z-10 px-1.5 py-px rounded-full bg-[#2A1B4A] border-[1.5px] border-[#09040F] font-display font-extrabold text-[13px] leading-tight text-[#E9D5FF] whitespace-nowrap">
                Lv{state.playerLevel}
              </span>
            </span>
          </button>

          {/* Cash display: tap opens the standalone Cash Exchange panel */}
          <div className="relative shrink-0">
            <button
              onClick={() => openPanel('cash')}
              className="hud-cash flex items-center gap-2 font-display font-extrabold text-[28px] sm:text-[32px] text-[#FFD23F] text-stroke-dark tabular-nums cursor-pointer"
              title={t(lang, 'cashExchangeTitle')}
              aria-label={t(lang, 'cashExchangeTitle')}
            >
              <BanknoteIcon className="w-7 h-7 sm:w-8 sm:h-8" />
              {/* Fixed-width amount column (Bố 07/12/2026): the HUD cash
                  button must never grow/shrink when the amount gains a
                  digit or changes unit ($999 → $1.00 K → $999.99 XX) —
                  same lock as the room panel money bar. */}
              <span className="flex w-[172px] flex-col items-start leading-none">
                <span className="whitespace-nowrap">{formatMoney(state.cash)}</span>
                <span className="hud-cash-rate whitespace-nowrap text-[14px] text-[#34D399]">{formatMoney(incomePerSec)}/s</span>
              </span>
            </button>
          </div>

          {/* Gems display: tap opens the standalone Gems panel.
              Sits directly beside Cash (Bố 07/12/2026): gems and the
              Collect-all button swapped places so money + ruby are adjacent. */}
          <button
            onClick={() => openPanel('gems')}
            className="hud-gems flex shrink-0 items-center gap-1.5 font-display font-extrabold text-[24px] sm:text-[28px] text-[#7DD3FC] text-stroke-sm tabular-nums cursor-pointer hover:brightness-125 transition"
            title={t(lang, 'tabGems')}
            aria-label={t(lang, 'tabGems')}
          >
            <DiamondIcon className="w-7 h-7 sm:w-8 sm:h-8" />
            {/* Fixed-width gem count (Bố 07/12/2026): locked box so the
                gems button never stretches as the count gains digits. */}
            <span className="inline-block w-[136px] whitespace-nowrap">{formatLocaleNumber(state.gems, lang)}</span>
          </button>

          {/* Collect-all: total cash waiting in room vaults (uncapped accrual) */}
          {totalStoredCash >= 1 && (
            <TactileButton
              variant="green"
              onClick={handleCollectAllCash}
              className={`hud-pill-btn !px-3 !py-1.5 text-[18px] ${state.tutorialStep === 1 ? 'ring-2 ring-[#FFD23F] animate-pulse' : ''}`}
            >
              <span className="flex w-[150px] items-center gap-1 tabular-nums">
                <GameIcon name="coin" className="w-5 h-5 shrink-0" />
                <span className="flex-1 min-w-0 text-center whitespace-nowrap">{formatMoney(totalStoredCash)}</span>
              </span>
            </TactileButton>
          )}

          {/* Stat chips (Level / Power / Cups / VIP) removed entirely
              (Bố 07/12/2026): level already shows on the avatar badge,
              power shows after forming a team, cups live in Arena, and
              VIP is expressed by the avatar frame + VIP panel. */}
        </div>

        {/* Top-Right: small icon buttons beside Spin + LIVE + Keys + Settings (far corner) */}
        <div className="hud-right flex flex-nowrap items-center justify-end gap-1.5 shrink-0">
          {([
            { modal: 'shop' as const, icon: 'cart' as GameIconName, labelKey: 'navShop' },
            { modal: 'almanac' as const, icon: 'chart' as GameIconName, labelKey: 'navAlmanac' },
          ]).map((b) => (
            <button
              key={b.modal}
              onClick={() => {
                if (b.modal === 'shop') openShopAt('packs');
                else {
                  sfx.click();
                  setActiveModal(b.modal);
                }
              }}
              data-active={activeModal === b.modal}
              className="hud-icon-btn hud-icon-shade relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center cursor-pointer transition-transform hover:scale-110 active:scale-95"
              title={t(lang, b.labelKey)}
              aria-label={t(lang, b.labelKey)}
            >
              <GameIcon name={b.icon} className="w-7 h-7" />
            </button>
          ))}
          <button
            onClick={() => {
              sfx.click();
              setActiveModal('company');
            }}
            data-active={activeModal === 'company'}
            className="hud-icon-btn hud-icon-shade relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center cursor-pointer transition-transform hover:scale-110 active:scale-95"
            title={t(lang, 'navCompany')}
            aria-label={t(lang, 'navCompany')}
          >
            <GameIcon name="briefcase" className="w-7 h-7" />
            {state.mail.some((m) => !m.claimed) && (
              <span className="absolute -top-2 -right-2 min-w-[36px] h-[36px] px-1 rounded-full bg-[#E53935] border-2 border-[#09040F] text-white text-[18px] leading-none font-extrabold flex items-center justify-center">
                {state.mail.filter((m) => !m.claimed).length}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              sfx.click();
              setActiveModal('wheel');
            }}
            className="relative p-0.5 cursor-pointer transition-transform hover:scale-110 active:scale-95"
            title={t(lang, 'wheelTitle')}
            aria-label={t(lang, 'wheelTitle')}
          >
            <SpinWheelIcon className="w-10 h-10 sm:w-11 sm:h-11" />
            {state.wheelSpinsToday < (state.vipLevel >= 1 ? 6 : 5) && (
              <span className="absolute -top-2 -right-2 min-w-[32px] h-[32px] px-1 rounded-full bg-[#34C759] border-2 border-[#09040F] text-white text-[16px] leading-none font-extrabold flex items-center justify-center">
                {(state.vipLevel >= 1 ? 6 : 5) - state.wheelSpinsToday}
              </span>
            )}
          </button>

          <TactileButton
            variant={waveActive || activeBattle ? 'red' : 'blue'}
            onClick={() => {
              sfx.click();
              if (waveActive) {
                // Jump to the room of the LEAD invader — the alive enemy that
                // has pushed deepest into the office. Depth is measured with
                // the game's own frontmost metric: worldX grows monotonically
                // as an enemy advances from the gate (same sort the combat
                // code uses for its "frontmost" target pick).
                const alive = enemySimsRef.current.filter((e) => e.hp > 0);
                if (alive.length > 0) {
                  const lead = alive.reduce((a, b) => (b.worldX > a.worldX ? b : a));
                  setState((p) => ({ ...p, activeRoomIndex: lead.roomIndex }));
                }
                setActiveModal(null);
              } else if (activeBattle) {
                setActiveModal(null);
              } else {
                setActiveModal('audit_schedule');
              }
            }}
            className={`hud-pill-btn !px-3 !py-1.5 text-[19px] ${waveActive || activeBattle ? 'animate-pulse' : ''}`}
          >
            <span className="flex items-center gap-1 tabular-nums">
              <span className={`w-3 h-3 rounded-full shrink-0 ${waveActive || activeBattle ? 'bg-[#FB7185] animate-ping' : 'bg-[#34D399]'}`} />
              {t(lang, 'liveLabel')}
            </span>
          </TactileButton>

          {/* Settings: icon button in the top-right corner */}
          <button
            onClick={() => {
              sfx.click();
              setActiveModal('settings');
            }}
            data-active={activeModal === 'settings'}
            className="hud-icon-btn hud-icon-shade w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center cursor-pointer transition-transform hover:scale-110 active:scale-95"
            title={t(lang, 'navSettings')}
            aria-label={t(lang, 'navSettings')}
          >
            <GameIcon name="gear" className="w-7 h-7" />
          </button>
        </div>
      </header>

      {/* The guided checklist banner that used to sit under the HUD is
          removed — it ate stage height. Its step-0 action button survives
          as a floating chip over the stage (see below RoomsViewport). */}

      {/* MAIN HORIZONTAL ROOMS PLAYABLE VIEWPORT (FULL-HEIGHT OPEN VIEW) */}
      <div className="relative flex-1 min-h-0 flex flex-col">
      <RoomsViewport
        state={state}
        staffSimsRef={staffSimsRef}
        enemySimsRef={enemySimsRef}
        trapSimsRef={trapSimsRef}
        floatsRef={floatsRef}
        roomRatesRef={roomRatesRef}
        ringsRef={ringsRef}
        projectilesRef={projectilesRef}

        onSelectRoom={(idx) => setState((p) => ({ ...p, activeRoomIndex: idx }))}
        onCollectRoomCash={handleCollectRoomCash}
        onUpgradeRoom={handleUpgradeRoom}
        onUnlockNextRoom={handleUnlockNextRoom}
        onSetUpgradeBatch={(batch: UpgradeBatch) => setState((p) => ({ ...p, upgradeBatch: batch }))}
        onOpenModal={(m: any) => setActiveModal(m)}
        onOpenCampaign={() => setActiveModal('campaign')}
        onOpenArena={() => setActiveModal('arena')}
      />
      {/* Tutorial step-0 hire / view-staff action, floated as a small chip
          at the stage's top-right corner (its banner home is gone). */}
      {enteredGame && state.tutorialStep === 0 && !secretaryScript && (
        <div className="absolute top-2 right-2 z-30">
          <TactileButton
            variant={state.cash >= 50 ? 'green' : 'gold'}
            onClick={() => {
              if (state.cash >= 50) {
                handleRecruitHero('iron_gate', 50, 'security');
              } else {
                setActiveModal('roster');
              }
            }}
            className="!px-2.5 !py-1 text-[15px]"
          >
            {state.cash >= 50 ? t(lang, 'hireIronGateBtn') : t(lang, 'viewRosterBtn')}
          </TactileButton>
        </div>
      )}

      {/* STAGE-EDGE CELL (Bố 07/12/2026, chỉnh lần 2): ONLY the Battle
          Pass (Thẻ Mùa) cell stays on the stage edge — right side, as
          before. Every other edge cell (Free Daily, packs, shard shop,
          daily deals, starter, monthly card) moved into the avatar panel
          inside ShopModal. */}
      {enteredGame && (
        <div className="absolute right-12 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-1 pointer-events-none">
          <button
            onClick={() => openPanel('pass')}
            className="edge-cell pointer-events-auto w-[74px] px-1 py-1 bg-[#1B1030]/88 backdrop-blur-sm border-2 border-[#F97316]/70 shadow-[0_2px_0_#09040F] flex flex-col items-center gap-0.5 cursor-pointer hover:brightness-125"
            title={t(lang, 'tabPass')}
          >
            <GameIcon name="trophy" className="w-5 h-5" />
            <span className="text-[9px] font-display font-bold leading-[1.05] text-center text-[#E9D5FF] line-clamp-2">{t(lang, 'tabPass')}</span>
            <span className="text-[10px] font-display font-extrabold leading-none text-[#FDBA74] tabular-nums">{state.battlePass.points} pt</span>
          </button>
        </div>
      )}
      </div>

      {/* BELOW-FRAME ENTRY BAR: chest (bottom-left) + Campaign/Arena cluster
          (centre) + roster (bottom-right) — Bố 07/12/2026 moved the chest
          and hero-roster buttons down here from the top HUD. */}
      <div className="entry-bar pixel-zone shrink-0 px-2 py-1.5 bg-[#1B1030] border-t-2 border-[#3B2A5A] flex flex-nowrap items-center gap-2">
        {/* Bottom-left corner: chest (moved down from the HUD). Bố
            07/12/2026: the button is JUST the chest image — no key count
            on the button; the key count shows inside the chest panel.
            Bố 07/12/2026 (later): NO tile/box behind the chest either —
            the chest itself is the button, same .hud-icon-shade treatment
            as the spin wheel / top-right HUD icons. Has-keys state is read
            from the chest glyph's own brightness: no keys → dimmed. */}
        <button
          onClick={() => {
            sfx.click();
            setChestResult(null);
            setActiveModal('chest_open');
          }}
          data-active={activeModal === 'chest_open'}
          className="hud-icon-btn hud-icon-shade relative w-12 h-9 shrink-0 flex items-center justify-center cursor-pointer transition-transform hover:scale-110 active:scale-95"
        >
          <GameIcon
            name="chest"
            className={`w-7 h-7 ${totalKeys > 0 ? '' : 'opacity-50 saturate-50'}`}
          />
        </button>
        <div className="flex-1 min-w-0 flex flex-wrap items-center justify-center gap-2">
          <button
            onClick={() => { sfx.click(); setActiveModal('campaign'); }}
            className={`entry-btn px-5 py-2.5 rounded-[10px] border-2 border-[#C7CEDA] shadow-[0_3px_0_#09040F,0_0_0_1px_#09040F,inset_0_2px_0_rgba(255,255,255,0.4)] font-display font-extrabold text-[24px] sm:text-[28px] leading-tight text-center break-words cursor-pointer btn-3d ${activeModal === 'campaign' ? 'bg-[#FFD23F] text-[#241533]' : 'bg-[linear-gradient(180deg,#4CAF37,#2F7D20)] text-white'}`}
          >
            <span className="inline-flex items-center gap-1.5"><GameIcon name="globe" className="w-6 h-6" />{t(lang, 'navCampaign')}</span>
          </button>
          <span className="entry-country text-[20px] sm:text-[22px] font-display font-extrabold text-[#B8A6D9] text-center break-words leading-tight">
            {COUNTRIES.find((c) => c.id === state.activeCountry)?.flag} {getCountryName(lang, COUNTRIES.find((c) => c.id === state.activeCountry) ?? COUNTRIES[0])} · {branch?.highestStageCleared ?? 0}/30
          </span>
          <button
            onClick={() => { sfx.click(); setActiveModal('arena'); }}
            className={`entry-btn px-5 py-2.5 rounded-[10px] border-2 border-[#C7CEDA] shadow-[0_3px_0_#09040F,0_0_0_1px_#09040F,inset_0_2px_0_rgba(255,255,255,0.4)] font-display font-extrabold text-[24px] sm:text-[28px] leading-tight text-center break-words cursor-pointer btn-3d ${activeModal === 'arena' ? 'bg-[#FFD23F] text-[#241533]' : 'bg-[linear-gradient(180deg,#D93A30,#9E1F1F)] text-white'}`}
          >
            <span className="inline-flex items-center gap-1.5"><GameIcon name="arena" className="w-6 h-6" />{t(lang, 'navArena')}</span>
          </button>
        </div>
        {/* Bottom-right corner: hero roster (moved down from the HUD) */}
        <button
          onClick={() => {
            sfx.click();
            setActiveModal('roster');
          }}
          data-active={activeModal === 'roster'}
          className="hud-icon-btn hud-icon-shade relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center cursor-pointer transition-transform hover:scale-110 active:scale-95 shrink-0"
          title={t(lang, 'navRoster')}
          aria-label={t(lang, 'navRoster')}
        >
          <GameIcon name="idCard" className="w-7 h-7" />
        </button>
      </div>

      {/* Wave banner + shredder rebuy (over the rooms scene) */}
      {waveActive && !activeBattle && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 pointer-events-none">
          <div className="bg-[#DC2626] border-2 border-[#09040F] rounded-[8px] shadow-[0_3px_0_#09040F] px-3 py-1 text-white font-display font-extrabold text-[20px] animate-pulse">
            🧾 {waveLabel || t(lang, 'auditWaveLive')}
          </div>
          {shredderUsed && (
            <button
              onClick={handleRebuyShredder}
              className="pointer-events-auto bg-[#FFD23F] border-2 border-[#09040F] rounded-[10px] shadow-[0_3px_0_#09040F] px-3 py-1 text-[#1B1030] font-display font-extrabold text-[20px] cursor-pointer btn-3d"
            >
              🗑️ {t(lang, 'shredderRebuy')} {formatMoney(shredderRebuyCost(activeAuditWaveRef.current?.waveGoldEstimate ?? 90))}
            </button>
          )}
        </div>
      )}

      {/* TOAST BANNER */}
      {toast && (
        <div className="fixed top-28 sm:top-24 left-1/2 -translate-x-1/2 z-[80] pointer-events-none max-w-[92vw] text-center break-words leading-tight px-5 py-3 card-gold-glow text-[#FFD23F] font-display font-extrabold text-[28px] text-stroke-sm">
          {toast}
        </div>
      )}

      {/* STAFF & TRAP INSPECTOR */}
      {/* ROSTER MODAL (stacked frames stay mounted so inner state survives) */}
      {modalStack.includes('roster') && (
        <div className={activeModal === 'roster' ? undefined : 'invisible pointer-events-none'}>
        <RosterModal
          lang={lang}
          cash={state.cash}
          gems={state.gems}
          activeCountry={state.activeCountry}
          heroShards={state.heroShards}
          universalShards={state.universalShards}
          playerLevel={state.playerLevel}
          activeRoomId={activeRoom.id}
          activeRoomLevel={activeRoom.level}
          branch={branch}
          ownedHeroes={state.ownedHeroes}
          unlockedPets={state.unlockedPets}
          vipLevel={state.vipLevel}
          onClose={() => setActiveModal(null)}
          onLevelUpHero={handleLevelUpHero}
          onStarUpHero={handleStarUpHero}
          onUnlockHero={handleUnlockHero}
          onRecruitHero={handleRecruitHero}
          onAssignRoom={handleAssignToRoom}
          onTogglePet={handleTogglePet}
          onBuyPet={handleBuyPet}
        />
        </div>
      )}

      {/* CAMPAIGN MAP MODAL */}
      {modalStack.includes('campaign') && (
        <div className={activeModal === 'campaign' ? undefined : 'invisible pointer-events-none'}>
        <CampaignModal
          lang={lang}
          cash={state.cash}
          activeCountry={state.activeCountry}
          branches={state.branches}
          ownedHeroes={state.ownedHeroes}
          onClose={() => setActiveModal(null)}
          onSelectCountry={(country) => handleSwitchCompany(country)}
          onUnlockCountry={(country) => handleOpenBranchChoice(country)}
          onLaunchStage={handleLaunchStage}
        />
        </div>
      )}

      {/* ARENA MODAL */}
      {modalStack.includes('arena') && (
        <div className={activeModal === 'arena' ? undefined : 'invisible pointer-events-none'}>
        <ArenaModal
          state={state}
          onClose={() => setActiveModal(null)}
          onSaveTeam={handleSaveArenaTeam}
          onSelectTeam={handleSelectArenaTeam}
          onArenaResult={handleArenaResult}
          onClaimDefenseRewards={handleClaimDefenseRewards}
          revengeTarget={arenaRevenge}
          onClearRevenge={() => setArenaRevenge(null)}
          onToggleChat={handleToggleArenaChat}
          onAssignRoomHero={handleAssignToRoom}
        />
        </div>
      )}

      {/* MOTIVATION WHEEL MODAL */}
      {modalStack.includes('wheel') && (
        <div className={activeModal === 'wheel' ? undefined : 'invisible pointer-events-none'}>
        <WheelModal
          state={state}
          onClose={() => setActiveModal(null)}
          onSpinStart={handleSpinStart}
          onSpinReward={handleSpinReward}
        />
        </div>
      )}

      {/* AUDIT SCHEDULE & CHEST KEYS MODAL */}
      {(modalStack.includes('audit_schedule') || modalStack.includes('chest_open')) && (
        <div className={activeModal === 'audit_schedule' || activeModal === 'chest_open' ? undefined : 'invisible pointer-events-none'}>
        <AuditModal
          mode={activeModal === 'audit_schedule' ? 'schedule' : 'chest'}
          state={state}
          chestResult={chestResult}
          waveActive={waveActive}
          shredderUsed={shredderUsed}
          shredderRebuyCost={shredderRebuyCost(activeAuditWaveRef.current?.waveGoldEstimate ?? 90)}
          onClose={() => {
            setChestResult(null);
            setActiveModal(null);
          }}
          onClearChestResult={() => setChestResult(null)}
          onGoCampaign={() => {
            setChestResult(null);
            setActiveModal('campaign');
          }}
          onOpenChest={handleOpenChest}
          onCallNow={() => {
            handleCallAuditNow();
            setActiveModal(null);
          }}
          onRebuyShredder={handleRebuyShredder}
        />
        </div>
      )}

      {/* SHOP & MONETIZATION MODAL */}
      {modalStack.includes('shop') && (
        <div className={activeModal === 'shop' ? undefined : 'invisible pointer-events-none'}>
        <ShopModal
          state={state}
          focusTab={shopFocus.tab}
          focusPackSubTab={shopFocus.packSubTab}
          focusVip={shopFocus.vip}
          focusNonce={shopFocus.nonce}
          onClose={() => setActiveModal(null)}
          onOpenPackKind={handleOpenPackKind}
          onOpenEventPack={handleOpenEventPack}
          onCompleteBillingPurchase={handleCompleteBilling}
          onSelectVipFrame={handleSelectVipFrame}
          onBuyBoost={handleBuyBoost}
          onExchangeCash={handleExchangeCash}
          onBuyShards={handleBuyShards}
          onBuyDailyDeal={handleBuyDailyDeal}
          onClaimBattlePassTier={handleClaimBattlePassTier}
        />
        </div>
      )}

      {/* STANDALONE SHORTCUT PANELS (Bố 07/12/2026): one panel per
          shortcut, only that section's content — no shop tab bar. */}
      {shopPanel === 'cash' && (
        <CashExchangeModal state={state} onClose={() => setShopPanel(null)} onExchangeCash={handleExchangeCash} />
      )}
      {shopPanel === 'gems' && (
        <GemsPanelModal
          state={state}
          onClose={() => setShopPanel(null)}
          onCompleteBillingPurchase={handleCompleteBilling}
          onBuyBoost={handleBuyBoost}
          onOpenPackKind={handleOpenPackKind}
          onOpenEventPack={handleOpenEventPack}
        />
      )}
      {shopPanel === 'vip' && (
        <VipPanelModal
          state={state}
          onClose={() => setShopPanel(null)}
          onSelectVipFrame={handleSelectVipFrame}
          onQuickLink={handlePanelQuickLink}
        />
      )}
      {shopPanel === 'pass' && (
        <BattlePassModal
          state={state}
          onClose={() => setShopPanel(null)}
          onClaimBattlePassTier={handleClaimBattlePassTier}
          onCompleteBillingPurchase={handleCompleteBilling}
        />
      )}
      {shopPanel === 'deals' && (
        <DealsPanelModal state={state} onClose={() => setShopPanel(null)} onBuyDailyDeal={handleBuyDailyDeal} />
      )}
      {shopPanel === 'offers' && (
        <OffersPanelModal state={state} onClose={() => setShopPanel(null)} onCompleteBillingPurchase={handleCompleteBilling} />
      )}
      {(shopPanel === 'packs' || shopPanel === 'shards') && (
        <PacksPanelModal
          key={shopPanel}
          state={state}
          onClose={() => setShopPanel(null)}
          initialSubTab={shopPanel === 'shards' ? 'shards' : 'standard'}
          onOpenPackKind={handleOpenPackKind}
          onOpenEventPack={handleOpenEventPack}
          onBuyShards={handleBuyShards}
        />
      )}

      {/* COMPANY / PRESTIGE / RELICS / MAIL MODAL */}
      {modalStack.includes('company') && (
        <div className={activeModal === 'company' ? undefined : 'invisible pointer-events-none'}>
        <CompanyModal
          state={state}
          onClose={() => setActiveModal(null)}
          onSwitchCompany={(country) => {
            handleSwitchCompany(country);
            setActiveModal(null);
          }}
          onSellCompany={handleSellCompany}
          onBuyRelic={handleBuyRelic}
          onClaimMail={handleClaimMail}
          onViewLeaderboard={() => {
            if (!state.secretary.skipped && !state.testMode && !state.secretary.seen.leaderboard && !secretaryScript) {
              setSecretaryScript('leaderboard');
            }
          }}
        />
        </div>
      )}

      {/* SELL-OR-KEEP BRANCH CHOICE */}
      {branchChoice && (
        <BranchChoiceModal
          state={state}
          newCountry={branchChoice.newCountry}
          oldCountry={branchChoice.oldCountry}
          onCancel={() => setBranchChoice(null)}
          onKeepAndOpen={() => {
            const target = branchChoice.newCountry;
            setBranchChoice(null);
            if (!canOpenNewBranch(state.branches, target)) {
              showToast(`${t(lang, 'campaignRequirement')} (${state.branches[branchChoice.oldCountry]?.highestStageCleared ?? 0}/30)`);
              return;
            }
            sfx.victory();
            setState((p) => openFreshBranch(p, target));
          }}
          onSellAndOpen={() => {
            const { newCountry, oldCountry } = branchChoice;
            setBranchChoice(null);
            if (!canOpenNewBranch(state.branches, newCountry)) {
              showToast(`${t(lang, 'campaignRequirement')} (${state.branches[oldCountry]?.highestStageCleared ?? 0}/30)`);
              return;
            }
            sfx.victory();
            setState((p) => {
              const opened = openFreshBranch(p, newCountry);
              return sellCompanyState(opened, oldCountry);
            });
          }}
        />
      )}

      {/* SECRETARY GUIDE (stacked dialogue frame) */}
      {secretaryScript && enteredGame && !activeBattle && (
        <SecretaryGuide
          lang={lang}
          scriptId={secretaryScript}
          onDone={handleSecretaryDone}
          onSkipAll={handleSecretarySkipAll}
        />
      )}

      {/* ALMANAC MODAL */}
      {modalStack.includes('almanac') && (
        <div className={activeModal === 'almanac' ? undefined : 'invisible pointer-events-none'}>
        <AlmanacModal
          lang={lang}
          ownedHeroes={state.ownedHeroes}
          heroShards={state.heroShards}
          seenEnemies={state.seenEnemies}
          playerLevel={state.playerLevel}
          activeCountry={state.activeCountry}
          onClose={() => setActiveModal(null)}
        />
        </div>
      )}

      {/* SETTINGS MODAL */}
      {modalStack.includes('settings') && (
        <div className={activeModal === 'settings' ? undefined : 'invisible pointer-events-none'}>
        <SettingsModal
          state={state}
          onClose={() => setActiveModal(null)}
          onSetLanguage={(l) => setState((p) => ({ ...p, language: l, languageChosen: true }))}
          onSetVolumes={(sfxVol, musicVol, soundEnabled) =>
            setState((p) => ({ ...p, sfxVolume: sfxVol, musicVolume: musicVol, soundEnabled }))
          }
          onToggleNotifications={() =>
            setState((p) => ({ ...p, notificationsEnabled: !p.notificationsEnabled }))
          }
          onLinkAccount={(provider) => {
            setState((p) => ({
              ...p,
              account: { ...p.account, provider, cloudStatus: 'saved', lastSyncAt: Date.now() },
            }));
            showToast(`${t(lang, 'accountLinked')} ${provider.toUpperCase()}!`);
          }}
          onLogout={() => {
            setActiveModal(null);
            setState((p) => ({ ...p, account: { ...p.account, loggedIn: false } }));
            setEnteredGame(false);
          }}
          onRestorePurchases={() => {
            showToast(
              state.purchasedProducts.length > 0
                ? `${t(lang, 'purchasesRestored')} ${state.purchasedProducts.length}`
                : t(lang, 'noCloudPurchases')
            );
          }}
          onSwitchMode={(tm) => {
            setState(createInitialState(tm, state.language));
            setActiveModal(null);
            setEnteredGame(true);
            showToast(tm ? t(lang, 'sandboxActive') : t(lang, 'freshCareerStarted'));
          }}
          onSimulateOffline8h={() => {
            const { earned, rate } = computeOfflineEarnings(incomePerSec, 8 * 3600, state);
            // Granted immediately; the popup is informational.
            setState((p) => ({ ...p, cash: p.cash + earned }));
            setActiveModal(null);
            setOfflinePopup({
              earned,
              hours: 8,
              ratePct: Math.round(rate * 100),
            });
          }}
          onReplayTutorial={() => {
            setActiveModal(null);
            setState((p) => ({ ...p, secretary: { seen: {}, skipped: false } }));
          }}
          onSetAvatarPreset={(avatarId) =>
            setState((p) => ({ ...p, account: { ...p.account, avatarId, avatarImage: undefined } }))
          }
          onSetAvatarImage={(dataUrl) =>
            setState((p) => ({ ...p, account: { ...p.account, avatarImage: dataUrl } }))
          }
          onAvatarError={(msg) => showToast(msg)}
          onResetSave={() => {
            localStorage.removeItem(SAVE_KEY);
            setState(createInitialState(false, state.language));
            setActiveModal(null);
            showToast(t(lang, 'saveResetDone'));
          }}
        />
        </div>
      )}

      {/* OFFLINE EARNINGS POPUP — queued until the secretary dialogue and
          any battle are done so frames never stack over each other */}
      {offlinePopup && !secretaryScript && !activeBattle && (
        <WoodModal
          title={t(lang, 'offlineTitle')}
          onClose={() => setOfflinePopup(null)}
          maxWidth="max-w-sm"
          lang={lang}
        >
          <div className="text-center space-y-2.5 py-1">
            <p className="text-[18px] text-[#B8A6D9] font-semibold">{t(lang, 'offlineDesc')}</p>
            <div className="card-gold-glow p-3 flex flex-col items-center gap-1">
              <div className="text-[15px] font-bold text-[#FFD23F] uppercase">
                {offlinePopup.hours}h · {offlinePopup.ratePct}% {t(lang, 'offlineVaultNote')}
              </div>
              <div className="flex items-center gap-2 font-display font-extrabold text-[24px] text-[#34D399] text-stroke-dark mt-1 tabular-nums">
                <SkullCoinIcon className="w-6 h-6" />+{formatExactMoney(offlinePopup.earned, lang)}
              </div>
            </div>
            <TactileButton
              variant="green"
              onClick={() => {
                // Earnings were granted at boot; closing never loses money.
                sfx.coin();
                setOfflinePopup(null);
              }}
              className="w-full text-[20px]"
            >
              {t(lang, 'claim')}
            </TactileButton>
            <div className="text-[13px] font-bold text-[#8F7CC9]">{t(lang, 'offlineGrantedNote')}</div>
            <div className="text-[13px] font-bold text-[#8F7CC9]">{t(lang, 'offline_cap_note')}</div>
          </div>
        </WoodModal>
      )}

      {/* StaffInspectorModal is unmounted for good: heroes are wiped
          (07/12/2026), its entry points are removed, and the modal itself
          crashed on the empty roster (the ⚠/OK dead-end Bố reported).
          The component file stays in the tree as a shell for the rebuild. */}

      {/* FULLSCREEN CAMPAIGN / ARENA / BOT BATTLE OVERLAY */}
      {activeBattle && (
        <BattleScreen
          lang={lang}
          config={activeBattle}
          ownedHeroes={state.ownedHeroes}
          initialRoomStaffing={ROOMS.filter((r) => r.id !== 'gate')
            .filter((r) => branch?.rooms.find((br) => br.id === r.id)?.unlocked)
            .map((r) => ({
              roomId: r.id,
              heroIds: getAssignedStaffForRoom(r.id, state.ownedHeroes).map((o) => o.heroId),
            }))}
          relics={state.relics as unknown as Record<string, number>}
          equippedPets={branch?.equippedPets ?? []}
          activeCountry={state.activeCountry}
          seenEnemies={battleSeenBefore}
          gems={state.gems}
          onSpendGems={(n) => setState((p) => ({ ...p, gems: Math.max(0, p.gems - n) }))}
          vipFrameId={state.vipFrameId}
          avatarId={state.account.avatarId}
          avatarImage={state.account.avatarImage}
          onFinishAndExit={handleFinishBattle}
          onCancel={() => setActiveBattle(null)}
        />
      )}

      {/* VIP-UP CELEBRATION */}
      {vipUpLevel !== null && (
        <WoodModal title={t(lang, 'vipUpTitle')} onClose={() => setVipUpLevel(null)} maxWidth="max-w-md" lang={lang}>
          <div className="text-center space-y-3">
            <div className="flex justify-center">
              <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={vipUpLevel} size={128} />
            </div>
            <div className="font-display font-extrabold text-[36px] text-[#FFD23F] text-stroke-dark">
              VIP {vipUpLevel} · {t(lang, `vipFrame${vipUpLevel}`)}
            </div>
            <p className="text-[21px] text-[#E9D5FF] font-bold">{t(lang, 'vipUpBody')}</p>
            <TactileButton variant="gold" onClick={() => setVipUpLevel(null)} className="w-full">
              {t(lang, 'vipUpOk')}
            </TactileButton>
          </div>
        </WoodModal>
      )}

    </div>
  );
}