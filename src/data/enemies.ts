import { AuditChestTier, EnemyDef, EnemyType } from '../types/game';

// WIPED 07/12/2026 (owner order): every enemy/intruder definition removed —
// audits are rebuilt from scratch later. Keep this array empty until then.
export const ENEMIES: EnemyDef[] = [];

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