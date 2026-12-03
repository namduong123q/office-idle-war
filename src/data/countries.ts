import { CountryId, PetDef, PetId } from '../types/game';

export interface CountryDef {
  id: CountryId;
  order: number;
  name: string;
  nameVi: string;
  flag: string;
  incomeMultiplier: number;
  enemyMultiplier: number;
  costMultiplier: number;
  unlockCost: number;
  sceneryLabel: string;
  sceneryLabelVi: string;
  plateauTop: string;
  plateauSide: string;
  sceneryAccent: string;
  bossName: string;
  bossNameVi: string;
}

// Country order (Chu chốt 2/12): Global → USA → Russia → China → India →
// Japan → Vietnam → Korea → Brazil → South Africa. Every factor is ×1.5^n.
// Single source for the country factor: import countryFactor instead of
// recomputing Math.pow(1.5, ...) anywhere else.
export const countryFactor = (order: number) => Math.pow(1.5, order);
const CTF = countryFactor;

export const COUNTRIES: CountryDef[] = [
  {
    id: 'global', order: 0, name: 'Global HQ', nameVi: 'Trụ Sở Global', flag: '🌍',
    incomeMultiplier: CTF(0), enemyMultiplier: CTF(0), costMultiplier: CTF(0), unlockCost: 0,
    sceneryLabel: 'Emerald Pine Forest', sceneryLabelVi: 'Rừng Thông Xanh',
    plateauTop: '#78A85A', plateauSide: '#5A412D', sceneryAccent: '#467D3B',
    bossName: 'Chief Tax Inspector', bossNameVi: 'Tổng Thanh Tra Thuế',
  },
  {
    id: 'usa', order: 1, name: 'USA Branch', nameVi: 'Chi Nhánh Mỹ', flag: '🇺🇸',
    incomeMultiplier: CTF(1), enemyMultiplier: CTF(1), costMultiplier: CTF(1), unlockCost: 50000,
    sceneryLabel: 'Skyline Rooftop Terrace', sceneryLabelVi: 'Phố Thị Tòa Chọc Trời',
    plateauTop: '#7B8A96', plateauSide: '#4E5863', sceneryAccent: '#586776',
    bossName: 'IRS Megalodon', bossNameVi: 'Cá Mập Kiểm Toán',
  },
  {
    id: 'russia', order: 2, name: 'Russia Branch', nameVi: 'Chi Nhánh Nga', flag: '🇷🇺',
    incomeMultiplier: CTF(2), enemyMultiplier: CTF(2), costMultiplier: CTF(2), unlockCost: 75000,
    sceneryLabel: 'Snowy Onion Domes', sceneryLabelVi: 'Tuyết & Mái Vòm Hành',
    plateauTop: '#E9EEF2', plateauSide: '#5D6D7E', sceneryAccent: '#C0392B',
    bossName: 'Frost Tax Marshal', bossNameVi: 'Nguyên Soái Thuế Băng Giá',
  },
  {
    id: 'china', order: 3, name: 'China Branch', nameVi: 'Chi Nhánh Trung Quốc', flag: '🇨🇳',
    incomeMultiplier: CTF(3), enemyMultiplier: CTF(3), costMultiplier: CTF(3), unlockCost: 112500,
    sceneryLabel: 'Misty Karst Peaks', sceneryLabelVi: 'Núi Đá Sương Mù',
    plateauTop: '#7E9674', plateauSide: '#5E534D', sceneryAccent: '#486856',
    bossName: 'Imperial Ledger Lord', bossNameVi: 'Quan Sổ Sách Cổ',
  },
  {
    id: 'india', order: 4, name: 'India Branch', nameVi: 'Chi Nhánh Ấn Độ', flag: '🇮🇳',
    incomeMultiplier: CTF(4), enemyMultiplier: CTF(4), costMultiplier: CTF(4), unlockCost: 168750,
    sceneryLabel: 'Festival Lights & Lotus', sceneryLabelVi: 'Đèn Lễ Hội & Hoa Sen',
    plateauTop: '#E8B04B', plateauSide: '#7A4A21', sceneryAccent: '#D35400',
    bossName: 'Festival Tax Raja', bossNameVi: 'Vua Thuế Lễ Hội',
  },
  {
    id: 'japan', order: 5, name: 'Japan Branch', nameVi: 'Chi Nhánh Nhật Bản', flag: '🇯🇵',
    incomeMultiplier: CTF(5), enemyMultiplier: CTF(5), costMultiplier: CTF(5), unlockCost: 253125,
    sceneryLabel: 'Sakura Blossom Garden', sceneryLabelVi: 'Vườn Hoa Anh Đào',
    plateauTop: '#96B56A', plateauSide: '#6A5140', sceneryAccent: '#F39BB4',
    bossName: 'Shogun Taxmaster', bossNameVi: 'Tướng Quân Thuế',
  },
  {
    id: 'vietnam', order: 6, name: 'Vietnam Branch', nameVi: 'Chi Nhánh Việt Nam', flag: '🇻🇳',
    incomeMultiplier: CTF(6), enemyMultiplier: CTF(6), costMultiplier: CTF(6), unlockCost: 379688,
    sceneryLabel: 'Terraced Rice & Bamboo', sceneryLabelVi: 'Ruộng Lúa & Lũy Tre',
    plateauTop: '#88BC52', plateauSide: '#6D4C32', sceneryAccent: '#3D8C40',
    bossName: 'Bureaucracy Titan', bossNameVi: 'Trùm Thủ Tục',
  },
  {
    id: 'korea', order: 7, name: 'Korea Branch', nameVi: 'Chi Nhánh Hàn Quốc', flag: '🇰🇷',
    incomeMultiplier: CTF(7), enemyMultiplier: CTF(7), costMultiplier: CTF(7), unlockCost: 569531,
    sceneryLabel: 'Hanok Neon Plaza', sceneryLabelVi: 'Phố Đèn Neon Hiện Đại',
    plateauTop: '#6C7A96', plateauSide: '#40485C', sceneryAccent: '#39C2D7',
    bossName: 'Chaebol Auditor X', bossNameVi: 'Kiểm Toán Tài Phiệt',
  },
  {
    id: 'brazil', order: 8, name: 'Brazil Branch', nameVi: 'Chi Nhánh Brazil', flag: '🇧🇷',
    incomeMultiplier: CTF(8), enemyMultiplier: CTF(8), costMultiplier: CTF(8), unlockCost: 854297,
    sceneryLabel: 'Tropical Palm Canopy', sceneryLabelVi: 'Rừng Nhiệt Đới Xanh',
    plateauTop: '#69AD4C', plateauSide: '#5B4028', sceneryAccent: '#2C8A4B',
    bossName: 'Carnival Collector', bossNameVi: 'Trùm Thu Thuế Nhiệt Đới',
  },
  {
    id: 'southafrica', order: 9, name: 'South Africa Branch', nameVi: 'Chi Nhánh Nam Phi', flag: '🇿🇦',
    incomeMultiplier: CTF(9), enemyMultiplier: CTF(9), costMultiplier: CTF(9), unlockCost: 1281445,
    sceneryLabel: 'Savanna & Table Mountain', sceneryLabelVi: 'Thảo Nguyên & Núi Bàn',
    plateauTop: '#D9A441', plateauSide: '#6E4520', sceneryAccent: '#2E7D32',
    bossName: 'Savanna Tax Chief', bossNameVi: 'Tù Trưởng Thuế Thảo Nguyên',
  },
];

