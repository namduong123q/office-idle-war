export type Language =
  | 'en'
  | 'vi'
  | 'es'
  | 'pt'
  | 'ja'
  | 'ko'
  | 'zh'
  | 'de'
  | 'fr';

export type HeroRole =
  | 'brawler'   // Fighter
  | 'marksman'  // Shooter
  | 'mage'
  | 'support'
  | 'tank'
  | 'assassin';

export type RoomRole = 'producer' | 'fighter' | 'sacrifice';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'heroic';

export type CountryId =
  | 'global'
  | 'vietnam'
  | 'usa'
  | 'japan'
  | 'china'
  | 'korea'
  | 'brazil' | 'russia' | 'india' | 'southafrica';

// 9 indoor rooms (Chu 17:06, 3/12: Clerical and Meeting Room removed;
// Director's Office was removed too but re-added 6/12 as the final room.
// Vice Director removed 6/12 on the owner's order; Director is last.)
export type RoomId =
  | 'security'
  | 'reception'
  | 'accounting'
  | 'hr'
  | 'sales'
  | 'it'
  | 'marketing'
  | 'pantry'
  | 'director' | 'gate';

export type RoomRank = 'copper' | 'silver' | 'gold' | 'platinum';

export type DeskStyle = 'oak' | 'white' | 'beech' | 'walnut';

export type Direction = 0 | 1 | 2 | 3;

export interface HeroAppearance {
  skin: string;
  hair: string;
  hairStyle: 'short' | 'ponytail' | 'curly' | 'bob' | 'spiky' | 'bun' | 'hood';
  shirt: string;
  pants: string;
  chair: string;
  glasses?: boolean;
  headphones?: boolean;
  hat?: 'none' | 'cap' | 'visor' | 'crown' | 'beret' | 'headband';
  deskItem:
    | 'gauntlet'
    | 'printer'
    | 'inkwell'
    | 'tea'
    | 'shield'
    | 'blade'
    | 'donut'
    | 'cactus';
}

export type EquipSlot = 'weapon' | 'accessory' | 'badge';

export interface EquipmentItem {
  id: string;
  slot: EquipSlot;
  name: string;
  rarity: Rarity;
  hpPct: number;
  atkPct: number;
  incomePct: number;
  critPct: number;
}

export interface HeroDef {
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
  baseHp: number;
  baseAtk: number;
  range: number; // tiles
  attackSpeed: number; // attacks per second
  moveSpeed: number; // tiles per second
  critChance: number; // 0..0.6
  manaCap: number; // per-character mana cost of the skill (skill sheet)
  baseIncome: number; // $/s contribution
  skillName: string;
  skillNameVi: string;
  skillDesc: string;
  skillDescVi: string;
  econPassive: string;
  econPassiveVi: string;
  combatPassive: string;
  combatPassiveVi: string;
  appearance: HeroAppearance;
}

export interface OwnedHero {
  heroId: string;
  level: number; // 1..20
  stars: number; // 1..5 (+8% per star)
  shards: number;
  assignedRoomId: RoomId | null;
  equipment: Partial<Record<EquipSlot, string>>;
}

// One card drawn from a pack: cards always yield shards, never a full hero.
export interface PackCardResult {
  heroId: string;
  rarity: Rarity;
  shardsGained: number;
  shardsTotal: number; // wallet total for this hero after the pull
  shardsNeeded: number; // shards required to unlock (for progress display)
  owned: boolean; // hero already unlocked before this pull
  universal?: boolean; // maxed hero (5★ Lv20): shards converted to Universal Shards
}

export interface RoomTrapDef {
  id: string;
  name: string;
  nameVi: string;
  desc: string;
  descVi: string;
  baseDamage: number;
  cooldownSec: number;
  effect: 'knockback' | 'slow' | 'burn' | 'shock' | 'stun';
  color: string;
}

export interface RoomDef {
  id: RoomId;
  order: number; // 0..10 (Gate -> Director)
  nameKey: string;
  defaultName: string;
  signatureHeroId: string;
  preferredRole: HeroRole;
  basePayout: number; // base cash per cycle
  baseCycleSec: number; // initial seconds per cycle
  upgradeBaseCost: number;
  unlockCost: number;
  baseStaffCap: number;
  wallColorTop: string;
  wallColorBottom: string;
  floorColorA: string;
  floorColorB: string;
  lightColor: string;
  accentColor: string;
  signText: string;
  subSignText: string;
  // Traps removed 2026-12-06 on the owner's order (they self-fired in
  // every room without ever being installed); a redesign comes later,
  // so the def type stays but no room carries a trap anymore.
  trap?: RoomTrapDef;
}

