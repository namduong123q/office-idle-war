import { CountryId, PetDef, PetId } from '../types/game';

export interface CountryDef {
  id: CountryId;
  order: number;
  name: string;
  nameVi: string;
  flag: string;
  incomeMultiplier: number;
  enemyMultiplier: number;
  unlockCost: number;
  sceneryLabel: string;
  sceneryLabelVi: string;
  plateauTop: string;
  plateauSide: string;
  sceneryAccent: string;
  bossName: string;
  bossNameVi: string;
}

export const COUNTRIES: CountryDef[] = [
  {
    id: 'global',
    order: 0,
    name: 'Global HQ',
    nameVi: 'Trụ Sở Global',
    flag: '🌍',
    incomeMultiplier: 1.0,
    enemyMultiplier: 1.0,
    unlockCost: 0,
    sceneryLabel: 'Emerald Pine Forest',
    sceneryLabelVi: 'Rừng Thông Xanh',
    plateauTop: '#78A85A',
    plateauSide: '#5A412D',
    sceneryAccent: '#467D3B',
    bossName: 'Chief Tax Inspector',
    bossNameVi: 'Tổng Thanh Tra Thuế',
  },
  {
    id: 'vietnam',
    order: 1,
    name: 'Vietnam Branch',
    nameVi: 'Chi Nhánh Việt Nam',
    flag: '🇻🇳',
    incomeMultiplier: 1.35,
    enemyMultiplier: 1.4,
    unlockCost: 50000,
    sceneryLabel: 'Terraced Rice & Bamboo',
    sceneryLabelVi: 'Ruộng Lúa & Lũy Tre',
    plateauTop: '#88BC52',
    plateauSide: '#6D4C32',
    sceneryAccent: '#3D8C40',
    bossName: 'Bureaucracy Titan',
    bossNameVi: 'Trùm Thủ Tục',
  },
  {
    id: 'usa',
    order: 2,
    name: 'USA Branch',
    nameVi: 'Chi Nhánh Mỹ',
    flag: '🇺🇸',
    incomeMultiplier: 1.8,
    enemyMultiplier: 1.9,
    unlockCost: 90000,
    sceneryLabel: 'Skyline Rooftop Terrace',
    sceneryLabelVi: 'Phố Thị Tòa Chọc Trời',
    plateauTop: '#7B8A96',
    plateauSide: '#4E5863',
    sceneryAccent: '#586776',
    bossName: 'IRS Megalodon',
    bossNameVi: 'Cá Mập Kiểm Toán',
  },
  {
    id: 'japan',
    order: 3,
    name: 'Japan Branch',
    nameVi: 'Chi Nhánh Nhật Bản',
    flag: '🇯🇵',
    incomeMultiplier: 2.35,
    enemyMultiplier: 2.5,
    unlockCost: 125000,
    sceneryLabel: 'Sakura Blossom Garden',
    sceneryLabelVi: 'Vườn Hoa Anh Đào',
    plateauTop: '#96B56A',
    plateauSide: '#6A5140',
    sceneryAccent: '#F39BB4',
    bossName: 'Shogun Taxmaster',
    bossNameVi: 'Tướng Quân Thuế',
  },
  {
    id: 'china',
    order: 4,
    name: 'China Branch',
    nameVi: 'Chi Nhánh Trung Quốc',
    flag: '🇨🇳',
    incomeMultiplier: 3.1,
    enemyMultiplier: 3.3,
    unlockCost: 165000,
    sceneryLabel: 'Misty Karst Peaks',
    sceneryLabelVi: 'Núi Đá Sương Mù',
    plateauTop: '#7E9674',
    plateauSide: '#5E534D',
    sceneryAccent: '#486856',
    bossName: 'Imperial Ledger Lord',
    bossNameVi: 'Quan Sổ Sách Cổ',
  },
  {
    id: 'korea',
    order: 5,
    name: 'Korea Branch',
    nameVi: 'Chi Nhánh Hàn Quốc',
    flag: '🇰🇷',
    incomeMultiplier: 4.0,
    enemyMultiplier: 4.3,
    unlockCost: 215000,
    sceneryLabel: 'Hanok Neon Plaza',
    sceneryLabelVi: 'Phố Đèn Neon Hiện Đại',
    plateauTop: '#6C7A96',
    plateauSide: '#40485C',
    sceneryAccent: '#39C2D7',
    bossName: 'Chaebol Auditor X',
    bossNameVi: 'Kiểm Toán Tài Phiệt',
  },
  {
    id: 'brazil',
    order: 6,
    name: 'Brazil Branch',
    nameVi: 'Chi Nhánh Brazil',
    flag: '🇧🇷',
    incomeMultiplier: 5.2,
    enemyMultiplier: 5.5,
    unlockCost: 275000,
    sceneryLabel: 'Tropical Palm Canopy',
    sceneryLabelVi: 'Rừng Nhiệt Đới Xanh',
    plateauTop: '#69AD4C',
    plateauSide: '#5B4028',
    sceneryAccent: '#2C8A4B',
    bossName: 'Carnival Collector',
    bossNameVi: 'Trùm Thu Thuế Nhiệt Đới',
  },
];

