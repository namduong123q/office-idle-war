// Headless balance simulation for Office Idle War.
// Run: esbuild bundle -> node (see specs/balance-measurements.md).
// Model (documented approximations):
//  - F2P player, 2h active play/day; offline income 50% capped 12h, auto-collected.
//  - Greedy economy: collect instantly; unlock next room when affordable
//    (previous room must be staffed); hire room signature heroes when cash
//    allows (shards assumed sufficient by then for Rare/Epic signatures);
//    buy cheapest room upgrade repeatedly.
//  - Hero level approximation: 1 + floor(playerLevel/3), cap 20, stars 1.
//  - Campaign: attempt next stage every 5 active minutes; win when
//    teamPower >= K * stagePower, stagePower from real enemy stats
//    (EL = stage + 5*countryOrder), K calibrated so stage 1 is winnable
//    with a level-1 Iron Gate.
//  - XP: +6 per room level bought; stage win XP = max(5% of level req, rewardXp).
import { COUNTRY_BY_ID } from '../src/data/countries';
import { HERO_BY_ID } from '../src/data/heroes';
import { ROOMS, ROOM_BY_ID } from '../src/data/rooms';
import { STAGES_BY_COUNTRY } from '../src/data/stages';
import { ENEMY_BY_ID } from '../src/data/enemies';
import {
  SHARD_PER_CARD,
  UNLOCK_SHARDS,
  createDefaultRooms,
  getEnemyStats,
  getHeroCombatStats,
  heroLevelUpShards,
  heroStarUpShards,
  heroUnlockCash,
  heroUpgradeCost,
  roomBatchUpgradePlan,
  roomCyclePayout,
  roomEffectiveCycleSec,
  roomUnlockCost,
  roomUpgradeCost,
  xpRequiredForLevel,
} from '../src/utils/balance';
import { HEROES } from '../src/data/heroes';
import { CountryId, GameState, OwnedHero, RoomState } from '../src/types/game';

const TICK = 10; // seconds
const ACTIVE_SEC_PER_DAY = 2 * 3600;
const MAX_DAYS = 45;

interface SimResult {
  timeToRoom2x10Sec: number | null;
  timeToLevel10Sec: number | null;
  timeToLevel20Sec: number | null;
  cashFirstHour: number;
  timeTo30StagesSec: number | null;
  endScale: number;
  endIncomePerSec: number;
  stagesCleared: number;
  playerLevel: number;
}

function stagePower(country: CountryId, stageNum: number): number {
  const stages = STAGES_BY_COUNTRY[country] ?? [];
  const st = stages.find((s) => s.stageNum === stageNum);
  if (!st) return Infinity;
  // Waves are fought sequentially: difficulty ≈ strongest wave × attrition,
  // not the sum of all waves.
  let power = 0;
  for (const w of st.waves) {
    let wavePower = 0;
    for (const g of w.enemies) {
      const def = ENEMY_BY_ID[g.type];
      const stats = getEnemyStats(def.baseHp, def.baseAtk, stageNum, country, def.isElite, def.isBoss);
      wavePower += g.count * (stats.hp * 0.08 + stats.atk * 1.2);
    }
    power = Math.max(power, wavePower);
  }
  return power * 1.3;
}

function makeState(country: CountryId, inheritedSpeed: number, ownedHeroIds: string[]): GameState {
  const ownedHeroes: Record<string, OwnedHero> = {};
  for (const id of ownedHeroIds) {
    const hero = HERO_BY_ID[id];
    ownedHeroes[id] = {
      heroId: id,
      level: 1,
      stars: 1,
      shards: 0,
      assignedRoomId: hero ? hero.specialtyRoom : null,
      equipment: {},
    };
  }
  return {
    activeCountry: country,
    rooms: createDefaultRooms(),
    ownedHeroes,
    relics: { golden_charter: 0, midnight_vault: 0, turbo_clock: 0, iron_contract: 0, audit_bounty: 0, guild_discount: 0 },
    vipLevel: 0,
    monthlyCardExpiresAt: 0,
    motivationBoostUntil: 0,
    motivationSpeedUntil: 0,
    branches: {
      [country]: { inheritedSpeedPerRoom: inheritedSpeed },
    },
  } as unknown as GameState;
}

