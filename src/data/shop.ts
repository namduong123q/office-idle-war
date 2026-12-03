import { AuditChestTier, BillingProduct, RelicDef, RelicId } from '../types/game';

export const RELICS: RelicDef[] = [
  {
    id: 'golden_charter',
    name: 'Golden Guild Charter',
    nameVi: 'Hiến Chương Vàng',
    desc: 'Permanently boosts ALL room income.',
    descVi: 'Tăng vĩnh viễn thu nhập mọi phòng.',
    tier: 'common',
    baseCost: 500,
    maxLevel: 10,
    effectPerLevel: '+5% Income (cap +50%)',
    effectVi: '+5% Thu nhập (trần +50%)',
  },
  {
    id: 'iron_contract',
    name: 'Blood-Ink Contract',
    nameVi: 'Khế Ước Máu',
    desc: 'Every staff member gains more HP.',
    descVi: 'Mọi nhân viên tăng máu tối đa.',
    tier: 'rare',
    baseCost: 1500,
    maxLevel: 10,
    effectPerLevel: '+4% Staff HP (cap +40%)',
    effectVi: '+4% Máu nhân viên (trần +40%)',
  },
  {
    id: 'audit_bounty',
    name: 'War Ledger',
    nameVi: 'Sổ Chiến',
    desc: 'Every staff member hits harder.',
    descVi: 'Mọi nhân viên đánh mạnh hơn.',
    tier: 'rare',
    baseCost: 1500,
    maxLevel: 10,
    effectPerLevel: '+4% Staff ATK (cap +40%)',
    effectVi: '+4% Sát thương (trần +40%)',
  },
  {
    id: 'turbo_clock',
    name: 'Demon Pendulum',
    nameVi: 'Con Lắc Quỷ',
    desc: 'Sharpens every critical strike chance.',
    descVi: 'Tăng tỉ lệ chí mạng cho mọi nhân viên.',
    tier: 'legendary',
    baseCost: 5000,
    maxLevel: 10,
    effectPerLevel: '+1% Crit Chance (cap +10%)',
    effectVi: '+1% Chí mạng (trần +10%)',
  },
  {
    id: 'midnight_vault',
    name: 'Midnight Obsidian Vault',
    nameVi: 'Két Đêm Huyền',
    desc: 'Raises the offline earnings rate.',
    descVi: 'Tăng tỉ lệ thu nhập khi vắng mặt.',
    tier: 'rare',
    baseCost: 1500,
    maxLevel: 5,
    effectPerLevel: '+5% Offline Rate (cap +25%)',
    effectVi: '+5% Tỉ lệ offline (trần +25%)',
  },
  {
    id: 'guild_discount',
    name: 'Cursed Ledger Abacus',
    nameVi: 'Bàn Tính Nguyền',
    desc: 'Pack and chest cards yield bonus shards.',
    descVi: 'Thẻ gói và rương cho thêm mảnh ghép.',
    tier: 'legendary',
    baseCost: 5000,
    maxLevel: 10,
    effectPerLevel: '+5% Bonus Shards (cap +50%)',
    effectVi: '+5% Mảnh thưởng (trần +50%)',
  },
];

export const RELIC_BY_ID: Record<RelicId, RelicDef> = RELICS.reduce(
  (acc, r) => {
    acc[r.id] = r;
    return acc;
  },
  {} as Record<RelicId, RelicDef>
);

// Gem packs (monetization §3.1): base gems 80/450/1000/2200/6000/13000.
// First purchase of each pack doubles the gems (bonus gems do not count for VIP).
export const GEM_PACKS: BillingProduct[] = [
  { id: 'gems_80', title: 'Pouch of 80 Gems', desc: 'First-buy double gems!', priceUsd: 0.99, gems: 80, baseGems: 80, vipPoints: 10, kind: 'gems' },
  { id: 'gems_450', title: 'Satchel of 450 Gems', desc: 'First-buy double gems!', priceUsd: 4.99, gems: 450, baseGems: 450, vipPoints: 50, kind: 'gems' },
  { id: 'gems_1000', title: 'Coffer of 1,000 Gems', desc: 'First-buy double gems!', priceUsd: 9.99, gems: 1000, baseGems: 1000, vipPoints: 100, kind: 'gems' },
  { id: 'gems_2200', title: 'Treasury of 2,200 Gems', desc: 'First-buy double gems!', priceUsd: 19.99, gems: 2200, baseGems: 2200, vipPoints: 200, kind: 'gems' },
  { id: 'gems_6000', title: 'Vault of 6,000 Gems', desc: 'First-buy double gems!', priceUsd: 49.99, gems: 6000, baseGems: 6000, vipPoints: 500, kind: 'gems' },
  { id: 'gems_13000', title: 'Imperial 13,000 Gems', desc: 'First-buy double gems!', priceUsd: 99.99, gems: 13000, baseGems: 13000, vipPoints: 1000, kind: 'gems' },
];