export const COUNTRY_BY_ID: Record<CountryId, CountryDef> = COUNTRIES.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<CountryId, CountryDef>
);

export const PETS: PetDef[] = [
  {
    id: 'office_cat',
    name: 'Office Cat',
    role: 'Coin Collector',
    bonusDesc: 'Joins battles: collects coins to heal allies, revives once per wave',
    bonusDescVi: 'Vào trận nhặt xu hồi máu cho đồng đội, hồi sinh 1 lần mỗi đợt',
    incomeBonusPct: 6,
    atkBonusPct: 4,
    color: '#F5C542',
  },
  {
    id: 'biscuit',
    name: 'Biscuit',
    role: 'Office Pup',
    bonusDesc: '+8% Office $/s & cheerful morale',
    bonusDescVi: '+8% $/s văn phòng & tăng tinh thần',
    incomeBonusPct: 8,
    atkBonusPct: 5,
    color: '#E69F4E',
  },
  {
    id: 'pepper',
    name: 'Pepper',
    role: 'Helper Bot',
    bonusDesc: '+8% Office $/s & +10% Hero ATK',
    bonusDescVi: '+8% $/s & +10% Sát thương',
    incomeBonusPct: 8,
    atkBonusPct: 10,
    color: '#9BA8B4',
  },
  {
    id: 'pico',
    name: 'Pico',
    role: 'Desk Slime',
    bonusDesc: '+10% Office $/s & carries files',
    bonusDescVi: '+10% $/s & phụ bưng hồ sơ',
    incomeBonusPct: 10,
    atkBonusPct: 6,
    color: '#63D99B',
  },
];

