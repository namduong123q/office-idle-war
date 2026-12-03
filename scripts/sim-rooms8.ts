// Long-horizon pacing check after removing 3 rooms (Chu 17:06, 3/12):
// days for a free player to unlock every room + reach Lv20 at 1h/2h active
// play per day, offline income at 50% capped 12h. Uses real balance code.
// Run: npx tsx scripts/sim-rooms8.ts
import { ROOMS } from '../src/data/rooms';
import { HEROES, HERO_BY_ID } from '../src/data/heroes';
import {
  heroRecruitCost, roomCyclePayout, roomEffectiveCycleSec, roomUpgradeCost,
  xpRequiredForLevel, stageXpReward, getEnemyGold, stageWinBonusGold, bossIncomePerSec,
} from '../src/utils/balance';
import { ENEMY_BY_ID } from '../src/data/enemies';
import { OwnedHero, RoomState } from '../src/types/game';

function run(activeHoursPerDay: number) {
  const rooms: RoomState[] = ROOMS.map((d) => ({
    id: d.id, unlocked: d.id === 'gate' || d.id === 'security', level: 1,
    cycleProgressSec: 0, trapLevel: 1, storedCash: 0, vaultMult: 1,
  }));
  const owned: Record<string, OwnedHero> = {};
  let cash = 0, level = 1, xp = 0;
  const milestones: Record<string, number> = {};
  const stub: any = {
    activeCountry: 'global', relics: {}, vipLevel: 0, motivationSpeedUntil: 0,
    branches: { global: { inheritedSpeedPerRoom: 0 } }, ownedHeroes: owned,
    monthlyCardExpiresAt: 0, prestige: 0, gems: 0,
  };
  const assignedTo = (roomId: string) => Object.values(owned).filter((o) => o.assignedRoomId === roomId);
  const incomePerSec = () => {
    let sum = bossIncomePerSec('global');
    for (let i = 0; i < ROOMS.length; i++) {
      if (!rooms[i].unlocked || ROOMS[i].id === 'gate') continue;
      const staff = assignedTo(ROOMS[i].id);
      sum += roomCyclePayout(ROOMS[i], rooms[i], staff, stub) / roomEffectiveCycleSec(ROOMS[i], rooms[i], staff, {} as any, false, 0);
    }
    return sum;
  };
  const auditGoldPerHour = () => {
    // one audit per 150s of active play, 8 kills (matches sim-balance.ts)
    const per = 8 * getEnemyGold(ENEMY_BY_ID['tax_officer'].goldReward, level, 'global') + stageWinBonusGold(level, 'global', false, false);
    return per * 24;
  };

  for (let day = 1; day <= 120; day++) {
    const activeSec = activeHoursPerDay * 3600;
    const offlineSec = Math.min(12 * 3600, 86400 - activeSec) * 0.5;
    cash += incomePerSec() * (activeSec + offlineSec) + auditGoldPerHour() * activeHoursPerDay;
    // XP: audits during active play
    xp += Math.floor(activeSec / 150) * Math.max(Math.ceil(xpRequiredForLevel(level) * 0.05), stageXpReward(8, 8 * 45, 'normal'));
    while (xp >= xpRequiredForLevel(level)) { xp -= xpRequiredForLevel(level); level++; if (level === 20 && !milestones.lv20) milestones.lv20 = day; }
    // spend: unlock rooms in order, hire up to 3/room (cheapest global first), best-payback upgrades
    for (let guard = 0; guard < 500; guard++) {
      const nextLocked = ROOMS.findIndex((d, i) => !rooms[i].unlocked);
      if (nextLocked >= 0 && cash >= ROOMS[nextLocked].unlockCost) {
        cash -= ROOMS[nextLocked].unlockCost; rooms[nextLocked].unlocked = true;
        milestones[`unlock_${ROOMS[nextLocked].id}`] = day; continue;
      }
      let hired = false;
      for (let i = 0; i < ROOMS.length; i++) {
        const def = ROOMS[i];
        if (!rooms[i].unlocked || def.id === 'gate' || assignedTo(def.id).length >= 3) continue;
        const cands = HEROES.filter((h) => h.country === 'global' && !owned[h.id])
          .sort((a, b) => heroRecruitCost(a, Object.keys(owned).length) - heroRecruitCost(b, Object.keys(owned).length));
        const pick = cands.find((h) => h.id === def.signatureHeroId) ?? cands[0];
        if (pick && cash >= heroRecruitCost(pick, Object.keys(owned).length)) {
          cash -= heroRecruitCost(pick, Object.keys(owned).length);
          owned[pick.id] = { heroId: pick.id, level: 1, stars: 1, shards: 0, assignedRoomId: def.id, equipment: {} } as OwnedHero;
          hired = true; break;
        }
      }
      if (hired) continue;
      let bestIdx = -1, bestCost = Infinity;
      for (let i = 0; i < ROOMS.length; i++) {
        if (!rooms[i].unlocked || ROOMS[i].id === 'gate' || rooms[i].level >= 50) continue;
        const c = roomUpgradeCost(ROOMS[i], rooms[i].level, 0, 'global');
        if (c < bestCost) { bestCost = c; bestIdx = i; }
      }
      if (bestIdx >= 0 && cash >= bestCost) { cash -= bestCost; rooms[bestIdx].level++; continue; }
      break;
    }
    if (rooms.every((r) => r.unlocked) && !milestones.all_rooms) milestones.all_rooms = day;
    if (milestones.all_rooms && milestones.lv20) break;
  }
  console.log(`--- ${activeHoursPerDay}h/day active ---`);
  for (const [k, v] of Object.entries(milestones)) console.log(`${k}: day ${v}`);
  console.log(`final: Lv${level}, heroes ${Object.keys(owned).length}, income $${Math.round(incomePerSec())}/s`);
}
run(1);
run(2);
