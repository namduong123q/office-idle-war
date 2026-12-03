import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveModal,
  AuditChestTier,
  AuthProvider,
  BillingProduct,
  CountryBranchState,
  CountryId,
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
  StageDef,
  UpgradeBatch,
} from './types/game';
import { COUNTRIES } from './data/countries';
import { getStageDisplayName } from './data/stages';
import { EQUIPMENT_CATALOG, HEROES, HERO_BY_ID } from './data/heroes';
import { ROOMS, ROOM_BY_ID } from './data/rooms';
import { ENEMY_BY_ID, buildScheduledAuditSquad, getScheduledChestTier } from './data/enemies';
import { BATTLE_PASS_TIERS, GEM_PACKS, RELIC_BY_ID, VIP_GEM_THRESHOLDS, WheelSlice, computeVipLevelFromGems, vipGemsForProduct } from './data/shop';
import {
  computeOfflineEarnings,
  createDefaultRooms,
  formatCycleTimer,
  formatExactMoney,
  formatMoney,
  getAssignedStaffForRoom,
  getRoomPerson,
  normalizeRoomStaff,
  getCompanyIncomePerSec,
  getCostDiscountRatio,
  getEnemyStats,
  getHeroCombatStats,
  heroRecruitCost,
  heroUpgradeCost,
  roomBatchUpgradePlan,
  roomCyclePayout,
  roomEffectiveCycleSec,
  roomVaultThreshold,
  roomVaultUpgradeCost,
  trapDamage,
  trapUpgradeCost,
  xpRequiredForLevel,
  // Shard economy
  EVENT_MILESTONES,
  EVENT_PACK_CARDS,
  EVENT_PACK_GEMS,
  EVENT_SEASON_MS,
  SHARD_PER_CARD,
  UNLOCK_GEMS,
  UNLOCK_SHARDS,
  gemsForCash,
  getLimitedHeroicId,
  heroLevelUpShards,
  heroStarUpCash,
  heroStarUpShards,
  heroUnlockCash,
  rollEventRarity,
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
import { convertOverflowShards, isHeroMaxed, spendShards } from './utils/combat';
import { detectDeviceLanguage, formatLocaleNumber, getCountryName, t } from './utils/i18n';
import { sfx } from './utils/sound';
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
} from './canvas/roomsRenderer';
import {
  BanknoteIcon,
  DiamondIcon,
  ErrorBoundary,
  SegmentedBar,
  SkullCoinIcon,
  SpinWheelIcon,
  TactileButton,
  WoodModal,
} from './components/ChunkyUI';
import { RoomsViewport } from './components/RoomsViewport';
import { StaffInspectorModal } from './components/StaffInspectorModal';
import { EntryFlow } from './components/EntryFlow';
import { WheelModal } from './components/WheelModal';
import { AuditModal } from './components/AuditModal';
import { RosterModal } from './components/RosterModal';
import { CampaignModal } from './components/CampaignModal';
import { BattleLaunchConfig, BattleScreen } from './components/BattleScreen';
import { ArenaModal } from './components/ArenaModal';
import { ShopModal } from './components/ShopModal';
import { VipAvatar } from './components/VipFrames';
import { AlmanacModal } from './components/AlmanacModal';
import { SettingsModal } from './components/SettingsModal';
import { BranchChoiceModal, CompanyModal } from './components/CompanyModal';
import { SecretaryGuide } from './components/SecretaryGuide';
import { KeyRound, ShieldAlert } from 'lucide-react';

const SAVE_KEY = 'office_idle_war_rooms_v3';

function createInitialState(testMode: boolean, lang: Language = detectDeviceLanguage()): GameState {
  const ownedHeroes: Record<string, OwnedHero> = {};
  if (testMode) {
    HEROES.forEach((h, idx) => {
      const targetRoom = h.id === 'gate_keeper' ? 'gate' : idx < 12 ? ROOMS[idx].id : idx < 24 ? ROOMS[idx - 12].id : null;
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

  const rooms = createDefaultRooms().map((r, idx) =>
    testMode
      ? {
          ...r,
          unlocked: true,
          level: Math.max(1, 28 - idx * 2),
          trapLevel: 4,
        }
      : r
  );

  const branches = {} as Record<CountryId, CountryBranchState>;
  for (const c of COUNTRIES) {
    branches[c.id] = {
      country: c.id,
      unlocked: testMode ? true : c.id === 'global',
      branchLevel: testMode ? 10 : 1,
      branchXp: 0,
      equippedPets: testMode && c.id === 'global' ? ['pepper', 'pico'] : [],
      highestStageCleared: testMode ? 6 : 0,
      rooms: c.id === 'global' ? rooms : createDefaultRooms(),
      cash: c.id === 'global' ? (testMode ? 1_000_000_000 : 0) : 0,
      sold: false,
      inheritedSpeedPerRoom: 0,
      lastSeenAt: Date.now(),
      sellCount: 0,
      prestigeEarned: 0,
    };
  }

  return {
    languageChosen: false,
    language: lang,
    introSeen: testMode,
    tutorialStep: testMode ? 3 : 0,
    soundEnabled: true,
    sfxVolume: 80,
    musicVolume: 50,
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

    cash: testMode ? 1_000_000_000 : 0,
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
    nextAuditAt: Date.now() + 75_000,
    homeAuditDefeatedCount: 0,
    motivationBoostUntil: 0,
    motivationSpeedUntil: 0,
    wheelSpinsToday: 0,
    wheelLastDay: new Date().toISOString().slice(0, 10),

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
    universalShards: 0,
    seenEnemyWarnings: {},
    levelShardsSpent: {},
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
            timestamp: Date.now() - 3600_000,
          },
        ]
      : [],

    lastActiveTimestamp: Date.now(),
    activeCountry: 'global',
    ownedHeroes,
    unlockedEquipment: testMode ? { eq_stapler_brass: 2, eq_mug_espresso: 2, eq_badge_union: 2 } : {},
    unlockedPets: testMode ? ['biscuit', 'pepper', 'pico'] : ['biscuit'],
    branches,
  };
}

// Write the active company's live rooms/cash back into its branch record.
function snapshotActive(state: GameState): GameState {
  const b = state.branches[state.activeCountry];
  if (!b) return state;
  return {
    ...state,
    branches: {
      ...state.branches,
      [state.activeCountry]: { ...b, rooms: state.rooms, cash: state.cash, lastSeenAt: Date.now() },
    },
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
  branches[countryId] = {
    ...soldBranch,
    sold: true,
    cash: 0,
    rooms: createDefaultRooms(),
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
  for (const [heroId, spent] of Object.entries(snap.levelShardsSpent)) {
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
    levelShardsSpent: {},
    prestige: snap.prestige + preview.prestige,
    prestigeWeekly: snap.prestigeWeekly + preview.prestige,
    prestigeCount: snap.prestigeCount + 1,
    insuranceCash: snap.insuranceCash + preview.insurance,
  };
}

function loadSavedState(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createInitialState(false); // Fresh Career by default!
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || !Array.isArray(parsed.rooms) || (parsed.rooms.length !== 11 && parsed.rooms.length !== 12)) {
      return createInitialState(false);
      }
      const freshState = createInitialState(false);
      const migratedRooms = freshState.rooms.map((d) => {
        const old = parsed.rooms.find((r) => r.id === d.id);
        return old ? { ...d, ...old, storedCash: (old.storedCash ?? 0) + (d.id === 'gate' ? (parsed.accumulatedCash ?? 0) : 0), vaultMult: old.vaultMult ?? 1 } : d;
        });
const branches = { ...freshState.branches, ...(parsed.branches ?? {})
          };
// --- Branch gate repair: re-lock branches unlocked before 30/30 was earned ---
// (legacy/test saves). Branches with real progress are kept untouched.
let relockedActive = false;
if (!parsed.testMode) {
  for (const c of COUNTRIES) {
    if (shouldRelockBranch(branches as GameState['branches'], c.id)) {
      branches[c.id] = { ...branches[c.id], unlocked: false };
      if ((parsed.activeCountry ?? 'global') === c.id) relockedActive = true;
    }
  }
}
          const migratedOwned = normalizeRoomStaff(parsed.ownedHeroes ?? {});
const heroShards: Record<string, number> = { ...(parsed.heroShards ?? {}) };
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
  if (!Array.isArray(b.rooms) || b.rooms.length === 0) {
    b.rooms = c.id === activeCountryId ? migratedRooms : createDefaultRooms();
  }
  if (typeof b.cash !== 'number') b.cash = c.id === activeCountryId ? parsed.cash ?? 0 : 0;
  b.sold = b.sold ?? false;
  b.inheritedSpeedPerRoom = b.inheritedSpeedPerRoom ?? 0;
  b.lastSeenAt = b.lastSeenAt ?? nowTs;
  b.sellCount = b.sellCount ?? 0;
  b.prestigeEarned = b.prestigeEarned ?? 0;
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
  wheelSpinsToday: (parsed.wheelLastDay ?? '') === new Date(nowTs).toISOString().slice(0, 10) ? parsed.wheelSpinsToday ?? 0 : 0,
  wheelLastDay: new Date(nowTs).toISOString().slice(0, 10),
  rooms: relockedActive ? branches.global.rooms : migratedRooms,
  cash: relockedActive ? branches.global.cash ?? 0 : parsed.cash ?? freshState.cash,
  activeCountry: activeCountryId,
  branches,
  activeRoomIndex: Math.min(Math.max(0, parsed.activeRoomIndex ?? 0), migratedRooms.length - 1),
  ownedHeroes: migratedOwned,
  heroShards,
  levelShardsSpent: parsed.levelShardsSpent ?? {},
  universalShards: parsed.universalShards ?? 0,
  seenEnemyWarnings: parsed.seenEnemyWarnings ?? {},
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
  secretary: parsed.secretary ?? { seen: {}, skipped: false },
};
// Kept (non-active) companies earned 50% while away, capped 12h (24h with Monthly Card).
return accruePassiveIncome(migratedState, nowTs);
          } catch {
    return createInitialState(false);
  }
}

