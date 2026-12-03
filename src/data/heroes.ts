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
import { EXTRA_HEROES } from './heroesExtra';
import { HERO_PASSIVES, HERO_SKILLS, HeroSkillDef, ROLE_SKILLS } from './skills';

// Skill description with numbers substituted from skills.ts (the numeric
// source of truth) and wrapped in RichText markup so every screen that
// shows skillDesc renders the same colored numbers as the inspector.
function skillDescMarkup(skill: HeroSkillDef, lang: 'en' | 'vi'): string {
  const raw = lang === 'vi' ? skill.descVi : skill.descEn;
  const val = (token: string): string => {
    switch (token) {
      case 'dmg': return `${skill.dmgPct ?? 0}`;
      case 'hits': return `${skill.hits ?? 1}`;
      case 'radius': return `${skill.radius ?? 0}`;
      case 'heal': return `${skill.healPct ?? 0}`;
      case 'shield': return `${skill.shieldPct ?? 0}`;
      case 'shieldSec': return `${skill.shieldSec ?? 0}`;
      case 'slow': return `${skill.slowPct ?? 0}`;
      case 'slowSec': return `${skill.slowSec ?? 0}`;
      case 'stun': return `${skill.stunSec ?? 0}`;
      case 'taunt': return `${skill.tauntSec ?? 0}`;
      case 'buff': return `${skill.buffAspdPct ?? 0}`;
      case 'dot': return `${skill.dotPct ?? 0}`;
      case 'dotSec': return `${skill.dotSec ?? 0}`;
      default: return '';
    }
  };
  const kind = (token: string): string => {
    if (token === 'dmg') return skill.dmgType === 'magic' ? 'magic' : 'dmg';
    if (token === 'heal') return 'heal';
    if (token === 'shield' || token === 'shieldSec') return 'shield';
    if (token === 'buff') return 'buff';
    if (token === 'dot' || token === 'dotSec') return skill.dmgType === 'magic' ? 'magic' : 'dmg';
    if (token === 'hits') return 'dmg';
    return 'debuff';
  };
  return raw.replace(/\{([a-zA-Z]+)\}/g, (_m, token) => `{${kind(token)}:${val(token)}}`);
}
import { HERO_STATS } from './heroStats';

