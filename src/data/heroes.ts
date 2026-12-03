import {
  CountryId,
  DeskStyle,
  EquipmentItem,
  HeroAppearance,
  HeroDef,
  HeroRole,
  Rarity,
  RoomId,
  RoomRole,
} from '../types/game';
import { ROLE_SKILL, SHEET_STAFF } from './combatStats';
import { describePassive, describeSkill } from './descriptions';

interface RawHeroSpec {
  nameVi?: string;
  id: string;
  name: string;
  realName: string;
  country: CountryId;
  role: HeroRole;
  roomRole: RoomRole;
  rarity: Rarity;
  specialtyRoom: RoomId;
  specialtyDesk: DeskStyle;
  unlockLevel: number;
  baseCost: number;
  skillName: string;
  skillNameVi: string;
  econPassive?: string;
  econPassiveVi?: string;
  combatPassive?: string;
  combatPassiveVi?: string;
  appearance: Partial<HeroAppearance>;
}

const ROLE_BASE: Record<
  HeroRole,
  {
    hp: number;
    atk: number;
    range: number;
    aspd: number;
    moveSpeed: number;
    crit: number;
    income: number;
    item: HeroAppearance['deskItem'];
  }
> = {
  brawler: { hp: 165, atk: 24, range: 1.35, aspd: 1.15, moveSpeed: 1.4, crit: 0.14, income: 6, item: 'gauntlet' },
  marksman: { hp: 105, atk: 27, range: 3.8, aspd: 1.25, moveSpeed: 1.15, crit: 0.2, income: 7, item: 'printer' },
  mage: { hp: 112, atk: 30, range: 3.1, aspd: 0.92, moveSpeed: 1.05, crit: 0.12, income: 8, item: 'inkwell' },
  support: { hp: 135, atk: 16, range: 3.2, aspd: 1.0, moveSpeed: 1.15, crit: 0.08, income: 9, item: 'tea' },
  tank: { hp: 280, atk: 17, range: 1.25, aspd: 0.9, moveSpeed: 0.95, crit: 0.08, income: 5, item: 'shield' },
  assassin: { hp: 120, atk: 35, range: 1.45, aspd: 1.45, moveSpeed: 1.85, crit: 0.28, income: 7, item: 'blade' },
};

const SKILL_DESCRIPTIONS: Record<
  HeroRole,
  { en: string; vi: string; econ: string; econVi: string; combat: string; combatVi: string }
> = {
  brawler: {
    en: 'Unleashes a shockwave punch dealing 220% ATK & knocking enemies back.',
    vi: 'Tung cú đấm xung kích gây 220% sát thương và đẩy lùi địch.',
    econ: '+10% → 16% → 24% room $/s',
    econVi: '+10% → 16% → 24% $/s phòng',
    combat: '+10% → 16% → 25% close-range ATK',
    combatVi: '+10% → 16% → 25% sát thương cận chiến',
  },
  marksman: {
    en: 'Fires a rapid 3-file barrage hitting multiple auditors at 140% ATK.',
    vi: 'Bắn liên hoàn 3 tập hồ sơ trúng nhiều địch (140% ATK).',
    econ: '+8% → 14% → 22% bounty gold',
    econVi: '+8% → 14% → 22% vàng hạ địch',
    combat: '+6% → 10% → 16% Crit chance',
    combatVi: '+6% → 10% → 16% tỉ lệ chí mạng',
  },
  mage: {
    en: 'Drops a swirling ledger vortex dealing 190% AOE damage in 2.2 tiles.',
    vi: 'Thả xoáy sổ sách gây 190% sát thương diện rộng 2.2 ô.',
    econ: '+14% → 22% → 32% room cycle yield',
    econVi: '+14% → 22% → 32% sản lượng chu kỳ phòng',
    combat: '+12% → 20% → 30% skill splash',
    combatVi: '+12% → 20% → 30% sát thương chiêu',
  },
  support: {
    en: 'Brews energizing espresso, healing allies 24% HP & slowing enemies 35%.',
    vi: 'Pha cà phê hồi 24% máu đồng đội & làm chậm địch 35%.',
    econ: '+12% → 18% → 28% room cycle speed',
    econVi: '+12% → 18% → 28% tốc độ chu kỳ phòng',
    combat: '+10% → 16% → 24% ally attack speed aura',
    combatVi: '+10% → 16% → 24% tốc độ đánh đồng đội',
  },
  tank: {
    en: 'Raises an Audit Barrier gaining 40% shield and taunting nearby threats.',
    vi: 'Bật khiên hồ sơ tăng 40% giáp và hút đòn địch gần.',
    econ: '-5% → 8% → 12% room upgrade cost',
    econVi: '-5% → 8% → 12% chi phí nâng phòng',
    combat: '+10% → 16% → 25% damage reduction',
    combatVi: '+10% → 16% → 25% giảm sát thương nhận',
  },
  assassin: {
    en: 'Blinks behind the weakest auditor for a guaranteed 260% Crit strike.',
    vi: 'Lướt ra sau địch yếu máu nhất tung đòn chí mạng 260%.',
    econ: '+10% → 18% → 28% boss/elite gold',
    econVi: '+10% → 18% → 28% vàng trùm/tinh anh',
    combat: '+12% → 20% → 32% Crit damage',
    combatVi: '+12% → 20% → 32% sát thương chí mạng',
  },
};

const HAIR_PALETTES = [
  '#2E7DF6',
  '#F472B6',
  '#F97316',
  '#9333EA',
  '#7C4D33',
  '#FACC15',
  '#1E293B',
  '#E11D48',
  '#14B8A6',
];
const SHIRT_PALETTES = [
  '#F5C542',
  '#269E99',
  '#8B5CF6',
  '#3B82F6',
  '#76D18B',
  '#9CA3AF',
  '#EC4899',
  '#EA580C',
  '#0EA5E9',
];
const SKIN_PALETTES = ['#F9D2B4', '#F3C09A', '#E6A87C', '#FADAC3', '#C98A5F'];

