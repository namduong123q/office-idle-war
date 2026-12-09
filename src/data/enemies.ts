import { AuditChestTier, EnemyDef, EnemyType } from '../types/game';

// Restored 09/12/2026 (Bố: Campaign = real waves invading the company,
// Arena = invade the opponent's company). Stats are scaled to the current
// #1-#15 placeholder heroes (HP 165 / ATK 24) so a staffed room can hold
// the early waves and higher stages press harder via count + enemyLevel.
export const ENEMIES: EnemyDef[] = [
  { id: 'tax_officer', name: 'Tax Officer', nameVi: 'Nhân Viên Thuế', roleLabel: 'Frontline', toughness: 'Low', baseHp: 95, baseAtk: 7, speed: 0.9, range: 1, goldReward: 14, costPoints: 1, mechanic: 'Stamp Slam every 5s', mechanicVi: 'Đập Dấu mỗi 5s', counterTip: 'Spread staff out', counterTipVi: 'Đừng dồn người một chỗ', suitColor: '#334155', accentColor: '#F59E0B' },
  { id: 'tax_sprinter', name: 'Sprinter', nameVi: 'Chạy Nhanh', roleLabel: 'Runner', toughness: 'Low', baseHp: 75, baseAtk: 6, speed: 1.5, range: 1, goldReward: 16, costPoints: 1, mechanic: 'Speed bursts', mechanicVi: 'Tăng tốc theo đợt', counterTip: 'Hold the front rooms', counterTipVi: 'Giữ chắc phòng đầu', suitColor: '#0F766E', accentColor: '#5EEAD4' },
  { id: 'senior_inspector', name: 'Senior Inspector', nameVi: 'Thanh Tra Cấp Cao', roleLabel: 'Bruiser', toughness: 'Medium', baseHp: 140, baseAtk: 9, speed: 0.85, range: 1.4, goldReward: 24, costPoints: 2, mechanic: 'Slowing hits', mechanicVi: 'Đòn đánh làm chậm', counterTip: 'Burst him down', counterTipVi: 'Dồn sát thương hạ nhanh', suitColor: '#1E3A8A', accentColor: '#93C5FD' },
  { id: 'team_leader', name: 'Team Leader', nameVi: 'Trưởng Nhóm Kiểm Tra', roleLabel: 'Support', toughness: 'Medium', baseHp: 130, baseAtk: 7, speed: 0.85, range: 1.2, goldReward: 28, costPoints: 2, mechanic: 'Heals nearby allies', mechanicVi: 'Hồi máu đồng đội gần', counterTip: 'Kill him first', counterTipVi: 'Hạ hắn trước', suitColor: '#365314', accentColor: '#A3E635' },
  { id: 'stamp_officer', name: 'Stamp Officer', nameVi: 'Viên Đóng Dấu', roleLabel: 'Ranged', toughness: 'Medium', baseHp: 110, baseAtk: 10, speed: 0.8, range: 3.2, goldReward: 26, costPoints: 2, mechanic: 'Ink throws, shield vs ranged', mechanicVi: 'Ném mực, khiên chống đánh xa', counterTip: 'Melee breaks the shield', counterTipVi: 'Cận chiến phá khiên', suitColor: '#581C87', accentColor: '#D8B4FE' },
  { id: 'audit_drone', name: 'Drone Operator', nameVi: 'Điều Khiển Drone', roleLabel: 'Ranged', toughness: 'Medium', baseHp: 105, baseAtk: 11, speed: 0.9, range: 3.6, goldReward: 30, costPoints: 3, mechanic: 'Long-range shots', mechanicVi: 'Bắn xa', counterTip: 'Close the distance', counterTipVi: 'Áp sát nhanh', suitColor: '#164E63', accentColor: '#67E8F9' },
  { id: 'undercover_auditor', name: 'Undercover Auditor', nameVi: 'Kiểm Toán Ngầm', roleLabel: 'Assassin', toughness: 'Medium', baseHp: 135, baseAtk: 13, speed: 1.15, range: 1.6, goldReward: 38, costPoints: 3, isElite: true, mechanic: 'Stealth entry, crits', mechanicVi: 'Vào lén, chí mạng cao', counterTip: 'Watch the front rooms', counterTipVi: 'Canh phòng đầu', suitColor: '#111827', accentColor: '#F87171' },
  { id: 'red_tape_officer', name: 'Red Tape Officer', nameVi: 'Quan Liêu Giấy Tờ', roleLabel: 'Controller', toughness: 'Medium', baseHp: 150, baseAtk: 8, speed: 0.75, range: 2.4, goldReward: 34, costPoints: 3, mechanic: 'Slows staff', mechanicVi: 'Làm chậm nhân viên', counterTip: 'Finish him early', counterTipVi: 'Hạ sớm', suitColor: '#7F1D1D', accentColor: '#FCA5A5' },
  { id: 'tunnel_auditor', name: 'Tunnel Auditor', nameVi: 'Kiểm Toán Đào Hầm', roleLabel: 'Flanker', toughness: 'Medium', baseHp: 125, baseAtk: 11, speed: 1.0, range: 1, goldReward: 36, costPoints: 3, mechanic: 'Tunnels past front rooms', mechanicVi: 'Đào hầm qua phòng đầu', counterTip: 'Staff the inner rooms', counterTipVi: 'Xếp người phòng trong', suitColor: '#44403C', accentColor: '#FBBF24' },
  { id: 'copycat_auditor', name: 'Copycat Auditor', nameVi: 'Kiểm Toán Sao Chép', roleLabel: 'Reflector', toughness: 'High', baseHp: 165, baseAtk: 10, speed: 0.85, range: 1.8, goldReward: 42, costPoints: 4, mechanic: 'Reflects basic shots', mechanicVi: 'Phản đòn bắn thường', counterTip: 'Use skills', counterTipVi: 'Dùng kỹ năng', suitColor: '#312E81', accentColor: '#A5B4FC' },
  { id: 'demolition_auditor', name: 'Demolition Auditor', nameVi: 'Kiểm Toán Phá Dỡ', roleLabel: 'Siege', toughness: 'High', baseHp: 240, baseAtk: 12, speed: 0.65, range: 1.2, goldReward: 50, costPoints: 4, mechanic: 'Throws mini sprinters', mechanicVi: 'Ném lính chạy nhỏ', counterTip: 'Focus fire', counterTipVi: 'Tập trung hỏa lực', suitColor: '#7C2D12', accentColor: '#FB923C' },
  { id: 'audit_robot', name: 'Audit Robot', nameVi: 'Robot Kiểm Toán', roleLabel: 'Elite', toughness: 'High', baseHp: 280, baseAtk: 13, speed: 0.8, range: 2.6, goldReward: 60, costPoints: 5, isElite: true, mechanic: 'Buffs allies, death stun', mechanicVi: 'Tăng sức đồng đội, chết gây choáng', counterTip: 'Kill it last', counterTipVi: 'Để hạ cuối', suitColor: '#1F2937', accentColor: '#38BDF8' },
  { id: 'chief_inspector', name: 'Chief Tax Inspector', nameVi: 'Trưởng Đoàn Thanh Tra', roleLabel: 'Boss', toughness: 'Very High', baseHp: 650, baseAtk: 16, speed: 0.75, range: 1.2, goldReward: 220, costPoints: 12, isBoss: true, mechanic: 'Phases: shield, summons, slam', mechanicVi: 'Nhiều pha: khiên, gọi lính, đập mạnh', counterTip: 'Full rooms, full HP', counterTipVi: 'Đủ người mọi phòng', suitColor: '#450A0A', accentColor: '#EF4444' },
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