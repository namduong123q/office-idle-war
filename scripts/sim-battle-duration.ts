// Battle-duration simulation (roster-24 balance check, 4 Dec 2026).
// Model: room-by-room Campaign. Each room's 3 specialty heroes fight the
// invading waves; enemies focus the room's front (tank first). Hero DPS =
// basics (with crit expectation) + skill DPS (damage% / cast interval from
// the per-character mana cap). Enemy DPS declines as the wave thins
// (front-slot attackers only). Healing offsets incoming damage.
// Run: npx tsx scripts/sim-battle-duration.ts

import { HEROES, HERO_BY_ID } from '../src/data/heroes';
import { ENEMY_BY_ID } from '../src/data/enemies';
import { STAGES_BY_COUNTRY } from '../src/data/stages';
import { getEnemyStats, getHeroCombatStats } from '../src/utils/balance';
import { getHeroSkill } from '../src/utils/passives';
import { HeroDef, OwnedHero } from '../src/types/game';

const ROOM_ORDER = ['security', 'reception', 'accounting', 'hr', 'sales', 'it', 'marketing', 'vice_director'];

function castIntervalSec(hero: HeroDef, aspd: number): number {
  // Mana/s at gain-mult 1: 2/s passive + 8 per basic hit + ~2/s from being hit.
  const basePerSec = 4 + 8 * aspd;
  const perSec = basePerSec * (30 / Math.max(8, hero.manaCap ?? 30));
  return 100 / perSec;
}

function heroDps(hero: HeroDef, level: number, stars: number): { dps: number; hp: number; hps: number } {
  const owned: Partial<OwnedHero> = { level, stars, assignedRoomId: hero.specialtyRoom };
  const st = getHeroCombatStats(hero, owned);
  const critMult = 1 + st.crit * (st.critDmg - 1);
  let dps = st.atk * st.aspd * critMult;
  const skill = getHeroSkill(hero);
  const interval = castIntervalSec(hero, st.aspd);
  if (skill.dmgPct) {
    const hits = skill.hits ?? 1;
    const lastMult = skill.lastHitMult ?? 1;
    const totalPct = skill.dmgPct * (hits - 1 + lastMult);
    dps += (st.atk * (totalPct / 100) * (skill.critGuaranteed ? st.critDmg : critMult)) / interval;
  }
  if (skill.dotPct && skill.dotSec) dps += (st.atk * (skill.dotPct / 100) * skill.dotSec) / interval;
  let hps = 0;
  if (hero.role === 'support') {
    hps += 0.06 * st.hp * st.aspd; // basic heal 6% of a typical ally HP pool share
    if (skill.healPct) hps += ((skill.healPct / 100) * st.hp * 2.2) / interval; // room-wide heals cover ~2.2 allies worth
  }
  if (skill.healPct && hero.role !== 'support') hps += ((skill.healPct / 100) * st.hp) / interval;
  if (skill.shieldPct) hps += ((skill.shieldPct / 100) * st.hp * 0.7) / interval; // shield as effective heal
  return { dps, hp: st.hp, hps };
}

interface RoomTeam { dps: number; hpPool: number; hps: number; tankHp: number }

function roomTeam(roomId: string, level: number, stars: number, ownedIds?: Set<string>): RoomTeam {
  const heroes = HEROES.filter(
    (h) => h.country === 'global' && h.specialtyRoom === roomId && (!ownedIds || ownedIds.has(h.id))
  ).slice(0, 3);
  let dps = 0, hpPool = 0, hps = 0, tankHp = 0;
  for (const h of heroes) {
    const r = heroDps(h, level, stars);
    dps += r.dps; hpPool += r.hp; hps += r.hps;
    if (h.role === 'tank') tankHp = Math.max(tankHp, r.hp);
  }
  return { dps, hpPool, hps, tankHp: tankHp || hpPool / Math.max(1, heroes.length) };
}

