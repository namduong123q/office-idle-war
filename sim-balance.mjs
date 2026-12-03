// Balance simulation: F2P + light spender progression, battle calibration, pack Monte Carlo.
import * as B from './dist-test/balance.mjs';
import { STAGES_BY_COUNTRY } from './dist-test/stages.mjs';
import { ROOMS, ROOM_BY_ID } from './dist-test/rooms.mjs';
import { HEROES, HERO_BY_ID } from './dist-test/heroes.mjs';
import { ENEMY_BY_ID } from './dist-test/enemies.mjs';
import { SHEET_STAFF, SHEET_ENEMIES, ROLE_SKILL } from './dist-test/combatStats.mjs';
import { physicalDamage, magicDamage, healAmount, pickEnemyTarget, pickStaffTarget } from './dist-test/combat.mjs';

// Seeded RNG for reproducibility
let seed = 1234567;
const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

// ---------- Battle simulation (simplified positioning, real stats/skills) ----------
function simulateBattle(squad, stage, country, enemyScale = { hp: 1.0, atk: 1.0 }) {
  if (typeof enemyScale === 'number') enemyScale = { hp: enemyScale, atk: enemyScale };
  // squad: [{heroId, level, stars}]
  const units = squad.map((s, i) => {
    const def = HERO_BY_ID[s.heroId];
    const owned = { heroId: s.heroId, level: s.level, stars: s.stars, shards: 0, assignedRoomId: def.specialtyRoom, equipment: {} };
    const st = B.getHeroCombatStats(def, owned, {});
    const sheet = SHEET_STAFF[s.heroId];
    return {
      uid: 'u' + i, role: def.role, gx: 0, gy: i * 0.5, hp: st.hp, maxHp: st.hp,
      stats: st.full, skill: sheet ? sheet.skill : ROLE_SKILL[def.role],
      mana: 0, manaCap: st.manaCap, cd: 0.2, shield: 0, shieldUntil: 0, stunUntil: 0, stacks: 0, stealthUntil: 0,
    };
  });
  let enemies = [];
  let waveIdx = 0, waveTimer = 0, t = 0;
  const dt = 0.2;
  const spawnWave = () => {
    const wave = stage.waves[waveIdx];
    waveIdx++;
    waveTimer = wave.delaySec;
    let idx = 0;
    for (const g of wave.enemies) {
      const def = ENEMY_BY_ID[g.type];
      const es = B.getEnemyFullStats(g.type, def.baseHp, def.baseAtk, stage.stageNum, country, def.isElite, def.isBoss);
      const sheetE = SHEET_ENEMIES[g.type];
      for (let c = 0; c < g.count; c++) {
        enemies.push({
          uid: `e${waveIdx}_${idx}`, type: g.type, gx: 2, gy: idx * 0.4,
          hp: es.hp * enemyScale.hp, maxHp: es.hp * enemyScale.hp,
          stats: { ...es, atk: Math.round(es.atk * enemyScale.atk), matk: Math.round(es.matk * enemyScale.atk) },
          skill: sheetE ? sheetE.skill : { id: 'none' }, passive: sheetE ? sheetE.passive : { id: 'none' },
          mana: 0, cd: 0.3, stunUntil: 0, slowUntil: 0, slowPct: 0, stealthUntil: sheetE?.passive.stealthEntrySec ? t + sheetE.passive.stealthEntrySec : 0,
          firstHitDone: !sheetE?.passive.firstHitMult, phaseDmgPct: 0, bossPhase: 1, isBoss: Boolean(def.isBoss), marks: 0, coinHits: 0,
        });
        idx++;
      }
    }
  };
  const dmgEnemy = (u, e, pct, kind, gc = false) => {
    const res = kind === 'physical'
      ? physicalDamage(u.stats.atk, pct, e.stats.armor, u.stats.pen, u.stats.crit, rng, gc)
      : magicDamage(u.stats.matk, pct, e.stats.mr, u.stats.mpen, u.stats.crit, rng, gc);
    e.hp -= res.amount;
    u.mana = Math.min(u.manaCap, u.mana + 1);
  };
  const dmgUnit = (e, u, pct, kind) => {
    let mult = 1 + e.phaseDmgPct / 100;
    if (e.passive.firstHitMult && !e.firstHitDone) { mult *= e.passive.firstHitMult; e.firstHitDone = true; }
    const res = kind === 'physical'
      ? physicalDamage(e.stats.atk * mult, pct, u.stats.armor, e.stats.pen, e.stats.crit, rng)
      : magicDamage(e.stats.matk * mult, pct, u.stats.mr, e.stats.mpen, e.stats.crit, rng);
    let amt = res.amount;
    if (u.shield > 0) { const ab = Math.min(u.shield, amt); u.shield -= ab; amt -= ab; }
    u.hp -= amt;
    u.mana = Math.min(u.manaCap, u.mana + 2);
  };
  while (t < 600) {
    t += dt;
    if (waveIdx < stage.waves.length) { waveTimer -= dt; if (waveTimer <= 0) spawnWave(); }
    // enemies
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      e.mana = Math.min(e.stats.manaCap, e.mana + dt);
      if (e.skill.id !== 'none' && e.mana >= e.stats.manaCap) {
        e.mana = 0;
        for (const u of units) if (u.hp > 0) { if (e.skill.dmgPctAtk) dmgUnit(e, u, e.skill.dmgPctAtk, 'physical'); if (e.skill.stunSec && u.hp > 0) u.stunUntil = t + e.skill.stunSec; }
      }
      if (e.isBoss && e.passive.bossPhaseHpStepPct) {
        const steps = Math.floor((1 - e.hp / e.maxHp) / ((e.passive.bossPhaseHpStepPct ?? 20) / 100));
        if (steps > e.bossPhase - 1) { e.bossPhase = steps + 1; e.phaseDmgPct = steps * (e.passive.bossPhaseDmgPct ?? 10); }
      }
      if (t < e.stunUntil) continue;
      const tgt = pickEnemyTarget(units, e.gx, e.gy, t);
      if (!tgt) return { won: false, time: t };
      e.cd -= dt;
      if (e.cd <= 0) {
        e.cd = 1 / e.stats.aspd;
        const kind = e.stats.matk > e.stats.atk ? 'magic' : 'physical';
        dmgUnit(e, tgt, 100, kind);
        if (e.passive.basicSlowPct && tgt.hp > 0) { /* slow approx: delay next cd */ tgt.cd += 0.2; }
      }
    }
    // units
    for (const u of units) {
      if (u.hp <= 0) continue;
      if (u.shield > 0 && t >= u.shieldUntil) u.shield = 0;
      u.mana = Math.min(u.manaCap, u.mana + dt);
      if (t < u.stunUntil) continue;
      const tgt = pickStaffTarget(enemies, u.role, u.gx, u.gy, t);
      if (!tgt) continue;
      if (u.mana >= u.manaCap || (u.skill.stacksToCast && u.stacks >= u.skill.stacksToCast)) {
        u.mana = 0; u.stacks = 0;
        const sk = u.skill;
        const alive = enemies.filter((e) => e.hp > 0);
        const lowAlly = units.filter((x) => x.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (sk.healPctMatk || sk.healPctMaxHp || sk.healPctMissingHp) {
          const targets = sk.radius ? units.filter((x) => x.hp > 0) : lowAlly ? [lowAlly] : [];
          for (const a of targets) a.hp = Math.min(a.maxHp, a.hp + healAmount(u.stats.matk, sk.healPctMatk ?? 0, a.maxHp, a.hp, sk.healPctMaxHp ?? 0, sk.healPctMissingHp ?? 0));
        }
        if (sk.shieldFlatBase || sk.shieldPctMaxHp) { u.shield = Math.max(u.shield, (sk.shieldFlatBase ?? 0) * (u.maxHp / (SHEET_STAFF[u.uid ? '' : '']?.stats.hp ?? u.maxHp)) + (u.maxHp * (sk.shieldPctMaxHp ?? 0)) / 100); u.shieldUntil = t + (sk.shieldSec ?? 4); }
        if (sk.coins && sk.dmgPctAtk) {
          for (let i = 0; i < sk.coins && alive.length; i++) { const e = alive[Math.floor(rng() * alive.length)]; if (e.hp > 0) { e.coinHits++; dmgEnemy(u, e, sk.dmgPctAtk, 'physical'); if (sk.stunCoinThreshold && e.coinHits >= sk.stunCoinThreshold) { e.stunUntil = t + (sk.stunSec ?? 0.4); e.coinHits = 0; } } }
        } else if (sk.dmgPctAtk || sk.dmgPctMatk) {
          const kind = sk.dmgPctMatk ? 'magic' : 'physical';
          const pct = sk.dmgPctMatk ?? sk.dmgPctAtk;
          const targets = sk.radius ? alive : [tgt];
          for (const e of targets) for (let h = 0; h < (sk.hits ?? 1); h++) { if (e.hp <= 0) break; dmgEnemy(u, e, pct * (h === (sk.hits ?? 1) - 1 && sk.lastHitMult ? sk.lastHitMult : 1), kind, sk.guaranteedCrit); if (sk.stunSec && e.hp > 0) e.stunUntil = t + sk.stunSec; }
        }
        if (sk.tickPctAtk || sk.tickPctMatk) {
          const kind = sk.tickPctMatk ? 'magic' : 'physical';
          const ticks = Math.floor((sk.durationSec ?? 3) / (sk.tickSec ?? 0.5));
          for (let i = 0; i < ticks; i++) for (const e of alive) if (e.hp > 0) dmgEnemy(u, e, (sk.tickPctMatk ?? sk.tickPctAtk) * 0.5, kind);
        }
        u.cd = 1 / u.stats.aspd;
        continue;
      }
      u.cd -= dt;
      if (u.cd > 0) continue;
      u.cd = 1 / u.stats.aspd;
      u.stacks++;
      const hurt = units.filter((x) => x.hp > 0 && x.hp < x.maxHp * 0.92).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      const sheet = SHEET_STAFF[Object.keys(SHEET_STAFF).find((k) => SHEET_STAFF[k].skill === u.skill) ?? ''];
      if (sheet?.passive.basicHealPctMatk && hurt) { hurt.hp = Math.min(hurt.maxHp, hurt.hp + healAmount(u.stats.matk, sheet.passive.basicHealPctMatk, hurt.maxHp, hurt.hp)); u.mana = Math.min(u.manaCap, u.mana + 1); continue; }
      let pct = 100; let kind = u.stats.matk > u.stats.atk && (u.role === 'mage' || sheet?.passive.basicMagic) ? 'magic' : 'physical';
      if (sheet?.passive.basicDmgPctMatk && u.role === 'support') { kind = 'magic'; pct = sheet.passive.basicDmgPctMatk; }
      if (sheet?.passive.everyNthHitN && u.stacks % sheet.passive.everyNthHitN === 0) pct *= sheet.passive.everyNthHitMult ?? 2;
      if (sheet?.passive.executeBonusPct && tgt.hp / tgt.maxHp < (sheet.passive.executeThresholdPct ?? 30) / 100) pct *= 1 + sheet.passive.executeBonusPct / 100;
      if (u.stacks >= 5 && !u.skill.stacksToCast && !sheet?.passive.stackDmgPct) { pct *= 2; u.stacks = 0; }
      dmgEnemy(u, tgt, pct, kind);
      if (sheet?.passive.markStacks && tgt.hp > 0) { tgt.marks++; if (tgt.marks >= sheet.passive.markStacks) { tgt.marks = 0; dmgEnemy(u, tgt, sheet.passive.markDetonatePctAtk ?? 120, 'physical'); } }
    }
    enemies = enemies.filter((e) => e.hp > 0);
    if (!units.some((u) => u.hp > 0)) return { won: false, time: t };
    if (waveIdx >= stage.waves.length && enemies.length === 0) return { won: true, time: t, hpLeft: units.reduce((a, u) => a + Math.max(0, u.hp), 0) / units.reduce((a, u) => a + u.maxHp, 0) };
  }
  return { won: false, time: t };
}