function roomRate(state: GameState, room: RoomState): number {
  if (!room.unlocked) return 0;
  const def = ROOM_BY_ID[room.id];
  const staff = Object.values(state.ownedHeroes).filter((o) => o.assignedRoomId === room.id);
  const cyc = roomEffectiveCycleSec(def, room, staff, state.relics, false, 0);
  const pay = roomCyclePayout(def, room, staff, state);
  const inherited = def.id === 'gate' ? 0 : (state.branches[state.activeCountry] as any)?.inheritedSpeedPerRoom ?? 0;
  return pay / cyc + (def.id === 'gate' ? 1 : 0) + inherited; // boss baseline $1/s at the gate
}

function teamPower(state: GameState, playerLevel: number): number {
  const powers = Object.values(state.ownedHeroes)
    .map((o) => {
      const h = HERO_BY_ID[o.heroId];
      return h ? getHeroCombatStats(h, o).power : 0;
    })
    .sort((a, b) => b - a)
    .slice(0, 5);
  // Equipment + relics only: hero levels/stars are modeled explicitly via
  // shard income below (roster-24 sim update, 4 Dec 2026).
  const endgameFactor = playerLevel >= 50 ? 1.6 : playerLevel >= 40 ? 1.45 : playerLevel >= 30 ? 1.3 : playerLevel >= 25 ? 1.2 : playerLevel >= 20 ? 1.1 : 1;
  return powers.reduce((a, b) => a + b, 0) * endgameFactor;
}