interface RawHeroSpec {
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
    name: 'Iron Gate', nameVi: 'Cổng Thép',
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
    econPassive: '+20% → 32% → 48% audit bounty gold',
    econPassiveVi: '+20% → 32% → 48% vàng thưởng đợt',
    combatPassive: '-10% → 16% → 25% damage taken',
    combatPassiveVi: 'Giảm 10% → 16% → 25% sát thương nhận',
    appearance: { hair: '#FACC15', hairStyle: 'short', shirt: '#1E3A8A', chair: '#E5809A', glasses: true, hat: 'cap', deskItem: 'shield' },
  },
  {
    id: 'magma_fist',
    name: 'Deal Closer', nameVi: 'Thánh Chốt Đơn',
    country: 'global',
    role: 'brawler',
    roomRole: 'fighter',
    rarity: 'rare',
    specialtyRoom: 'sales',
    specialtyDesk: 'oak',
    unlockLevel: 1,
    baseCost: 110,
    skillName: 'Charm Deal',
    skillNameVi: 'Bắt Tay Vàng',
    econPassive: '+15% → 25% → 40% room $/s',
    econPassiveVi: '+15% → 25% → 40% $/s phòng',
    combatPassive: '+10% → 15% → 25% attack speed',
    combatPassiveVi: '+10% → 15% → 25% tốc độ đánh',
    appearance: { hair: '#2E7DF6', hairStyle: 'spiky', shirt: '#F5C542', chair: '#E5809A', glasses: true, deskItem: 'gauntlet' },
  },
  {
    id: 'inkjet_lady',
    name: 'Inkjet Lady', nameVi: 'In Siêu Tốc',
    country: 'global',
    role: 'marksman',
    roomRole: 'producer',
    rarity: 'rare',
    specialtyRoom: 'reception',
    specialtyDesk: 'white',
    unlockLevel: 2,
    baseCost: 140,
    skillName: 'Print Barrage',
    skillNameVi: 'Loạt In Giấy',
    econPassive: '+12% → 20% → 32% room $/s',
    econPassiveVi: '+12% → 20% → 32% $/s phòng',
    combatPassive: '15% → 22% → 30% chance for bonus shot',
    combatPassiveVi: '15% → 22% → 30% ném thêm 1 tài liệu',
    appearance: { hair: '#F472B6', hairStyle: 'ponytail', shirt: '#269E99', chair: '#E5809A', deskItem: 'cactus' },
  },
  {
    id: 'warm_heart',
    name: 'Warm Heart', nameVi: 'Ấm Lòng',
    country: 'global',
    role: 'support',
    roomRole: 'sacrifice',
    rarity: 'rare',
    specialtyRoom: 'reception',
    specialtyDesk: 'beech',
    unlockLevel: 2,
    baseCost: 220,
    skillName: 'Welcome Aura',
    skillNameVi: 'Hào Quang Ấm',
    econPassive: '+10% → 16% → 25% room payout; Sacrifice pays 4× cycle cash',
    econPassiveVi: '+10% → 16% → 25% thu nhập; Hy sinh thưởng x4 chu kỳ',
    combatPassive: 'Heals nearby staff +2.5 → 4 HP/sec',
    combatPassiveVi: 'Hồi máu đồng đội gần 2.5 → 4 HP/giây',
    appearance: { hair: '#1E293B', hairStyle: 'bob', shirt: '#F59E0B', chair: '#E5809A', deskItem: 'tea' },
  },
  {
    id: 'iron_stapler',
    name: 'Stamp Master', nameVi: 'Thần Dấu',
    country: 'global',
    role: 'brawler',
    roomRole: 'fighter',
    rarity: 'epic',
    specialtyRoom: 'reception',
    specialtyDesk: 'beech',
    unlockLevel: 4,
    baseCost: 480,
    skillName: 'Paper Storm',
    skillNameVi: 'Bão Giấy',
    appearance: { hair: '#9333EA', hairStyle: 'spiky', shirt: '#EA580C', chair: '#60A5FA', deskItem: 'gauntlet' },
  },
  {
    id: 'ledger_witch',
    name: 'Ledger Witch', nameVi: 'Bà Chúa Sổ Sách',
    country: 'global',
    role: 'mage',
    roomRole: 'producer',
    rarity: 'rare',
    specialtyRoom: 'accounting',
    specialtyDesk: 'oak',
    unlockLevel: 4,
    baseCost: 680,
    skillName: 'Golden Ledger',
    skillNameVi: 'Sổ Vàng',
    econPassive: '-5% → 9% → 14% room upgrade cost',
    econPassiveVi: 'Giảm 5% → 9% → 14% giá nâng phòng',
    combatPassive: '+20% → 35% → 60% spell splash by treasury',
    combatPassiveVi: 'Chiêu tăng 20% → 35% → 60% theo ngân quỹ',
    appearance: { hair: '#7C4D33', hairStyle: 'curly', shirt: '#9E4B5B', chair: '#E5809A', deskItem: 'inkwell' },
  },
  {
    id: 'silent_blade',
    name: 'Telesales', nameVi: 'Nhân Viên Gọi Điện',
    country: 'global',
    role: 'assassin',
    roomRole: 'fighter',
    rarity: 'epic',
    specialtyRoom: 'accounting',
    specialtyDesk: 'white',
    unlockLevel: 5,
    baseCost: 920,
    skillName: 'The Closing Call',
    skillNameVi: 'Cuộc Gọi Chốt',
    appearance: { hair: '#1E293B', hairStyle: 'bob', shirt: '#76D18B', chair: '#E5809A', deskItem: 'blade' },
  },
  {
    id: 'timber_wall',
    name: 'Timber Wall', nameVi: 'Tường Gỗ',
    country: 'global',
    role: 'tank',
    roomRole: 'sacrifice',
    rarity: 'epic',
    specialtyRoom: 'security',
    specialtyDesk: 'walnut',
    unlockLevel: 5,
    baseCost: 1100,
    skillName: 'Plank Slam',
    skillNameVi: 'Đập Ván Chấn Động',
    appearance: { hair: '#475569', hairStyle: 'short', shirt: '#EA580C', chair: '#60A5FA', deskItem: 'shield' },
  },
  {
    id: 'color_rain',
    name: 'Viral Queen', nameVi: 'Nữ Hoàng Viral',
    country: 'global',
    role: 'marksman',
    roomRole: 'producer',
    rarity: 'epic',
    specialtyRoom: 'marketing',
    specialtyDesk: 'walnut',
    unlockLevel: 6,
    baseCost: 1500,
    skillName: 'Viral Wave',
    skillNameVi: 'Sóng Viral',
    appearance: { hair: '#FACC15', hairStyle: 'ponytail', shirt: '#EC4899', chair: '#60A5FA', headphones: true, deskItem: 'printer' },
  },
  {
    id: 'tea_lady',
    name: 'Team Spirit', nameVi: 'Lửa Đội',
    country: 'global',
    role: 'support',
    roomRole: 'producer',
    rarity: 'epic',
    specialtyRoom: 'hr',
    specialtyDesk: 'oak',
    unlockLevel: 7,
    baseCost: 2200,
    skillName: 'Morale Boost',
    skillNameVi: 'Kích Lửa Đội',
    appearance: { hair: '#7C4D33', hairStyle: 'curly', shirt: '#FEF08A', chair: '#60A5FA', deskItem: 'tea' },
  },
  {
    id: 'pixel_oracle',
    name: 'Code Wizard', nameVi: 'Phù Thủy Code',
    country: 'global',
    role: 'mage',
    roomRole: 'producer',
    rarity: 'epic',
    specialtyRoom: 'it',
    specialtyDesk: 'white',
    unlockLevel: 8,
    baseCost: 3200,
    skillName: 'Firewall',
    skillNameVi: 'Tường Lửa',
    appearance: { hair: '#A855F7', hairStyle: 'bun', shirt: '#0EA5E9', chair: '#60A5FA', deskItem: 'inkwell' },
  },
  {
    id: 'neon_scissors',
    name: 'Neon Scissors', nameVi: 'Kéo Neon',
    country: 'global',
    role: 'assassin',
    roomRole: 'sacrifice',
    rarity: 'legendary',
    specialtyRoom: 'it',
    specialtyDesk: 'beech',
    unlockLevel: 9,
    baseCost: 4500,
    skillName: 'Scissor Vortex',
    skillNameVi: 'Xoáy Kéo',
    appearance: { hair: '#2E7DF6', hairStyle: 'hood', shirt: '#0F172A', chair: '#F59E0B', headphones: true, deskItem: 'blade' },
  },
  {
    id: 'cold_ruler',
    name: 'Strategist', nameVi: 'Quân Sư',
    country: 'global',
    role: 'brawler',
    roomRole: 'fighter',
    rarity: 'legendary',
    specialtyRoom: 'sales',
    specialtyDesk: 'walnut',
    unlockLevel: 9,
    baseCost: 6500,
    skillName: 'Master Plan',
    skillNameVi: 'Kế Hoạch Tổng',
    appearance: { hair: '#7C4D33', hairStyle: 'ponytail', shirt: '#1E293B', chair: '#F59E0B', glasses: true, deskItem: 'gauntlet' },
  },
  {
    id: 'steel_umbrella',
    name: 'Chief Guard', nameVi: 'Trưởng Vệ Sĩ',
    country: 'global',
    role: 'tank',
    roomRole: 'fighter',
    rarity: 'legendary',
    specialtyRoom: 'vice_director',
    specialtyDesk: 'walnut',
    unlockLevel: 10,
    baseCost: 9000,
    skillName: 'Total Counterattack',
    skillNameVi: 'Phản Công Tổng Lực',
    appearance: { hair: '#E2E8F0', hairStyle: 'short', shirt: '#78350F', chair: '#F59E0B', deskItem: 'shield' },
  },
  {
    id: 'violet_shot',
    name: 'Violet Shot', nameVi: 'Phát Tím',
    country: 'global',
    role: 'marksman',
    roomRole: 'fighter',
    rarity: 'legendary',
    specialtyRoom: 'marketing',
    specialtyDesk: 'white',
    unlockLevel: 11,
    baseCost: 12000,
    skillName: 'Paper Sniper',
    skillNameVi: 'Bắn Xuyên Giấy',
    appearance: { hair: '#9333EA', hairStyle: 'ponytail', shirt: '#1E293B', chair: '#F59E0B', glasses: true, deskItem: 'printer' },
  },
  {
    id: 'bright_mentor',
    name: 'Bright Mentor', nameVi: 'Người Thầy Sáng',
    country: 'global',
    role: 'support',
    roomRole: 'producer',
    rarity: 'legendary',
    specialtyRoom: 'hr',
    specialtyDesk: 'beech',
    unlockLevel: 12,
    baseCost: 16000,
    skillName: 'Inspiring Lecture',
    skillNameVi: 'Bài Giảng Lửa',
    appearance: { hair: '#F8FAFC', hairStyle: 'bun', shirt: '#E2E8F0', chair: '#F59E0B', deskItem: 'tea' },
  },
  {
    id: 'coffee_storm',
    name: 'Coffee Storm', nameVi: 'Bão Cà Phê',
    country: 'global',
    role: 'mage',
    roomRole: 'producer',
    rarity: 'heroic',
    specialtyRoom: 'sales',
    specialtyDesk: 'beech',
    unlockLevel: 13,
    baseCost: 22000,
    skillName: 'Espresso Vortex',
    skillNameVi: 'Xoáy Espresso',
    appearance: { hair: '#F97316', hairStyle: 'short', shirt: '#8B5CF6', chair: '#EF4444', headphones: true, deskItem: 'donut' },
  },
  {
    id: 'aegis_director',
    name: 'Shadow Executive',
    nameVi: 'Tay Phải Bóng Tối',
    country: 'global',
    role: 'assassin',
    roomRole: 'fighter',
    rarity: 'heroic',
    specialtyRoom: 'vice_director',
    specialtyDesk: 'walnut',
    unlockLevel: 14,
    baseCost: 30000,
    skillName: 'Silent Order',
    skillNameVi: 'Lệnh Ngầm',
    appearance: { hair: '#111827', hairStyle: 'short', shirt: '#1F2937', chair: '#111827', deskItem: 'blade' },
  },

  // === VIETNAM (8 Staff) ===
  { id: 'pho_striker', name: 'Pho Striker', nameVi: 'Tiền Đạo Phở', country: 'vietnam', role: 'brawler', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'sales', specialtyDesk: 'oak', unlockLevel: 3, baseCost: 350, skillName: 'Bamboo Combo', skillNameVi: 'Liên Hoàn Tre', appearance: { hair: '#1E293B', shirt: '#E11D48' } },
  { id: 'lotus_scribe', name: 'Lotus Scribe', nameVi: 'Thư Ký Sen', country: 'vietnam', role: 'mage', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'accounting', specialtyDesk: 'beech', unlockLevel: 4, baseCost: 480, skillName: 'Lotus Ink', skillNameVi: 'Mực Sen Nở', appearance: { hair: '#1E293B', hairStyle: 'ponytail', shirt: '#F472B6' } },
  { id: 'bamboo_guard', name: 'Bamboo Guard', nameVi: 'Vệ Sĩ Tre', country: 'vietnam', role: 'tank', roomRole: 'fighter', rarity: 'epic', specialtyRoom: 'security', specialtyDesk: 'walnut', unlockLevel: 5, baseCost: 950, skillName: 'Green Bastion', skillNameVi: 'Lũy Tre Thép', appearance: { hair: '#1E293B', shirt: '#16A34A' } },
  { id: 'iced_coffee', name: 'Iced Coffee', nameVi: 'Cà Phê Sữa Đá', country: 'vietnam', role: 'support', roomRole: 'sacrifice', rarity: 'epic', specialtyRoom: 'reception', specialtyDesk: 'white', unlockLevel: 6, baseCost: 1200, skillName: 'Saigon Milk Brew', skillNameVi: 'Cà Phê Sữa Đá', appearance: { hair: '#7C4D33', hairStyle: 'bob', shirt: '#D97706' } },
  { id: 'dragon_courier', name: 'Dragon Courier', nameVi: 'Shipper Rồng', country: 'vietnam', role: 'marksman', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'reception', specialtyDesk: 'oak', unlockLevel: 3, baseCost: 420, skillName: 'Express Toss', skillNameVi: 'Giao Hàng Siêu Tốc', appearance: { hair: '#1E293B', shirt: '#0EA5E9', hat: 'cap' } },
  { id: 'silk_dagger', name: 'Silk Dagger', nameVi: 'Dao Lụa', country: 'vietnam', role: 'assassin', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'vice_director', specialtyDesk: 'white', unlockLevel: 9, baseCost: 5400, skillName: 'Silk Whisper', skillNameVi: 'Lụa Mềm Sắc Bén', appearance: { hair: '#1E293B', hairStyle: 'bun', shirt: '#9333EA' } },
  { id: 'golden_buffalo', name: 'Golden Buffalo', nameVi: 'Trâu Vàng', country: 'vietnam', role: 'brawler', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'sales', specialtyDesk: 'beech', unlockLevel: 10, baseCost: 7200, skillName: 'Buffalo Charge', skillNameVi: 'Húc Trâu Vàng', appearance: { hair: '#92400E', shirt: '#F59E0B' } },
  { id: 'jade_phoenix', name: 'Jade Phoenix', nameVi: 'Phượng Ngọc', country: 'vietnam', role: 'mage', roomRole: 'producer', rarity: 'heroic', specialtyRoom: 'vice_director', specialtyDesk: 'walnut', unlockLevel: 13, baseCost: 24000, skillName: 'Imperial Lantern', skillNameVi: 'Đèn Lồng Rực Sáng', appearance: { hair: '#FACC15', hairStyle: 'bun', shirt: '#DC2626', hat: 'crown' } },

  // === USA (8 Staff) ===
  { id: 'wall_street_bull', name: 'Bull Broker', nameVi: 'Bò Môi Giới', country: 'usa', role: 'tank', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'security', specialtyDesk: 'walnut', unlockLevel: 3, baseCost: 390, skillName: 'Market Rally', skillNameVi: 'Húc Thị Trường', appearance: { hair: '#7C4D33', shirt: '#2563EB' } },
  { id: 'donut_sheriff', name: 'Donut Sheriff', nameVi: 'Cảnh Sát Bánh Vòng', country: 'usa', role: 'marksman', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'security', specialtyDesk: 'beech', unlockLevel: 4, baseCost: 510, skillName: 'Glazed Ricochet', skillNameVi: 'Đạn Bánh Vòng', appearance: { hair: '#FACC15', shirt: '#EA580C', hat: 'cap' } },
  { id: 'silicon_spark', name: 'Silicon Spark', nameVi: 'Tia Silicon', country: 'usa', role: 'mage', roomRole: 'producer', rarity: 'epic', specialtyRoom: 'it', specialtyDesk: 'white', unlockLevel: 5, baseCost: 1150, skillName: 'Circuit Surge', skillNameVi: 'Sóng Mạch', appearance: { hair: '#38BDF8', hairStyle: 'bob', shirt: '#6366F1' } },
  { id: 'burger_brawler', name: 'Grill Champ', nameVi: 'Vua Nướng', country: 'usa', role: 'brawler', roomRole: 'fighter', rarity: 'epic', specialtyRoom: 'sales', specialtyDesk: 'oak', unlockLevel: 6, baseCost: 1400, skillName: 'Sizzle Uppercut', skillNameVi: 'Móc Ngược Chảo Nóng', appearance: { hair: '#F97316', shirt: '#DC2626' } },
  { id: 'soda_cheer', name: 'Soda Pop', nameVi: 'Nước Ngọt', country: 'usa', role: 'support', roomRole: 'sacrifice', rarity: 'rare', specialtyRoom: 'reception', specialtyDesk: 'white', unlockLevel: 4, baseCost: 450, skillName: 'Fizzy Boost', skillNameVi: 'Nước Ngọt Hồi Sức', appearance: { hair: '#F472B6', hairStyle: 'ponytail', shirt: '#EC4899' } },
  { id: 'night_hawk', name: 'Night Hawk', nameVi: 'Diều Hâu Đêm', country: 'usa', role: 'assassin', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'vice_director', specialtyDesk: 'walnut', unlockLevel: 9, baseCost: 5800, skillName: 'Stock Snipe', skillNameVi: 'Cắt Lỗ Chớp Nhoáng', appearance: { hair: '#1E293B', hairStyle: 'hood', shirt: '#0F172A' } },
  { id: 'venture_titan', name: 'Venture Titan', nameVi: 'Đại Gia Mạo Hiểm', country: 'usa', role: 'tank', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'sales', specialtyDesk: 'oak', unlockLevel: 11, baseCost: 8400, skillName: 'Unicorn Shield', skillNameVi: 'Khiên Kỳ Lân', appearance: { hair: '#E2E8F0', shirt: '#4F46E5', glasses: true } },
  { id: 'star_ceo', name: 'Rocket Tycoon', nameVi: 'Trùm Tên Lửa', country: 'usa', role: 'marksman', roomRole: 'producer', rarity: 'heroic', specialtyRoom: 'vice_director', specialtyDesk: 'white', unlockLevel: 14, baseCost: 26000, skillName: 'Orbital Drop', skillNameVi: 'Tên Lửa Văn Phòng', appearance: { hair: '#FACC15', hairStyle: 'spiky', shirt: '#1D4ED8', hat: 'visor' } },

  // === JAPAN (8 Staff) ===
  { id: 'sushi_blade', name: 'Sushi Blade', nameVi: 'Dao Sushi', country: 'japan', role: 'assassin', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'security', specialtyDesk: 'oak', unlockLevel: 3, baseCost: 410, skillName: 'Sashimi Slice', skillNameVi: 'Nhát Chém Siêu Mỏng', appearance: { hair: '#1E293B', shirt: '#F8FAFC', hat: 'headband' } },
  { id: 'matcha_monk', name: 'Matcha Monk', nameVi: 'Sư Matcha', country: 'japan', role: 'support', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'hr', specialtyDesk: 'beech', unlockLevel: 4, baseCost: 540, skillName: 'Zen Tea Ceremony', skillNameVi: 'Trà Đạo Hồi Phục', appearance: { hair: '#1E293B', hairStyle: 'bun', shirt: '#16A34A' } },
  { id: 'mecha_intern', name: 'Mecha Intern', nameVi: 'Thực Tập Robot', country: 'japan', role: 'tank', roomRole: 'sacrifice', rarity: 'epic', specialtyRoom: 'it', specialtyDesk: 'white', unlockLevel: 5, baseCost: 1280, skillName: 'Giga Bumper', skillNameVi: 'Giáp Cơ Khí', appearance: { hair: '#2563EB', hairStyle: 'spiky', shirt: '#64748B', hat: 'visor' } },
  { id: 'origami_mage', name: 'Origami Mage', nameVi: 'Pháp Sư Gấp Giấy', country: 'japan', role: 'mage', roomRole: 'producer', rarity: 'epic', specialtyRoom: 'marketing', specialtyDesk: 'beech', unlockLevel: 6, baseCost: 1550, skillName: 'Paper Crane Storm', skillNameVi: 'Bão Hạc Giấy', appearance: { hair: '#9333EA', hairStyle: 'bob', shirt: '#F472B6' } },
  { id: 'shuriken_rep', name: 'Shuriken Rep', nameVi: 'Nhân Viên Phi Tiêu', country: 'japan', role: 'marksman', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'sales', specialtyDesk: 'walnut', unlockLevel: 4, baseCost: 490, skillName: 'CD-ROM Toss', skillNameVi: 'Phi Tiêu Đĩa Quang', appearance: { hair: '#1E293B', shirt: '#0EA5E9' } },
  { id: 'sumo_manager', name: 'Sumo Manager', nameVi: 'Quản Lý Sumo', country: 'japan', role: 'brawler', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'hr', specialtyDesk: 'oak', unlockLevel: 10, baseCost: 6800, skillName: 'Dosukoi Slam', skillNameVi: 'Cú Hất Sumo', appearance: { hair: '#1E293B', hairStyle: 'bun', shirt: '#B45309' } },
  { id: 'sakura_kunoichi', name: 'Sakura Blade', nameVi: 'Dao Anh Đào', country: 'japan', role: 'assassin', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'vice_director', specialtyDesk: 'white', unlockLevel: 11, baseCost: 8900, skillName: 'Petal Flurry', skillNameVi: 'Vũ Điệu Anh Đào', appearance: { hair: '#F472B6', hairStyle: 'ponytail', shirt: '#BE185D' } },
  { id: 'shogun_desk', name: 'Neon Shogun', nameVi: 'Tướng Quân Neon', country: 'japan', role: 'brawler', roomRole: 'fighter', rarity: 'heroic', specialtyRoom: 'vice_director', specialtyDesk: 'walnut', unlockLevel: 14, baseCost: 27000, skillName: 'Katana Deadline', skillNameVi: 'Kiếm Khí Shogun', appearance: { hair: '#F8FAFC', hairStyle: 'spiky', shirt: '#991B1B', hat: 'crown' } },

  // === CHINA (8 Staff) ===
  { id: 'kungfu_clerk', name: 'Kungfu Clerk', nameVi: 'Thư Ký Kungfu', country: 'china', role: 'brawler', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'security', specialtyDesk: 'oak', unlockLevel: 3, baseCost: 430, skillName: 'Iron Palm', skillNameVi: 'Thiết Sa Chưởng', appearance: { hair: '#1E293B', shirt: '#DC2626' } },
  { id: 'abacus_wizard', name: 'Abacus Wizard', nameVi: 'Phù Thủy Bàn Tính', country: 'china', role: 'mage', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'accounting', specialtyDesk: 'walnut', unlockLevel: 4, baseCost: 620, skillName: 'Beads Rain', skillNameVi: 'Mưa Bàn Tính', appearance: { hair: '#1E293B', shirt: '#7C3AED', glasses: true } },
  { id: 'panda_bouncer', name: 'Panda Guard', nameVi: 'Vệ Sĩ Gấu Trúc', country: 'china', role: 'tank', roomRole: 'sacrifice', rarity: 'epic', specialtyRoom: 'reception', specialtyDesk: 'beech', unlockLevel: 5, baseCost: 1350, skillName: 'Bamboo Roll', skillNameVi: 'Lăn Tròn Phòng Thủ', appearance: { hair: '#F8FAFC', shirt: '#1E293B' } },
  { id: 'jasmine_brew', name: 'Jasmine Brewer', nameVi: 'Pha Trà Nhài', country: 'china', role: 'support', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'hr', specialtyDesk: 'white', unlockLevel: 4, baseCost: 560, skillName: 'Oolong Mist', skillNameVi: 'Sương Trà Ô Long', appearance: { hair: '#1E293B', hairStyle: 'bun', shirt: '#10B981' } },
  { id: 'firecracker_pro', name: 'Spark Courier', nameVi: 'Shipper Pháo', country: 'china', role: 'marksman', roomRole: 'fighter', rarity: 'epic', specialtyRoom: 'sales', specialtyDesk: 'oak', unlockLevel: 6, baseCost: 1650, skillName: 'Rocket Parcel', skillNameVi: 'Pháo Hoa Giao Vận', appearance: { hair: '#1E293B', shirt: '#F59E0B' } },
  { id: 'jade_viper', name: 'Jade Viper', nameVi: 'Rắn Ngọc', country: 'china', role: 'assassin', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'vice_director', specialtyDesk: 'white', unlockLevel: 10, baseCost: 7400, skillName: 'Emerald Fang', skillNameVi: 'Nanh Ngọc Bích', appearance: { hair: '#10B981', hairStyle: 'ponytail', shirt: '#065F46' } },
  { id: 'dragon_sage', name: 'Dragon Sage', nameVi: 'Hiền Nhân Rồng', country: 'china', role: 'mage', roomRole: 'producer', rarity: 'legendary', specialtyRoom: 'hr', specialtyDesk: 'walnut', unlockLevel: 11, baseCost: 9200, skillName: 'Celestial Scroll', skillNameVi: 'Cuộn Sách Thiên Đình', appearance: { hair: '#E2E8F0', hairStyle: 'curly', shirt: '#B45309' } },
  { id: 'monkey_exec', name: 'Cloud Wukong', nameVi: 'Ngộ Không', country: 'china', role: 'brawler', roomRole: 'fighter', rarity: 'heroic', specialtyRoom: 'vice_director', specialtyDesk: 'oak', unlockLevel: 14, baseCost: 28000, skillName: 'Golden Staff', skillNameVi: 'Như Ý Kim Cô', appearance: { hair: '#F59E0B', hairStyle: 'spiky', shirt: '#B91C1C', hat: 'crown' } },

  // === KOREA (8 Staff) ===
  { id: 'idol_intern', name: 'Idol Intern', nameVi: 'Thực Tập Idol', country: 'korea', role: 'support', roomRole: 'sacrifice', rarity: 'rare', specialtyRoom: 'reception', specialtyDesk: 'white', unlockLevel: 3, baseCost: 460, skillName: 'Encore Glow', skillNameVi: 'Sân Khấu Hồi Phục', appearance: { hair: '#F472B6', hairStyle: 'bob', shirt: '#EC4899' } },
  { id: 'esports_ace', name: 'Esports Ace', nameVi: 'Át Chủ Esports', country: 'korea', role: 'marksman', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'it', specialtyDesk: 'white', unlockLevel: 4, baseCost: 650, skillName: '400 APM Volley', skillNameVi: 'Bắn Phím 400 APM', appearance: { hair: '#38BDF8', hairStyle: 'short', shirt: '#2563EB', headphones: true } },
  { id: 'taekwondo_lead', name: 'Kick Lead', nameVi: 'Trưởng Nhóm Đá', country: 'korea', role: 'brawler', roomRole: 'fighter', rarity: 'epic', specialtyRoom: 'security', specialtyDesk: 'beech', unlockLevel: 5, baseCost: 1450, skillName: 'Tornado Kick', skillNameVi: 'Cú Đá Xoáy', appearance: { hair: '#1E293B', shirt: '#F8FAFC', hat: 'headband' } },
  { id: 'neon_hacker', name: 'Neon Hacker', nameVi: 'Hacker Neon', country: 'korea', role: 'mage', roomRole: 'producer', rarity: 'epic', specialtyRoom: 'it', specialtyDesk: 'white', unlockLevel: 6, baseCost: 1780, skillName: 'Cyber Glitch', skillNameVi: 'Lỗi Hệ Thống', appearance: { hair: '#A855F7', hairStyle: 'ponytail', shirt: '#0EA5E9', glasses: true } },
  { id: 'kimchi_tank', name: 'Seoul Guard', nameVi: 'Vệ Binh Seoul', country: 'korea', role: 'tank', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'security', specialtyDesk: 'walnut', unlockLevel: 4, baseCost: 600, skillName: 'Steel Briefcase', skillNameVi: 'Cặp Thép Không Gỉ', appearance: { hair: '#1E293B', shirt: '#475569' } },
  { id: 'ghost_runner', name: 'Seoul Phantom', nameVi: 'Bóng Ma Seoul', country: 'korea', role: 'assassin', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'vice_director', specialtyDesk: 'oak', unlockLevel: 10, baseCost: 7800, skillName: 'Neon Dash', skillNameVi: 'Lướt Đèn Neon', appearance: { hair: '#E2E8F0', hairStyle: 'spiky', shirt: '#312E81' } },
  { id: 'star_producer', name: 'Star Producer', nameVi: 'Nhà Sản Xuất Sao', country: 'korea', role: 'support', roomRole: 'producer', rarity: 'legendary', specialtyRoom: 'marketing', specialtyDesk: 'beech', unlockLevel: 12, baseCost: 9800, skillName: 'Chart Topper', skillNameVi: 'Đỉnh Bảng Xếp Hạng', appearance: { hair: '#FACC15', hairStyle: 'curly', shirt: '#9333EA' } },
  { id: 'cyber_director', name: 'Cyber Empress', nameVi: 'Nữ Hoàng Cyber', country: 'korea', role: 'mage', roomRole: 'producer', rarity: 'heroic', specialtyRoom: 'vice_director', specialtyDesk: 'white', unlockLevel: 14, baseCost: 29000, skillName: 'Holo Overdrive', skillNameVi: 'Hào Quang Toàn Ảnh', appearance: { hair: '#39C2D7', hairStyle: 'bun', shirt: '#1E1B4B', hat: 'visor' } },

  // === BRAZIL (8 Staff) ===
  { id: 'samba_striker', name: 'Samba Striker', nameVi: 'Tiền Đạo Samba', country: 'brazil', role: 'brawler', roomRole: 'fighter', rarity: 'rare', specialtyRoom: 'sales', specialtyDesk: 'oak', unlockLevel: 3, baseCost: 470, skillName: 'Capoeira Spin', skillNameVi: 'Xoay Capoeira', appearance: { hair: '#1E293B', shirt: '#16A34A' } },
  { id: 'carnival_mage', name: 'Carnival Mage', nameVi: 'Pháp Sư Lễ Hội', country: 'brazil', role: 'mage', roomRole: 'producer', rarity: 'rare', specialtyRoom: 'marketing', specialtyDesk: 'beech', unlockLevel: 4, baseCost: 670, skillName: 'Confetti Blast', skillNameVi: 'Pháo Hoa Lễ Hội', appearance: { hair: '#7C4D33', hairStyle: 'curly', shirt: '#FACC15' } },
  { id: 'espresso_roast', name: 'Bean Barista', nameVi: 'Pha Cà Phê', country: 'brazil', role: 'support', roomRole: 'producer', rarity: 'epic', specialtyRoom: 'hr', specialtyDesk: 'walnut', unlockLevel: 6, baseCost: 1850, skillName: 'Rio Roast', skillNameVi: 'Cà Phê Rio Đậm', appearance: { hair: '#1E293B', shirt: '#B45309' } },
  { id: 'goalie_wall', name: 'Goalie Wall', nameVi: 'Tường Thủ Môn', country: 'brazil', role: 'tank', roomRole: 'sacrifice', rarity: 'rare', specialtyRoom: 'security', specialtyDesk: 'white', unlockLevel: 4, baseCost: 610, skillName: 'Penalty Save', skillNameVi: 'Cản Phá Thép', appearance: { hair: '#1E293B', shirt: '#EAB308' } },
  { id: 'futsal_sniper', name: 'Curve Sniper', nameVi: 'Xạ Thủ Cong', country: 'brazil', role: 'marksman', roomRole: 'fighter', rarity: 'epic', specialtyRoom: 'marketing', specialtyDesk: 'oak', unlockLevel: 6, baseCost: 1700, skillName: 'Banana Shot', skillNameVi: 'Cú Sút Xoáy', appearance: { hair: '#F97316', shirt: '#2563EB' } },
  { id: 'jungle_jaguar', name: 'Jungle Jaguar', nameVi: 'Báo Rừng', country: 'brazil', role: 'assassin', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'vice_director', specialtyDesk: 'beech', unlockLevel: 10, baseCost: 8200, skillName: 'Panther Leap', skillNameVi: 'Cú Vồ Báo Đốm', appearance: { hair: '#1E293B', hairStyle: 'ponytail', shirt: '#CA8A04' } },
  { id: 'sun_captain', name: 'Sun Captain', nameVi: 'Đội Trưởng Mặt Trời', country: 'brazil', role: 'tank', roomRole: 'fighter', rarity: 'legendary', specialtyRoom: 'marketing', specialtyDesk: 'walnut', unlockLevel: 12, baseCost: 10200, skillName: 'Solar Trophy', skillNameVi: 'Cúp Vàng Mặt Trời', appearance: { hair: '#FACC15', shirt: '#15803D' } },
  { id: 'emerald_king', name: 'Amazon Sovereign', nameVi: 'Chúa Tể Amazon', country: 'brazil', role: 'support', roomRole: 'producer', rarity: 'heroic', specialtyRoom: 'vice_director', specialtyDesk: 'oak', unlockLevel: 14, baseCost: 31000, skillName: 'Rainforest Blessing', skillNameVi: 'Phước Lành Rừng Xanh', appearance: { hair: '#10B981', hairStyle: 'spiky', shirt: '#047857', hat: 'crown' } },
];