function simulateStage(stageNum: number, level: number, stars: number, ownedIds?: Set<string>) {
  const stage = STAGES_BY_COUNTRY.global.find((s) => s.stageNum === stageNum)!;
  const waves = stage.waves.map((w) => {
    let hp = 0, atkDps = 0, count = 0;
    for (const g of w.enemies) {
      const def = ENEMY_BY_ID[g.type];
      const st = getEnemyStats(def.baseHp, def.baseAtk, stageNum, 'global', false, def.isBoss);
      hp += st.hp * g.count;
      atkDps += st.atk * 0.9 * g.count;
      count += g.count;
    }
    return { hp, atkDps, count };
  });

  let totalTime = 0;
  let roomsFallen = 0;
  // Waves fight room by room: a wave keeps its remaining HP as it advances.
  const waveState = waves.map((w) => ({ ...w }));
  let waveIdx = 0;
  for (const roomId of ROOM_ORDER) {
    const team = roomTeam(roomId, level, stars, ownedIds);
    if (team.dps <= 0) { roomsFallen++; continue; }
    let roomHp = team.hpPool;
    let roomAlive = true;
    while (waveIdx < waveState.length && roomAlive) {
      const w = waveState[waveIdx];
      if (w.hp <= 0) { waveIdx++; continue; }
      const timeToClear = w.hp / team.dps;
      // Enemy DPS: only enemies in attack range deal damage (~3 front
      // slots, walk-in time + focus fire thinning => ~0.7 decline factor).
      const frontDps = Math.min(w.atkDps, (w.atkDps / Math.max(1, w.count)) * 3);
      const netDps = Math.max(0, frontDps * 0.5 - team.hps);
      const timeToFall = netDps > 0 ? roomHp / netDps : Infinity;
      if (timeToClear <= timeToFall) {
        totalTime += timeToClear;
        roomHp -= netDps * timeToClear;
        w.hp = 0;
        waveIdx++;
      } else {
        totalTime += timeToFall;
        w.hp -= team.dps * timeToFall;
        roomAlive = false;
        roomsFallen++;
      }
    }
    if (waveIdx >= waveState.length) break;
  }
  const won = waveIdx >= waveState.length;
  return { won, totalTime, roomsFallen, poolHp: waves.reduce((a, w) => a + w.hp, 0) };
}

function fmt(sec: number) { return sec >= 60 ? `${Math.floor(sec / 60)}m${Math.round(sec % 60)}s` : `${Math.round(sec)}s`; }

console.log('=== Stage 30 (boss) duration by team level/stars ===');
for (const [lv, stars] of [[12, 1], [15, 2], [18, 2], [20, 3], [20, 5]] as const) {
  const r = simulateStage(30, lv, stars);
  console.log(`Lv${lv} ${stars}★: ${r.won ? 'WIN' : 'LOSE'} in ${fmt(r.totalTime)} (rooms fallen ${r.roomsFallen}, pool ${Math.round(r.poolHp)})`);
}
console.log('=== Stage 1 (Lv1, starter trio) ===');
{
  const r = simulateStage(1, 1, 1, new Set(['iron_gate', 'gate_keeper', 'gate_latch']));
  console.log(`Lv1: ${r.won ? 'WIN' : 'LOSE'} in ${fmt(r.totalTime)} (pool ${Math.round(r.poolHp)})`);
}
console.log('=== Stage 10 / 20 mid-game ===');
for (const [stage, lv, stars] of [[10, 6, 1], [20, 10, 2]] as const) {
  const r = simulateStage(stage, lv, stars);
  console.log(`Stage ${stage} Lv${lv} ${stars}★: ${r.won ? 'WIN' : 'LOSE'} in ${fmt(r.totalTime)} (rooms fallen ${r.roomsFallen})`);
}
console.log('=== Room DPS at Lv20 3★ ===');
for (const roomId of ROOM_ORDER) {
  const t = roomTeam(roomId, 20, 3);
  console.log(`${roomId}: DPS ${Math.round(t.dps)} HP ${Math.round(t.hpPool)} HPS ${Math.round(t.hps)}`);
}