// ---------- Battle calibration checks ----------
console.log('=== BATTLE CALIBRATION (ENEMY_SCALE = 1.0) ===');
const globalStages = STAGES_BY_COUNTRY['global'];
const usaStages = STAGES_BY_COUNTRY['usa'];
const starterSquad = [
  { heroId: 'gate_keeper', level: 1, stars: 1 },
  { heroId: 'iron_gate', level: 1, stars: 1 },
  { heroId: 'warm_heart', level: 1, stars: 1 },
];
for (const s of [1, 3, 5, 10]) {
  const r = simulateBattle(starterSquad, globalStages[s - 1], 'global');
  console.log(`Global stage ${s} starter squad Lv1: ${r.won ? 'WIN' : 'LOSE'} (${r.time.toFixed(0)}s${r.hpLeft ? ', HP left ' + Math.round(r.hpLeft * 100) + '%' : ''})`);
}
// Mid squad ~ stage 20 (heroes unlocked by stage unlocks + packs)
const midSquad = [
  { heroId: 'iron_gate', level: 10, stars: 2 }, { heroId: 'warm_heart', level: 10, stars: 2 },
  { heroId: 'stamp_master', level: 10, stars: 2 }, { heroId: 'code_wizard', level: 10, stars: 2 },
  { heroId: 'team_spirit', level: 10, stars: 2 }, { heroId: 'gate_keeper', level: 10, stars: 2 },
];
for (const s of [15, 20, 25, 30]) {
  const r = simulateBattle(midSquad, globalStages[s - 1], 'global');
  console.log(`Global stage ${s} mid squad Lv10 2★: ${r.won ? 'WIN' : 'LOSE'} (${r.time.toFixed(0)}s${r.hpLeft ? ', HP left ' + Math.round(r.hpLeft * 100) + '%' : ''})`);
}
// USA stage 30 boss, F2P no-Heroic endgame squad
const f2pSquad = [
  { heroId: 'iron_gate', level: 18, stars: 4 }, { heroId: 'warm_heart', level: 18, stars: 4 },
  { heroId: 'stamp_master', level: 18, stars: 4 }, { heroId: 'code_wizard', level: 18, stars: 4 },
  { heroId: 'ledger_witch', level: 18, stars: 3 }, { heroId: 'viral_queen', level: 18, stars: 3 },
  { heroId: 'strategist', level: 18, stars: 4 }, { heroId: 'team_spirit', level: 18, stars: 4 },
];
for (const scale of [{hp:0.45,atk:0.30},{hp:0.55,atk:0.32},{hp:0.65,atk:0.35},{hp:0.5,atk:0.28}]) {
  const r = simulateBattle(f2pSquad, usaStages[29], 'usa', scale);
  const r2 = simulateBattle(f2pSquad, globalStages[29], 'global', scale);
  const r3 = simulateBattle(midSquad, globalStages[19], 'global', scale);
  const r4 = simulateBattle(midSquad, globalStages[29], 'global', scale);
  console.log(`scale hp${scale.hp}/atk${scale.atk}: USA30 F2P18 ${r.won ? 'WIN' : 'LOSE'} ${r.time.toFixed(0)}s${r.hpLeft ? ' hp' + Math.round(r.hpLeft * 100) + '%' : ''} | Global30 F2P18 ${r2.won ? 'WIN' : 'LOSE'} ${r2.time.toFixed(0)}s${r2.hpLeft ? ' hp' + Math.round(r2.hpLeft * 100) + '%' : ''} | Global20 mid10 ${r3.won ? 'WIN' : 'LOSE'} ${r3.time.toFixed(0)}s | Global30 mid10 ${r4.won ? 'WIN' : 'LOSE'} ${r4.time.toFixed(0)}s`);
}
const f2pMaxSquad = f2pSquad.map((x) => ({ ...x, level: 20, stars: 5 }));
for (const scale of [{hp:0.55,atk:0.32},{hp:0.65,atk:0.35},{hp:0.75,atk:0.38}]) {
  const r = simulateBattle(f2pMaxSquad, usaStages[29], 'usa', scale);
  const r2 = simulateBattle(f2pSquad, usaStages[29], 'usa', scale);
  console.log(`scale hp${scale.hp}/atk${scale.atk}: USA30 Lv20-5star ${r.won ? 'WIN' : 'LOSE'} ${r.time.toFixed(0)}s${r.hpLeft ? ' hp' + Math.round(r.hpLeft * 100) + '%' : ''} | USA30 Lv18 ${r2.won ? 'WIN' : 'LOSE'} ${r2.time.toFixed(0)}s`);
}
// Formation pressure: 1-staff vs full squad at stage 15
const solo = simulateBattle([{ heroId: 'iron_gate', level: 12, stars: 3 }], globalStages[14], 'global');
console.log(`Global stage 15 solo Iron Gate Lv12: ${solo.won ? 'WIN' : 'LOSE'} (formation pressure ${solo.won ? 'WEAK' : 'OK'})`);