// Starter Pack $0.99 (Chu chốt): 300 Gems + 15 minutes of income (min $500)
// + 10 Visitor Badge shards + 1 free Standard Pack + 2 Metallic Keys.
// Offered for 48h after the first audit win.
export const SPECIAL_OFFERS: BillingProduct[] = [
  {
    id: 'starter_pack',
    title: 'Starter Guard Pack',
    desc: '300 Gems + 15m Income + Visitor Badge ×10 shards + Standard Pack + 2 Metallic Keys',
    priceUsd: 0.99,
    gems: 300,
    baseGems: 300,
    vipPoints: 15,
    kind: 'starter',
  },
  {
    id: 'monthly_card',
    title: 'Executive Monthly Card',
    desc: '300 Gems now + 60/day × 30 days + 75% / 24h Offline + +20% All Income',
    priceUsd: 4.99,
    gems: 300,
    baseGems: 300,
    vipPoints: 60,
    kind: 'monthly',
  },
];

// Battle Pass (monetization §3.4): 50 tiers × 100 points, 30-day seasons.
// Premium $7.99 (Chu chốt), Plus $15.99 grants +1000 points (10 tiers).
export const BATTLE_PASS_OFFERS: BillingProduct[] = [
  {
    id: 'bp_premium',
    title: 'Guild Battle Pass',
    desc: 'Unlocks all 50 Premium Reward Tiers',
    priceUsd: 7.99,
    vipPoints: 120,
    kind: 'pass_premium',
  },
  {
    id: 'bp_premium_plus',
    title: 'Battle Pass + 10 Tiers',
    desc: 'Unlocks Premium + Instant +1000 Pass Points (10 tiers)',
    priceUsd: 15.99,
    vipPoints: 250,
    kind: 'pass_premium_plus',
  },
];

export interface BattlePassTier {
  level: number;
  pointsNeeded: number;
  freeLabel: string;
  freeGems?: number;
  freeCash?: number;
  freeKey?: AuditChestTier;
  freePack?: 'standard';
  premiumLabel: string;
  premiumGems?: number;
  premiumKey?: AuditChestTier;
  premiumPack?: 'premium' | 'event2';
  premiumShards?: { heroId: string; shards: number };
  premiumFrame?: 'gold' | 'silver';
}

// Free track totals: 200 Gems + 2 Standard Packs (tiers 15/35) + cash + frame.
// Premium totals: 800 Gems + 3 Premium Packs (10/25/40) + 2 Event Packs (50) + shards.
export const BATTLE_PASS_TIERS: BattlePassTier[] = Array.from({ length: 50 }, (_, i) => {
  const lv = i + 1;
  const tier: BattlePassTier = {
    level: lv,
    pointsNeeded: lv * 100,
    freeLabel: '',
    premiumLabel: '',
  };
  // Free track
  if (lv === 15 || lv === 35) {
    tier.freeLabel = '1 Standard Pack';
    tier.freePack = 'standard';
  } else if (lv === 50) {
    tier.freeLabel = 'Silver Profile Frame';
    tier.freeGems = 20;
  } else if (lv % 5 === 0) {
    tier.freeLabel = '20 Gems';
    tier.freeGems = 20;
  } else if (lv % 2 === 0) {
    tier.freeLabel = '10 Gems';
    tier.freeGems = 10;
  } else {
    tier.freeLabel = `$${lv * 200}`;
    tier.freeCash = lv * 200;
  }
  // Premium track
  if (lv === 10 || lv === 25 || lv === 40) {
    tier.premiumLabel = '1 Premium Pack';
    tier.premiumPack = 'premium';
  } else if (lv === 50) {
    tier.premiumLabel = '2 Event Packs + Gold Frame';
    tier.premiumPack = 'event2';
    tier.premiumFrame = 'gold';
  } else if (lv === 20) {
    tier.premiumLabel = '25 Shadow Executive Shards';
    tier.premiumShards = { heroId: 'aegis_director', shards: 25 };
  } else if (lv === 30) {
    tier.premiumLabel = '25 Shadow Executive Shards';
    tier.premiumShards = { heroId: 'aegis_director', shards: 25 };
  } else if (lv % 5 === 0) {
    tier.premiumLabel = '1 Golden Key';
    tier.premiumKey = 'golden';
  } else if (lv % 2 === 0) {
    tier.premiumLabel = '30 Gems';
    tier.premiumGems = 30;
  } else {
    tier.premiumLabel = '20 Gems';
    tier.premiumGems = 20;
  }
  return tier;
});