export const COUNTRY_BY_ID: Record<CountryId, CountryDef> = COUNTRIES.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<CountryId, CountryDef>
);

// Pets: Global set (Pepper Rare / Biscuit Epic / Pico Legendary / Atlas Heroic)
// + one signature pet per country (countries.md). Pets join battles as units
// and grant company-wide income/ATK bonuses while equipped (max 2, VIP5 → 3).
export const PETS: PetDef[] = [
  {
    id: 'pepper', name: 'Pepper', role: 'Helper Bot', rarity: 'rare', countryId: 'global',
    bonusDesc: '+5% Office $/s & +4% Hero ATK', bonusDescVi: '+5% $/s & +4% Sát thương',
    incomeBonusPct: 5, atkBonusPct: 4, color: '#9BA8B4',
    unlockLevel: 3, priceCash: 300, battleAtk: 10, battleHp: 90,
  },
  {
    id: 'biscuit', name: 'Biscuit', role: 'Office Cat', rarity: 'epic', countryId: 'global',
    bonusDesc: '+8% Office $/s & +6% Hero ATK', bonusDescVi: '+8% $/s & +6% Sát thương',
    incomeBonusPct: 8, atkBonusPct: 6, color: '#E69F4E',
    unlockLevel: 4, priceCash: 500, battleAtk: 14, battleHp: 120,
  },
  {
    id: 'pico', name: 'Pico', role: 'Desk Slime', rarity: 'legendary', countryId: 'global',
    bonusDesc: '+12% Office $/s & +10% Hero ATK', bonusDescVi: '+12% $/s & +10% Sát thương',
    incomeBonusPct: 12, atkBonusPct: 10, color: '#63D99B',
    unlockLevel: 7, priceCash: 1800, battleAtk: 22, battleHp: 170,
  },
  {
    id: 'atlas', name: 'Atlas', role: 'Vault Turtle', rarity: 'heroic', countryId: 'global',
    bonusDesc: '+18% Office $/s & +14% Hero ATK', bonusDescVi: '+18% $/s & +14% Sát thương',
    incomeBonusPct: 18, atkBonusPct: 14, color: '#5B8DEF',
    unlockLevel: 10, priceCash: 4000, battleAtk: 34, battleHp: 280,
  },
  {
    id: 'liberty', name: 'Liberty', role: 'Sky Eagle', rarity: 'epic', countryId: 'usa',
    bonusDesc: '+9% Office $/s & +7% Hero ATK', bonusDescVi: '+9% $/s & +7% Sát thương',
    incomeBonusPct: 9, atkBonusPct: 7, color: '#3B6EA5',
    unlockLevel: 4, priceCash: 500, battleAtk: 15, battleHp: 125,
  },
  {
    id: 'husky', name: 'Husky', role: 'Snow Companion', rarity: 'epic', countryId: 'russia',
    bonusDesc: '+10% Office $/s & +7% Hero ATK', bonusDescVi: '+10% $/s & +7% Sát thương',
    incomeBonusPct: 10, atkBonusPct: 7, color: '#7FB3D5',
    unlockLevel: 5, priceCash: 700, battleAtk: 16, battleHp: 140,
  },
  {
    id: 'bao', name: 'Bao', role: 'Panda Cub', rarity: 'legendary', countryId: 'china',
    bonusDesc: '+13% Office $/s & +9% Hero ATK', bonusDescVi: '+13% $/s & +9% Sát thương',
    incomeBonusPct: 13, atkBonusPct: 9, color: '#E8E8E8',
    unlockLevel: 7, priceCash: 1800, battleAtk: 21, battleHp: 190,
  },
  {
    id: 'peacock', name: 'Peacock', role: 'Festival Bird', rarity: 'legendary', countryId: 'india',
    bonusDesc: '+13% Office $/s & +11% Hero ATK', bonusDescVi: '+13% $/s & +11% Sát thương',
    incomeBonusPct: 13, atkBonusPct: 11, color: '#1ABC9C',
    unlockLevel: 7, priceCash: 1900, battleAtk: 23, battleHp: 165,
  },
  {
    id: 'mochi', name: 'Mochi', role: 'Lucky Cat', rarity: 'legendary', countryId: 'japan',
    bonusDesc: '+14% Office $/s & +9% Hero ATK', bonusDescVi: '+14% $/s & +9% Sát thương',
    incomeBonusPct: 14, atkBonusPct: 9, color: '#F5C542',
    unlockLevel: 7, priceCash: 1800, battleAtk: 20, battleHp: 160,
  },
  {
    id: 'vang', name: 'Vang', role: 'Golden Pup', rarity: 'epic', countryId: 'vietnam',
    bonusDesc: '+10% Office $/s & +8% Hero ATK', bonusDescVi: '+10% $/s & +8% Sát thương',
    incomeBonusPct: 10, atkBonusPct: 8, color: '#D9A441',
    unlockLevel: 5, priceCash: 650, battleAtk: 16, battleHp: 135,
  },
  {
    id: 'horang', name: 'Horang', role: 'Tiger Cub', rarity: 'legendary', countryId: 'korea',
    bonusDesc: '+14% Office $/s & +12% Hero ATK', bonusDescVi: '+14% $/s & +12% Sát thương',
    incomeBonusPct: 14, atkBonusPct: 12, color: '#E67E22',
    unlockLevel: 8, priceCash: 2200, battleAtk: 26, battleHp: 180,
  },
  {
    id: 'toco', name: 'Toco', role: 'Toucan', rarity: 'legendary', countryId: 'brazil',
    bonusDesc: '+15% Office $/s & +10% Hero ATK', bonusDescVi: '+15% $/s & +10% Sát thương',
    incomeBonusPct: 15, atkBonusPct: 10, color: '#F39C12',
    unlockLevel: 8, priceCash: 2200, battleAtk: 24, battleHp: 170,
  },
  {
    id: 'meerkat', name: 'Meerkat', role: 'Savanna Lookout', rarity: 'heroic', countryId: 'southafrica',
    bonusDesc: '+17% Office $/s & +13% Hero ATK', bonusDescVi: '+17% $/s & +13% Sát thương',
    incomeBonusPct: 17, atkBonusPct: 13, color: '#C98A5F',
    unlockLevel: 10, priceCash: 4000, battleAtk: 32, battleHp: 240,
  },
];

export const PET_BY_ID: Record<PetId, PetDef> = PETS.reduce(
  (acc, p) => {
    acc[p.id] = p;
    return acc;
  },
  {} as Record<PetId, PetDef>
);

export function countryCostMultiplier(countryId: CountryId): number {
  return COUNTRY_BY_ID[countryId]?.costMultiplier ?? 1;
}