// ---------- Pack Monte Carlo ----------
console.log('\n=== PACK MONTE CARLO ===');
const RUNS = 4000;
function simRegular() {
  let pity = 0; const shards = {}; let cards = 0;
  const legendaryPool = HEROES.filter((h) => h.rarity === 'legendary');
  while (cards < 5000) {
    cards++;
    const roll = B.rollRegularRarity(pity); pity = roll.pity;
    const pool = HEROES.filter((h) => h.rarity === roll.rarity);
    const hero = pool[Math.floor(rng() * pool.length)];
    shards[hero.id] = (shards[hero.id] ?? 0) + B.SHARD_PER_CARD[roll.rarity];
    if (roll.rarity === 'legendary' && shards[hero.id] >= 50) return { cards, hero: hero.id };
  }
  return { cards, hero: null };
}
function simEvent() {
  let pity = 0; let cards = 0; let packs = 0; let limitedShards = 0; const milestones = new Set();
  const limitedId = B.getLimitedHeroicId(0);
  while (packs < 500) {
    packs++;
    for (let i = 0; i < 10; i++) {
      cards++;
      const roll = B.rollEventRarity(pity); pity = roll.pity;
      if (roll.rarity === 'heroic') limitedShards += 50;
    }
    if (packs >= 20 && !milestones.has(20)) { milestones.add(20); packs -= 2; } // 2 free packs
    if (packs >= 50 && !milestones.has(50)) { milestones.add(50); limitedShards += 50; }
    if (packs >= 100 && !milestones.has(100)) { milestones.add(100); limitedShards += 100; }
    if (limitedShards >= 100) return { packs, cards };
  }
  return { packs, cards };
}
const regResults = Array.from({ length: RUNS }, simRegular).map((r) => r.cards).sort((a, b) => a - b);
const evResults = Array.from({ length: RUNS }, simEvent).map((r) => r.packs).sort((a, b) => a - b);
const med = (a) => a[Math.floor(a.length / 2)];
const p90 = (a) => a[Math.floor(a.length * 0.9)];
console.log(`Regular: cards to first Legendary unlock — median ${med(regResults)}, p90 ${p90(regResults)}, mean ${Math.round(regResults.reduce((a, b) => a + b, 0) / RUNS)}`);
console.log(`  = ${(med(regResults) / 10).toFixed(1)} packs of 10 (700 gems) ≈ ${Math.round(med(regResults) / 10) * 700} gems median`);
console.log(`Event: packs to Heroic unlock — median ${med(evResults)}, p90 ${p90(evResults)}, mean ${(evResults.reduce((a, b) => a + b, 0) / RUNS).toFixed(1)}`);
console.log(`  = ${med(evResults) * 300} gems median (300/pack)`);
const F2P_GEMS_DAY = 98; // wheel 5×(125/8≈15.6)=78 + missions/pass ≈20
console.log(`F2P gem income ≈${F2P_GEMS_DAY}/day → Legendary unlock ≈${Math.round((med(regResults) / 10 * 700) / F2P_GEMS_DAY)} days; Heroic ≈${Math.round((med(evResults) * 300) / F2P_GEMS_DAY)} days (within 30-day season: ${med(evResults) * 300 / F2P_GEMS_DAY <= 30 ? 'YES' : 'NO'})`);