export interface RoomState {
  id: RoomId;
  unlocked: boolean;
  level: number; // 1..250+
  cycleProgressSec: number; // 0 .. effectiveCycleSec
  trapLevel: number;
  storedCash: number; // accumulated room cash box (uncapped, stacks past threshold)
  moneyBarAccrued?: number; // $ accrued toward the room's FIXED payout cap (def.basePayout); drives the Pixi money bar + payout floats
  vaultMult: number; // multiplier on room threshold (starts 1 -> x2, x5, x50, x100)
}

export type PetId =
  | 'biscuit'
  | 'pepper'
  | 'pico'
  | 'husky'
  | 'peacock'
  | 'meerkat'
  | 'atlas'
  | 'vang'
  | 'liberty'
  | 'mochi'
  | 'bao'
  | 'horang'
  | 'toco';

export interface PetDef {
  id: PetId;
  name: string;
  role: string;
  bonusDesc: string;
  bonusDescVi: string;
  incomeBonusPct: number;
  atkBonusPct: number;
  color: string;
  rarity: Rarity;
  countryId: CountryId;
  unlockLevel: number; // company level (LLv) required to buy
  priceCash: number; // base cash price (× country cost factor at purchase)
  battleAtk: number; // pet damage per bite in Campaign/Arena (× CTF)
  battleHp: number;
}

export type EnemyType =
  | 'tax_officer'
  | 'tax_sprinter'
  | 'senior_inspector'
  | 'team_leader'
  | 'stamp_officer'
  | 'audit_drone'
  | 'undercover_auditor'
  | 'red_tape_officer'
  | 'tunnel_auditor'
  | 'copycat_auditor'
  | 'demolition_auditor'
  | 'audit_robot'
  | 'chief_inspector';

export interface EnemyDef {
  id: EnemyType;
  name: string;
  nameVi: string;
  roleLabel: string;
  toughness: 'Low' | 'Medium' | 'High' | 'Very High';
  baseHp: number;
  baseAtk: number;
  speed: number;
  range: number;
  goldReward: number;
  costPoints: number;
  isBoss?: boolean;
  isElite?: boolean;
  mechanic: string;
  mechanicVi: string;
  counterTip: string;
  counterTipVi: string;
  suitColor: string;
  accentColor: string;
}

export type AuditChestTier = 'wooden' | 'metallic' | 'golden' | 'super';

export interface StageWave {
  enemies: { type: EnemyType; count: number }[];
  delaySec: number;
  flag?: 'huge' | 'final'; // banner waves (enemies.md §6.1)
}

export interface StageDef {
  country: CountryId;
  stageNum: number; // 1..30
  name: string;
  isElite: boolean;
  isBoss: boolean;
  unlockHeroId?: string;
  slotsAvailable: number; // 3..8
  waves: StageWave[];
  rewardGold: number;
  rewardXp: number;
  difficultyLabel: 'Normal' | 'Hard' | 'Elite' | 'Boss';
}

export interface CountryBranchState {
  country: CountryId;
  unlocked: boolean;
  branchLevel: number;
  branchXp: number;
  equippedPets: PetId[];
  highestStageCleared: number; // 0..30
  // --- Company system (Sell/Keep, Prestige, speed-split) ---
  rooms: RoomState[]; // this company's own rooms (fresh on open)
  cash: number; // this company's own cash pool
  sold: boolean; // sold companies close permanently
  inheritedSpeedPerRoom: number; // accumulated $/s added to every room from sales
  lastSeenAt: number; // last time this company was active (passive accrual)
  sellCount: number; // times this chapter was sold (repeat decay)
  prestigeEarned: number; // cumulative Prestige from this chapter (cap tracking)
  heroLevels: Record<string, number>; // per-company hero levels (reset on sale)
  levelShardsSpent: Record<string, number>; // level-up shards spent in THIS company (refunded on sale)
}

export interface MailItem {
  id: string;
  titleEn: string;
  titleVi: string;
  bodyEn: string;
  bodyVi: string;
  gems: number;
  frame?: 'gold' | 'silver';
  titleId?: string;
  claimed: boolean;
  ts: number;
}

export interface SecretaryState {
  seen: Record<string, boolean>;
  skipped: boolean;
}