const RAW_HEROES: RawHeroSpec[] = [
  // === GLOBAL (18 Staff: exact starter & progression lineup) ===
  {
    id: 'iron_gate',
    name: 'Iron Gate',
    realName: 'Victor Cole',
    country: 'global',
    role: 'tank',
    roomRole: 'fighter',
    rarity: 'rare',
    specialtyRoom: 'security',
    specialtyDesk: 'walnut',
    unlockLevel: 1,
    baseCost: 50,
    skillName: 'Steel Bastion',
    skillNameVi: 'Thành Thép',
    nameVi: 'Cổng Thép',
    econPassive: '+20% → 32% → 48% audit bounty gold',
    econPassiveVi: '+20% → 32% → 48% vàng thưởng đợt',
    combatPassive: '-10% → 16% → 25% damage taken',
    combatPassiveVi: 'Giảm 10% → 16% → 25% sát thương nhận',
    appearance: { hair: '#FACC15', hairStyle: 'short', shirt: '#1E3A8A', chair: '#E5809A', glasses: true, hat: 'cap', deskItem: 'shield' },
  },
  {
    id: 'magma_fist',
    name: 'Magma Fist',
    realName: 'Kevin Vance',
    country: 'global',
    role: 'brawler',
    roomRole: 'fighter',
    rarity: 'rare',
    specialtyRoom: 'sales',
    specialtyDesk: 'oak',
    unlockLevel: 1,
    baseCost: 110,
    skillName: 'Overtime Smash',
    skillNameVi: 'Cú Đấm Tăng Ca',
    econPassive: '+15% → 25% → 40% room $/s',
    econPassiveVi: '+15% → 25% → 40% $/s phòng',
    combatPassive: '+10% → 15% → 25% attack speed',
    combatPassiveVi: '+10% → 15% → 25% tốc độ đánh',
    appearance: { hair: '#2E7DF6', hairStyle: 'spiky', shirt: '#F5C542', chair: '#E5809A', glasses: true, deskItem: 'gauntlet' },
  },
  {
    id: 'inkjet_lady',
    name: 'Inkjet Lady',
    realName: 'Mia Chen',
    country: 'global',
    role: 'marksman',
    roomRole: 'producer',
    rarity: 'rare',
    specialtyRoom: 'admin',
    specialtyDesk: 'white',
    unlockLevel: 2,
    baseCost: 140,
    skillName: 'Paper Jam Volley',
    skillNameVi: 'Loạt Tài Liệu',
    econPassive: '+12% → 20% → 32% room $/s',
    econPassiveVi: '+12% → 20% → 32% $/s phòng',
    combatPassive: '15% → 22% → 30% chance for bonus shot',
    combatPassiveVi: '15% → 22% → 30% ném thêm 1 tài liệu',
    appearance: { hair: '#F472B6', hairStyle: 'ponytail', shirt: '#269E99', chair: '#E5809A', deskItem: 'cactus' },
  },
  {
    id: 'warm_heart',
    name: 'Warm Heart',
    realName: 'Tina Rivera',
    country: 'global',
    role: 'support',
    roomRole: 'sacrifice',
    rarity: 'rare',
    specialtyRoom: 'reception',
    specialtyDesk: 'beech',
    unlockLevel: 2,
    baseCost: 220,
    skillName: 'Welcome Aura',
    skillNameVi: 'Hào Quang Chào Đón',
    nameVi: 'Ấm Lòng',
    econPassive: '+10% → 16% → 25% room payout; Sacrifice pays 4× cycle cash',
    econPassiveVi: '+10% → 16% → 25% thu nhập; Hy sinh thưởng x4 chu kỳ',
    combatPassive: 'Heals nearby staff +2.5 → 4 HP/sec',
    combatPassiveVi: 'Hồi máu đồng đội gần 2.5 → 4 HP/giây',
    appearance: { hair: '#1E293B', hairStyle: 'bob', shirt: '#F59E0B', chair: '#E5809A', deskItem: 'tea' },
  },
  {
    id: 'iron_stapler',
    name: 'Iron Stapler',
    realName: 'Marcus Reed',
    country: 'global',
    role: 'brawler',
    roomRole: 'fighter',
    rarity: 'epic',
    specialtyRoom: 'it',
    specialtyDesk: 'beech',
    unlockLevel: 4,
    baseCost: 480,
    skillName: 'Heavy Clamp',
    skillNameVi: 'Dập Ghim Khổng Lồ',
    appearance: { hair: '#9333EA', hairStyle: 'spiky', shirt: '#EA580C', chair: '#60A5FA', deskItem: 'gauntlet' },
  },
  {
    id: 'ledger_witch',
    name: 'Ledger Witch',
    realName: 'Hannah Voss',
    country: 'global',
    role: 'marksman',
    roomRole: 'producer',
    rarity: 'legendary',
    specialtyRoom: 'accounting',
    specialtyDesk: 'oak',
    unlockLevel: 4,
    baseCost: 680,
    skillName: 'Golden Ledger',
    skillNameVi: 'Sổ Vàng',
    nameVi: 'Bà Chúa Sổ Sách',
    econPassive: '-5% → 9% → 14% room upgrade cost',
    econPassiveVi: 'Giảm 5% → 9% → 14% giá nâng phòng',
    combatPassive: '+20% → 35% → 60% spell splash by treasury',
    combatPassiveVi: 'Chiêu tăng 20% → 35% → 60% theo ngân quỹ',
    appearance: { hair: '#7C4D33', hairStyle: 'curly', shirt: '#9E4B5B', chair: '#E5809A', deskItem: 'inkwell' },
  },
  {
    id: 'silent_blade',
    name: 'Silent Blade',
    realName: 'Nathan Sato',
    country: 'global',
    role: 'assassin',
    roomRole: 'fighter',
    rarity: 'epic',
    specialtyRoom: 'accounting',
    specialtyDesk: 'white',
    unlockLevel: 5,
    baseCost: 920,
    skillName: 'Paper Cutter Dash',
    skillNameVi: 'Lướt Chém Yếu Điểm',
    appearance: { hair: '#1E293B', hairStyle: 'bob', shirt: '#76D18B', chair: '#E5809A', deskItem: 'blade' },
  },
  {
    id: 'timber_wall',
    name: 'Timber Wall',
    realName: 'Brian Okafor',
    country: 'global',
    role: 'tank',
    roomRole: 'sacrifice',
    rarity: 'epic',
    specialtyRoom: 'admin',
    specialtyDesk: 'walnut',
    unlockLevel: 5,
    baseCost: 1100,
    skillName: 'Barrier Slam',
    skillNameVi: 'Đập Ván Chấn Động',
    appearance: { hair: '#475569', hairStyle: 'short', shirt: '#EA580C', chair: '#60A5FA', deskItem: 'shield' },
  },
  {
    id: 'color_rain',
    name: 'Color Rain',
    realName: 'Lily Cruz',
    country: 'global',
    role: 'marksman',
    roomRole: 'producer',
    rarity: 'epic',
    specialtyRoom: 'marketing',
    specialtyDesk: 'walnut',
    unlockLevel: 6,
    baseCost: 1500,
    skillName: 'Crayon Barrage',
    skillNameVi: 'Mưa Bút Màu',
    appearance: { hair: '#FACC15', hairStyle: 'ponytail', shirt: '#EC4899', chair: '#60A5FA', headphones: true, deskItem: 'printer' },
  },
  {
    id: 'tea_lady',
    name: 'Tea Lady',
    realName: 'Daisy Brooks',
    country: 'global',
    role: 'support',
    roomRole: 'producer',
    rarity: 'epic',
    specialtyRoom: 'hr',
    specialtyDesk: 'oak',
    unlockLevel: 7,
    baseCost: 2200,
    skillName: 'Calming Brew',
    skillNameVi: 'Trà An Thần',
    appearance: { hair: '#7C4D33', hairStyle: 'curly', shirt: '#FEF08A', chair: '#60A5FA', deskItem: 'tea' },
  },
  {
    id: 'pixel_oracle',
    name: 'Pixel Oracle',
    realName: 'Sophia Kim',
    country: 'global',
    role: 'mage',
    roomRole: 'producer',
    rarity: 'epic',
    specialtyRoom: 'it',
    specialtyDesk: 'white',
    unlockLevel: 8,
    baseCost: 3200,
    skillName: 'Spreadsheet Nova',
    skillNameVi: 'Bão Bảng Tính',
    appearance: { hair: '#A855F7', hairStyle: 'bun', shirt: '#0EA5E9', chair: '#60A5FA', deskItem: 'inkwell' },
  },
  {
    id: 'neon_scissors',
    name: 'Neon Scissors',
    realName: 'Gabriel Mercer',
    country: 'global',
    role: 'assassin',
    roomRole: 'sacrifice',
    rarity: 'legendary',
    specialtyRoom: 'it',
    specialtyDesk: 'beech',
    unlockLevel: 9,
    baseCost: 4500,
    skillName: 'Twin Shear Spin',
    skillNameVi: 'Song Kéo Xoáy',
    appearance: { hair: '#2E7DF6', hairStyle: 'hood', shirt: '#0F172A', chair: '#F59E0B', headphones: true, deskItem: 'blade' },
  },
  {
    id: 'cold_ruler',
    name: 'Cold Ruler',
    realName: 'Dylan Pendelton',
    country: 'global',
    role: 'brawler',
    roomRole: 'fighter',
    rarity: 'legendary',
    specialtyRoom: 'meeting',
    specialtyDesk: 'walnut',
    unlockLevel: 9,
    baseCost: 6500,
    skillName: 'Triple Yardstick',
    skillNameVi: 'Tam Kiếm Thước',
    appearance: { hair: '#7C4D33', hairStyle: 'ponytail', shirt: '#1E293B', chair: '#F59E0B', glasses: true, deskItem: 'gauntlet' },
  },
  {
    id: 'steel_umbrella',
    name: 'Steel Umbrella',
    realName: 'Daniel Grant',
    country: 'global',
    role: 'tank',
    roomRole: 'fighter',
    rarity: 'legendary',
    specialtyRoom: 'vice_director',
    specialtyDesk: 'walnut',
    unlockLevel: 10,
    baseCost: 9000,
    skillName: 'Iron Canopy',
    skillNameVi: 'Ô Thép Che Trời',
    appearance: { hair: '#E2E8F0', hairStyle: 'short', shirt: '#78350F', chair: '#F59E0B', deskItem: 'shield' },
  },
  {
    id: 'violet_shot',
    name: 'Violet Shot',
    realName: 'Kylie Sterling',
    country: 'global',
    role: 'marksman',
    roomRole: 'fighter',
    rarity: 'legendary',
    specialtyRoom: 'marketing',
    specialtyDesk: 'white',
    unlockLevel: 11,
    baseCost: 12000,
    skillName: 'Piercing Staple',
    skillNameVi: 'Phát Bắn Xuyên Tường',
    appearance: { hair: '#9333EA', hairStyle: 'ponytail', shirt: '#1E293B', chair: '#F59E0B', glasses: true, deskItem: 'printer' },
  },
  {
    id: 'bright_mentor',
    name: 'Bright Mentor',
    realName: 'Anna Bell',
    country: 'global',
    role: 'support',
    roomRole: 'producer',
    rarity: 'legendary',
    specialtyRoom: 'hr',
    specialtyDesk: 'beech',
    unlockLevel: 12,
    baseCost: 16000,
    skillName: 'Masterclass Buff',
    skillNameVi: 'Bài Giảng Truyền Cảm Hứng',
    appearance: { hair: '#F8FAFC', hairStyle: 'bun', shirt: '#E2E8F0', chair: '#F59E0B', deskItem: 'tea' },
  },
  {
    id: 'coffee_storm',
    name: 'Coffee Storm',
    realName: 'Jasmine Park',
    country: 'global',
    role: 'mage',
    roomRole: 'producer',
    rarity: 'heroic',
    specialtyRoom: 'sales',
    specialtyDesk: 'beech',
    unlockLevel: 13,
    baseCost: 22000,
    skillName: 'Roast Tempest',
    skillNameVi: 'Bão Cà Phê',
    appearance: { hair: '#F97316', hairStyle: 'short', shirt: '#8B5CF6', chair: '#EF4444', headphones: true, deskItem: 'donut' },
  },
  {
    id: 'aegis_director',
    name: 'Shadow Executive',
    nameVi: 'Tay Phải Bóng Tối',
    realName: 'Noah Sterling',
    country: 'global',
    role: 'assassin',
    roomRole: 'fighter',
    rarity: 'heroic',
    specialtyRoom: 'director',
    specialtyDesk: 'walnut',
    unlockLevel: 14,
    baseCost: 30000,
    skillName: 'Silent Order',
    skillNameVi: 'Lệnh Ngầm',
    appearance: { hair: '#111827', hairStyle: 'short', shirt: '#1F2937', chair: '#111827', deskItem: 'blade' },
  },
  // === CHAPTER 1 SHEET CAST (owner skill sheet) ===
  { id: 'gate_keeper', name: 'Gate Keeper', nameVi: 'Ông Bảo Vệ', realName: 'Old Bram', country: 'global', role: 'support', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'gate', specialtyDesk: 'walnut', unlockLevel: 1, baseCost: 40, skillName: 'Gate Rally', skillNameVi: 'Tiếp Sức Cổng', appearance: { hair: '#9CA3AF', hairStyle: 'short', shirt: '#334155', hat: 'cap', deskItem: 'shield' } },
  { id: 'team_spirit', name: 'Team Spirit', nameVi: 'Lửa Đội', realName: 'Poppy Lane', country: 'global', role: 'marksman', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'hr', specialtyDesk: 'white', unlockLevel: 2, baseCost: 160, skillName: 'Morale Boost', skillNameVi: 'Lên Tinh Thần', appearance: { hair: '#F97316', hairStyle: 'ponytail', shirt: '#FACC15', deskItem: 'donut' } },
  { id: 'telesales', name: 'Telesales', nameVi: 'Nhân Viên Gọi Điện', realName: 'Rita Call', country: 'global', role: 'assassin', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'sales', specialtyDesk: 'oak', unlockLevel: 2, baseCost: 180, skillName: 'Closing Call', skillNameVi: 'Cuộc Gọi Chốt', appearance: { hair: '#7C4D33', hairStyle: 'bob', shirt: '#0EA5E9', headphones: true, deskItem: 'printer' } },
  { id: 'stamp_master', name: 'Stamp Master', nameVi: 'Thần Dấu', realName: 'Hugo Stamp', country: 'global', role: 'brawler', roomRole: 'fighter', rarity: 'epic', specialtyRoom: 'admin', specialtyDesk: 'beech', unlockLevel: 4, baseCost: 950, skillName: 'Paper Storm', skillNameVi: 'Bão Giấy', appearance: { hair: '#9333EA', hairStyle: 'curly', shirt: '#6D28D9', deskItem: 'inkwell' } },
  { id: 'deal_closer', name: 'Deal Closer', nameVi: 'Thánh Chốt Đơn', realName: 'Max Deal', country: 'global', role: 'assassin', roomRole: 'fighter', rarity: 'epic', specialtyRoom: 'sales', specialtyDesk: 'oak', unlockLevel: 5, baseCost: 1400, skillName: 'Charm Deal', skillNameVi: 'Bắt Tay Vàng', appearance: { hair: '#1E293B', hairStyle: 'short', shirt: '#B45309', deskItem: 'blade' } },
  { id: 'code_wizard', name: 'Code Wizard', nameVi: 'Phù Thủy Code', realName: 'Ada Byte', country: 'global', role: 'mage', roomRole: 'producer', rarity: 'epic', specialtyRoom: 'it', specialtyDesk: 'white', unlockLevel: 5, baseCost: 1500, skillName: 'Firewall', skillNameVi: 'Tường Lửa', appearance: { hair: '#14B8A6', hairStyle: 'spiky', shirt: '#0F766E', glasses: true, deskItem: 'inkwell' } },
  { id: 'strategist', name: 'Strategist', nameVi: 'Quân Sư', realName: 'Ivy Chess', country: 'global', role: 'mage', roomRole: 'producer', rarity: 'epic', specialtyRoom: 'meeting', specialtyDesk: 'walnut', unlockLevel: 6, baseCost: 1800, skillName: 'Master Plan', skillNameVi: 'Kế Hoạch Tổng', appearance: { hair: '#E2E8F0', hairStyle: 'bun', shirt: '#854D0E', glasses: true, deskItem: 'inkwell' } },
  { id: 'viral_queen', name: 'Viral Queen', nameVi: 'Nữ Hoàng Viral', realName: 'Vera Viral', country: 'global', role: 'assassin', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'marketing', specialtyDesk: 'beech', unlockLevel: 9, baseCost: 6800, skillName: 'Viral Wave', skillNameVi: 'Sóng Viral', appearance: { hair: '#EC4899', hairStyle: 'ponytail', shirt: '#DB2777', hat: 'crown', deskItem: 'blade' } },
  { id: 'chief_guard', name: 'Chief Guard', nameVi: 'Trưởng Vệ Sĩ', realName: 'Marcus Vale', country: 'global', role: 'brawler', roomRole: 'fighter', rarity: 'heroic', specialtyRoom: 'vice_director', specialtyDesk: 'walnut', unlockLevel: 12, baseCost: 24000, skillName: 'Total Counter', skillNameVi: 'Phản Công Tổng Lực', appearance: { hair: '#FACC15', hairStyle: 'short', shirt: '#7F1D1D', hat: 'cap', deskItem: 'gauntlet' } },

  // === VIETNAM (8 Staff) ===
  { id: 'pho_striker', name: 'Pho Striker', realName: 'Minh Nguyen', country: 'vietnam', role: 'brawler', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'sales', specialtyDesk: 'oak', unlockLevel: 3, baseCost: 350, skillName: 'Bamboo Combo', skillNameVi: 'Liên Hoàn Tre', appearance: { hair: '#1E293B', shirt: '#E11D48' } },
  { id: 'lotus_scribe', name: 'Lotus Scribe', realName: 'Linh Tran', country: 'vietnam', role: 'mage', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'accounting', specialtyDesk: 'beech', unlockLevel: 4, baseCost: 480, skillName: 'Lotus Ink', skillNameVi: 'Mực Sen Nở', appearance: { hair: '#1E293B', hairStyle: 'ponytail', shirt: '#F472B6' } },
  { id: 'bamboo_guard', name: 'Bamboo Guard', realName: 'Hung Le', country: 'vietnam', role: 'tank', roomRole: 'fighter', rarity: 'epic', specialtyRoom: 'security', specialtyDesk: 'walnut', unlockLevel: 5, baseCost: 950, skillName: 'Green Bastion', skillNameVi: 'Lũy Tre Thép', appearance: { hair: '#1E293B', shirt: '#16A34A' } },
  { id: 'iced_coffee', name: 'Iced Coffee', realName: 'Thao Pham', country: 'vietnam', role: 'support', roomRole: 'sacrifice', rarity: 'epic', specialtyRoom: 'reception', specialtyDesk: 'white', unlockLevel: 6, baseCost: 1200, skillName: 'Saigon Milk Brew', skillNameVi: 'Cà Phê Sữa Đá', appearance: { hair: '#7C4D33', hairStyle: 'bob', shirt: '#D97706' } },
  { id: 'dragon_courier', name: 'Dragon Courier', realName: 'Khoa Vu', country: 'vietnam', role: 'marksman', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'admin', specialtyDesk: 'oak', unlockLevel: 3, baseCost: 420, skillName: 'Express Toss', skillNameVi: 'Giao Hàng Siêu Tốc', appearance: { hair: '#1E293B', shirt: '#0EA5E9', hat: 'cap' } },
  { id: 'silk_dagger', name: 'Silk Dagger', realName: 'Vy Hoang', country: 'vietnam', role: 'assassin', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'vice_director', specialtyDesk: 'white', unlockLevel: 9, baseCost: 5400, skillName: 'Silk Whisper', skillNameVi: 'Lụa Mềm Sắc Bén', appearance: { hair: '#1E293B', hairStyle: 'bun', shirt: '#9333EA' } },
  { id: 'golden_buffalo', name: 'Golden Buffalo', realName: 'An Do', country: 'vietnam', role: 'brawler', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'meeting', specialtyDesk: 'beech', unlockLevel: 10, baseCost: 7200, skillName: 'Harvest Charge', skillNameVi: 'Húc Mùa Vàng', appearance: { hair: '#92400E', shirt: '#F59E0B' } },
  { id: 'jade_phoenix', name: 'Jade Phoenix', realName: 'Mai Truong', country: 'vietnam', role: 'mage', roomRole: 'producer', rarity: 'heroic', specialtyRoom: 'director', specialtyDesk: 'walnut', unlockLevel: 13, baseCost: 24000, skillName: 'Imperial Lantern', skillNameVi: 'Đèn Lồng Rực Sáng', appearance: { hair: '#FACC15', hairStyle: 'bun', shirt: '#DC2626', hat: 'crown' } },

  // === USA (8 Staff) ===
  { id: 'wall_street_bull', name: 'Bull Broker', realName: 'Brad Miller', country: 'usa', role: 'tank', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'security', specialtyDesk: 'walnut', unlockLevel: 3, baseCost: 390, skillName: 'Market Rally', skillNameVi: 'Húc Thị Trường', appearance: { hair: '#7C4D33', shirt: '#2563EB' } },
  { id: 'donut_sheriff', name: 'Donut Sheriff', realName: 'Sam Carter', country: 'usa', role: 'marksman', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'admin', specialtyDesk: 'beech', unlockLevel: 4, baseCost: 510, skillName: 'Glazed Ricochet', skillNameVi: 'Đạn Bánh Vòng', appearance: { hair: '#FACC15', shirt: '#EA580C', hat: 'cap' } },
  { id: 'silicon_spark', name: 'Silicon Spark', realName: 'Ashley Park', country: 'usa', role: 'mage', roomRole: 'producer', rarity: 'epic', specialtyRoom: 'it', specialtyDesk: 'white', unlockLevel: 5, baseCost: 1150, skillName: 'Cloud Overload', skillNameVi: 'Quá Tải Đám Mây', appearance: { hair: '#38BDF8', hairStyle: 'bob', shirt: '#6366F1' } },
  { id: 'burger_brawler', name: 'Grill Champ', realName: 'Troy Davis', country: 'usa', role: 'brawler', roomRole: 'fighter', rarity: 'epic', specialtyRoom: 'sales', specialtyDesk: 'oak', unlockLevel: 6, baseCost: 1400, skillName: 'Sizzle Uppercut', skillNameVi: 'Móc Ngược Chảo Nóng', appearance: { hair: '#F97316', shirt: '#DC2626' } },
  { id: 'soda_cheer', name: 'Soda Pop', realName: 'Jenny Ross', country: 'usa', role: 'support', roomRole: 'sacrifice', rarity: 'rare', specialtyRoom: 'reception', specialtyDesk: 'white', unlockLevel: 4, baseCost: 450, skillName: 'Fizzy Boost', skillNameVi: 'Nước Ngọt Hồi Sức', appearance: { hair: '#F472B6', hairStyle: 'ponytail', shirt: '#EC4899' } },
  { id: 'night_hawk', name: 'Night Hawk', realName: 'Luke Vance', country: 'usa', role: 'assassin', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'vice_director', specialtyDesk: 'walnut', unlockLevel: 9, baseCost: 5800, skillName: 'Stock Snipe', skillNameVi: 'Cắt Lỗ Chớp Nhoáng', appearance: { hair: '#1E293B', hairStyle: 'hood', shirt: '#0F172A' } },
  { id: 'venture_titan', name: 'Venture Titan', realName: 'Grant Fox', country: 'usa', role: 'tank', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'meeting', specialtyDesk: 'oak', unlockLevel: 11, baseCost: 8400, skillName: 'Unicorn Shield', skillNameVi: 'Khiên Kỳ Lân', appearance: { hair: '#E2E8F0', shirt: '#4F46E5', glasses: true } },
  { id: 'star_ceo', name: 'Rocket Tycoon', realName: 'Nova Knight', country: 'usa', role: 'marksman', roomRole: 'producer', rarity: 'heroic', specialtyRoom: 'director', specialtyDesk: 'white', unlockLevel: 14, baseCost: 26000, skillName: 'Orbital Drop', skillNameVi: 'Tên Lửa Văn Phòng', appearance: { hair: '#FACC15', hairStyle: 'spiky', shirt: '#1D4ED8', hat: 'visor' } },

  // === JAPAN (8 Staff) ===
  { id: 'sushi_blade', name: 'Sushi Blade', realName: 'Kenji Mori', country: 'japan', role: 'assassin', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'security', specialtyDesk: 'oak', unlockLevel: 3, baseCost: 410, skillName: 'Sashimi Slice', skillNameVi: 'Nhát Chém Siêu Mỏng', appearance: { hair: '#1E293B', shirt: '#F8FAFC', hat: 'headband' } },
  { id: 'matcha_monk', name: 'Matcha Monk', realName: 'Yuki Sato', country: 'japan', role: 'support', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'hr', specialtyDesk: 'beech', unlockLevel: 4, baseCost: 540, skillName: 'Zen Tea Ceremony', skillNameVi: 'Trà Đạo Hồi Phục', appearance: { hair: '#1E293B', hairStyle: 'bun', shirt: '#16A34A' } },
  { id: 'mecha_intern', name: 'Mecha Intern', realName: 'Ren Takahashi', country: 'japan', role: 'tank', roomRole: 'sacrifice', rarity: 'epic', specialtyRoom: 'it', specialtyDesk: 'white', unlockLevel: 5, baseCost: 1280, skillName: 'Giga Bumper', skillNameVi: 'Giáp Cơ Khí', appearance: { hair: '#2563EB', hairStyle: 'spiky', shirt: '#64748B', hat: 'visor' } },
  { id: 'origami_mage', name: 'Origami Mage', realName: 'Aoi Tanaka', country: 'japan', role: 'mage', roomRole: 'producer', rarity: 'epic', specialtyRoom: 'marketing', specialtyDesk: 'beech', unlockLevel: 6, baseCost: 1550, skillName: 'Paper Crane Storm', skillNameVi: 'Bão Hạc Giấy', appearance: { hair: '#9333EA', hairStyle: 'bob', shirt: '#F472B6' } },
  { id: 'shuriken_rep', name: 'Shuriken Rep', realName: 'Haru Ito', country: 'japan', role: 'marksman', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'admin', specialtyDesk: 'walnut', unlockLevel: 4, baseCost: 490, skillName: 'CD-ROM Toss', skillNameVi: 'Phi Tiêu Đĩa Quang', appearance: { hair: '#1E293B', shirt: '#0EA5E9' } },
  { id: 'sumo_manager', name: 'Sumo Manager', realName: 'Daiki Oda', country: 'japan', role: 'brawler', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'meeting', specialtyDesk: 'oak', unlockLevel: 10, baseCost: 6800, skillName: 'Dosukoi Slam', skillNameVi: 'Cú Hất Sumo', appearance: { hair: '#1E293B', hairStyle: 'bun', shirt: '#B45309' } },
  { id: 'sakura_kunoichi', name: 'Sakura Blade', realName: 'Kana Fujita', country: 'japan', role: 'assassin', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'vice_director', specialtyDesk: 'white', unlockLevel: 11, baseCost: 8900, skillName: 'Petal Flurry', skillNameVi: 'Vũ Điệu Anh Đào', appearance: { hair: '#F472B6', hairStyle: 'ponytail', shirt: '#BE185D' } },
  { id: 'shogun_desk', name: 'Neon Shogun', realName: 'Ryuji Hayashi', country: 'japan', role: 'brawler', roomRole: 'fighter', rarity: 'heroic', specialtyRoom: 'director', specialtyDesk: 'walnut', unlockLevel: 14, baseCost: 27000, skillName: 'Katana Deadline', skillNameVi: 'Kiếm Khí Shogun', appearance: { hair: '#F8FAFC', hairStyle: 'spiky', shirt: '#991B1B', hat: 'crown' } },

  // === CHINA (8 Staff) ===
  { id: 'kungfu_clerk', name: 'Kungfu Clerk', realName: 'Wei Zhang', country: 'china', role: 'brawler', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'security', specialtyDesk: 'oak', unlockLevel: 3, baseCost: 430, skillName: 'Iron Palm', skillNameVi: 'Thiết Sa Chưởng', appearance: { hair: '#1E293B', shirt: '#DC2626' } },
  { id: 'abacus_wizard', name: 'Abacus Wizard', realName: 'Jun Li', country: 'china', role: 'mage', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'accounting', specialtyDesk: 'walnut', unlockLevel: 4, baseCost: 620, skillName: 'Beads Rain', skillNameVi: 'Mưa Bàn Tính', appearance: { hair: '#1E293B', shirt: '#7C3AED', glasses: true } },
  { id: 'panda_bouncer', name: 'Panda Guard', realName: 'Bao Wang', country: 'china', role: 'tank', roomRole: 'sacrifice', rarity: 'epic', specialtyRoom: 'reception', specialtyDesk: 'beech', unlockLevel: 5, baseCost: 1350, skillName: 'Bamboo Roll', skillNameVi: 'Lăn Tròn Phòng Thủ', appearance: { hair: '#F8FAFC', shirt: '#1E293B' } },
  { id: 'jasmine_brew', name: 'Jasmine Brewer', realName: 'Mei Lin', country: 'china', role: 'support', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'hr', specialtyDesk: 'white', unlockLevel: 4, baseCost: 560, skillName: 'Oolong Mist', skillNameVi: 'Sương Trà Ô Long', appearance: { hair: '#1E293B', hairStyle: 'bun', shirt: '#10B981' } },
  { id: 'firecracker_pro', name: 'Spark Courier', realName: 'Tao Chen', country: 'china', role: 'marksman', roomRole: 'fighter', rarity: 'epic', specialtyRoom: 'sales', specialtyDesk: 'oak', unlockLevel: 6, baseCost: 1650, skillName: 'Rocket Parcel', skillNameVi: 'Pháo Hoa Giao Vận', appearance: { hair: '#1E293B', shirt: '#F59E0B' } },
  { id: 'jade_viper', name: 'Jade Viper', realName: 'Xue Zhao', country: 'china', role: 'assassin', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'vice_director', specialtyDesk: 'white', unlockLevel: 10, baseCost: 7400, skillName: 'Emerald Fang', skillNameVi: 'Nanh Ngọc Bích', appearance: { hair: '#10B981', hairStyle: 'ponytail', shirt: '#065F46' } },
  { id: 'dragon_sage', name: 'Dragon Sage', realName: 'Long Sun', country: 'china', role: 'mage', roomRole: 'producer', rarity: 'legendary', specialtyRoom: 'meeting', specialtyDesk: 'walnut', unlockLevel: 11, baseCost: 9200, skillName: 'Celestial Scroll', skillNameVi: 'Cuộn Sách Thiên Đình', appearance: { hair: '#E2E8F0', hairStyle: 'curly', shirt: '#B45309' } },
  { id: 'monkey_exec', name: 'Cloud Wukong', realName: 'Qi Tian', country: 'china', role: 'brawler', roomRole: 'fighter', rarity: 'heroic', specialtyRoom: 'director', specialtyDesk: 'oak', unlockLevel: 14, baseCost: 28000, skillName: 'Golden Staff', skillNameVi: 'Như Ý Kim Cô', appearance: { hair: '#F59E0B', hairStyle: 'spiky', shirt: '#B91C1C', hat: 'crown' } },

  // === KOREA (8 Staff) ===
  { id: 'idol_intern', name: 'Idol Intern', realName: 'Jisoo Park', country: 'korea', role: 'support', roomRole: 'sacrifice', rarity: 'rare', specialtyRoom: 'reception', specialtyDesk: 'white', unlockLevel: 3, baseCost: 460, skillName: 'Encore Glow', skillNameVi: 'Sân Khấu Hồi Phục', appearance: { hair: '#F472B6', hairStyle: 'bob', shirt: '#EC4899' } },
  { id: 'esports_ace', name: 'Esports Ace', realName: 'Minho Kang', country: 'korea', role: 'marksman', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'it', specialtyDesk: 'white', unlockLevel: 4, baseCost: 650, skillName: '400 APM Volley', skillNameVi: 'Bắn Phím 400 APM', appearance: { hair: '#38BDF8', hairStyle: 'short', shirt: '#2563EB', headphones: true } },
  { id: 'taekwondo_lead', name: 'Kick Lead', realName: 'Taeyang Cho', country: 'korea', role: 'brawler', roomRole: 'fighter', rarity: 'epic', specialtyRoom: 'security', specialtyDesk: 'beech', unlockLevel: 5, baseCost: 1450, skillName: 'Tornado Kick', skillNameVi: 'Cú Đá Xoáy', appearance: { hair: '#1E293B', shirt: '#F8FAFC', hat: 'headband' } },
  { id: 'neon_hacker', name: 'Neon Hacker', realName: 'Yuna Seo', country: 'korea', role: 'mage', roomRole: 'producer', rarity: 'epic', specialtyRoom: 'it', specialtyDesk: 'white', unlockLevel: 6, baseCost: 1780, skillName: 'Cyber Glitch', skillNameVi: 'Lỗi Hệ Thống', appearance: { hair: '#A855F7', hairStyle: 'ponytail', shirt: '#0EA5E9', glasses: true } },
  { id: 'kimchi_tank', name: 'Seoul Guard', realName: 'Doyun Han', country: 'korea', role: 'tank', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'admin', specialtyDesk: 'walnut', unlockLevel: 4, baseCost: 600, skillName: 'Steel Briefcase', skillNameVi: 'Cặp Thép Không Gỉ', appearance: { hair: '#1E293B', shirt: '#475569' } },
  { id: 'ghost_runner', name: 'Seoul Phantom', realName: 'Jin Woo', country: 'korea', role: 'assassin', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'vice_director', specialtyDesk: 'oak', unlockLevel: 10, baseCost: 7800, skillName: 'Neon Dash', skillNameVi: 'Lướt Đèn Neon', appearance: { hair: '#E2E8F0', hairStyle: 'spiky', shirt: '#312E81' } },
  { id: 'star_producer', name: 'Star Producer', realName: 'Hyejin Oh', country: 'korea', role: 'support', roomRole: 'producer', rarity: 'legendary', specialtyRoom: 'marketing', specialtyDesk: 'beech', unlockLevel: 12, baseCost: 9800, skillName: 'Chart Topper', skillNameVi: 'Đỉnh Bảng Xếp Hạng', appearance: { hair: '#FACC15', hairStyle: 'curly', shirt: '#9333EA' } },
  { id: 'cyber_director', name: 'Cyber Empress', realName: 'Sujin Yoon', country: 'korea', role: 'mage', roomRole: 'producer', rarity: 'heroic', specialtyRoom: 'director', specialtyDesk: 'white', unlockLevel: 14, baseCost: 29000, skillName: 'Holo Overdrive', skillNameVi: 'Hào Quang Toàn Ảnh', appearance: { hair: '#39C2D7', hairStyle: 'bun', shirt: '#1E1B4B', hat: 'visor' } },

  // === BRAZIL (8 Staff) ===
  { id: 'samba_striker', name: 'Samba Striker', realName: 'Lucas Silva', country: 'brazil', role: 'brawler', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'sales', specialtyDesk: 'oak', unlockLevel: 3, baseCost: 470, skillName: 'Capoeira Spin', skillNameVi: 'Xoay Capoeira', appearance: { hair: '#1E293B', shirt: '#16A34A' } },
  { id: 'carnival_mage', name: 'Carnival Mage', realName: 'Camila Costa', country: 'brazil', role: 'mage', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'marketing', specialtyDesk: 'beech', unlockLevel: 4, baseCost: 670, skillName: 'Confetti Blast', skillNameVi: 'Pháo Hoa Lễ Hội', appearance: { hair: '#7C4D33', hairStyle: 'curly', shirt: '#FACC15' } },
  { id: 'espresso_roast', name: 'Bean Barista', realName: 'Mateus Rocha', country: 'brazil', role: 'support', roomRole: 'producer', rarity: 'epic', specialtyRoom: 'hr', specialtyDesk: 'walnut', unlockLevel: 6, baseCost: 1850, skillName: 'Rio Roast', skillNameVi: 'Cà Phê Rio Đậm', appearance: { hair: '#1E293B', shirt: '#B45309' } },
  { id: 'goalie_wall', name: 'Goalie Wall', realName: 'Bruno Alves', country: 'brazil', role: 'tank', roomRole: 'sacrifice', rarity: 'rare', specialtyRoom: 'security', specialtyDesk: 'white', unlockLevel: 4, baseCost: 610, skillName: 'Penalty Save', skillNameVi: 'Cản Phá Thép', appearance: { hair: '#1E293B', shirt: '#EAB308' } },
  { id: 'futsal_sniper', name: 'Curve Sniper', realName: 'Rafael Lima', country: 'brazil', role: 'marksman', roomRole: 'fighter', rarity: 'epic', specialtyRoom: 'admin', specialtyDesk: 'oak', unlockLevel: 6, baseCost: 1700, skillName: 'Banana Shot', skillNameVi: 'Cú Sút Xoáy', appearance: { hair: '#F97316', shirt: '#2563EB' } },
  { id: 'jungle_jaguar', name: 'Jungle Jaguar', realName: 'Bianca Dias', country: 'brazil', role: 'assassin', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'vice_director', specialtyDesk: 'beech', unlockLevel: 10, baseCost: 8200, skillName: 'Panther Leap', skillNameVi: 'Cú Vồ Báo Đốm', appearance: { hair: '#1E293B', hairStyle: 'ponytail', shirt: '#CA8A04' } },
  { id: 'sun_captain', name: 'Sun Captain', realName: 'Thiago Melo', country: 'brazil', role: 'tank', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'meeting', specialtyDesk: 'walnut', unlockLevel: 12, baseCost: 10200, skillName: 'Solar Trophy', skillNameVi: 'Cúp Vàng Mặt Trời', appearance: { hair: '#FACC15', shirt: '#15803D' } },
  { id: 'emerald_king', name: 'Amazon Sovereign', realName: 'Gabriel Santos', country: 'brazil', role: 'support', roomRole: 'producer', rarity: 'heroic', specialtyRoom: 'director', specialtyDesk: 'oak', unlockLevel: 14, baseCost: 31000, skillName: 'Rainforest Blessing', skillNameVi: 'Phước Lành Rừng Xanh', appearance: { hair: '#10B981', hairStyle: 'spiky', shirt: '#047857', hat: 'crown' } },
];