// ---------- Economy / progression simulation ----------
console.log('\n=== PROGRESSION SIMULATION ===');
function incomePerSec(rooms, owned, country) {
  let total = 0;
  for (const r of rooms) {
    if (!r.unlocked || r.id === 'gate') continue;
    const def = ROOM_BY_ID[r.id];
    const staff = Object.values(owned).filter((o) => o.assignedRoomId === r.id);
    const stateLike = { relics: {}, vipLevel: 0, monthlyCardExpiresAt: 0, motivationBoostUntil: 0, activeCountry: country };
    const payout = B.roomCyclePayout(def, r, staff, stateLike);
    const cycle = B.roomEffectiveCycleSec(def, r, staff, {}, false, 0);
    total += payout / cycle;
  }
  return total;
}
function simulateProgression({ playMinPerDay, spender }) {
  const country = 'global';
  const rooms = ROOMS.map((d) => ({ id: d.id, unlocked: d.id === 'gate' || d.id === 'security', level: 1, trapLevel: 1, storedCash: 0, vaultMult: 1 }));
  let cash = 0, gems = 0, playerLevel = 1, playerXp = 0, stage = 1;
  const owned = {};
  const shards = {};
  const milestones = [];
  const addMilestone = (day, label) => milestones.push({ day, label });
  const gainXp = (xp) => { playerXp += xp; while (playerXp >= B.xpRequiredForLevel(playerLevel)) { playerXp -= B.xpRequiredForLevel(playerLevel); playerLevel++; addMilestone(dayFrac, `Player Lv${playerLevel}`); } };
  // starter heroes: signature of security (iron_gate?) — game starts with gate_keeper? use security signature
  const startHero = ROOM_BY_ID['security'].signatureHeroId;
  owned[startHero] = { heroId: startHero, level: 1, stars: 1, shards: 0, assignedRoomId: 'security', equipment: {} };
  addMilestone(0, `Start: ${startHero}`);
  let dayFrac = 0;
  const maxDays = 120;
  let lastStageAttemptDay = -1;
  let prevIps = 0;
  while (dayFrac < maxDays && stage <= 30) {
    // offline accrual from yesterday's closing income (none on day 0)
    const activeSec = playMinPerDay * 60;
    const offlineSec = Math.min(12 * 3600, 86400 - activeSec);
    cash += prevIps * offlineSec * 0.5;
    cash += incomePerSec(rooms, owned, country) * activeSec;
    gems += F2P_GEMS_DAY + (spender ? 40 : 0); // monthly card ≈1200/30=40/day equiv
    // buy packs with gems (10-pack 1000)
    while (gems >= 700) {
      gems -= 700;
      let pity = 0;
      for (let i = 0; i < 10; i++) {
        const roll = B.rollRegularRarity(pity); pity = roll.pity;
        const pool = HEROES.filter((h) => h.rarity === roll.rarity && h.country === 'global');
        const hero = pool[Math.floor(rng() * pool.length)];
        shards[hero.id] = (shards[hero.id] ?? 0) + B.SHARD_PER_CARD[roll.rarity];
      }
    }
    // spend cash greedily: unlock rooms first, then best-payback upgrade, hero unlock/level
    let acted = true, guard = 0;
    while (acted && guard++ < 60) {
      acted = false;
      const nextRoom = rooms.find((r) => !r.unlocked);
      if (nextRoom) {
        const cost = ROOM_BY_ID[nextRoom.id].unlockCost;
        if (cash >= cost) {
          cash -= cost; nextRoom.unlocked = true; acted = true;
          addMilestone(dayFrac, `Room opened: ${nextRoom.id}`);
          const sig = ROOM_BY_ID[nextRoom.id].signatureHeroId;
          if (sig && !owned[sig] && (shards[sig] ?? 0) >= B.UNLOCK_SHARDS[HERO_BY_ID[sig].rarity] && cash >= B.heroUnlockCash(HERO_BY_ID[sig].rarity, country)) {
            cash -= B.heroUnlockCash(HERO_BY_ID[sig].rarity, country);
            shards[sig] -= B.UNLOCK_SHARDS[HERO_BY_ID[sig].rarity];
            owned[sig] = { heroId: sig, level: 1, stars: 1, shards: shards[sig], assignedRoomId: nextRoom.id, equipment: {} };
            addMilestone(dayFrac, `Hero unlocked: ${sig}`);
          }
          continue;
        }
      }
      // hero unlocks (any affordable)
      for (const h of HEROES.filter((x) => x.country === 'global' && !owned[x.id])) {
        const need = B.UNLOCK_SHARDS[h.rarity];
        const cost = B.heroUnlockCash(h.rarity, country);
        if ((shards[h.id] ?? 0) >= need && cash >= cost) {
          cash -= cost; shards[h.id] -= need;
          owned[h.id] = { heroId: h.id, level: 1, stars: 1, shards: shards[h.id], assignedRoomId: h.specialtyRoom, equipment: {} };
          addMilestone(dayFrac, `Hero unlocked: ${h.id} (${h.rarity})`);
          acted = true;
        }
      }
      // best payback room upgrade
      let best = null;
      for (const r of rooms) {
        if (!r.unlocked || r.id === 'gate' || r.level >= 50) continue;
        const def = ROOM_BY_ID[r.id];
        const cost = B.roomUpgradeCost(def, r.level, 0, country);
        if (cost > cash) continue;
        const staff = Object.values(owned).filter((o) => o.assignedRoomId === r.id);
        const stateLike = { relics: {}, vipLevel: 0, monthlyCardExpiresAt: 0, motivationBoostUntil: 0, activeCountry: country };
        const before = B.roomCyclePayout(def, r, staff, stateLike);
        const after = B.roomCyclePayout(def, { ...r, level: r.level + 1 }, staff, stateLike);
        const gain = after - before;
        if (gain > 0 && (!best || cost / gain < best.ratio)) best = { r, cost, ratio: cost / gain };
      }
      if (best) { cash -= best.cost; best.r.level++; gainXp(15); acted = true; continue; }
      // hero level up (cheapest)
      for (const o of Object.values(owned)) {
        if (o.level >= 20) continue;
        const h = HERO_BY_ID[o.heroId];
        const need = B.heroLevelUpShards(o.level, h.rarity);
        const cost = B.heroUpgradeCost(o.level, h.rarity, country);
        if ((shards[o.heroId] ?? 0) >= need && cash >= cost) {
          cash -= cost; shards[o.heroId] -= need; o.level++; gainXp(6); acted = true;
          if (o.level % 5 === 0) addMilestone(dayFrac, `${o.heroId} Lv${o.level}`);
          break;
        }
      }
    }
    // chest shards from wheel keys (~+8/day) + pass free track (~+2/day)
    {
      const poolAll = HEROES.filter((h) => h.country === 'global');
      for (let i = 0; i < 2; i++) { const h = poolAll[Math.floor(rng() * poolAll.length)]; shards[h.id] = (shards[h.id] ?? 0) + 5; }
    }
    // attempt stages up to 3x per day (retries within a session)
    for (let attempt = 0; attempt < 3 && stage <= 30; attempt++) {
      const squadHeroes = Object.values(owned).sort((a, b) => b.level - a.level).slice(0, STAGES_BY_COUNTRY[country][stage - 1].slotsAvailable)
        .map((o) => ({ heroId: o.heroId, level: o.level, stars: o.stars }));
      const r = simulateBattle(squadHeroes, STAGES_BY_COUNTRY[country][stage - 1], country, { hp: 0.6, atk: 0.34 });
      if (r.won) {
        cash += STAGES_BY_COUNTRY[country][stage - 1].rewardGold;
        { const pool = HEROES.filter((h) => h.country === country && h.rarity !== 'heroic'); const pick = pool[Math.floor(rng() * pool.length)]; if (pick) shards[pick.id] = (shards[pick.id] ?? 0) + (stage === 30 ? 25 : 10); }
        gainXp(STAGES_BY_COUNTRY[country][stage - 1].rewardXp);
        const unlockId = STAGES_BY_COUNTRY[country][stage - 1].unlockHeroId;
        if (unlockId && !owned[unlockId]) {
          owned[unlockId] = { heroId: unlockId, level: 1, stars: 1, shards: 0, assignedRoomId: HERO_BY_ID[unlockId].specialtyRoom, equipment: {} };
          addMilestone(dayFrac, `Stage ${stage} hero: ${unlockId}`);
        }
        addMilestone(dayFrac, `Stage ${stage} cleared`);
        stage++;
      } else break;
    }
    prevIps = incomePerSec(rooms, owned, country);
    dayFrac += 1;
  }
  return { milestones, stage, playerLevel, days: dayFrac };
}
for (const [label, cfg] of [['F2P 30min/day', { playMinPerDay: 30, spender: false }], ['F2P 1h/day', { playMinPerDay: 60, spender: false }], ['F2P 2h/day', { playMinPerDay: 120, spender: false }], ['Light spender 1h/day', { playMinPerDay: 60, spender: true }]]) {
  const runs = [0, 1, 2].map((i) => { seed = 424242 + i * 7919; return simulateProgression(cfg); });
  const r = runs.sort((a, b) => a.days - b.days)[1];
  console.log(`\n[median of 3 seeds: stage30 days ${runs.map((x) => x.days).join('/')}]`);
  console.log(`\n--- ${label}: reached stage ${r.stage - 1}/30, player Lv${r.playerLevel}, in ${r.days} days ---`);
  const key = r.milestones.filter((m) => /Room opened|Stage (10|20|30) cleared|Hero unlocked: (ledger|viral|chief|aegis)|Player Lv(5|10|15|20)/.test(m.label));
  for (const m of key.slice(0, 30)) console.log(`  day ${m.day.toFixed(0)}: ${m.label}`);
  // session milestone density: milestones per day in first 14 days
  const early = r.milestones.filter((m) => m.day < 14).length;
  console.log(`  milestones in first 14 days: ${early} (≈${(early / 14).toFixed(1)}/day)`);
}