export interface BattlePlacement {
  heroId: string;
  slot: number; // flat-stage slot 0..7 (leftmost = front line)
}

export type ArenaRankId =
  | 'janitor'
  | 'intern'
  | 'junior'
  | 'staff'
  | 'team-leader'
  | 'dept-manager'
  | 'deputy-director'
  | 'director'
  | 'ceo'
  | 'chairman'
  | 'overlord';

export interface ArenaRankDef {
  id: ArenaRankId;
  /** 1..11 — also the /rank-icons/rank-XX.png slot index. */
  index: number;
  cupsRequired: number;
  nameEn: string;
  nameVi: string;
  material: 'brick' | 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'royal' | 'legendary';
  /** Emoji fallback shown until final rank icon artwork lands. */
  icon: string;
}

export type RelicId =
  | 'golden_charter'
  | 'midnight_vault'
  | 'turbo_clock'
  | 'iron_contract'
  | 'audit_bounty'
  | 'guild_discount';

export interface RelicDef {
  id: RelicId;
  name: string;
  nameVi?: string;
  desc: string;
  descVi?: string;
  tier: 'common' | 'rare' | 'legendary';
  baseCost: number; // Insurance Cash
  maxLevel: number;
  effectPerLevel: string;
  effectVi?: string;
}

export type UpgradeBatch = 1 | 10 | 50 | 'MAX';

export type AuthProvider = 'guest' | 'google' | 'apple' | 'facebook';

export interface AccountProfile {
  loggedIn: boolean;
  provider: AuthProvider;
  managerName: string;
  avatarId: string;
  avatarImage?: string;
  cloudStatus: 'saved' | 'syncing';
  lastSyncAt: number;
}

export interface BattlePassState {
  premiumUnlocked: boolean;
  points: number;
  claimedFreeLevels: number[];
  claimedPremiumLevels: number[];
  missionsCompleted: Record<string, number>;
  missionsClaimed: string[];
  seasonStart: number; // 30-day season anchor; rollover resets points/claims
  daily: { day: string; wavePts: number; arenaPts: number }; // daily point caps
  weeklyClaimed: string[]; // week keys whose weekly mission points were granted
}

export interface BillingProduct {
  id: string;
  title: string;
  desc: string;
  priceUsd: number;
  gems?: number; // spendable gems granted (base + pack bonus)
  baseGems?: number; // base gems counted toward VIP (excludes pack bonus & first-buy double)
  vipPoints: number;
  kind:
    | 'gems'
    | 'starter'
    | 'monthly'
    | 'pass_premium'
    | 'pass_premium_plus'
    | 'daily_deal';
  dealIndex?: number;
}

// --- Arena hex-board (specs/arena-tft.md) ---
export interface ArenaTeamPreset {
  heroIds: string[]; // every hero brought into the match
  mainCells: Record<string, { col: number; row: number }>; // mains on own-half hexes
  benchOrder: string[]; // bench heroes in substitution priority order
  packs: string[]; // 2 hidden prep pack ids
  gearHeroId?: string;
  gearKind?: 'atk' | 'hp';
}

export interface ArenaMatchLog {
  id: string;
  ts: number;
  opponentName: string;
  opponentPower: number;
  won: boolean;
  cupsDelta: number;
  stolenCash: number;
  mode: 'quick' | 'run';
}

export interface ArenaRunState {
  active: boolean;
  hearts: number; // 7 at run start
  trophies: number; // 10 wins the run
  wins: number;
  losses: number;
}

export interface ArenaDefenseLog {
  id: string;
  attackerName: string;
  attackerPower: number;
  wonDefense: boolean;
  cupsDelta: number;
  cashReward: number; // claimable reward when defense held
  stolenCash: number; // cash stolen from stored rooms when defense fell
  claimed: boolean;
  timestamp: number;
}

export interface GameState {
  saveVersion: number;
  legacyWipeApplied?: boolean; // save v5: one-time legacy hero wipe already done
  legacyHeroes?: Record<string, OwnedHero>; // snapshot of heroes removed by that wipe
  languageChosen: boolean;
  language: Language;
  introSeen: boolean;
  tutorialStep: 0 | 1 | 2 | 3; // 0: hire guard, 1: collect money, 2: upgrade room, 3: done
  soundEnabled: boolean;
  sfxVolume: number; // 0..100
  musicVolume: number; // 0..100 — mặc định 0 (nhạc nền tắt, người chơi tự bật trong Cài đặt)
  musicOffDefaultApplied?: boolean; // chuyển đổi một lần: bản lưu cũ bị đặt nhạc về 0
  notificationsEnabled: boolean;
  testMode: boolean;