export const HEROES: HeroDef[] = RAW_HEROES.map((spec, idx) => {
  const base = ROLE_BASE[spec.role];
  const skills = SKILL_DESCRIPTIONS[spec.role];
  const sheet = SHEET_STAFF[spec.id];
  // Skill/passive descriptions are generated from the same numeric constants
  // the battle engine uses, so text numbers always match combat.
  const genSkillEn = sheet
    ? describeSkill(sheet.skill, sheet.stats.manaCap, 'en')
    : describeSkill(ROLE_SKILL[spec.role], ROLE_SKILL[spec.role] ? (spec.role === 'mage' ? 18 : spec.role === 'support' ? 24 : spec.role === 'assassin' ? 28 : spec.role === 'brawler' ? 30 : spec.role === 'marksman' ? 39 : 48) : 30, 'en');
  const genSkillVi = sheet
    ? describeSkill(sheet.skill, sheet.stats.manaCap, 'vi')
    : describeSkill(ROLE_SKILL[spec.role], spec.role === 'mage' ? 18 : spec.role === 'support' ? 24 : spec.role === 'assassin' ? 28 : spec.role === 'brawler' ? 30 : spec.role === 'marksman' ? 39 : 48, 'vi');
  const genPassiveEn = sheet ? describePassive(sheet.passive, 'en') : '';
  const genPassiveVi = sheet ? describePassive(sheet.passive, 'vi') : '';
  const fullAppearance: HeroAppearance = {
    skin: SKIN_PALETTES[idx % SKIN_PALETTES.length],
    hair: spec.appearance.hair ?? HAIR_PALETTES[idx % HAIR_PALETTES.length],
    hairStyle: spec.appearance.hairStyle ?? 'short',
    shirt: spec.appearance.shirt ?? SHIRT_PALETTES[idx % SHIRT_PALETTES.length],
    pants: '#2D3A4B',
    chair: spec.appearance.chair ?? '#E5809A',
    glasses: spec.appearance.glasses ?? false,
    headphones: spec.appearance.headphones ?? false,
    hat: spec.appearance.hat ?? 'none',
    deskItem: spec.appearance.deskItem ?? base.item,
  };
  return {
    id: spec.id,
    name: spec.name,
    nameVi: spec.nameVi,
    realName: spec.realName,
    country: spec.country,
    role: spec.role,
    roomRole: spec.roomRole,
    rarity: spec.rarity,
    specialtyRoom: spec.specialtyRoom,
    specialtyDesk: spec.specialtyDesk,
    unlockLevel: spec.unlockLevel,
    baseCost: spec.baseCost,
    baseHp: base.hp,
    baseAtk: base.atk,
    range: base.range,
    attackSpeed: base.aspd,
    moveSpeed: base.moveSpeed,
    critChance: base.crit,
    baseIncome: base.income,
    skillName: spec.skillName,
    skillNameVi: spec.skillNameVi,
    skillDesc: genSkillEn,
    skillDescVi: genSkillVi,
    econPassive: spec.econPassive ?? skills.econ,
    econPassiveVi: spec.econPassiveVi ?? skills.econVi,
    combatPassive: genPassiveEn || (spec.combatPassive ?? skills.combat),
    combatPassiveVi: genPassiveVi || (spec.combatPassiveVi ?? skills.combatVi),
    appearance: fullAppearance,
  };
});