export const HEROES: HeroDef[] = [...RAW_HEROES, ...EXTRA_HEROES].map((spec, idx) => {
  const base = ROLE_BASE[spec.role];
  const table = HERO_STATS[spec.id];
  const skills = SKILL_DESCRIPTIONS[spec.role];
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
    country: spec.country,
    role: spec.role,
    roomRole: spec.roomRole,
    rarity: spec.rarity,
    specialtyRoom: spec.specialtyRoom,
    specialtyDesk: spec.specialtyDesk,
    unlockLevel: spec.unlockLevel,
    baseCost: spec.baseCost,
    baseHp: table?.hp ?? base.hp,
    baseAtk: table?.atk ?? base.atk,
    range: base.range,
    attackSpeed: table?.aspd ?? base.aspd,
    moveSpeed: base.moveSpeed,
    critChance: table?.crit ?? base.crit,
    baseIncome: table?.income ?? base.income,
    skillName: spec.skillName,
    skillNameVi: spec.skillNameVi,
    skillDesc: skillDescMarkup(HERO_SKILLS[spec.id] ?? ROLE_SKILLS[spec.role], 'en'),
    skillDescVi: skillDescMarkup(HERO_SKILLS[spec.id] ?? ROLE_SKILLS[spec.role], 'vi'),
    econPassive: spec.econPassive ?? skills.econ,
    econPassiveVi: spec.econPassiveVi ?? skills.econVi,
    combatPassive: HERO_PASSIVES[spec.id]?.descEn ?? spec.combatPassive ?? skills.combat,
    combatPassiveVi: HERO_PASSIVES[spec.id]?.descVi ?? spec.combatPassiveVi ?? skills.combatVi,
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