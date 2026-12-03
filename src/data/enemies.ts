import { AuditChestTier, EnemyDef, EnemyType } from '../types/game';

export const ENEMIES: EnemyDef[] = [
  {
    id: 'tax_officer',
    name: 'Tax Collector',
    nameVi: 'Nhân Viên Thuế',
    roleLabel: 'Basic Raider',
    toughness: 'Low',
    baseHp: 45,
    baseAtk: 6,
    speed: 0.9,
    range: 0.85,
    goldReward: 8,
    costPoints: 1,
    mechanic: 'Stamp Slam (2x hit) and packs stack +5% damage when swarming.',
    mechanicVi: 'Đập dấu đỏ x2 sát thương; đi đông cộng thêm sát thương.',
    counterTip: 'Any Fighter or Mage clears packs quickly.',
    counterTipVi: 'Đấu Sĩ hoặc Pháp Sư diện rộng dọn nhanh.',
    suitColor: '#3B4859',
    accentColor: '#E5483C',
  },
  {
    id: 'tax_sprinter',
    name: 'Tax Sprinter',
    nameVi: 'Thuế Chạy Nhanh',
    roleLabel: 'Rusher',
    toughness: 'Low',
    baseHp: 34,
    baseAtk: 7,
    speed: 1.45,
    range: 0.8,
    goldReward: 11,
    costPoints: 1,
    mechanic: '50% slow resist and Sprint Burst (+60% speed).',
    mechanicVi: 'Kháng làm chậm 50% và bứt tốc +60% tốc độ.',
    counterTip: 'Block corridors with Tanks and snipe with Shooters.',
    counterTipVi: 'Dùng Đỡ Đòn chặn phòng và Xạ Thủ bắn tỉa.',
    suitColor: '#485A70',
    accentColor: '#F59E0B',
  },
  {
    id: 'senior_inspector',
    name: 'Armored Auditor',
    nameVi: 'Thanh Tra Mặc Giáp',
    roleLabel: 'Tanky Raider',
    toughness: 'High',
    baseHp: 110,
    baseAtk: 10,
    speed: 0.7,
    range: 0.95,
    goldReward: 16,
    costPoints: 2,
    mechanic: '2-layer file armor (-25% basic hits) cracks across 3 tiers; Paper Shield.',
    mechanicVi: 'Giáp hồ sơ giảm 25% đòn thường, nứt 3 bậc trước khi vỡ.',
    counterTip: '5-stack empowered hits and Mages/Assassins pierce armor.',
    counterTipVi: 'Đòn cường hóa 5 stack & Pháp Sư/Sát Thủ xuyên giáp.',
    suitColor: '#293545',
    accentColor: '#60A5FA',
  },
  {
    id: 'team_leader',
    name: 'Morale Officer',
    nameVi: 'Trợ Thủ Thuế',
    roleLabel: 'Enemy Support',
    toughness: 'Medium',
    baseHp: 68,
    baseAtk: 7,
    speed: 0.85,
    range: 1.4,
    goldReward: 20,
    costPoints: 2,
    mechanic: 'Heals nearby auditors and boosts their rally speed +25%.',
    mechanicVi: 'Hồi máu thanh tra xung quanh và buff +25% tốc độ.',
    counterTip: 'Assassins dash past the frontline to eliminate them first.',
    counterTipVi: 'Sát Thủ lướt qua hàng trước hạ gục đầu tiên.',
    suitColor: '#2E4C3E',
    accentColor: '#34D399',
  },
  {
    id: 'stamp_officer',
    name: 'Paper Shield Auditor',
    nameVi: 'Khiên Giấy Nổi Điên',
    roleLabel: 'Shieldbreaker Bait',
    toughness: 'High',
    baseHp: 88,
    baseAtk: 12,
    speed: 0.8,
    range: 1.0,
    goldReward: 19,
    costPoints: 3,
    mechanic: 'Front paper shield blocks projectiles; enrages 2x speed when broken!',
    mechanicVi: 'Khiên chặn đạn tầm xa; vỡ khiên nổi điên chạy gấp đôi.',
    counterTip: 'Use melee Fighters/Tanks or AOE Mages to bypass the front shield.',
    counterTipVi: 'Dùng Đấu Sĩ cận chiến hoặc Pháp Sư đánh xuyên khiên.',
    suitColor: '#4A323B',
    accentColor: '#EF4444',
  },
  {
    id: 'audit_drone',
    name: 'Tax Drone',
    nameVi: 'Drone Thuế Bay Cao',
    roleLabel: 'Aerial Unit',
    toughness: 'Medium',
    baseHp: 56,
    baseAtk: 11,
    speed: 1.1,
    range: 2.6,
    goldReward: 22,
    costPoints: 3,
    mechanic: 'Hovers high — only Shooters, Mages, Supports, and air traps hit easily.',
    mechanicVi: 'Bay trên cao — chỉ Xạ Thủ, Pháp Sư, Trợ Thủ bắn trúng dễ.',
    counterTip: 'Deploy Shooters & Mages to shoot drones out of the air.',
    counterTipVi: 'Xếp Xạ Thủ và Pháp Sư bắn rụng drone.',
    suitColor: '#354A54',
    accentColor: '#39C2D7',
  },
  {
    id: 'shredder_golem',
    name: 'Paper Shredder Golem',
    nameVi: 'Golem Máy Hủy Giấy',
    roleLabel: 'Formidable Tank',
    toughness: 'Very High',
    baseHp: 220,
    baseAtk: 16,
    speed: 0.55,
    range: 0.9,
    goldReward: 30,
    costPoints: 4,
    mechanic: 'Paper Vortex pulls staff in close and shreds them over time.',
    mechanicVi: 'Lốc Giấy hút nhân viên lại gần và xé dần theo thời gian.',
    counterTip: 'Prioritize magic damage and ranged control.',
    counterTipVi: 'Ưu tiên sát thương phép và khống chế từ xa.',
    suitColor: '#5B4A2F',
    accentColor: '#F59E0B',
  },
  {
    id: 'undercover_auditor',
    name: 'Shadow Auditor',
    nameVi: 'Thanh Tra Bóng Đêm',
    roleLabel: 'Stealth',
    toughness: 'Medium',
    baseHp: 76,
    baseAtk: 14,
    speed: 1.15,
    range: 0.9,
    goldReward: 24,
    costPoints: 3,
    mechanic: 'Stealthed and vaults past the first defender once.',
    mechanicVi: 'Tàng hình và nhảy vọt qua hàng đầu một lần.',
    counterTip: 'Tanks patrolling inside and AOE Mages expose stealth.',
    counterTipVi: 'Đỡ Đòn tuần phòng & Pháp Sư diện rộng làm lộ hình.',
    suitColor: '#2E233A',
    accentColor: '#A855F7',
  },
  {
    id: 'red_tape_officer',
    name: 'Red Tape Binder',
    nameVi: 'Pháp Sư Băng Đỏ',
    roleLabel: 'Crowd Control',
    toughness: 'Medium',
    baseHp: 72,
    baseAtk: 9,
    speed: 0.78,
    range: 2.3,
    goldReward: 25,
    costPoints: 4,
    mechanic: 'Binds defenders in red tape for 2.5s and slows mana gain.',
    mechanicVi: 'Trói nhân viên bằng băng đỏ 2.5 giây & làm chậm hồi mana.',
    counterTip: 'Burst Binder down during the 1s telegraph.',
    counterTipVi: 'Dồn sát thương hạ nhanh khi hắn đang gồng chiêu.',
    suitColor: '#522E35',
    accentColor: '#F43F5E',
  },
  {
    id: 'tunnel_auditor',
    name: 'Tunnel Auditor',
    nameVi: 'Thanh Tra Đào Hầm',
    roleLabel: 'Sapper',
    toughness: 'High',
    baseHp: 94,
    baseAtk: 13,
    speed: 1.05,
    range: 0.9,
    goldReward: 27,
    costPoints: 4,
    mechanic: 'Burrows beneath traps and erupts mid-room with Cave-In stun.',
    mechanicVi: 'Đào hầm chui qua giữa phòng gây choáng.',
    counterTip: 'Tanks intercept tunnels early; Mages crack the earth mound.',
    counterTipVi: 'Đỡ Đòn ép chui lên sớm; Pháp Sư nổ ụ đất.',
    suitColor: '#5A4633',
    accentColor: '#D97706',
  },
  {
    id: 'copycat_auditor',
    name: 'Mirror Auditor',
    nameVi: 'Thanh Tra Gương',
    roleLabel: 'Reflector',
    toughness: 'High',
    baseHp: 92,
    baseAtk: 11,
    speed: 0.82,
    range: 1.1,
    goldReward: 28,
    costPoints: 4,
    mechanic: 'Reflects basic Shooter projectiles back (skills/5-stacks pierce).',
    mechanicVi: 'Phản đòn thường của Xạ Thủ (chiêu & cường hóa xuyên).',
    counterTip: 'Swap to melee Fighters/Assassins or AOE Mages.',
    counterTipVi: 'Dùng Đấu Sĩ/Sát Thủ cận chiến hoặc Pháp Sư.',
    suitColor: '#3F4B5B',
    accentColor: '#93C5FD',
  },
  {
    id: 'demolition_auditor',
    name: 'Desk Wrecker',
    nameVi: 'Kẻ Phá Phòng',
    roleLabel: 'Heavy Siege',
    toughness: 'Very High',
    baseHp: 195,
    baseAtk: 22,
    speed: 0.58,
    range: 1.1,
    goldReward: 38,
    costPoints: 5,
    isElite: true,
    mechanic: 'Massive hammer slams with splash damage + throws Mini Sprinters.',
    mechanicVi: 'Đập búa lan sát thương & ném lính chạy nhanh.',
    counterTip: 'Slow with Support/Mage and absorb slams with a Tank.',
    counterTipVi: 'Làm chậm liên tục và dùng Đỡ Đòn hút đòn.',
    suitColor: '#4D362B',
    accentColor: '#FB923C',
  },
  {
    id: 'audit_robot',
    name: 'Signal Audit Bot',
    nameVi: 'Robot Ăng-Ten Thuế',
    roleLabel: 'Elite Buffer',
    toughness: 'Very High',
    baseHp: 175,
    baseAtk: 10,
    speed: 0.55,
    range: 2.0,
    goldReward: 42,
    costPoints: 5,
    isElite: true,
    mechanic: 'Flame-aura antenna grants +30% speed & +25% ATK to nearby enemies!',
    mechanicVi: 'Phát hào quang lửa +30% tốc độ & +25% công cho địch gần!',
    counterTip: 'Focus fire Audit Bot immediately to strip enemy flame buffs.',
    counterTipVi: 'Hạ Robot đầu tiên để tắt hào quang lửa trên địch.',
    suitColor: '#4F5D6B',
    accentColor: '#F59E0B',
  },
  {
    id: 'chief_inspector',
    name: 'Chief Tax Inspector',
    nameVi: 'Tổng Thanh Tra Thuế',
    roleLabel: '3-Phase Boss',
    toughness: 'Very High',
    baseHp: 580,
    baseAtk: 28,
    speed: 0.52,
    range: 1.4,
    goldReward: 140,
    costPoints: 12,
    isBoss: true,
    mechanic: '3-Phase Mega Audit Boss: Rally -> Paper Shield Summon -> Slam Rage.',
    mechanicVi: 'Trùm 3 giai đoạn: Thúc quân -> Khiên gọi viện binh -> Cuồng nộ.',
    counterTip: 'Stack room Tanks + Supports and upgrade room traps!',
    counterTipVi: 'Dồn Đỡ Đòn + Trợ Thủ hồi máu và nâng bẫy phòng!',
    suitColor: '#1E2430',
    accentColor: '#EF4444',
  },
];