function simulate(country: CountryId, opts: { inheritedSpeed?: number; startHeroes?: string[]; maxDays?: number; startPlayerLevel?: number; startHeroLevel?: number } = {}): SimResult {
  const state = makeState(country, opts.inheritedSpeed ?? 0, opts.startHeroes ?? []);
  if (opts.startHeroLevel) for (const o of Object.values(state.ownedHeroes)) o.level = opts.startHeroLevel;
  let cash = 0;
  let cashEarnedTotal = 0;
  let playerLevel = opts.startPlayerLevel ?? 1;
  let playerXp = 0;
  let stagesCleared = 0;
  let stageCooldown = 0;
  const K = 0.25; // win threshold calibration: heroes fight sequentially with
  // skills/AoE, so effective strength ≈ 4x the raw power sum (see header)
  const res: SimResult = {
    timeToRoom2x10Sec: null,
    timeToLevel10Sec: null,
    timeToLevel20Sec: null,
    cashFirstHour: 0,
    timeTo30StagesSec: null,
    endScale: 0,
    endIncomePerSec: 0,
    stagesCleared: 0,
    playerLevel: 1,
  };
  const room2x10Cost = (() => {
    const def = ROOM_BY_ID['reception'];
    let total = 0;
    for (let lv = 1; lv <= 10; lv++) total += roomUpgradeCost(def, lv, 0, country);
    return total;
  })();

  const grantXp = (xp: number) => {
    playerXp += xp;
    while (playerXp >= xpRequiredForLevel(playerLevel)) {
      playerXp -= xpRequiredForLevel(playerLevel);
      playerLevel += 1;
    }
    // Hero levels are shard-gated (modeled in the tick loop), not free.
  };

  // --- F2P shard economy (sim-balance A: 41 cards/week) ---
  const heroShards: Record<string, number> = {};
  let shardRandState = 1234567;
  const srand = () => { shardRandState = (shardRandState * 1664525 + 1013904223) % 4294967296; return shardRandState / 4294967296; };
  const CARDS_PER_SEC = 41 / (7 * 7200); // spread over 2h active/day
  let cardAcc = 0;
  const drawCard = () => {
    const r = srand();
    const rarity = r < 0.707 ? 'rare' : r < 0.929 ? 'epic' : 'legendary';
    const pool = HEROES.filter((h) => h.country === country && h.rarity === rarity && h.unlockLevel <= playerLevel + 2);
    if (pool.length === 0) return;
    const h = pool[Math.floor(srand() * pool.length)];
    heroShards[h.id] = (heroShards[h.id] ?? 0) + SHARD_PER_CARD[rarity as keyof typeof SHARD_PER_CARD];
  };
  const tryUnlockAndLevel = () => {
    // Unlock heroes whose shards + cash are ready (specialty room first).
    for (const h of HEROES) {
      if (h.country !== country || state.ownedHeroes[h.id]) continue;
      if ((heroShards[h.id] ?? 0) >= UNLOCK_SHARDS[h.rarity] && cash >= heroUnlockCash(h.rarity, country)) {
        cash -= heroUnlockCash(h.rarity, country);
        heroShards[h.id] -= UNLOCK_SHARDS[h.rarity];
        const room = state.rooms.find((r) => r.id === h.specialtyRoom);
        const inRoom = Object.values(state.ownedHeroes).filter((o) => o.assignedRoomId === h.specialtyRoom).length;
        state.ownedHeroes[h.id] = {
          heroId: h.id, level: 1, stars: 1, shards: 0,
          assignedRoomId: room?.unlocked && inRoom < 3 ? h.specialtyRoom : null,
          equipment: {},
        };
      }
    }
    // Assign unassigned heroes to their specialty room when a slot frees up.
    for (const o of Object.values(state.ownedHeroes)) {
      if (o.assignedRoomId) continue;
      const h = HERO_BY_ID[o.heroId];
      if (!h) continue;
      const room = state.rooms.find((r) => r.id === h.specialtyRoom);
      const inRoom = Object.values(state.ownedHeroes).filter((x) => x.assignedRoomId === h.specialtyRoom).length;
      if (room?.unlocked && inRoom < 3) o.assignedRoomId = h.specialtyRoom;
    }
    // Level up greedily (lowest level first) while shards + cash allow.
    let progressed = true;
    let guard = 0;
    while (progressed && guard++ < 60) {
      progressed = false;
      const owned = Object.values(state.ownedHeroes).sort((a, b) => a.level - b.level);
      for (const o of owned) {
        const h = HERO_BY_ID[o.heroId];
        if (!h) continue;
        if (o.level < 20) {
          const need = heroLevelUpShards(o.level, h.rarity);
          const cost = heroUpgradeCost(h, o.level);
          if ((heroShards[h.id] ?? 0) >= need && cash >= cost) {
            heroShards[h.id] -= need; cash -= cost; o.level += 1; progressed = true; continue;
          }
        }
        if (o.stars < 5) {
          const need = heroStarUpShards(o.stars);
          if ((heroShards[h.id] ?? 0) >= need * 2) { heroShards[h.id] -= need; o.stars += 1; progressed = true; }
        }
      }
    }
  };

  const totalTicks = ((opts.maxDays ?? MAX_DAYS) * 86400) / TICK;
  for (let tick = 0; tick < totalTicks; tick++) {
    const tSec = tick * TICK;
    const secOfDay = tSec % 86400;
    const active = secOfDay < ACTIVE_SEC_PER_DAY;

    // income accrues into each room's vault; collectible only at/above the
    // vault threshold (collect friction, as in the real game). Offline
    // accrual is at 50% and auto-collected on return.
    let rate = 0;
    for (const r of state.rooms) {
      const rr = roomRate(state, r);
      rate += rr;
      r.storedCash = (r.storedCash ?? 0) + (active ? rr * TICK : rr * TICK * 0.5);
    }
    if (active) {
      for (const r of state.rooms) {
        if (!r.unlocked) continue;
        const def = ROOM_BY_ID[r.id];
        const threshold = Math.max(300, Math.round((def.order === 0 ? 300 : def.basePayout * 26) * Math.max(1, r.vaultMult ?? 1)));
        if ((r.storedCash ?? 0) >= threshold) {
          cash += Math.floor(r.storedCash ?? 0);
          cashEarnedTotal += Math.floor(r.storedCash ?? 0);
          r.storedCash = 0;
        }
      }
    } else if (secOfDay + TICK >= ACTIVE_SEC_PER_DAY) {
      // returning player collects everything accumulated offline
      for (const r of state.rooms) {
        cash += Math.floor(r.storedCash ?? 0);
        cashEarnedTotal += Math.floor(r.storedCash ?? 0);
        r.storedCash = 0;
      }
    }
    if (tSec < 3600) res.cashFirstHour = cashEarnedTotal;

    if (res.timeToRoom2x10Sec === null && cash >= room2x10Cost) res.timeToRoom2x10Sec = tSec;
    if (res.timeToLevel10Sec === null && playerLevel >= 10) res.timeToLevel10Sec = tSec;
    if (res.timeToLevel20Sec === null && playerLevel >= 20) res.timeToLevel20Sec = tSec;

    if (!active) continue;

    // hire signature heroes for unlocked rooms (tutorial: iron_gate $50).
    // The gate has no signature hero in data: iron_gate staffs the gate
    // first so Security can unlock, then moves into Security.
    const securityRoom = state.rooms.find((r) => r.id === 'security');
    if (!state.ownedHeroes['iron_gate'] && cash >= 50) {
      cash -= 50;
      state.ownedHeroes['iron_gate'] = {
        heroId: 'iron_gate',
        level: 1,
        stars: 1,
        shards: 0,
        assignedRoomId: securityRoom?.unlocked ? 'security' : 'gate',
        equipment: {},
      };
    }
    if (securityRoom?.unlocked && state.ownedHeroes['iron_gate']?.assignedRoomId === 'gate') {
      state.ownedHeroes['iron_gate'].assignedRoomId = 'security';
    }
    cardAcc += CARDS_PER_SEC * TICK;
    while (cardAcc >= 1) { cardAcc -= 1; drawCard(); }
    tryUnlockAndLevel();

    // gate staffing: a real player parks a hero at the gate to unlock Security
    const gateRoom = state.rooms.find((r) => r.id === 'gate');
    const secRoom = state.rooms.find((r) => r.id === 'security');
    if (gateRoom && secRoom && !secRoom.unlocked) {
      const gateStaffed = Object.values(state.ownedHeroes).some((o) => o.assignedRoomId === 'gate');
      if (!gateStaffed) {
        const spare = Object.values(state.ownedHeroes).find((o) => o.heroId !== 'iron_gate') ?? state.ownedHeroes['iron_gate'];
        if (spare) spare.assignedRoomId = 'gate';
      }
    } else if (secRoom?.unlocked) {
      const atGate = Object.values(state.ownedHeroes).find((o) => o.assignedRoomId === 'gate');
      if (atGate) atGate.assignedRoomId = HERO_BY_ID[atGate.heroId]?.specialtyRoom ?? null;
    }

    // unlock next room
    const firstLocked = state.rooms.findIndex((r) => !r.unlocked);
    if (firstLocked > 0) {
      const prev = state.rooms[firstLocked - 1];
      const prevStaffed = Object.values(state.ownedHeroes).some((o) => o.assignedRoomId === prev.id);
      const cost = roomUnlockCost(ROOMS[firstLocked], state);
      if (prevStaffed && cash >= cost) {
        cash -= cost;
        state.rooms[firstLocked] = { ...state.rooms[firstLocked], unlocked: true };
      }
    }

    // greedy cheapest upgrades
    let guard = 0;
    while (guard++ < 40) {
      let bestRoom: RoomState | null = null;
      let bestCost = Infinity;
      for (const r of state.rooms) {
        if (!r.unlocked || r.id === 'gate' || r.level >= 50) continue; // room level cap 50
        const cost = roomUpgradeCost(ROOM_BY_ID[r.id], r.level, 0, country);
        if (cost < bestCost) {
          bestCost = cost;
          bestRoom = r;
        }
      }
      if (!bestRoom || cash < bestCost) break;
      cash -= bestCost;
      bestRoom.level += 1;
      grantXp(10); // tuned: 10 XP per room level bought
    }

    // campaign attempts every 5 active minutes; if the next stage is too
    // hard, farm the highest cleared stage (XP floor 5% + gold), as a real
    // player would.
    stageCooldown -= TICK;
    if (stageCooldown <= 0) {
      stageCooldown = 300;
      const nextStage = stagesCleared + 1;
      const canClear = nextStage <= 30 && teamPower(state, playerLevel) >= K * stagePower(country, nextStage);
      const farmStage = canClear ? nextStage : stagesCleared;
      if (farmStage >= 1) {
        const st = (STAGES_BY_COUNTRY[country] ?? []).find((s) => s.stageNum === farmStage);
        cash += st?.rewardGold ?? 0;
        cashEarnedTotal += st?.rewardGold ?? 0;
        grantXp(Math.max(Math.ceil(xpRequiredForLevel(playerLevel) * 0.05), st?.rewardXp ?? 0));
        if (canClear) {
          stagesCleared = nextStage;
          if (process.env.SIM_DEBUG) console.log(country, 'cleared stage', nextStage, 'at', (tSec/86400).toFixed(1), 'days, team', Math.round(teamPower(state, playerLevel)), 'need', Math.round(K * stagePower(country, nextStage)));
          if (stagesCleared === 30 && res.timeTo30StagesSec === null) res.timeTo30StagesSec = tSec;
        }
      }
    }

    if (res.timeTo30StagesSec !== null && tick > 0 && secOfDay > ACTIVE_SEC_PER_DAY - TICK) {
      // finish the day then stop early once country complete
      if (tSec > (res.timeTo30StagesSec ?? 0) + 3600) break;
    }
  }

  res.stagesCleared = stagesCleared;
  res.playerLevel = playerLevel;
  res.endIncomePerSec = Number(state.rooms.reduce((a, r) => a + roomRate(state, r), 0).toFixed(1));
  res.endScale = state.rooms.reduce((a, r) => a + (r.unlocked && r.id !== 'gate' ? Math.min(50, r.level) : 0), 0)
    + Object.values(state.ownedHeroes).reduce((a, o) => a + Math.min(20, o.level), 0);
  return res;
}