export const HERO_BY_ID: Record<string, HeroDef> = HEROES.reduce(
  (acc, h) => {
    acc[h.id] = h;
    return acc;
  },
  {} as Record<string, HeroDef>
);

// === 3-SLOT STAFF EQUIPMENT CATALOG ===
export const EQUIPMENT_CATALOG: EquipmentItem[] = [
  { id: 'eq_stapler_brass', slot: 'weapon', name: 'Brass Heavy Stapler', rarity: 'rare', hpPct: 5, atkPct: 12, incomePct: 5, critPct: 2 },
  { id: 'eq_ruler_steel', slot: 'weapon', name: 'Tempered Steel Yardstick', rarity: 'epic', hpPct: 8, atkPct: 22, incomePct: 10, critPct: 5 },
  { id: 'eq_fountain_gold', slot: 'weapon', name: 'Gilded Ledger Fountain', rarity: 'legendary', hpPct: 12, atkPct: 35, incomePct: 20, critPct: 10 },

  { id: 'eq_mug_espresso', slot: 'accessory', name: 'Demon Roast Mug', rarity: 'rare', hpPct: 10, atkPct: 5, incomePct: 12, critPct: 2 },
  { id: 'eq_headset_cyber', slot: 'accessory', name: 'Overclock Headset', rarity: 'epic', hpPct: 14, atkPct: 14, incomePct: 20, critPct: 6 },
  { id: 'eq_hourglass_gold', slot: 'accessory', name: 'Overtime Hourglass', rarity: 'heroic', hpPct: 20, atkPct: 24, incomePct: 35, critPct: 12 },

  { id: 'eq_badge_union', slot: 'badge', name: 'Iron Guard Badge', rarity: 'rare', hpPct: 15, atkPct: 4, incomePct: 8, critPct: 0 },
  { id: 'eq_badge_auditor', slot: 'badge', name: 'Anti-Audit Seal', rarity: 'epic', hpPct: 22, atkPct: 12, incomePct: 15, critPct: 4 },
  { id: 'eq_badge_director', slot: 'badge', name: 'Obsidian Executive Pin', rarity: 'heroic', hpPct: 30, atkPct: 25, incomePct: 28, critPct: 10 },
];

export const EQUIP_BY_ID: Record<string, EquipmentItem> = EQUIPMENT_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, EquipmentItem>
);