export const ENEMY_BY_ID: Record<EnemyType, EnemyDef> = ENEMIES.reduce(
  (acc, e) => {
    acc[e.id] = e;
    return acc;
  },
  {} as Record<EnemyType, EnemyDef>
);

export function getScheduledChestTier(streak: number, isMega: boolean): AuditChestTier {
  if (isMega || streak >= 6) return 'super';
  if (streak >= 4) return 'golden';
  if (streak >= 2) return 'metallic';
  return 'wooden';
}

export function buildScheduledAuditSquad(
  playerLevel: number,
  streak: number,
  unlockedRoomsCount: number
): {
  isMega: boolean;
  chestTier: AuditChestTier;
  wavesCount: number;
  enemies: { type: EnemyType; count: number }[];
  difficultyLabel: string;
} {
  const waveNum = streak + 1;
  const isMega = waveNum % 5 === 0;
  const chestTier = getScheduledChestTier(streak, isMega);
  const totalCount = Math.min(18, 3 + unlockedRoomsCount + Math.floor(waveNum / 2));

  const pool: EnemyType[] = ['tax_officer'];
  if (playerLevel >= 2 || unlockedRoomsCount >= 2) pool.push('tax_sprinter');
  if (playerLevel >= 4 || unlockedRoomsCount >= 3) pool.push('senior_inspector');
  if (playerLevel >= 5 || unlockedRoomsCount >= 4) pool.push('team_leader', 'stamp_officer');
  if (playerLevel >= 7 || unlockedRoomsCount >= 5) pool.push('audit_drone', 'red_tape_officer');
  if (playerLevel >= 9 || unlockedRoomsCount >= 7) pool.push('tunnel_auditor', 'copycat_auditor');
  if (playerLevel >= 10 || unlockedRoomsCount >= 8) pool.push('audit_robot', 'demolition_auditor');

  const counts = new Map<EnemyType, number>();
  for (let i = 0; i < totalCount; i++) {
    const et = pool[(i + waveNum) % pool.length];
    counts.set(et, (counts.get(et) ?? 0) + 1);
  }
  if (isMega) {
    counts.set('chief_inspector', 1);
  }

  return {
    isMega,
    chestTier,
    wavesCount: isMega ? 3 : 1,
    enemies: Array.from(counts.entries()).map(([type, count]) => ({ type, count })),
    difficultyLabel: isMega
      ? 'MEGA AUDIT'
      : totalCount >= 10
      ? 'HARD'
      : totalCount >= 6
      ? 'MEDIUM'
      : 'LIGHT',
  };
}
;export const COUNTRY_ENEMY_NAMES: Record<string, Partial<Record<EnemyType,{name:string;nameVi:string}>>>={russia:{tax_officer:{name:'Frost Tax Inspector',nameVi:'Thanh Tra Thuế Băng Giá'},tax_sprinter:{name:'Snow Audit Runner',nameVi:'Kiểm Toán Tuyết Chạy Nhanh'},senior_inspector:{name:'Metro Fare Inspector',nameVi:'Thanh Tra Vé Metro'},stamp_officer:{name:'Birch Ledger Clerk',nameVi:'Thư Ký Sổ Bạch Dương'},audit_drone:{name:'Winter Customs Drone',nameVi:'Drone Hải Quan Mùa Đông'},red_tape_officer:{name:'Dome Tax Collector',nameVi:'Thu Thuế Mái Vòm'},chief_inspector:{name:'Frost Tax Marshal',nameVi:'Nguyên Soái Thuế Băng Giá'}},india:{tax_officer:{name:'Festival Tax Inspector',nameVi:'Thanh Tra Thuế Lễ Hội'},tax_sprinter:{name:'Monsoon Audit Runner',nameVi:'Kiểm Toán Mùa Mưa'},senior_inspector:{name:'Rickshaw Permit Inspector',nameVi:'Thanh Tra Giấy Phép Rickshaw'},stamp_officer:{name:'Bazaar Stamp Clerk',nameVi:'Thư Ký Đóng Dấu Chợ'},audit_drone:{name:'Spice Duty Drone',nameVi:'Drone Thuế Gia Vị'},red_tape_officer:{name:'Temple Donation Auditor',nameVi:'Kiểm Toán Quyên Góp Đền'},chief_inspector:{name:'Festival Tax Raja',nameVi:'Vua Thuế Lễ Hội'}},southafrica:{tax_officer:{name:'Savanna Tax Inspector',nameVi:'Thanh Tra Thuế Thảo Nguyên'},tax_sprinter:{name:'Safari Permit Runner',nameVi:'Kiểm Tra Giấy Phép Safari'},senior_inspector:{name:'Gold Mine Auditor',nameVi:'Kiểm Toán Mỏ Vàng'},stamp_officer:{name:'Baobab Ledger Clerk',nameVi:'Thư Ký Sổ Bao Báp'},audit_drone:{name:'Coastal Customs Drone',nameVi:'Drone Hải Quan Ven Biển'},red_tape_officer:{name:'Drum Festival Collector',nameVi:'Thu Thuế Lễ Hội Trống'},chief_inspector:{name:'Savanna Tax Chief',nameVi:'Tù Trưởng Thuế Thảo Nguyên'}}};export function getCountryEnemyName(countryId: string, enemy: EnemyDef, lang: string): string { const n=COUNTRY_ENEMY_NAMES[countryId]?.[enemy.id]; if(!n) return lang==='vi'?enemy.nameVi:enemy.name; return lang==='vi'?n.nameVi:n.name; }