  account: AccountProfile;

  cash: number;
  accumulatedCash: number;
  gems: number;
  insuranceCash: number;
  keys: Record<AuditChestTier, number>;
  playerLevel: number;
  playerXp: number;

  // Progression & Rooms (gate + 9 horizontal rooms Security -> Director)
  rooms: RoomState[];
  activeRoomIndex: number; // 0..9
  upgradeBatch: UpgradeBatch;

  // Prestige & Relics
  prestigeCount: number;
  prestige: number; // total Prestige stars earned (all-time)
  prestigeWeekly: number; // Prestige earned in the current week
  prestigeWeekKey: string; // Monday date key of the current week
  profileFrame: 'none' | 'silver' | 'gold';
  titleId: string; // '' = none
  mail: MailItem[];
  secretary: SecretaryState;
  relics: Record<RelicId, number>;

  // Audits & Motivation Wheel
  auditStreak: number;
  nextAuditAt: number; // timestamp
  homeAuditDefeatedCount: number;
  motivationBoostUntil: number;
  motivationSpeedUntil: number;
  wheelSpinsToday: number;
  wheelLastDay: string; // YYYY-MM-DD of the last spin day (daily reset)

  // Monetization & Loyalty
  totalSpentUsd: number;
  purchasedGemsTotal: number; // cumulative BASE purchased gems (drives VIP; bonus/double gems excluded)
  vipGemsBaseOnly: boolean; // migration flag: purchasedGemsTotal already converted to base-only counting
  vipLevel: number; // 0..10, derived from purchasedGemsTotal
  vipFrameId: number; // equipped VIP avatar frame 0..10 (<= vipLevel)
  monthlyCardExpiresAt: number;
  monthlyCardLastClaimDay: string;
  starterPackBought: boolean;
  purchasedProducts: string[];
  dailyDealsPurchased: string[];
  pityLegendary: number;
  pityHeroic: number;
  // Shard economy
  heroShards: Record<string, number>;
  levelShardsSpent: Record<string, number>;
  universalShards: Record<Rarity, number>; // from maxed-hero cards; spendable same-or-lower rarity
  seenEnemies: EnemyType[]; // Almanac unlocks + new-enemy intro cards
  // Retention systems
  login: { lastDay: string; streak: number }; // 7-day login reward cycle
  dailyMissions: { day: string; counts: Record<string, number>; claimed: string[] };
  starterOfferExpiresAt: number; // 48h window after first audit win (0 = not started)
  freePacks: { standard: number; premium: number; country: number; event: number };
  freeDailyLastDay: string;
  shardShop: { weekKey: string; buys: Record<string, number> };
  arenaSeason: { startAt: number; index: number };
  lastBossPackDay: string; // repeat-boss pack drop cap (1/day)
  dailyDealsDay: string;
  vipDailyLastDay: string; // VIP daily gems / key grant day
  defenseSimLastAt: number; // last offline Arena raid simulation
  offlineDoubleArmed: boolean; // Offline ×2 boost armed for next offline grant
  // Seasonal Event Pack
  eventPity: number;
  eventPacksOpened: number;
  eventSeasonStart: number;
  eventSeasonIndex: number;
  eventMilestonesClaimed: number[];
  eventFreePacks: number;
  battlePass: BattlePassState;

  // Arena
  arenaCups: number;
  arenaDefenseLogs: ArenaDefenseLog[];
  arenaTeams: ArenaTeamPreset[];
  arenaTeamIdx: number;
  arenaHistory: ArenaMatchLog[];
  arenaRun: ArenaRunState;
  arenaChatEnabled: boolean;

  lastActiveTimestamp: number;
  activeCountry: CountryId;
  ownedHeroes: Record<string, OwnedHero>;
  unlockedEquipment: Record<string, number>; // equipId -> count owned
  unlockedPets: PetId[];
  branches: Record<CountryId, CountryBranchState>;
}

export type ActiveModal =
  | null
  | 'roster'
  | 'campaign'
  | 'arena'
  | 'shop'
  | 'almanac'
  | 'settings'
  | 'company'
  | 'wheel'
  | 'audit_schedule'
  | 'chest_open';