function fmt(sec: number | null): string {
  if (sec === null) return 'not reached';
  if (sec < 3600) return `${(sec / 60).toFixed(1)} min`;
  if (sec < 86400) return `${(sec / 3600).toFixed(1)} h`;
  return `${(sec / 86400).toFixed(1)} days`;
}

const global1 = simulate('global');
console.log('=== GLOBAL (fresh F2P) ===');
console.log('(a) afford Room2 x10:', fmt(global1.timeToRoom2x10Sec));
console.log('(b) player level 10:', fmt(global1.timeToLevel10Sec), '| level 20:', fmt(global1.timeToLevel20Sec));
console.log('(c) cash earned in first 1h:', Math.round(global1.cashFirstHour));
console.log('30/30 stages:', fmt(global1.timeTo30StagesSec), '| stages:', global1.stagesCleared, '| playerLv:', global1.playerLevel);
console.log('end income/s:', global1.endIncomePerSec, '| end scale:', global1.endScale);

// USA arrival: heroes kept from Global end state (approximated by signature set),
// fresh rooms/cash. With and without speed-split from selling Global.
const globalHeroes = ROOMS.map((r) => r.signatureHeroId).filter((id) => HERO_BY_ID[id]);
const openedRooms = 11;
const splitPerRoom = (global1.endIncomePerSec / openedRooms) * 1.0; // repeatFactor 1.0, one remaining company
const usaPlain = simulate('usa', { startHeroes: globalHeroes, maxDays: 30, startPlayerLevel: global1.playerLevel, startHeroLevel: 16 });
const usaSplit = simulate('usa', { startHeroes: globalHeroes, inheritedSpeed: splitPerRoom, maxDays: 30, startPlayerLevel: global1.playerLevel, startHeroLevel: 16 });
console.log('=== USA (arrival, heroes kept) ===');
console.log('(c) cash first 1h plain:', Math.round(usaPlain.cashFirstHour), '| with speed-split:', Math.round(usaSplit.cashFirstHour));
console.log('(d) upgrades buyable on arrival: 0 (new company starts $0)');
console.log('(d) afford Room2 x10 plain:', fmt(usaPlain.timeToRoom2x10Sec), '| with speed-split:', fmt(usaSplit.timeToRoom2x10Sec));
console.log('speed-split per room: +$' + splitPerRoom.toFixed(2) + '/s');
console.log('USA 30/30 plain:', fmt(usaPlain.timeTo30StagesSec), '| split:', fmt(usaSplit.timeTo30StagesSec));
console.log('USA stage30 need (K*power):', Math.round(0.25 * stagePower('usa', 30)));