export const PET_BY_ID: Record<PetId, PetDef> = PETS.reduce(
  (acc, p) => {
    acc[p.id] = p;
    return acc;
  },
  {} as Record<PetId, PetDef>
);
;const COUNTRY_BALANCE: Record<string,{order:number;incomeMultiplier:number;enemyMultiplier:number;costMultiplier:number}>={
  global: { order: 0, incomeMultiplier: 1, enemyMultiplier: 1, costMultiplier: 1 },
  usa: { order: 1, incomeMultiplier: 1.5, enemyMultiplier: 1.5, costMultiplier: 1.5 },
  russia: { order: 2, incomeMultiplier: 2.25, enemyMultiplier: 2.25, costMultiplier: 2.25 },
  china: { order: 3, incomeMultiplier: 3.375, enemyMultiplier: 3.375, costMultiplier: 3.375 },
  india: { order: 4, incomeMultiplier: 5.0625, enemyMultiplier: 5.0625, costMultiplier: 5.0625 },
    japan: { order: 5, incomeMultiplier: 7.59375, enemyMultiplier: 7.59375, costMultiplier: 7.59375 },
    vietnam: { order: 6, incomeMultiplier: 11.390625, enemyMultiplier: 11.390625, costMultiplier: 11.390625 },
    korea: { order: 7, incomeMultiplier: 17.0859375, enemyMultiplier: 17.0859375, costMultiplier: 17.0859375 },
    brazil: { order: 8, incomeMultiplier: 25.62890625, enemyMultiplier: 25.62890625, costMultiplier: 25.62890625 },
      southafrica: { order: 9, incomeMultiplier: 38.443359375, enemyMultiplier: 38.443359375, costMultiplier: 38.443359375 },
      };COUNTRIES.push({id:'russia' as CountryId,order:2,name:'Russia Branch',nameVi:'Chi Nhánh Nga',flag:'🇷🇺',incomeMultiplier:18,enemyMultiplier:20,unlockCost:1600000,sceneryLabel:'Snowy Onion Domes',sceneryLabelVi:'Tuyết & Mái Vòm Hành',plateauTop:'#E9EEF2',plateauSide:'#5D6D7E',sceneryAccent:'#C0392B',bossName:'Frost Tax Marshal',bossNameVi:'Nguyên Soái Thuế Băng Giá'} as CountryDef,{id:'india' as CountryId,order:4,name:'India Branch',nameVi:'Chi Nhánh Ấn Độ',flag:'🇮🇳',incomeMultiplier:310,enemyMultiplier:410,unlockCost:68000000,sceneryLabel:'Festival Lights & Lotus',sceneryLabelVi:'Đèn Lễ Hội & Hoa Sen',plateauTop:'#E8B04B',plateauSide:'#7A4A21',sceneryAccent:'#D35400',bossName:'Festival Tax Raja',bossNameVi:'Vua Thuế Lễ Hội'} as CountryDef,{id:'southafrica' as CountryId,order:9,name:'South Africa Branch',nameVi:'Chi Nhánh Nam Phi',flag:'🇿🇦',incomeMultiplier:410000,enemyMultiplier:757000,unlockCost:800000000000,sceneryLabel:'Savanna & Table Mountain',sceneryLabelVi:'Thảo Nguyên & Núi Bàn',plateauTop:'#D9A441',plateauSide:'#6E4520',sceneryAccent:'#2E7D32',bossName:'Savanna Tax Chief',bossNameVi:'Tù Trưởng Thuế Thảo Nguyên'} as CountryDef);COUNTRIES.forEach((c)=>{const b=COUNTRY_BALANCE[c.id];if(b){c.order=b.order;c.incomeMultiplier=b.incomeMultiplier;c.enemyMultiplier=b.enemyMultiplier;c.unlockCost=b.order===0?0:40000*b.costMultiplier;(c as any).costMultiplier=b.costMultiplier;}COUNTRY_BY_ID[c.id]=c;});COUNTRIES.sort((a,b)=>a.order-b.order);PETS.push({id:'husky' as PetId,name:'Husky',role:'Snow Companion',bonusDesc:'+12% Office $/s & +8% Hero ATK',bonusDescVi:'+12% $/s & +8% Sát thương',incomeBonusPct:12,atkBonusPct:8,color:'#7FB3D5'},{id:'peacock' as PetId,name:'Peacock',role:'Festival Bird',bonusDesc:'+12% Office $/s & +10% Hero ATK',bonusDescVi:'+12% $/s & +10% Sát thương',incomeBonusPct:12,atkBonusPct:10,color:'#1ABC9C'},{id:'meerkat' as PetId,name:'Meerkat',role:'Savanna Lookout',bonusDesc:'+14% Office $/s & +8% Hero ATK',bonusDescVi:'+14% $/s & +8% Sát thương',incomeBonusPct:14,atkBonusPct:8,color:'#D9A441'});PETS.forEach((p)=>{PET_BY_ID[p.id]=p;});export function countryCostMultiplier(countryId: CountryId): number { return (COUNTRY_BY_ID[countryId] as any)?.costMultiplier ?? 1; } export function countryFocus(countryId: CountryId): {income:number;atk:number;def:number} { return countryId==='global'?{income:1,atk:1,def:1}:{income:1.1,atk:1.1,def:1.05}; }