// Daily Battle Pass missions: 100 points/day total. Weekly: 300 points.
export const BATTLE_PASS_DAILY_MISSIONS = [
  { id: 'bp_collect', label: 'Collect room cash 3 times', labelVi: 'Thu tiền phòng 3 lần', target: 3, points: 20, counter: 'collect' },
  { id: 'bp_upgrade', label: 'Upgrade rooms 5 levels', labelVi: 'Nâng cấp phòng 5 cấp', target: 5, points: 20, counter: 'upgrade' },
  { id: 'bp_audit', label: 'Repel 1 tax audit', labelVi: 'Đánh lui 1 đợt thanh tra', target: 1, points: 20, counter: 'auditWin' },
  { id: 'bp_stage', label: 'Win 1 Campaign stage', labelVi: 'Thắng 1 màn Chiến Dịch', target: 1, points: 20, counter: 'stageWin' },
  { id: 'bp_wheel', label: 'Spin the wheel 1 time', labelVi: 'Quay vòng may mắn 1 lần', target: 1, points: 20, counter: 'wheel' },
];
export const BATTLE_PASS_WEEKLY_POINTS = 300;
export const BATTLE_PASS_WEEKLY_TARGET = 15; // total daily-mission completions in the week

// Daily gem missions (monetization §3.8): 3 gems each, auto-granted on completion.
export const DAILY_GEM_MISSIONS = [
  { id: 'dm_waves', label: 'Win 3 audit waves', labelVi: 'Thắng 3 đợt thanh tra', target: 3, gems: 3, counter: 'auditWin' },
  { id: 'dm_kills', label: 'Defeat 20 inspectors', labelVi: 'Hạ 20 thanh tra', target: 20, gems: 3, counter: 'kills' },
  { id: 'dm_upgrade', label: 'Upgrade 2 room levels', labelVi: 'Nâng cấp phòng 2 cấp', target: 2, gems: 3, counter: 'upgrade' },
  { id: 'dm_pack', label: 'Open 1 card pack', labelVi: 'Mở 1 gói thẻ', target: 1, gems: 3, counter: 'pack' },
  { id: 'dm_arena', label: 'Play 2 Arena battles', labelVi: 'Đấu 2 trận Arena', target: 2, gems: 3, counter: 'arena' },
];

// 7-day login cycle (monetization §3.8).
export const LOGIN_REWARDS = [5, 10, 15, 20, 25, 30, 50];

// VIP by cumulative BASE purchased gems (bonus/double gems excluded).
// Calibrated to Chu's benchmarks: VIP1 = first small pack, VIP5 ≈ $120 real
// spend, VIP10 ≈ $1,200–1,400 (at spec gem-pack rates).
export const VIP_GEM_THRESHOLDS = [80, 1500, 3000, 6000, 12000, 20000, 33000, 55000, 88000, 140000];

// Perks per monetization §3.9 — labels match implemented effects.
export const VIP_PERKS = [
  { level: 1, minGems: 80, label: '+5 Gems/day login bonus', labelVi: '+5 Ngọc/ngày khi đăng nhập' },
  { level: 2, minGems: 1500, label: '+4% All Income', labelVi: '+4% Thu nhập' },
  { level: 3, minGems: 3000, label: '+10 Gems/day · Skip pack animation', labelVi: '+10 Ngọc/ngày · Bỏ qua hoạt ảnh mở gói' },
  { level: 4, minGems: 6000, label: '+8% All Income · Audit wait −5%', labelVi: '+8% Thu nhập · Chờ thanh tra −5%' },
  { level: 5, minGems: 12000, label: '+1 Pet slot (3 total)', labelVi: '+1 Ô thú cưng (tổng 3)' },
  { level: 6, minGems: 20000, label: '+12% All Income · Offline cap 16h', labelVi: '+12% Thu nhập · Offline tối đa 16h' },
  { level: 7, minGems: 33000, label: 'Audit wait −10% · Free Arena Revenge', labelVi: 'Chờ thanh tra −10% · Phục thù Arena miễn phí' },
  { level: 8, minGems: 55000, label: '+16% All Income · +20 Gems/day', labelVi: '+16% Thu nhập · +20 Ngọc/ngày' },
  { level: 9, minGems: 88000, label: 'Offline cap 24h', labelVi: 'Offline tối đa 24h' },
  { level: 10, minGems: 140000, label: '+20% All Income · "Office Tycoon" title', labelVi: '+20% Thu nhập · Danh hiệu "Ông Trùm Công Sở"' },
];

// Base gems a purchase contributes toward VIP progress (bonus/double gems excluded).
export function vipGemsForProduct(product: BillingProduct): number {
  return product.baseGems ?? product.gems ?? 0;
}