export default function App() {
  const [state, setState] = useState<GameState>(loadSavedState);
  // One person per room: keep the signature hero as the room's person and
  // return any extra assigned staff to the roster after hires/assignments.
  useEffect(() => {
    const normalized = normalizeRoomStaff(state.ownedHeroes);
    const changed = Object.values(state.ownedHeroes).some((o) => normalized[o.heroId]?.assignedRoomId !== o.assignedRoomId);
    if (changed) setState((prev) => ({ ...prev, ownedHeroes: normalizeRoomStaff(prev.ownedHeroes) }));
  }, [state.ownedHeroes]);
  const [enteredGame, setEnteredGame] = useState<boolean>(() => {
    const s = loadSavedState();
    return s.testMode || (s.languageChosen && s.account.loggedIn && s.introSeen);
  });

  const [modalStack, setModalStack] = useState<ActiveModal[]>([]);
  const activeModal: ActiveModal = modalStack[modalStack.length - 1] ?? null;
  const setActiveModal = (m: ActiveModal) => {
    if (m === null) setModalStack((s) => s.slice(0, -1));
    else setModalStack((s) => (s[s.length - 1] === m ? s : [...s, m]));
  };
  const [inspectorTarget, setInspectorTarget] = useState<{
    roomId: RoomId;
    heroId?: string;
    tab: 'staff' | 'trap';
  } | null>(null);
  const [activeBattle, setActiveBattle] = useState<BattleLaunchConfig | null>(null);
  const [offlinePopup, setOfflinePopup] = useState<{
    earned: number;
    hours: number;
    ratePct: number;
  } | null>(null);
  const [chestResult, setChestResult] = useState<{
    tier: AuditChestTier;
    cash: number;
    heroId: string;
    equipId?: string;
    shardsGained?: number;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Real-time room-by-room simulation refs
  const staffSimsRef = useRef<LiveStaffSim[]>([]);
  const enemySimsRef = useRef<LiveEnemySim[]>([]);
  const projectilesRef = useRef<StageProjectile[]>([]);
  const trapSimsRef = useRef<Record<string, TrapSim>>({});
  const floatsRef = useRef<RoomFloatText[]>([]);
  const ringsRef = useRef<RoomFxRing[]>([]);
  const activeAuditWaveRef = useRef<{
    active: boolean;
    pendingSubWaves: { delay: number; enemies: { type: keyof typeof ENEMY_BY_ID; count: number }[] }[];
    isMega: boolean;
    streakTarget: number;
    goldEarned: number;
  }>({
    active: false,
    pendingSubWaves: [],
    isMega: false,
    streakTarget: 1,
    goldEarned: 0,
  });

  const stateRef = useRef(state);
  stateRef.current = state;
  const lastPassiveRef = useRef(0);

  const lang = state.language;
  const branch = state.branches[state.activeCountry];
  const incomePerSec = useMemo(() => getCompanyIncomePerSec(state), [state]);

  useEffect(() => {
    sfx.enabled = state.soundEnabled;
    sfx.sfxVolume = state.sfxVolume / 100;
    sfx.musicVolume = state.musicVolume / 100;
  }, [state.soundEnabled, state.sfxVolume, state.musicVolume]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2500);
  };

  // Sync live patrolling staff objects whenever ownedHeroes / rooms change
  useEffect(() => {
    const existingMap = new Map(staffSimsRef.current.map((s) => [s.heroId, s]));
    const nextList: LiveStaffSim[] = [];
    for (const owned of Object.values(state.ownedHeroes)) {
      if (!owned.assignedRoomId) continue;
      const roomDef = ROOM_BY_ID[owned.assignedRoomId];
      const heroDef = HERO_BY_ID[owned.heroId];
      if (!roomDef || !heroDef) continue;
      const stats = getHeroCombatStats(heroDef, owned, state.relics);
      const maxHp = stats.hp;
      const atk = stats.atk;

      const prev = existingMap.get(owned.heroId);
      if (prev && prev.roomId === owned.assignedRoomId) {
        nextList.push({
          ...prev,
          maxHp,
          hp: Math.min(maxHp, prev.hp > 0 ? prev.hp : maxHp),
          atk,
          rangePx: Math.max(46, stats.range * 54),
          aspd: stats.aspd,
          crit: stats.crit,
          isSacrifice: heroDef.roomRole === 'sacrifice',
        });
      } else {
        nextList.push({
          heroId: owned.heroId,
          roomId: owned.assignedRoomId,
x: STAGE_STAFF_X,
y: STAGE_BASELINE_Y,
vx: 0,
dir: -1,
          hp: maxHp,
          maxHp,
          atk,
          rangePx: Math.max(46, stats.range * 54),
          aspd: stats.aspd,
          crit: stats.crit,
          mana: 0,
          stacks: 0,
          cooldown: 0.2,
          knockedOut: false,
          isSacrifice: heroDef.roomRole === 'sacrifice',
          hitFlashUntil: 0,
          attackAnimUntil: 0,
          shield: 0,
        });
      }
    }
    staffSimsRef.current = nextList;
  }, [state.ownedHeroes, state.relics.iron_contract]);

  // Check offline earnings on boot
  useEffect(() => {
    const now = Date.now();
    const elapsedSec = Math.floor((now - state.lastActiveTimestamp) / 1000);
    if (enteredGame && elapsedSec >= 30) {
      const { earned, cappedSeconds, rate } = computeOfflineEarnings(incomePerSec, elapsedSec, state);
      if (earned >= 5) {
        setOfflinePopup({
          earned,
          hours: Number((cappedSeconds / 3600).toFixed(1)),
          ratePct: Math.round(rate * 100),
        });
      }
    }
  }, [enteredGame]);

  // Autosave with Cloud Sync pulse
  useEffect(() => {
    const saveTimer = setInterval(() => {
      try {
        const snap = snapshotActive(stateRef.current);
        localStorage.setItem(
          SAVE_KEY,
          JSON.stringify({
            ...snap,
            lastActiveTimestamp: Date.now(),
            account: { ...snap.account, cloudStatus: 'saved', lastSyncAt: Date.now() },
          })
        );
      } catch {
        // ignore quota errors
      }
    }, 1500);
    return () => clearInterval(saveTimer);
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

  const bumpMission = (prev: GameState, missionId: string, delta: number): GameState => ({
    ...prev,
    battlePass: {
      ...prev.battlePass,
      missionsCompleted: {
        ...prev.battlePass.missionsCompleted,
        [missionId]: (prev.battlePass.missionsCompleted[missionId] ?? 0) + delta,
      },
    },
  });

  const launchAuditWave = () => {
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
    };
    sfx.skill();
    showToast(squad.isMega ? `${t(lang,'megaAuditWave')} #${streakTarget} ${t(lang,'atSecurityGate')}` : `${t(lang,'taxAuditIncoming')} #${streakTarget}`);
  };

  // Main 150ms Room Cycles + Room-by-Room Combat Loop
  useEffect(() => {
    const dt = 0.15;
    const interval = setInterval(() => {
      const cur = stateRef.current;
      const now = Date.now();
      const timeSec = performance.now() / 1000;
      setNowMs(now);

      // 1. Campaign redesign: NO periodic idle invasions — battles happen only
      // inside Campaign stages and Arena. Idle rooms only earn money.

      // 2. Per-Room Production Cycles + Boss $1/s Baseline -> Accumulate in each room's Cash Vault (uncapped!)
      const nextRooms = cur.rooms.map((r, rIdx) => {
        if (!r.unlocked) return r;
        const def = ROOM_BY_ID[r.id];
        const staff = getAssignedStaffForRoom(r.id, cur.ownedHeroes);
        const speedBoost = cur.motivationSpeedUntil > now;
        const cyc = roomEffectiveCycleSec(def, r, staff, cur.relics, speedBoost, cur.vipLevel);
        const pay = roomCyclePayout(def, r, staff, cur);
        const inheritedSpeed = def.id === 'gate' ? 0 : cur.branches[cur.activeCountry]?.inheritedSpeedPerRoom ?? 0;
        const roomRatePerSec = pay / cyc + (rIdx === 0 ? 1 : 0) + inheritedSpeed;
        let prog = r.cycleProgressSec + dt;
        if (prog >= cyc) {
          prog = prog % cyc;
          floatsRef.current.push({
            worldX: rIdx * ROOM_STRIDE + ROOM_W * 0.55,
            y: 120,
            text: `+${formatMoney(pay)}`,
            color: '#FFD23F',
            age: 0,
          });
        }
        return {
          ...r,
          cycleProgressSec: prog,
          storedCash: (r.storedCash ?? 0) + roomRatePerSec * dt,
        };
      });

      // 3. Advance Room-by-Room Tax Audit Combat
      const waveCtrl = activeAuditWaveRef.current;
      const highestUnlockedIdx = cur.rooms.reduce((m, r, i) => (r.unlocked ? i : m), 0);

      if (waveCtrl.active) {
        // Spawn pending sub-waves from Room #1 left entrance
        const toSpawn = waveCtrl.pendingSubWaves.filter((pw) => pw.delay <= 0);
        waveCtrl.pendingSubWaves = waveCtrl.pendingSubWaves
          .filter((pw) => pw.delay > 0)
          .map((pw) => ({ ...pw, delay: pw.delay - dt }));

        for (const sw of toSpawn) {
          let offset = 0;
          for (const g of sw.enemies) {
            const eDef = ENEMY_BY_ID[g.type];
            const stats = getEnemyStats(
              eDef.baseHp,
              eDef.baseAtk,
              Math.max(1, waveCtrl.streakTarget),
              cur.activeCountry,
              eDef.isElite,
              eDef.isBoss
            );
            for (let c = 0; c < g.count; c++) {
              enemySimsRef.current.push({
                uid: `aud_${Date.now()}_${Math.random()}`,
                type: g.type,
                roomIndex: 0,
worldX: 16 - offset * 26,
y: STAGE_BASELINE_Y,
                hp: stats.hp,
                maxHp: stats.hp,
                atk: stats.atk,
                speedPx: eDef.speed * 42,
                rangePx: Math.max(40, eDef.range * 42),
                cooldown: 0.4,
                hitFlashUntil: 0,

                slowUntil: 0,
                stunUntil: 0,
                burnUntil: 0,
                isBoss: Boolean(eDef.isBoss),
              });
              offset += 1;
            }
          }
        }

        // Traps tick inside each occupied room
        for (let rIdx = 0; rIdx <= highestUnlockedIdx; rIdx++) {
          const roomDef = ROOMS[rIdx];
          const roomState = cur.rooms[rIdx];
          const inRoom = enemySimsRef.current.filter((e) => e.roomIndex === rIdx && e.hp > 0);
          if (inRoom.length === 0) continue;

          const trap = trapSimsRef.current[roomDef.id] ?? { cooldown: 0, triggerFlashUntil: 0 };
          trap.cooldown -= dt;
          if (trap.cooldown <= 0) {
            trap.cooldown = roomDef.trap.cooldownSec;
            trap.triggerFlashUntil = timeSec + 0.45;
            const dmg = trapDamage(roomDef, roomState.trapLevel);
            for (const target of inRoom) {
              target.hp -= dmg;
              if (roomDef.trap.effect === 'slow') target.slowUntil = timeSec + 2.6;
              if (roomDef.trap.effect === 'stun') target.stunUntil = timeSec + 1.4;
              if (roomDef.trap.effect === 'burn') target.burnUntil = timeSec + 3.0;
              if (roomDef.trap.effect === 'knockback') target.worldX = Math.max(rIdx * ROOM_STRIDE + 10, target.worldX - 38);
              floatsRef.current.push({
                worldX: target.worldX,
                y: target.y - 44,
                text: `-${dmg} TRAP`,
                color: roomDef.trap.color,
                age: 0,
              });
            }
            ringsRef.current.push({
              worldX: rIdx * ROOM_STRIDE + 62,
              y: 226,
              r: 16,
              color: roomDef.trap.color,
              age: 0,
            });
          }
          trapSimsRef.current[roomDef.id] = trap;
        }

// Flat stage: shared inspector damage application (melee + projectiles)
const damageStaffSim = (target: (typeof staffSimsRef.current)[number], rawDmg: number) => {
  const tRoomIdx = ROOM_BY_ID[target.roomId]?.order ?? 0;
  const tRoomStart = tRoomIdx * ROOM_STRIDE;
  const tRoomDef = ROOMS[tRoomIdx];
  let dmg = rawDmg;
  if (target.shield > 0) {
    const absorb = Math.min(target.shield, dmg);
    target.shield -= absorb;
    dmg -= absorb;
          }
          target.hp -= dmg;
          target.hitFlashUntil = timeSec + 0.14;
          target.mana = Math.min(100, target.mana + 12);
          floatsRef.current.push({
            worldX: tRoomStart + target.x,
            y: target.y - 54,
            text: `-${dmg}`,
            color: '#FB7185',
            age: 0,
                  });
                  if (target.hp <= 0) {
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
                // Enemies move room-by-room & fight defending staff
        let breachedCompany = false;
        for (const e of enemySimsRef.current) {
          if (e.hp <= 0) continue;
          if (e.burnUntil > timeSec) e.hp -= Math.max(2, e.maxHp * 0.025 * dt);
          if (e.stunUntil > timeSec) continue;
          e.y = STAGE_BASELINE_Y;
          const queuedBehind = enemySimsRef.current.some(
            (o) => o !== e && o.hp > 0 && o.roomIndex === e.roomIndex && o.worldX > e.worldX && o.worldX - e.worldX < 26,
          );
          if (queuedBehind) continue;


          const rIdx = Math.min(highestUnlockedIdx, Math.max(0, e.roomIndex));
          const roomDef = ROOMS[rIdx];
          const roomStart = rIdx * ROOM_STRIDE;
          const defenders = staffSimsRef.current.filter(
            (s) => s.roomId === roomDef.id && !s.knockedOut && s.hp > 0
          );

          if (defenders.length === 0) {
            // Room cleared/unstaffed -> march rightward to next room!
            const slowF = e.slowUntil > timeSec ? 0.55 : 1;
            e.worldX += e.speedPx * slowF * dt;
            const nextRoomStart = (rIdx + 1) * ROOM_STRIDE;
            if (e.worldX >= nextRoomStart + 18) {
              if (rIdx < highestUnlockedIdx) {
                e.roomIndex = rIdx + 1;
              } else if (e.worldX >= highestUnlockedIdx * ROOM_STRIDE + ROOM_W - 24) {
                breachedCompany = true;
              }
            }
          } else {
            // Engage nearest defender inside this room
            let nearest = defenders[0];
            let minDist = Math.abs(roomStart + nearest.x - e.worldX);
            for (const d of defenders) {
              const dist = Math.abs(roomStart + d.x - e.worldX);
              if (dist < minDist) {
                minDist = dist;
                nearest = d;
              }
            }
            const targetWorldX = roomStart + nearest.x;
            if (minDist > e.rangePx) {
              const slowF = e.slowUntil > timeSec ? 0.55 : 1;
              e.worldX += Math.sign(targetWorldX - e.worldX) * e.speedPx * slowF * dt;
            } else {
              e.cooldown -= dt;
              if (e.cooldown <= 0) {
                e.cooldown = 1.1;
if (e.rangePx > 60) {
  projectilesRef.current.push({
    id: String(Date.now() + Math.random()),
    x: e.worldX + 18,
    y: STAGE_BASELINE_Y - 34,
    dir: 1,
    speed: 260,
    dmg: e.atk,
    crit: false,
    kind: 'staff',
    targetId: nearest.heroId,
    roomIndex: e.roomIndex,
    color: '#FF5A5A',
  });
} else {
  damageStaffSim(nearest, e.atk);
}

            }
          }
        }
        }

        // Staff AI: defend room if enemies present, else patrol smoothly!
        for (const s of staffSimsRef.current) {
          if (s.knockedOut) continue;
          const rIdx = ROOM_BY_ID[s.roomId]?.order ?? 0;
          const roomStart = rIdx * ROOM_STRIDE;
          s.x = STAGE_STAFF_X;
          s.y = STAGE_BASELINE_Y;
          s.vx = 0;
          s.dir = -1;

const roomFoes = enemySimsRef.current.filter((e) => e.roomIndex === rIdx && e.hp > 0 && e.worldX <= roomStart + s.x + 6);
          if (roomFoes.length > 0) {
let target = roomFoes[0];
for (const f of roomFoes) if (f.worldX > target.worldX) target = f;
const dist = roomStart + s.x - target.worldX;
if (dist <= s.rangePx) {

              s.vx = 0;
              s.cooldown -= dt;
              s.mana = Math.min(100, s.mana + dt * 8);
              if (s.cooldown <= 0) {
                s.cooldown = 1 / s.aspd;
                s.attackAnimUntil = timeSec + 0.18;
                sfx.hit();
                if (s.mana >= 100) {
                  s.mana = 0;
                  const heroDef = HERO_BY_ID[s.heroId];
                  const skillDmg = Math.round(s.atk * 2.3);
                  target.hp -= skillDmg;
                  target.hitFlashUntil = timeSec + 0.14;

                  if (heroDef?.role === 'tank') s.shield = Math.round(s.maxHp * 0.35);
                  if (heroDef?.role === 'support') s.hp = Math.min(s.maxHp, s.hp + Math.round(s.maxHp * 0.25));
                  ringsRef.current.push({ worldX: roomStart + s.x, y: s.y - 12, r: 12, color: '#FFD23F', age: 0 });
                  floatsRef.current.push({
                    worldX: target.worldX,
                    y: target.y - 52,
                    text: `SKILL -${skillDmg}!`,
                    color: '#FFD23F',
                    age: 0,
                  });
                } else {
                  s.stacks += 1;
                  const emp = s.stacks >= 5;
                  if (emp) s.stacks = 0;
                  const crit = emp || Math.random() < s.crit;
                  const dmg = Math.round(s.atk * (emp ? 2.0 : crit ? 1.65 : 1));
s.mana = Math.min(100, s.mana + 18);
if (s.rangePx > 60) {
  projectilesRef.current.push({
    id: String(Date.now() + Math.random()),
    x: roomStart + s.x - 14,
    y: STAGE_BASELINE_Y - 34,
    dir: -1,
    speed: 300,
    dmg,
    crit,
    kind: 'enemy',
    targetId: target.uid,
    roomIndex: rIdx,
    color: emp ? '#FF7A00' : crit ? '#FFD23F' : '#38BDF8',
  });
} else {
  target.hp -= dmg;
  target.hitFlashUntil = timeSec + 0.14;
  floatsRef.current.push({
    worldX: target.worldX,
    y: target.y - 44,
    text: emp ? `-${dmg}★` : crit ? `-${dmg}!` : `-${dmg}`,
    color: emp ? '#FF7A00' : crit ? '#FFD23F' : '#FFFFFF',
    age: 0,
  });
}

                }
              }
            }
}

        }

// Stage projectiles: horizontal shots on the single front plane
projectilesRef.current = projectilesRef.current.filter((p) => {
  p.x += p.dir * p.speed * dt;
  const pRoomStart = p.roomIndex * ROOM_STRIDE;
  if (p.kind === 'enemy') {
    const t = enemySimsRef.current.find((e) => e.uid === p.targetId);
    if (!t || t.hp <= 0) return false;
    if (p.x <= t.worldX + 18) {
      t.hp -= p.dmg;
      t.hitFlashUntil = timeSec + 0.14;
      floatsRef.current.push({
        worldX: t.worldX,
        y: STAGE_BASELINE_Y - 52,
        text: p.crit ? `-${p.dmg}!` : `-${p.dmg}`,
        color: p.crit ? '#FFD23F' : '#FFFFFF',
        age: 0,
              });
              return false;
            }
            return p.x > pRoomStart - 24;
          }
          const tStaff = staffSimsRef.current.find((s) => s.heroId === p.targetId);
          if (!tStaff || tStaff.knockedOut || tStaff.hp <= 0) return false;
          if (p.x >= pRoomStart + tStaff.x - 10) {
            damageStaffSim(tStaff, p.dmg);
            return false;
                  }
                  return p.x < pRoomStart + ROOM_W + 24;
        });
                // Remove defeated enemies & check win/loss
        const bountyMult = 1 + (cur.vipLevel >= 5 ? 0.2 : 0);
        enemySimsRef.current = enemySimsRef.current.filter((e) => {
          if (e.hp <= 0) {
            const rew = Math.round(ENEMY_BY_ID[e.type].goldReward * bountyMult);
            waveCtrl.goldEarned += rew;
            return false;
          }
          return true;
        });

        const winWave = waveCtrl.pendingSubWaves.length === 0 && enemySimsRef.current.length === 0;
        if (breachedCompany || winWave) {
          waveCtrl.active = false;
          enemySimsRef.current = [];
          // Revive all staff cleanly after audit concludes
          for (const s of staffSimsRef.current) {
            s.hp = s.maxHp;
            s.knockedOut = false;
            s.mana = 0;
            s.stacks = 0;
            s.shield = 0;
          }

          if (winWave) {
            sfx.victory();
            const tier = getScheduledChestTier(waveCtrl.streakTarget, waveCtrl.isMega);
            const bonusCash = waveCtrl.goldEarned + Math.max(80, Math.round(getCompanyIncomePerSec(cur) * 20));
            showToast(`AUDIT #${waveCtrl.streakTarget} REPELLED! +1 ${tier.toUpperCase()} KEY!`);
            setState((p) => {
              let next = {
                ...p,
                cash: p.cash + bonusCash,
                auditStreak: waveCtrl.streakTarget,
                homeAuditDefeatedCount: p.homeAuditDefeatedCount + 1,
                nextAuditAt: Date.now() + 95_000,
                keys: { ...p.keys, [tier]: (p.keys[tier] ?? 0) + 1 },
              };
              next = grantXp(next, Math.ceil(xpRequiredForLevel(next.playerLevel) * 0.12));
              next = bumpMission(next, 'm_audit', 1);
              return next;
            });
          } else {
            sfx.defeat();
            showToast('AUDIT BREACHED DIRECTOR VAULT! UPGRADE ROOMS & STAFF!');
            setState((p) => ({
              ...p,
              cash: p.cash + waveCtrl.goldEarned,
              auditStreak: 0,
              nextAuditAt: Date.now() + 95_000,
            }));
          }
        }
      } else {
// Flat stage: staff hold the right side, facing left
for (const s of staffSimsRef.current) {
  s.x = STAGE_STAFF_X;
  s.y = STAGE_BASELINE_Y;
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

      // Persist cycle progress + per-room stored cash
      if (enteredGame) {
        setState((prev) => {
          let next: GameState = { ...prev, rooms: nextRooms };
          // Every ~30s: kept companies accrue 50% passive income;
          // weekly Prestige rollover sends Monday rewards by mail.
          if (now - lastPassiveRef.current >= 30_000) {
            lastPassiveRef.current = now;
            const todayKey = new Date(now).toISOString().slice(0, 10);
            if (next.wheelLastDay !== todayKey) {
              next = { ...next, wheelSpinsToday: 0, wheelLastDay: todayKey };
            }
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
    const def = ROOM_BY_ID[roomId];
    const threshold = roomVaultThreshold(def, room);
    const collectable = Math.floor(room.storedCash ?? 0);
    if (collectable < 1 || (room.storedCash ?? 0) < threshold) return;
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

  const handleUpgradeVaultMult = (roomId: RoomId, multFactor: number) => {
    const def = ROOM_BY_ID[roomId];
    const roomState = state.rooms.find((r) => r.id === roomId);
    if (!def || !roomState) return;
    const discount = getCostDiscountRatio(state);
    const cost = roomVaultUpgradeCost(def, roomState, multFactor, discount);
    if (state.cash < cost) return;
    sfx.place();
    const newThresh = roomVaultThreshold(def, {
      vaultMult: Math.max(1, (roomState.vaultMult ?? 1) * multFactor),
    });
    setState((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      rooms: prev.rooms.map((r) =>
        r.id === roomId
          ? { ...r, vaultMult: Math.max(1, (r.vaultMult ?? 1) * multFactor) }
          : r
      ),
    }));
    showToast(`${def.defaultName}: Vault Cap ×${multFactor} → ${formatMoney(newThresh)}!`);
  };

  const handleUpgradeRoom = (roomId: RoomId) => {
    const rIdx = state.rooms.findIndex((r) => r.id === roomId);
    if (rIdx < 0) return;
    const roomState = state.rooms[rIdx];
    const roomDef = ROOM_BY_ID[roomId];
    const discount = getCostDiscountRatio(state);
    const plan = roomBatchUpgradePlan(roomDef, roomState.level, state.upgradeBatch, state.cash, discount);
    if (plan.levelsBought <= 0 || state.cash < plan.totalCost) return;

    sfx.place();
    setState((prev) => {
      let next: GameState = {
        ...prev,
        cash: prev.cash - plan.totalCost,
        tutorialStep: prev.tutorialStep === 2 ? 3 : prev.tutorialStep,
        rooms: prev.rooms.map((r) =>
          r.id === roomId ? { ...r, level: r.level + plan.levelsBought } : r
        ),
      };
      next = grantXp(next, Math.max(15, plan.levelsBought * 15));
      next = bumpMission(next, 'm_upgrade', plan.levelsBought);
      return next;
    });
  };

  const handleUnlockNextRoom = () => {
    const firstLockedIdx = state.rooms.findIndex((r) => !r.unlocked);
    if (firstLockedIdx <= 0) return;
    const prevRoom = state.rooms[firstLockedIdx - 1];
    const nextDef = ROOMS[firstLockedIdx];
    if (getAssignedStaffForRoom(prevRoom.id, state.ownedHeroes).length === 0) {
      showToast(t(lang, 'needStaffToUnlock'));
      return;
    }
    if (state.cash < nextDef.unlockCost) {
      showToast('Not enough cash!');
      return;
    }
    sfx.victory();
    setState((prev) => ({
      ...prev,
      cash: prev.cash - nextDef.unlockCost,
      activeRoomIndex: firstLockedIdx,
      rooms: prev.rooms.map((r, i) => (i === firstLockedIdx ? { ...r, unlocked: true } : r)),
    }));
    showToast(`Unlocked #${firstLockedIdx + 1}: ${nextDef.defaultName}!`);
  };

  const handleRecruitHero = (heroId: string, cost: number, autoAssignRoom?: RoomId) => {
    if (state.cash < cost || state.ownedHeroes[heroId]) return;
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
          shards: 0,
          assignedRoomId: autoAssignRoom ?? null,
          equipment: {},
        },
      },
    }));
  };

  const handleAssignToRoom = (heroId: string, roomId: RoomId | null) => {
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
  const handleUnlockHero = (heroId: string, payWith: 'cash' | 'gems', assignRoom?: RoomId) => {
    const hero = HERO_BY_ID[heroId];
    if (!hero || state.ownedHeroes[heroId]) return;
    const shardsNeeded = UNLOCK_SHARDS[hero.rarity];
    const shardsOwned = (state.heroShards[heroId] ?? 0) + (state.universalShards ?? 0);
    if (shardsOwned < shardsNeeded) return;
    const cashCost = heroUnlockCash(hero.rarity, state.activeCountry);
    const gemCost = UNLOCK_GEMS[hero.rarity];
    if (payWith === 'cash' ? state.cash < cashCost : state.gems < gemCost) return;
    sfx.victory();
    setState((prev) => {
      const spend = spendShards(prev.heroShards[heroId] ?? 0, prev.universalShards ?? 0, shardsNeeded) ?? { heroSpent: shardsNeeded, universalSpent: 0 };
      const wallet = { ...prev.heroShards, [heroId]: (prev.heroShards[heroId] ?? 0) - spend.heroSpent };
      return {
        ...prev,
        cash: payWith === 'cash' ? prev.cash - cashCost : prev.cash,
        gems: payWith === 'gems' ? prev.gems - gemCost : prev.gems,
        tutorialStep: prev.tutorialStep === 0 ? 1 : prev.tutorialStep,
        universalShards: (prev.universalShards ?? 0) - spend.universalSpent,
        heroShards: wallet,
        ownedHeroes: {
          ...prev.ownedHeroes,
          [heroId]: {
            heroId,
            level: 1,
            stars: 1,
            shards: wallet[heroId],
            assignedRoomId: assignRoom ?? null,
            equipment: {},
          },
        },
      };
    });
  };

  const handleLevelUpHero = (heroId: string, payWith: 'cash' | 'gems') => {
    const hero = HERO_BY_ID[heroId];
    const owned = state.ownedHeroes[heroId];
    if (!hero || !owned || owned.level >= 20) return;
    const shardsNeeded = heroLevelUpShards(owned.level, hero.rarity);
    const shardsOwned = (state.heroShards[heroId] ?? 0) + (state.universalShards ?? 0);
    if (shardsOwned < shardsNeeded) return;
    const cashCost = heroUpgradeCost(owned.level, hero.rarity, state.activeCountry);
    const gemCost = gemsForCash(cashCost, state.activeCountry);
    if (payWith === 'cash' ? state.cash < cashCost : state.gems < gemCost) return;
    sfx.place();
    setState((prev) => {
      const cur = prev.ownedHeroes[heroId];
      if (!cur) return prev;
      const spend = spendShards(prev.heroShards[heroId] ?? 0, prev.universalShards ?? 0, shardsNeeded) ?? { heroSpent: shardsNeeded, universalSpent: 0 };
      const wallet = { ...prev.heroShards, [heroId]: (prev.heroShards[heroId] ?? 0) - spend.heroSpent };
      return {
        ...prev,
        cash: payWith === 'cash' ? prev.cash - cashCost : prev.cash,
        gems: payWith === 'gems' ? prev.gems - gemCost : prev.gems,
        universalShards: (prev.universalShards ?? 0) - spend.universalSpent,
        heroShards: wallet,
        levelShardsSpent: {
          ...prev.levelShardsSpent,
          [heroId]: (prev.levelShardsSpent[heroId] ?? 0) + shardsNeeded,
        },
        ownedHeroes: {
          ...prev.ownedHeroes,
          [heroId]: { ...cur, level: cur.level + 1, shards: wallet[heroId] },
        },
      };
    });
  };

  const handleStarUpHero = (heroId: string, payWith: 'cash' | 'gems') => {
    const hero = HERO_BY_ID[heroId];
    const owned = state.ownedHeroes[heroId];
    if (!hero || !owned || owned.stars >= 5) return;
    const shardsNeeded = heroStarUpShards(owned.stars);
    const shardsOwned = (state.heroShards[heroId] ?? 0) + (state.universalShards ?? 0);
    if (shardsOwned < shardsNeeded) return;
    const cashCost = heroStarUpCash(hero.rarity, owned.stars, state.activeCountry);
    const gemCost = gemsForCash(cashCost, state.activeCountry);
    if (payWith === 'cash' ? state.cash < cashCost : state.gems < gemCost) return;
    sfx.victory();
    setState((prev) => {
      const cur = prev.ownedHeroes[heroId];
      if (!cur) return prev;
      const spend = spendShards(prev.heroShards[heroId] ?? 0, prev.universalShards ?? 0, shardsNeeded) ?? { heroSpent: shardsNeeded, universalSpent: 0 };
      const wallet = { ...prev.heroShards, [heroId]: (prev.heroShards[heroId] ?? 0) - spend.heroSpent };
      return {
        ...prev,
        cash: payWith === 'cash' ? prev.cash - cashCost : prev.cash,
        gems: payWith === 'gems' ? prev.gems - gemCost : prev.gems,
        universalShards: (prev.universalShards ?? 0) - spend.universalSpent,
        heroShards: wallet,
        ownedHeroes: {
          ...prev.ownedHeroes,
          [heroId]: { ...cur, stars: Math.min(5, cur.stars + 1), shards: wallet[heroId] },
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

  const handleUpgradeTrap = (roomId: RoomId) => {
    const def = ROOM_BY_ID[roomId];
    const roomState = state.rooms.find((r) => r.id === roomId);
    if (!roomState) return;
    const cost = trapUpgradeCost(def, roomState.trapLevel, getCostDiscountRatio(state));
    if (state.cash < cost) return;
    sfx.place();
    setState((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      rooms: prev.rooms.map((r) => (r.id === roomId ? { ...r, trapLevel: r.trapLevel + 1 } : r)),
    }));
  };

  // Spin count is consumed the moment the spin starts (prevents closing
  // and reopening the modal mid-animation to spin twice); the reward is
  // granted when the wheel stops. Daily reset by calendar day.
  const handleSpinStart = () => {
    const today = new Date().toISOString().slice(0, 10);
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

  const handleOpenChest = (tier: AuditChestTier) => {
    if ((state.keys[tier] ?? 0) <= 0) return;
    sfx.victory();
    const minRarity: Rarity =
      tier === 'super' ? 'legendary' : tier === 'golden' ? 'epic' : 'rare';
    const pool = HEROES.filter(
      (h) =>
        h.rarity !== 'heroic' &&
        (minRarity === 'rare' ||
          (minRarity === 'epic' && h.rarity !== 'rare') ||
          (minRarity === 'legendary' && h.rarity === 'legendary'))
    );
    const pLeg = state.pityLegendary ?? 0;
    let picked = pool[Math.floor(Math.random() * pool.length)] ?? HEROES[0];
    if (pLeg + 1 >= 50) {
      picked = HEROES.find((h) => h.rarity === 'legendary') ?? picked;
    }
    // Chest hero drops yield shards like pack cards (Heroic only via Event Pack)
    const shardsGained = bonusShards(SHARD_PER_CARD[picked.rarity] * (tier === 'super' ? 2 : 1), state.relics);
    const cashGain = Math.max(
      120,
      Math.round(incomePerSec * (tier === 'super' ? 240 : tier === 'golden' ? 120 : tier === 'metallic' ? 60 : 30))
    );
    const equipDrop =
      tier !== 'wooden' || Math.random() < 0.45
        ? EQUIPMENT_CATALOG[Math.floor(Math.random() * EQUIPMENT_CATALOG.length)].id
        : undefined;

    const chestOwned = state.ownedHeroes[picked.id];
    const chestConv = convertOverflowShards(shardsGained, chestOwned ? isHeroMaxed(chestOwned.level, chestOwned.stars) : false);
    setState((prev) => {
      const wallet = { ...prev.heroShards, [picked.id]: (prev.heroShards[picked.id] ?? 0) + chestConv.heroShards };
      const nextOwned = { ...prev.ownedHeroes };
      if (nextOwned[picked.id]) nextOwned[picked.id] = { ...nextOwned[picked.id], shards: wallet[picked.id] };
      return {
        ...prev,
        cash: prev.cash + cashGain,
        keys: { ...prev.keys, [tier]: prev.keys[tier] - 1 },
        ownedHeroes: nextOwned,
        universalShards: (prev.universalShards ?? 0) + chestConv.universalShards,
        heroShards: wallet,
        pityLegendary: picked.rarity === 'legendary' ? 0 : pLeg + 1,
        unlockedEquipment: equipDrop
          ? { ...prev.unlockedEquipment, [equipDrop]: (prev.unlockedEquipment[equipDrop] ?? 0) + 1 }
          : prev.unlockedEquipment,
      };
    });

    setChestResult({ tier, cash: cashGain, heroId: picked.id, equipId: equipDrop, shardsGained: chestConv.heroShards });
  };

  // Cards always yield shards of the drawn hero — never the hero itself.
  const applyCardShards = (
    wallet: Record<string, number>,
    ownedHeroes: Record<string, OwnedHero>,
    hero: HeroDef,
    universalBox: { value: number }
  ): PackCardResult => {
    const gained = bonusShards(SHARD_PER_CARD[hero.rarity], state.relics);
    const owned = ownedHeroes[hero.id];
    const maxed = owned ? isHeroMaxed(owned.level, owned.stars) : false;
    const conv = convertOverflowShards(gained, maxed);
    wallet[hero.id] = (wallet[hero.id] ?? 0) + conv.heroShards;
    universalBox.value += conv.universalShards;
    if (owned) ownedHeroes[hero.id] = { ...owned, shards: wallet[hero.id] };
    return {
      heroId: hero.id,
      rarity: hero.rarity,
      shardsGained: conv.heroShards,
      universalShardsGained: conv.universalShards,
      shardsTotal: wallet[hero.id],
      shardsNeeded: UNLOCK_SHARDS[hero.rarity],
      owned: Boolean(owned),
    };
  };

  const pickHeroByRarity = (rarity: Rarity): HeroDef => {
    const pool = HEROES.filter((h) => h.rarity === rarity);
    return pool[Math.floor(Math.random() * pool.length)] ?? HEROES[0];
  };

  const handleOpenPack = (packCostGems: number, count: number): PackCardResult[] => {
    if (state.gems < packCostGems) return [];
    const results: PackCardResult[] = [];
    let pity = state.pityLegendary;
    const wallet = { ...state.heroShards };
    const nextOwned = { ...state.ownedHeroes };
    const universalBox = { value: 0 };

    for (let i = 0; i < count; i++) {
      const roll = rollRegularRarity(pity);
      pity = roll.pity;
      results.push(applyCardShards(wallet, nextOwned, pickHeroByRarity(roll.rarity), universalBox));
    }

    setState((prev) => ({
      ...prev,
      gems: prev.gems - packCostGems,
      pityLegendary: pity,
      heroShards: wallet,
      universalShards: (prev.universalShards ?? 0) + universalBox.value,
      ownedHeroes: nextOwned,
    }));

    return results;
  };

  const handleOpenEventPack = (): PackCardResult[] => {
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
    const nextOwned = { ...state.ownedHeroes };
    const universalBox = { value: 0 };
    const results: PackCardResult[] = [];
    for (let i = 0; i < EVENT_PACK_CARDS; i++) {
      const roll = rollEventRarity(pity);
      pity = roll.pity;
      const hero =
        roll.rarity === 'heroic' && HERO_BY_ID[limitedId]
          ? HERO_BY_ID[limitedId]
          : pickHeroByRarity(roll.rarity);
      results.push(applyCardShards(wallet, nextOwned, hero, universalBox));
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

    setState((prev) => ({
      ...prev,
      gems: useFree ? prev.gems : prev.gems - EVENT_PACK_GEMS,
      universalShards: (prev.universalShards ?? 0) + universalBox.value,
      heroShards: wallet,
      ownedHeroes: nextOwned,
      eventPity: pity,
      eventPacksOpened: packsOpened,
      eventSeasonStart: seasonStart,
      eventSeasonIndex: seasonIndex,
      eventMilestonesClaimed: milestonesClaimed,
      eventFreePacks: freePacks,
    }));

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
        next.cash += 2500;
        next.keys = { ...next.keys, metallic: next.keys.metallic + 2 };
      } else if (product.kind === 'monthly') {
        next.monthlyCardExpiresAt = Date.now() + 30 * 24 * 3600 * 1000;
      } else if (product.kind === 'pass_premium') {
        next.battlePass = { ...next.battlePass, premiumUnlocked: true };
        next.keys = { ...next.keys, super: next.keys.super + 1 };
      } else if (product.kind === 'pass_premium_plus') {
        next.battlePass = {
          ...next.battlePass,
          premiumUnlocked: true,
          points: next.battlePass.points + 500,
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

  const handleLaunchStage = (stage: StageDef) => {
    setActiveModal(null);
    setActiveBattle({
      mode: 'campaign',
      country: stage.country,
      title: `${COUNTRIES.find((c) => c.id === stage.country)?.flag} ${t(lang, 'stage')} ${stage.stageNum}: ${getStageDisplayName(stage, lang)}`,
      stageNum: stage.stageNum,
      slotsAvailable: stage.slotsAvailable,
      waves: stage.waves,
      enemyLevel: stage.stageNum,
      rewardGold: stage.rewardGold,
      rewardXp: stage.rewardXp,
      unlockHeroId: stage.unlockHeroId,
    });
  };

  const handleFinishBattle = (result: {
    won: boolean;
    goldEarned: number;
    config: BattleLaunchConfig;
  }) => {
    const { won, goldEarned, config } = result;
    setState((prev) => {
      let next: GameState = {
        ...prev,
        cash: prev.cash + goldEarned + (won ? config.rewardGold + (config.arenaStealAmount ?? 0) : 0),
        arenaCups:
          config.mode === 'arena'
            ? Math.max(0, prev.arenaCups + (won ? config.arenaCupDelta ?? 28 : -12))
            : prev.arenaCups,
      };

      if (won) {
        const minXp = Math.ceil(xpRequiredForLevel(prev.playerLevel) * 0.05);
        next = grantXp(next, Math.max(minXp, config.rewardXp));
        next = bumpMission(next, 'm_stage', 1);

        if (config.mode === 'campaign' && config.stageNum) {
          const curB = next.branches[config.country];
          const isFirstClear = config.stageNum > curB.highestStageCleared;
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
          // First-clear shard grant: steady F2P hero growth without packs.
          // 10 shards of a random hero of this country (boss stages: 25).
          if (isFirstClear) {
            const pool = HEROES.filter((h) => h.country === config.country && h.rarity !== 'heroic');
            const pick = pool[Math.floor(Math.random() * pool.length)];
            if (pick) {
              const grant = config.stageNum === 30 ? 25 : 10;
              const ownedPick = next.ownedHeroes[pick.id];
              const conv = convertOverflowShards(grant, ownedPick ? isHeroMaxed(ownedPick.level, ownedPick.stars) : false);
              const wallet = { ...next.heroShards, [pick.id]: (next.heroShards[pick.id] ?? 0) + conv.heroShards };
              next = {
                ...next,
                heroShards: wallet,
                universalShards: (next.universalShards ?? 0) + conv.universalShards,
                ownedHeroes: ownedPick
                  ? { ...next.ownedHeroes, [pick.id]: { ...ownedPick, shards: wallet[pick.id] } }
                  : next.ownedHeroes,
              };
            }
          }
          if (config.unlockHeroId && !next.ownedHeroes[config.unlockHeroId]) {
            next = {
              ...next,
              ownedHeroes: {
                ...next.ownedHeroes,
                [config.unlockHeroId]: {
                  heroId: config.unlockHeroId,
                  level: 1,
                  stars: 1,
                  shards: 0,
                  assignedRoomId: null,
                  equipment: {},
                },
              },
            };
          }
        }
      }
      return next;
    });
    setActiveBattle(null);
  };

  // ---- Companies: switch / open branch (Sell or Keep) / sell ----
  const [branchChoice, setBranchChoice] = useState<{ newCountry: CountryId; oldCountry: CountryId } | null>(null);
  const [vipUpLevel, setVipUpLevel] = useState<number | null>(null);
  const [secretaryScript, setSecretaryScript] = useState<string | null>(null);

  const handleSwitchCompany = (country: CountryId) => {
    setState((prev) => {
      const target = prev.branches[country];
      if (!target?.unlocked || target.sold || country === prev.activeCountry) return prev;
      const snap = accruePassiveIncome(snapshotActive(prev), Date.now());
      const t = snap.branches[country];
      return {
        ...snap,
        activeCountry: country,
        rooms: t.rooms,
        cash: t.cash,
        activeRoomIndex: 0,
        branches: { ...snap.branches, [country]: { ...t, lastSeenAt: Date.now() } },
      };
    });
    sfx.click();
  };

  const openFreshBranch = (prev: GameState, country: CountryId): GameState => {
    const snap = snapshotActive(prev);
    const freshRooms = createDefaultRooms();
    return {
      ...snap,
      activeCountry: country,
      rooms: freshRooms,
      cash: 0,
      activeRoomIndex: 0,
      branches: {
        ...snap.branches,
        [country]: {
          ...snap.branches[country],
          unlocked: true,
          sold: false,
          rooms: freshRooms,
          cash: 0,
          lastSeenAt: Date.now(),
        },
      },
    };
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
      let next = sellCompanyState(prev, country);
      if (next.activeCountry === country) {
        const target = remaining[0].country;
        const t = next.branches[target];
        next = { ...next, activeCountry: target, rooms: t.rooms, cash: t.cash, activeRoomIndex: 0 };
      }
      return next;
    });
    showToast(`⭐ +${preview.prestige} · 🛡️ +${preview.insurance}`);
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
    if (activeModal === 'campaign') return show('campaign');
    if (activeModal === 'shop') return show('pack');
    if (activeModal === 'arena') return show('arena');
    if (state.tutorialStep === 0) return show('hire');
    if (state.tutorialStep === 1) return show('collect');
    if (state.tutorialStep === 2) return show('upgrade');
  }, [enteredGame, secretaryScript, state.secretary, state.tutorialStep, activeModal, branchChoice, state.testMode]);

  const handleSecretaryDone = (scriptId: string) => {
    setSecretaryScript(null);
    setState((p) => ({ ...p, secretary: { ...p.secretary, seen: { ...p.secretary.seen, [scriptId]: true } } }));
  };

  const handleSecretarySkipAll = () => {
    setSecretaryScript(null);
    setState((p) => ({ ...p, secretary: { ...p.secretary, skipped: true } }));
  };

  const xpNeeded = xpRequiredForLevel(state.playerLevel);
  const xpPct = Math.min(100, Math.round((state.playerXp / xpNeeded) * 100));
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
      <header className="shrink-0 z-20 px-2.5 sm:px-3 py-1 bg-gradient-to-b from-[#1A0D2E] to-[#11081D] border-b-[2px] border-[#09040F] flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        {/* Top-Left: Clickable Avatar + Level/XP Box (Opens Settings) + Simple Cash & Ruby */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={() => {
              sfx.click();
              setActiveModal('settings');
            }}
            className="flex items-center gap-2.5 px-2.5 py-1 bg-[#12081F] border-[2px] border-[#09040F] shadow-[0_2px_0_#09040F] cursor-pointer hover:brightness-120 transition shrink-0 overflow-visible"
            title={t(lang, 'settings')}
            aria-label={t(lang, 'settings')}
          >
            <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={state.vipFrameId} size={46} />
            <div className="min-w-[140px] sm:min-w-[156px] pl-0.5">
              <div className="flex flex-wrap items-center justify-between gap-1 text-[20px] font-display font-extrabold leading-tight mb-0.5">
                <span className="text-[#E9D5FF] whitespace-nowrap">{t(lang, 'level')} {state.playerLevel}</span>
                <span className="text-[#FFD23F]">{xpPct}%</span>
              </div>
              <SegmentedBar percent={xpPct} segments={5} heightClass="h-1.5" />
              {state.vipLevel > 0 && (
                <div className="text-[16px] font-display font-extrabold text-[#C4B5FD] leading-none mt-0.5">
                  VIP {state.vipLevel} · {t(lang, `vipFrame${state.vipFrameId}`)}
                </div>
              )}
            </div>
          </button>

          {/* Simple Cash Display */}
          <div className="flex shrink-0 items-center gap-2 font-display font-extrabold text-[28px] sm:text-[32px] text-[#FFD23F] text-stroke-dark tabular-nums">
            <BanknoteIcon className="w-7 h-7 sm:w-8 sm:h-8" />
            <span>{formatMoney(state.cash)}</span>
          </div>

          {/* Simple Ruby Display */}
          <div className="flex shrink-0 items-center gap-1.5 font-display font-extrabold text-[24px] sm:text-[28px] text-[#7DD3FC] text-stroke-sm tabular-nums">
            <DiamondIcon className="w-7 h-7 sm:w-8 sm:h-8" />
            <span>{formatLocaleNumber(state.gems, lang)}</span>
          </div>
        </div>

        {/* Top-Right: small icon buttons beside Spin + LIVE + Keys + Settings (far corner) */}
        <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-1.5 shrink-0">
          {([
            { modal: 'shop' as const, icon: '🛒', labelKey: 'navShop' },
            { modal: 'roster' as const, icon: '👥', labelKey: 'navRoster' },
            { modal: 'almanac' as const, icon: '📖', labelKey: 'navAlmanac' },
          ]).map((b) => (
            <button
              key={b.modal}
              onClick={() => {
                sfx.click();
                setActiveModal(b.modal);
              }}
              className={`relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center text-base sm:text-lg border-2 border-[#09040F] shadow-[0_2px_0_#09040F] cursor-pointer active:translate-y-0.5 ${activeModal === b.modal ? 'bg-[#FFD23F]' : 'bg-[#2A1B4A] hover:brightness-125'}`}
              title={t(lang, b.labelKey)}
              aria-label={t(lang, b.labelKey)}
            >
              {b.icon}
            </button>
          ))}
          <button
            onClick={() => {
              sfx.click();
              setActiveModal('company');
            }}
            className={`relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center text-base sm:text-lg border-2 border-[#09040F] shadow-[0_2px_0_#09040F] cursor-pointer active:translate-y-0.5 ${activeModal === 'company' ? 'bg-[#FFD23F]' : 'bg-[#2A1B4A] hover:brightness-125'}`}
            title={t(lang, 'navCompany')}
            aria-label={t(lang, 'navCompany')}
          >
            🏢
            {state.mail.some((m) => !m.claimed) && (
              <span className="absolute -top-2 -right-2 min-w-[36px] h-[36px] px-1 rounded-full bg-[#E53935] border-2 border-[#09040F] text-white text-[20px] leading-none font-extrabold flex items-center justify-center">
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
              <span className="absolute -top-2 -right-2 min-w-[32px] h-[32px] px-1 rounded-full bg-[#34C759] border-2 border-[#09040F] text-white text-[18px] leading-none font-extrabold flex items-center justify-center">
                {(state.vipLevel >= 1 ? 6 : 5) - state.wheelSpinsToday}
              </span>
            )}
          </button>

          <TactileButton
            variant={activeBattle ? 'red' : 'blue'}
            onClick={() => {
              sfx.click();
              if (activeBattle) {
                // Battle running: bring the battle screen to the front
                setActiveModal(null);
                setInspectorTarget(null);
              } else {
                setActiveModal('audit_schedule');
              }
            }}
            className={`!px-3 !py-1.5 text-[22px] ${activeBattle ? 'animate-pulse ring-2 ring-[#FB7185]' : ''}`}
          >
            <span className="flex items-center gap-1 tabular-nums">
              <span className={`w-3 h-3 rounded-full shrink-0 ${activeBattle ? 'bg-[#FB7185] animate-ping' : 'bg-[#34D399]'}`} />
              {t(lang, 'liveLabel')}
            </span>
          </TactileButton>

          <TactileButton
            variant={totalKeys > 0 ? 'gold' : 'gray'}
            onClick={() => {
              setChestResult(null);
              setActiveModal('chest_open');
            }}
            className="!px-3 !py-1.5 text-[22px]"
          >
            <span className="flex items-center gap-1">
              <KeyRound className="w-5 h-5" />
              {totalKeys}
            </span>
          </TactileButton>

          {/* Settings: icon button in the top-right corner */}
          <button
            onClick={() => {
              sfx.click();
              setActiveModal('settings');
            }}
            className={`w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center text-base sm:text-lg border-2 border-[#09040F] shadow-[0_2px_0_#09040F] cursor-pointer active:translate-y-0.5 ${activeModal === 'settings' ? 'bg-[#FFD23F]' : 'bg-[#2A1B4A] hover:brightness-125'}`}
            title={t(lang, 'navSettings')}
            aria-label={t(lang, 'navSettings')}
          >
            ⚙️
          </button>
        </div>
      </header>

      {/* GUIDED FIRST-MINUTE CHECKLIST BANNER */}
      {enteredGame && state.tutorialStep < 3 && !secretaryScript && (
        <div className="shrink-0 bg-gradient-to-r from-[#3D2514] via-[#2B173D] to-[#3D2514] border-b-2 border-[#FFB703] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[22px]">
          <span className="font-display font-extrabold text-[#FFD23F] break-words leading-tight min-w-0 flex-1">
            {state.tutorialStep === 0
              ? t(lang, 'tutStep0')
              : state.tutorialStep === 1
              ? t(lang, 'tutStep1')
              : t(lang, 'tutStep2')}
          </span>
          {state.tutorialStep === 0 && (
            <TactileButton
              variant={state.cash >= 50 ? 'green' : 'gold'}
              onClick={() => {
                if (state.cash >= 50) {
                  handleRecruitHero('iron_gate', 50, 'security');
                } else {
                  setActiveModal('roster');
                }
              }}
              className="!px-3 !py-1.5 text-[20px]"
            >
              {state.cash >= 50 ? t(lang, 'hireIronGateBtn') : t(lang, 'viewRosterBtn')}
            </TactileButton>
          )}
        </div>
      )}

      {/* MAIN HORIZONTAL ROOMS PLAYABLE VIEWPORT (FULL-HEIGHT OPEN VIEW) */}
      <RoomsViewport
        state={state}
        staffSimsRef={staffSimsRef}
        enemySimsRef={enemySimsRef}
        trapSimsRef={trapSimsRef}
        floatsRef={floatsRef}
        ringsRef={ringsRef}
        projectilesRef={projectilesRef}

        onSelectRoom={(idx) => setState((p) => ({ ...p, activeRoomIndex: idx }))}
        onUpgradeRoom={handleUpgradeRoom}
        onUnlockNextRoom={handleUnlockNextRoom}
        onSetUpgradeBatch={(batch: UpgradeBatch) => setState((p) => ({ ...p, upgradeBatch: batch }))}
        onTapStaff={(roomId, heroId) => setInspectorTarget({ roomId, heroId, tab: 'staff' })}
        onTapTrap={(roomId) => setInspectorTarget({ roomId, tab: 'trap' })}
        onOpenModal={(m: any) => setActiveModal(m)}
      />

      {/* BELOW-FRAME ENTRY BAR: Campaign + Arena (normal size, never overlaying the scene) */}
      <div className="shrink-0 px-2 py-1.5 bg-[#1B1030] border-t-2 border-[#3B2A5A] flex flex-wrap items-center justify-center gap-2">
        <button
          onClick={() => { sfx.click(); setActiveModal('campaign'); }}
          className={`px-5 py-2.5 rounded-lg border-2 border-[#09040F] shadow-[0_3px_0_#09040F] font-display font-extrabold text-[24px] sm:text-[28px] leading-tight text-center break-words cursor-pointer active:translate-y-0.5 ${activeModal === 'campaign' ? 'bg-[#FFD23F] text-[#241533]' : 'bg-gradient-to-b from-[#2E7D32] to-[#1B5E20] text-white'}`}
        >
          🗺️ {t(lang, 'navCampaign')}
        </button>
        <span className="text-[20px] sm:text-[22px] font-display font-extrabold text-[#B8A6D9] text-center break-words leading-tight">
          {COUNTRIES.find((c) => c.id === state.activeCountry)?.flag} {getCountryName(lang, COUNTRIES.find((c) => c.id === state.activeCountry) ?? COUNTRIES[0])} · {branch?.highestStageCleared ?? 0}/30
        </span>
        <button
          onClick={() => { sfx.click(); setActiveModal('arena'); }}
          className={`px-5 py-2.5 rounded-lg border-2 border-[#09040F] shadow-[0_3px_0_#09040F] font-display font-extrabold text-[24px] sm:text-[28px] leading-tight text-center break-words cursor-pointer active:translate-y-0.5 ${activeModal === 'arena' ? 'bg-[#FFD23F] text-[#241533]' : 'bg-gradient-to-b from-[#B71C1C] to-[#7F1010] text-white'}`}
        >
          ⚔️ {t(lang, 'navArena')}
        </button>
      </div>

      {/* TOAST BANNER */}
      {toast && (
        <div className="fixed top-28 sm:top-24 left-1/2 -translate-x-1/2 z-[60] pointer-events-none max-w-[92vw] text-center break-words leading-tight px-5 py-3 card-gold-glow text-[#FFD23F] font-display font-extrabold text-[28px] text-stroke-sm">
          {toast}
        </div>
      )}

      {/* STAFF & TRAP INSPECTOR */}
      {/* ROSTER MODAL */}
      {activeModal === 'roster' && (
        <RosterModal
          lang={lang}
          cash={state.cash}
          gems={state.gems}
          activeCountry={state.activeCountry}
          heroShards={state.heroShards}
          universalShards={state.universalShards ?? 0}
          playerLevel={state.playerLevel}
          activeRoomId={activeRoom.id}
          activeRoomLevel={activeRoom.level}
          branch={branch}
          ownedHeroes={state.ownedHeroes}
          unlockedPets={state.unlockedPets}
          onClose={() => setActiveModal(null)}
          onLevelUpHero={handleLevelUpHero}
          onStarUpHero={handleStarUpHero}
          onUnlockHero={handleUnlockHero}
          onRecruitHero={handleRecruitHero}
          onAssignRoom={handleAssignToRoom}
          onTogglePet={(petId: PetId) => {
            setState((prev) => {
              const cur = prev.branches[prev.activeCountry];
              const has = cur.equippedPets.includes(petId);
              const nextPets = has
                ? cur.equippedPets.filter((p) => p !== petId)
                : cur.equippedPets.length < 2
                ? [...cur.equippedPets, petId]
                : cur.equippedPets;
              return {
                ...prev,
                branches: { ...prev.branches, [prev.activeCountry]: { ...cur, equippedPets: nextPets } },
              };
            });
          }}
        />
      )}

      {/* ADVENTURE MAP MODAL */}
      {activeModal === 'campaign' && (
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
      )}

      {/* ARENA MODAL */}
      {activeModal === 'arena' && (
        <ArenaModal
          state={state}
          onClose={() => setActiveModal(null)}
          onLaunchBattle={(cfg) => {
            setActiveModal(null);
            setActiveBattle(cfg);
          }}
          onClaimDefenseRewards={() => {
            const total = state.arenaDefenseLogs
              .filter((l) => l.wonDefense && l.cashReward > 0)
              .reduce((a, b) => a + b.cashReward, 0);
            if (total <= 0) return;
            sfx.coin();
            setState((p) => ({
              ...p,
              cash: p.cash + total,
              arenaDefenseLogs: p.arenaDefenseLogs.map((l) => ({ ...l, cashReward: 0 })),
            }));
          }}
        />
      )}

      {/* MOTIVATION WHEEL MODAL */}
      {activeModal === 'wheel' && (
        <WheelModal
          state={state}
          onClose={() => setActiveModal(null)}
          onSpinStart={handleSpinStart}
          onSpinReward={handleSpinReward}
        />
      )}

      {/* AUDIT SCHEDULE & CHEST KEYS MODAL */}
      {(activeModal === 'audit_schedule' || activeModal === 'chest_open') && (
        <AuditModal
          mode={activeModal === 'audit_schedule' ? 'schedule' : 'chest'}
          state={state}
          chestResult={chestResult}
          onClose={() => setActiveModal(null)}
          onGoCampaign={() => setActiveModal('campaign')}
          onOpenChest={handleOpenChest}
        />
      )}

      {/* SHOP & MONETIZATION MODAL */}
      {activeModal === 'shop' && (
        <ShopModal
          state={state}
          onClose={() => setActiveModal(null)}
          onOpenPack={handleOpenPack}
          onOpenEventPack={handleOpenEventPack}
          onCompleteBillingPurchase={handleCompleteBilling}
          onSelectVipFrame={handleSelectVipFrame}
          onBuyDailyDealWithGems={(dealId, gemCost, reward) => {
            if (state.gems < gemCost || state.dailyDealsPurchased.includes(dealId)) return;
            sfx.coin();
            setState((p) => {
              const nextOwned = { ...p.ownedHeroes };
              if (reward.heroId && !nextOwned[reward.heroId]) {
                nextOwned[reward.heroId] = {
                  heroId: reward.heroId,
                  level: 1,
                  stars: 1,
                  shards: 0,
                  assignedRoomId: null,
                  equipment: {},
                };
              }
              return {
                ...p,
                gems: p.gems - gemCost,
                cash: p.cash + (reward.cash ?? 0),
                dailyDealsPurchased: [...p.dailyDealsPurchased, dealId],
                keys: reward.key
                  ? { ...p.keys, [reward.key]: (p.keys[reward.key] ?? 0) + (reward.key === 'metallic' ? 2 : 1) }
                  : p.keys,
                ownedHeroes: nextOwned,
              };
            });
          }}
          onClaimBattlePassTier={(level, track) => {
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
                next.cash += tierDef.freeCash ?? 0;
                if (tierDef.freeKey) next.keys = { ...p.keys, [tierDef.freeKey]: p.keys[tierDef.freeKey] + 1 };
              } else {
                next.battlePass = {
                  ...p.battlePass,
                  claimedPremiumLevels: [...p.battlePass.claimedPremiumLevels, level],
                };
                next.gems += tierDef.premiumGems ?? 0;
                if (tierDef.premiumKey) next.keys = { ...p.keys, [tierDef.premiumKey]: p.keys[tierDef.premiumKey] + 1 };
                // Shards only — Heroic characters come solely from Event Packs
                // and event milestones, never as a full-character reward.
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
          }}
          onClaimMission={(missionId, points) => {
            sfx.coin();
            setState((p) => ({
              ...p,
              battlePass: {
                ...p.battlePass,
                points: p.battlePass.points + points,
                missionsClaimed: [...p.battlePass.missionsClaimed, missionId],
              },
            }));
          }}
        />
      )}

      {/* COMPANY / PRESTIGE / RELICS / MAIL MODAL */}
      {activeModal === 'company' && (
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
      {activeModal === 'almanac' && (
        <AlmanacModal
          lang={lang}
          ownedHeroes={state.ownedHeroes}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* SETTINGS MODAL */}
      {activeModal === 'settings' && (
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
            showToast(`Account linked to ${provider.toUpperCase()}!`);
          }}
          onLogout={() => {
            setActiveModal(null);
            setState((p) => ({ ...p, account: { ...p.account, loggedIn: false } }));
            setEnteredGame(false);
          }}
          onRestorePurchases={() => {
            showToast(
              state.purchasedProducts.length > 0
                ? `Restored ${state.purchasedProducts.length} previous purchases!`
                : 'No prior cloud purchases found.'
            );
          }}
          onSwitchMode={(tm) => {
            setState(createInitialState(tm, state.language));
            setInspectorTarget(null);
            setActiveModal(null);
            setEnteredGame(true);
            showToast(tm ? 'Sandbox Test Mode Active' : 'Fresh Career ($0, Lv.1) Started!');
          }}
          onSimulateOffline8h={() => {
            const { earned, rate } = computeOfflineEarnings(incomePerSec, 8 * 3600, state);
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
            setInspectorTarget(null);
            setActiveModal(null);
            showToast('Save Reset to Fresh Career ($0, Lv.1)!');
          }}
        />
      )}

      {/* OFFLINE EARNINGS POPUP — queued until the secretary dialogue and
          any battle are done so frames never stack over each other */}
      {offlinePopup && !secretaryScript && !activeBattle && (
        <WoodModal
          title={t(lang, 'offlineTitle')}
          onClose={() => setOfflinePopup(null)}
          maxWidth="max-w-sm"
        >
          <div className="text-center space-y-4 py-2">
            <p className="text-[28px] text-[#B8A6D9] font-semibold">{t(lang, 'offlineDesc')}</p>
            <div className="card-gold-glow p-4 flex flex-col items-center gap-1">
              <div className="text-[24px] font-bold text-[#FFD23F] uppercase">
                {offlinePopup.hours}h · {offlinePopup.ratePct}% {t(lang, 'offlineVaultNote')}
              </div>
              <div className="flex items-center gap-2 font-display font-extrabold text-3xl text-[#34D399] text-stroke-dark mt-1 tabular-nums">
                <SkullCoinIcon className="w-7 h-7" />+{formatExactMoney(offlinePopup.earned, lang)}
              </div>
            </div>
            <TactileButton
              variant="green"
              onClick={() => {
                sfx.coin();
                setState((p) => ({ ...p, cash: p.cash + offlinePopup.earned }));
                setOfflinePopup(null);
              }}
              className="w-full text-[32px]"
            >
              {t(lang, 'claim')}
            </TactileButton>
          </div>
        </WoodModal>
      )}

      {inspectorTarget && (
        <ErrorBoundary>
        <StaffInspectorModal
          state={state}
          roomId={inspectorTarget.roomId}
          initialHeroId={inspectorTarget.heroId}
          initialTab={inspectorTarget.tab}
          onClose={() => setInspectorTarget(null)}
          onAssignToRoom={handleAssignToRoom}
          onUnlockAndAssign={(heroId, payWith, rId) => handleUnlockHero(heroId, payWith, rId)}
          onLevelUpHero={handleLevelUpHero}
          onStarUpHero={handleStarUpHero}
          onEquipItem={handleEquipItem}
          onUpgradeTrap={handleUpgradeTrap}
        />
        </ErrorBoundary>
      )}


      {/* FULLSCREEN CAMPAIGN / ARENA / BOT BATTLE OVERLAY */}
      {activeBattle && (
        <BattleScreen
          lang={lang}
          config={activeBattle}
          ownedHeroes={state.ownedHeroes}
          relics={state.relics as unknown as Record<string, number>}
          vipFrameId={state.vipFrameId}
          avatarId={state.account.avatarId}
          avatarImage={state.account.avatarImage}
          onFinishAndExit={handleFinishBattle}
          onCancel={() => setActiveBattle(null)}
          petCatLevel={state.branches[state.activeCountry]?.equippedPets?.includes('office_cat') ? Math.min(20, state.playerLevel) : 0}
          seenEnemyWarnings={state.seenEnemyWarnings}
          onWarningSeen={(enemyType) =>
            setState((prev) => ({
              ...prev,
              seenEnemyWarnings: { ...(prev.seenEnemyWarnings ?? {}), [enemyType]: true },
            }))
          }
        />
      )}

      {/* VIP-UP CELEBRATION */}
      {vipUpLevel !== null && (
        <WoodModal title={t(lang, 'vipUpTitle')} onClose={() => setVipUpLevel(null)} maxWidth="max-w-md">
          <div className="text-center space-y-3">
            <div className="flex justify-center">
              <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={vipUpLevel} size={128} />
            </div>
            <div className="font-display font-extrabold text-[36px] text-[#FFD23F] text-stroke-dark">
              VIP {vipUpLevel} · {t(lang, `vipFrame${vipUpLevel}`)}
            </div>
            <p className="text-[24px] text-[#E9D5FF] font-bold">{t(lang, 'vipUpBody')}</p>
            <TactileButton variant="gold" onClick={() => setVipUpLevel(null)} className="w-full">
              {t(lang, 'vipUpOk')}
            </TactileButton>
          </div>
        </WoodModal>
      )}

    </div>
  );
}