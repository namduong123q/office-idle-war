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

export const GEM_PACKS: BillingProduct[] = [
  { id: 'gems_80', title: 'Pouch of 80 Gems', desc: 'First-buy double gems!', priceUsd: 0.99, gems: 80, baseGems: 80, vipPoints: 10, kind: 'gems' },
  { id: 'gems_500', title: 'Satchel of 500 Gems', desc: '+50 Bonus Gems', priceUsd: 4.99, gems: 550, baseGems: 500, vipPoints: 50, kind: 'gems' },
  { id: 'gems_1200', title: 'Coffer of 1,200 Gems', desc: '+200 Bonus Gems', priceUsd: 9.99, gems: 1400, baseGems: 1200, vipPoints: 100, kind: 'gems' },
  { id: 'gems_2500', title: 'Treasury of 2,500 Gems', desc: '+500 Bonus Gems', priceUsd: 19.99, gems: 3000, baseGems: 2500, vipPoints: 200, kind: 'gems' },
  { id: 'gems_6500', title: 'Vault of 6,500 Gems', desc: '+1,500 Bonus Gems', priceUsd: 49.99, gems: 8000, baseGems: 6500, vipPoints: 500, kind: 'gems' },
  { id: 'gems_14000', title: 'Imperial 14,000 Gems', desc: '+4,000 Bonus Gems', priceUsd: 99.99, gems: 18000, baseGems: 14000, vipPoints: 1000, kind: 'gems' },
];

export const SPECIAL_OFFERS: BillingProduct[] = [
  {
    id: 'starter_pack',
    title: 'Starter Guard Pack',
    desc: '500 Gems + $2,500 Cash + 2 Metallic Keys',
    priceUsd: 0.99,
    gems: 500,
    baseGems: 500,
    vipPoints: 15,
    kind: 'starter',
  },
  {
    id: 'monthly_card',
    title: 'Executive Monthly Card',
    desc: '1,200 Gems + 75% / 24h Offline Vault + +10% All Income',
    priceUsd: 4.99,
    gems: 1200,
    baseGems: 1200,
    vipPoints: 60,
    kind: 'monthly',
  },
];