export function computeVipLevelFromGems(purchasedGemsTotal: number): number {
  let vip = 0;
  for (const p of VIP_PERKS) {
    if (purchasedGemsTotal >= p.minGems) vip = p.level;
  }
  return vip;
}

export function computeVipLevel(totalSpentUsd: number): number {
  // Legacy USD-based estimate, kept only for save migration seeding (100 base gems/$).
  return computeVipLevelFromGems(Math.round(totalSpentUsd * 100));
}

// Boosts (monetization §3.6): 2× income timers + offline doubler.
export const BOOSTS = [
  { id: 'boost_2h', label: '2× Income · 2h', labelVi: 'Thu nhập ×2 · 2h', gems: 30, durationSec: 2 * 3600, kind: 'income2x' as const },
  { id: 'boost_8h', label: '2× Income · 8h', labelVi: 'Thu nhập ×2 · 8h', gems: 80, durationSec: 8 * 3600, kind: 'income2x' as const },
  { id: 'boost_24h', label: '2× Income · 24h', labelVi: 'Thu nhập ×2 · 24h', gems: 150, durationSec: 24 * 3600, kind: 'income2x' as const },
  { id: 'boost_offline', label: 'Offline ×2 (next claim)', labelVi: 'Offline ×2 (lần nhận tới)', gems: 20, durationSec: 0, kind: 'offline2x' as const },
];

// Shard Shop (monetization §2.4): 5 shards per buy, max 3 buys/hero/week.
export const SHARD_SHOP_PRICES: Record<string, number> = { rare: 20, epic: 40, legendary: 100, heroic: 250 };
export const SHARD_SHOP_PER_BUY = 5;
export const SHARD_SHOP_WEEKLY_LIMIT = 3;

// Daily Deals rotation pools (monetization §4.3): slot 1 fixed, slots 2–3 rotate by day.
export const DAILY_DEAL_SLOT2 = [
  { id: 'deal_premium', kind: 'pack' as const, pack: 'premium' as const, gems: 210, label: 'Premium Pack −30%', labelVi: 'Gói Cao Cấp −30%' },
  { id: 'deal_country', kind: 'pack' as const, pack: 'country' as const, gems: 175, label: 'Country Pack −30%', labelVi: 'Gói Quốc Gia −30%' },
  { id: 'deal_event', kind: 'pack' as const, pack: 'event' as const, gems: 280, label: 'Event Pack −30%', labelVi: 'Gói Sự Kiện −30%' },
];
export const DAILY_DEAL_SLOT3 = [
  { id: 'deal_boost', kind: 'boost' as const, gems: 75, label: '2× Income 24h −50%', labelVi: 'Thu nhập ×2 24h −50%' },
  { id: 'deal_cash', kind: 'cash' as const, gems: 40, label: '30m Income Cash', labelVi: 'Tiền mặt 30 phút thu nhập' },
  { id: 'deal_shards', kind: 'shards' as const, gems: 32, label: '5 Shards −20%', labelVi: '5 Mảnh −20%' },
];

export interface WheelSlice {
  id: string;
  label: string;
  color: string;
  kind: 'income_2x' | 'speed_2x' | 'cash_burst' | 'gems' | 'key_metallic' | 'key_golden';
  value: number;
  weight: number;
}

export const WHEEL_SLICES: WheelSlice[] = [
  { id: 'w1', label: '2× PROFIT (5M)', color: '#FFB703', kind: 'income_2x', value: 300, weight: 15 },
  { id: 'w2', label: '+40 GEMS', color: '#E11D74', kind: 'gems', value: 40, weight: 20 },
  { id: 'w3', label: '2× SPEED (5M)', color: '#1CCAD8', kind: 'speed_2x', value: 300, weight: 15 },
  { id: 'w4', label: 'METALLIC KEY', color: '#9333EA', kind: 'key_metallic', value: 1, weight: 10 },
  { id: 'w5', label: '30M CASH BURST', color: '#34C759', kind: 'cash_burst', value: 1800, weight: 12 },
  { id: 'w6', label: '+85 GEMS', color: '#EC4899', kind: 'gems', value: 85, weight: 12 },
  { id: 'w7', label: 'GOLDEN KEY', color: '#D97706', kind: 'key_golden', value: 1, weight: 6 },
  { id: 'w8', label: '2× PROFIT (12M)', color: '#FF7A00', kind: 'income_2x', value: 720, weight: 10 },
];

export function rollWheelSlice(): WheelSlice {
  const total = WHEEL_SLICES.reduce((a, s) => a + s.weight, 0);
  let roll = Math.random() * total;
  for (const s of WHEEL_SLICES) {
    roll -= s.weight;
    if (roll <= 0) return s;
  }
  return WHEEL_SLICES[0];
}
