// Balance simulations (Chu 2026-12-03): pack shard pacing + new-player
// 15-minute milestone pacing. Uses the real game balance code.
// Run: npx tsx scripts/sim-balance.ts

import {
  SHARD_PER_CARD,
  UNLOCK_SHARDS,
  getEnemyGold,
  heroRecruitCost,
  rollEventRarity,
  rollFreeDailyRarity,
  rollRegularRarity,
  roomCyclePayout,
  roomUpgradeCost,
  stageWinBonusGold,
  stageXpReward,
  xpRequiredForLevel,
} from '../src/utils/balance';
import { HEROES, HERO_BY_ID } from '../src/data/heroes';
import { ROOMS } from '../src/data/rooms';
import { ENEMY_BY_ID } from '../src/data/enemies';
import { OwnedHero, Rarity, RoomState } from '../src/types/game';

const pct = (arr: number[], p: number) => {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};
const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);

// ---------------------------------------------------------------------------
// SIM A: pack Monte Carlo — free player
// 21 Free Daily cards/week + 20 Standard cards/week (4 packs bought with
// free gems from daily missions/login/BP). Pool: Global heroes with
// unlockLevel <= LLv+2, approximated at LLv 10 (mid early-game).
// ---------------------------------------------------------------------------
function simPacks(players = 3000, weeks = 52) {
  const pool: Record<Rarity, string[]> = { rare: [], epic: [], legendary: [], heroic: [] };
  for (const h of HEROES) {
    if (h.country === 'global' && h.unlockLevel <= 12) pool[h.rarity].push(h.id);
  }
  const firstLegendaryWeek: number[] = [];
  const legendaryUnlockWeek: number[] = []; // 50 shards on one Legendary hero
  const epicUnlockWeek: number[] = [];
  const shardsPerWeek: Record<Rarity, number[]> = { rare: [], epic: [], legendary: [], heroic: [] };
  let pityTriggers = 0;
  let totalCards = 0;

  for (let p = 0; p < players; p++) {
    let pity = 0;
    const shards: Record<string, number> = {};
    let firstLeg = -1;
    let legUnlock = -1;
    let epicUnlock = -1;
    const weekly: Record<Rarity, number> = { rare: 0, epic: 0, legendary: 0, heroic: 0 };
    for (let w = 1; w <= weeks; w++) {
      const draw = (rarity: Rarity) => {
        totalCards++;
        const heroes = pool[rarity];
        if (heroes.length === 0) return;
        const id = heroes[Math.floor(Math.random() * heroes.length)];
        shards[id] = (shards[id] ?? 0) + SHARD_PER_CARD[rarity];
        weekly[rarity] += SHARD_PER_CARD[rarity];
        if (rarity === 'legendary' && firstLeg < 0) firstLeg = w;
        if (rarity === 'legendary' && legUnlock < 0 && shards[id] >= UNLOCK_SHARDS.legendary) legUnlock = w;
        if (rarity === 'epic' && epicUnlock < 0 && shards[id] >= UNLOCK_SHARDS.epic) epicUnlock = w;
      };
      for (let i = 0; i < 21; i++) {
        const r = rollFreeDailyRarity(pity);
        if (pity + 1 >= 50) pityTriggers++;
        pity = r.pity;
        draw(r.rarity);
      }
      for (let i = 0; i < 20; i++) {
        const r = rollRegularRarity(pity);
        if (pity + 1 >= 50) pityTriggers++;
        pity = r.pity;
        draw(r.rarity);
      }
      if (w === 4) {
        for (const r of Object.keys(shardsPerWeek) as Rarity[]) {
          shardsPerWeek[r].push(weekly[r] / 4);
        }
      }
    }
    if (firstLeg > 0) firstLegendaryWeek.push(firstLeg);
    if (legUnlock > 0) legendaryUnlockWeek.push(legUnlock);
    if (epicUnlock > 0) epicUnlockWeek.push(epicUnlock);
  }

  console.log('=== SIM A: free-player packs (41 cards/week) ===');
  console.log(`pool sizes: R${pool.rare.length} E${pool.epic.length} L${pool.legendary.length} H${pool.heroic.length}`);
  console.log(`first Legendary card: median week ${pct(firstLegendaryWeek, 50)}, p90 week ${pct(firstLegendaryWeek, 90)}`);
  console.log(`first Epic unlock (20 shards one hero): median week ${pct(epicUnlockWeek, 50)}, p90 week ${pct(epicUnlockWeek, 90)}`);
  console.log(`first Legendary unlock (50 shards one hero): median week ${pct(legendaryUnlockWeek, 50)}, p90 week ${pct(legendaryUnlockWeek, 90)}`);
  for (const r of Object.keys(shardsPerWeek) as Rarity[]) {
    console.log(`shards/week ${r}: avg ${mean(shardsPerWeek[r]).toFixed(1)}`);
  }
  console.log(`pity triggers per 1000 cards: ${((pityTriggers / totalCards) * 1000).toFixed(1)}`);
}