export const BATTLE_PASS_OFFERS: BillingProduct[] = [
  {
    id: 'bp_premium',
    title: 'Guild Battle Pass',
    desc: 'Unlocks all 20 Premium Reward Tiers + Super Chest Key',
    priceUsd: 9.99,
    vipPoints: 120,
    kind: 'pass_premium',
  },
  {
    id: 'bp_premium_plus',
    title: 'Battle Pass + 10 Tiers',
    desc: 'Unlocks Premium + Instant +500 Pass XP (Lv.+5)',
    priceUsd: 19.99,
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
  premiumLabel: string;
  premiumGems?: number;
  premiumKey?: AuditChestTier;
  premiumHeroId?: string;
  premiumShards?: { heroId: string; shards: number };
}

export const BATTLE_PASS_TIERS: BattlePassTier[] = Array.from({ length: 20 }, (_, i) => {
  const lv = i + 1;
  return {
    level: lv,
    pointsNeeded: lv * 100,
    freeLabel: lv % 5 === 0 ? '1 Metallic Key' : lv % 2 === 0 ? '60 Gems' : `$${lv * 400}`,
    freeKey: lv % 5 === 0 ? 'metallic' : undefined,
    freeGems: lv % 5 !== 0 && lv % 2 === 0 ? 60 : undefined,
    freeCash: lv % 5 !== 0 && lv % 2 !== 0 ? lv * 400 : undefined,
    premiumLabel:
      lv === 20
        ? '50 Shadow Executive Shards'
        : lv === 10
        ? '1 Super Chest Key'
        : lv % 3 === 0
        ? '1 Golden Key'
        : `${120 + lv * 15} Gems`,
    premiumShards: lv === 20 ? { heroId: 'aegis_director', shards: 50 } : undefined,
    premiumKey: lv === 10 ? 'super' : lv % 3 === 0 && lv !== 20 ? 'golden' : undefined,
    premiumGems: lv !== 20 && lv !== 10 && lv % 3 !== 0 ? 120 + lv * 15 : undefined,
  };
});

export const BATTLE_PASS_MISSIONS = [
{ id: 'm_collect', label: 'Collect Room Cash 8 Times', target: 8, points: 120 },
{ id: 'm_upgrade', label: 'Upgrade Rooms 25 Levels', target: 25, points: 160 },
{ id: 'm_audit', label: 'Repel 3 Tax Audits', target: 3, points: 180 },
{ id: 'm_stage', label: 'Win 3 Campaign / Arena Fights', target: 3, points: 200 },
{ id: 'm_wheel', label: 'Spin Motivation Wheel 3 Times', target: 3, points: 140 },
];

// VIP levels unlock by cumulative BASE purchased gems (nạp kim cương gốc):
// pack bonus gems and first-buy double gems are spendable but do NOT count toward VIP.
// Thresholds are calibrated to lifetime-spend benchmarks at the mid-pack rate of
// 120 base gems/$ (the $9.99 pack: 1,200 base gems): VIP1 ≈ $5, VIP5 ≈ $120,
// VIP9 ≈ $1,000 (whale), VIP10 ≈ $1,400 (whale). Bigger packs give a better
// gems/$ rate, so whale-path spend lands ~14% under the nominal figure.
export const VIP_GEM_THRESHOLDS = [500, 1800, 3600, 7200, 14400, 30000, 54000, 84000, 120000, 168000];

export const VIP_PERKS = [
  { level: 1, minGems: 500, label: '+5% Room Income · +1 Wheel Spin/day', labelVi: '+5% Tiền Phòng · +1 Lượt Quay/ngày' },
  { level: 2, minGems: 1800, label: '+10% Room Income · +10% Offline Rate', labelVi: '+10% Tiền Phòng · +10% Thu Nhập Ngoại Tuyến' },
  { level: 3, minGems: 3600, label: '+15% Room Income · +10% Staff ATK', labelVi: '+15% Tiền Phòng · +10% Sát Thương Nhân Viên' },
  { level: 4, minGems: 7200, label: '+22% Room Income · +1 Daily Chest Key', labelVi: '+22% Tiền Phòng · +1 Chìa Rương/ngày' },
  { level: 5, minGems: 14400, label: '+30% Room Income · +20% Audit Bounty', labelVi: '+30% Tiền Phòng · +20% Thưởng Kiểm Toán' },
  { level: 6, minGems: 30000, label: '+40% Room Income · -10% Upgrade Cost', labelVi: '+40% Tiền Phòng · -10% Giá Nâng Cấp' },
  { level: 7, minGems: 54000, label: '+55% Room Income · +15% Cycle Speed', labelVi: '+55% Tiền Phòng · +15% Tốc Độ Chu Kỳ' },
  { level: 8, minGems: 84000, label: '+75% Room Income · +25% Staff HP/ATK', labelVi: '+75% Tiền Phòng · +25% Máu/Sát Thương Nhân Viên' },
  { level: 9, minGems: 120000, label: '+100% Room Income · +30% Arena Loot', labelVi: '+100% Tiền Phòng · +30% Chiến Lợi Phẩm Arena' },
  { level: 10, minGems: 168000, label: '+150% Room Income · Executive Aura', labelVi: '+150% Tiền Phòng · Hào Quang Ông Trùm' },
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
  // Legacy USD-based estimate, kept only for save migration seeding (120 base gems/$).
  return computeVipLevelFromGems(Math.round(totalSpentUsd * 120));
}

export interface WheelSlice {
  id: string;
  label: string;
  color: string;
  kind: 'income_2x' | 'speed_2x' | 'cash_burst' | 'gems' | 'key_metallic' | 'key_golden';
  value: number;
}

export const WHEEL_SLICES: WheelSlice[] = [
  { id: 'w1', label: '2× PROFIT (5M)', color: '#FFB703', kind: 'income_2x', value: 300 },
  { id: 'w2', label: '+40 GEMS', color: '#E11D74', kind: 'gems', value: 40 },
  { id: 'w3', label: '2× SPEED (5M)', color: '#1CCAD8', kind: 'speed_2x', value: 300 },
  { id: 'w4', label: 'METALLIC KEY', color: '#9333EA', kind: 'key_metallic', value: 1 },
  { id: 'w5', label: '30M CASH BURST', color: '#34C759', kind: 'cash_burst', value: 1800 },
  { id: 'w6', label: '+85 GEMS', color: '#EC4899', kind: 'gems', value: 85 },
  { id: 'w7', label: 'GOLDEN KEY', color: '#D97706', kind: 'key_golden', value: 1 },
  { id: 'w8', label: '2× PROFIT (12M)', color: '#FF7A00', kind: 'income_2x', value: 720 },
];