// ---------------------------------------------------------------------------
// SIM A2: event pack — 1 pack (5 cards) per week; weeks to 100 shards of the
// limited Heroic (50% of Heroic cards are the limited hero).
// ---------------------------------------------------------------------------
function simEvent(players = 3000, weeks = 104) {
  const unlockWeek: number[] = [];
  for (let p = 0; p < players; p++) {
    let pity = 0;
    let limitedShards = 0;
    let done = -1;
    for (let w = 1; w <= weeks && done < 0; w++) {
      for (let i = 0; i < 5; i++) {
        const r = rollEventRarity(pity);
        pity = r.pity;
        if (r.rarity === 'heroic' && Math.random() < 0.5) {
          limitedShards += SHARD_PER_CARD.heroic;
          if (limitedShards >= UNLOCK_SHARDS.heroic) {
            done = w;
            break;
          }
        }
      }
    }
    if (done > 0) unlockWeek.push(done);
  }
  console.log('=== SIM A2: event pack (1 pack/week) ===');
  console.log(`limited Heroic unlock (100 shards): median week ${pct(unlockWeek, 50)}, p90 week ${pct(unlockWeek, 90)}, unlocked within 104w: ${((unlockWeek.length / players) * 100).toFixed(1)}%`);
}

// ---------------------------------------------------------------------------
// SIM B: new-player pacing, first 15 minutes.
// Boss $1/s baseline into Security. Player collects every 20s, hires Iron
// Gate first, unlocks rooms in order, hires cheapest hero per empty room,
// upgrades cheapest room. Audits at 60s then every 150s (win assumed once
// staffed — wave 1-2 enemies vs Iron Gate).
// ---------------------------------------------------------------------------
function simPacing(seconds = 900) {
  const stubState = {
    relics: {},
    vipLevel: 0,
    monthlyCardExpiresAt: 0,
    motivationBoostUntil: 0,
    activeCountry: 'global' as const,
  };
  const roomStates: RoomState[] = ROOMS.map((d) => ({
    id: d.id,
    unlocked: d.id === 'security' || d.id === 'gate',
    level: 1,
    cycleProgressSec: 0,
    trapLevel: 0,
    storedCash: 0,
    vaultMult: 1,
  }));
  const owned: Record<string, OwnedHero> = {};
  let cash = 0;
  let level = 1;
  let xp = 0;
  let nextAuditAt = 60;
  const milestones: { name: string; at: number }[] = [];
  const mark = (name: string, at: number) => {
    if (!milestones.some((m) => m.name === name)) milestones.push({ name, at });
  };

  const assignedTo = (roomId: string) =>
    Object.values(owned).filter((o) => o.assignedRoomId === roomId);

  for (let t = 1; t <= seconds; t++) {
    // income
    for (let i = 0; i < ROOMS.length; i++) {
      const def = ROOMS[i];
      const rs = roomStates[i];
      if (!rs.unlocked || def.id === 'gate') continue;
      const pay = roomCyclePayout(def, rs, assignedTo(def.id), stubState as any);
      let rate = pay / def.baseCycleSec;
      if (def.id === 'security') rate += 1; // boss baseline $1/s (CTF 1)
      rs.storedCash += rate;
    }
    // collect every 20s
    if (t % 20 === 0) {
      let collected = 0;
      for (const rs of roomStates) {
        collected += rs.storedCash;
        rs.storedCash = 0;
      }
      cash += collected;
      if (collected >= 10) mark('first meaningful collect ($10+)', t);
    }
    // audit
    if (t >= nextAuditAt) {
      nextAuditAt = t + 150;
      if (Object.keys(owned).length > 0) {
        const kills = 8;
        const totalHp = kills * (ENEMY_BY_ID['tax_officer']?.baseHp ?? 45);
        let gold = 0;
        for (let k = 0; k < kills; k++) gold += getEnemyGold(ENEMY_BY_ID['tax_officer']?.goldReward ?? 8, level, 'global');
        gold += stageWinBonusGold(level, 'global', false, false);
        cash += gold;
        xp += Math.max(Math.ceil(xpRequiredForLevel(level) * 0.05), stageXpReward(kills, totalHp, 'normal'));
        mark('first audit win', t);
        while (xp >= xpRequiredForLevel(level)) {
          xp -= xpRequiredForLevel(level);
          level++;
          mark(`reach Lv${level}`, t);
        }
      }
    }
    // spending: hire Iron Gate first
    const ironGate = HERO_BY_ID['iron_gate'];
    if (!owned['iron_gate'] && cash >= heroRecruitCost(ironGate, 0)) {
      cash -= heroRecruitCost(ironGate, 0);
      owned['iron_gate'] = { heroId: 'iron_gate', level: 1, stars: 1, assignedRoomId: 'security', equipment: {} } as OwnedHero;
      mark('hire Iron Gate', t);
    }
    // unlock next room
    const nextLocked = ROOMS.findIndex((d, i) => !roomStates[i].unlocked);
    if (nextLocked >= 0 && cash >= ROOMS[nextLocked].unlockCost && ROOMS[nextLocked].unlockCost > 0) {
      cash -= ROOMS[nextLocked].unlockCost;
      roomStates[nextLocked].unlocked = true;
      mark(`unlock ${ROOMS[nextLocked].id}`, t);
    }
    // hire cheapest hero for an empty unlocked room
    for (let i = 0; i < ROOMS.length; i++) {
      const def = ROOMS[i];
      if (!roomStates[i].unlocked || def.id === 'gate') continue;
      if (assignedTo(def.id).length > 0) continue;
      const candidates = HEROES.filter((h) => h.country === 'global' && !owned[h.id] && h.rarity === 'rare')
        .sort((a, b) => heroRecruitCost(a, Object.keys(owned).length) - heroRecruitCost(b, Object.keys(owned).length));
      const pick = candidates.find((h) => h.id === def.signatureHeroId) ?? candidates[0];
      if (pick && cash >= heroRecruitCost(pick, Object.keys(owned).length)) {
        cash -= heroRecruitCost(pick, Object.keys(owned).length);
        owned[pick.id] = { heroId: pick.id, level: 1, stars: 1, assignedRoomId: def.id, equipment: {} } as OwnedHero;
        mark(`hire ${pick.id} (${def.id})`, t);
      }
    }
    // upgrade cheapest unlocked room
    let bestIdx = -1;
    let bestCost = Infinity;
    for (let i = 0; i < ROOMS.length; i++) {
      if (!roomStates[i].unlocked || ROOMS[i].id === 'gate') continue;
      const c = roomUpgradeCost(ROOMS[i], roomStates[i].level, 0, 'global');
      if (c < bestCost) {
        bestCost = c;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0 && cash >= bestCost) {
      cash -= bestCost;
      roomStates[bestIdx].level++;
      mark(`first room upgrade (${ROOMS[bestIdx].id} Lv2)`, t);
    }
    if (cash >= 1000) mark('hold $1,000 cash', t);
  }

  console.log('=== SIM B: new-player pacing (15 min) ===');
  let prev = 0;
  let maxGap = 0;
  for (const m of milestones) {
    const gap = m.at - prev;
    maxGap = Math.max(maxGap, gap);
    console.log(`${String(Math.floor(m.at / 60)).padStart(2, '0')}:${String(m.at % 60).padStart(2, '0')}  ${m.name}  (gap ${gap}s)`);
    prev = m.at;
  }
  console.log(`max milestone gap: ${maxGap}s ${maxGap > 300 ? '⚠ >5min without progress' : '✓ within 5min'}`);
  console.log(`end state: Lv${level}, cash $${Math.round(cash)}, heroes ${Object.keys(owned).length}, rooms unlocked ${roomStates.filter((r) => r.unlocked).length}`);
}

simPacks();
simEvent();
simPacing();
