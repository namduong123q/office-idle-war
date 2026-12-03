// Logic tests for combat core (bundled via esbuild from TS sources)
import { mitigation, physicalDamage, magicDamage, healAmount, shieldAmount, pickEnemyTarget, pickStaffTarget, gainMana, convertOverflowShards, spendShards, isHeroMaxed, pendingWarnings } from './dist-test/combat.mjs';
import { statsAtLevel, SHEET_STAFF, SHEET_ENEMIES, WARNING_ENEMIES, CRIT_MULT } from './dist-test/combatStats.mjs';
import { describeSkill, describePassive } from './dist-test/descriptions.mjs';

let pass = 0, fail = 0;
const ok = (cond, name) => { if (cond) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name); } };

// mitigation = Armor/(Armor+100)
ok(Math.abs(mitigation(100, 0)-0.5)<0.01, 'mitigation 100 armor = 50%');
ok(Math.abs(mitigation(0, 0))<0.01, 'mitigation 0 armor = 0');
// pen subtracts first
const noPen = physicalDamage(100, 100, 100, 0, 0, () => 0.99);
const pen = physicalDamage(100, 100, 100, 50, 0, () => 0.99);
ok(noPen.amount === 50 && pen.amount === 67, `pen math (${noPen.amount}/${pen.amount})`);
// crit 150%
const crit = physicalDamage(100, 100, 0, 0, 0.5, () => 0.1);
ok(crit.isCrit && crit.amount === 150, 'crit = 150% damage');
ok(CRIT_MULT === 1.5, 'CRIT_MULT 1.5');
// growth
const gk = SHEET_STAFF['gate_keeper'].stats;
const gk20 = statsAtLevel(gk, 20);
ok(gk20.hp === 5142, `Gate Keeper Lv20 HP 5142 (got ${gk20.hp})`);
ok(gk20.atk === 237, `Gate Keeper Lv20 ATK 237 (got ${gk20.atk})`);
ok(Math.abs(gk20.crit - 0.145) < 0.01, `GK crit growth (got ${gk20.crit})`);
const ig20 = statsAtLevel(SHEET_STAFF['iron_gate'].stats, 20);
ok(ig20.hp === 6684, `Iron Gate Lv20 HP 6684 (got ${ig20.hp})`);
// heals scale with MATK + % max
ok(healAmount(100, 100, 1000, 500, 0, 0) === 100, 'heal 100% MATK = 100');
ok(healAmount(100, 0, 1000, 500, 5, 0) === 50, 'heal 5% maxHP = 50');
ok(healAmount(0, 0, 1000, 400, 0, 2) === 12, 'heal 2% missing = 12');
// Iron Gate shield 500 at base HP, scales with max HP
ok(shieldAmount(1300, 1300, 500, 0) === 500, 'Iron Gate shield 500 at base');
ok(shieldAmount(2600, 1300, 500, 0) === 1000, 'shield scales with HP growth');
// assassin targeted last
const units = [
  { role: 'assassin', gx: 0, gy: 0, hp: 100, stealthUntil: 0 },
  { role: 'tank', gx: 5, gy: 5, hp: 100, stealthUntil: 0 },
];
ok(pickEnemyTarget(units, 0, 0, 0) === units[1], 'enemy targets tank before assassin');
ok(pickEnemyTarget([units[0]], 0, 0, 0) === units[0], 'assassin targeted when alone');
// staff assassin hunts lowest HP
const enemies = [
  { gx: 0, gy: 0, hp: 500, stealthUntil: 0 },
  { gx: 1, gy: 0, hp: 50, stealthUntil: 0 },
];
ok(pickStaffTarget(enemies, 'assassin', 0, 0, 0) === enemies[1], 'assassin hunts lowest HP');
ok(pickStaffTarget(enemies, 'tank', 0, 0, 0) === enemies[0], 'tank takes nearest');
// mana: +1 dealt, +2 taken, regen, cast at cap
const m = { mana: 0, manaCap: 24 };
gainMana(m, 1); gainMana(m, 2);
ok(m.mana === 3, 'mana +1 hit +2 taken = 3');
for (let i = 0; i < 30; i++) gainMana(m, 1);
ok(m.mana === 24, 'mana caps at 24');
// mana caps by class
ok(SHEET_STAFF['code_wizard'].stats.manaCap === 16, 'mage mana cap 16');
ok(SHEET_STAFF['iron_gate'].stats.manaCap === 45, 'tank mana cap 45');
ok(SHEET_STAFF['ledger_witch'].stats.manaCap === 38, 'shooter mana cap 38');
// universal shards 50%
const conv = convertOverflowShards(25, true);
ok(conv.universalShards === 12 && conv.heroShards === 0, `overflow 25 -> 12 universal (got ${conv.universalShards})`);
const conv2 = convertOverflowShards(25, false);
ok(conv2.heroShards === 25 && conv2.universalShards === 0, 'non-maxed keeps hero shards');
ok(isHeroMaxed(20, 5) && !isHeroMaxed(19, 5) && !isHeroMaxed(20, 4), 'maxed = Lv20 + 5 stars');
// spend 1:1
const spend = spendShards(3, 10, 8);
ok(spend && spend.heroSpent === 3 && spend.universalSpent === 5, 'spend hero first then universal 1:1');
ok(spendShards(3, 4, 8) === null, 'spend fails when insufficient');
// warning once
ok(pendingWarnings(['shredder_golem', 'tax_officer'], WARNING_ENEMIES, {}).join() === 'shredder_golem', 'warning pending first time');
ok(pendingWarnings(['shredder_golem'], WARNING_ENEMIES, { shredder_golem: true }).length === 0, 'warning not repeated');
ok(pendingWarnings(['tax_officer', 'audit_drone'], WARNING_ENEMIES, {}).length === 0, 'minor enemies no warning');
// descriptions carry colored markup with combat numbers
const igDesc = describeSkill(SHEET_STAFF['iron_gate'].skill, 45, 'vi');
ok(igDesc.includes('{shield:500}') && igDesc.includes('{heal:2%}') && igDesc.includes('{shield:2s}'), `Iron Gate desc numbers: ${igDesc}`);
const tsDesc = describeSkill(SHEET_STAFF['team_spirit'].skill, 26, 'en');
ok(tsDesc.includes('{dmg:100%}') && tsDesc.includes('{crit:150%}'), `Team Spirit desc: ${tsDesc}`);
const bossDesc = describeSkill(SHEET_ENEMIES['chief_inspector'].skill, 35, 'vi');
ok(bossDesc.includes('{dmg:200%}') && bossDesc.includes('{debuff:0.8s}'), `Boss desc: ${bossDesc}`);
// healing does not outpace same-level damage (support heal/s vs enemy DPS at Lv10)
const wh10 = statsAtLevel(SHEET_STAFF['warm_heart'].stats, 10);
const healPerSec = (healAmount(wh10.matk, 80, wh10.hp, wh10.hp * 0.5, 0, 0) * wh10.aspd);
const to10 = statsAtLevel(SHEET_ENEMIES['tax_officer'].stats, 10);
const enemyDps = physicalDamage(to10.atk, 100, wh10.armor, 0, 0, () => 0.99).amount * to10.aspd;
ok(healPerSec < enemyDps * 3, `heal/s ${healPerSec.toFixed(0)} vs 3-enemy DPS ${(enemyDps * 3).toFixed(0)} (heal must not outpace 3 attackers)`);
// rarity ordering within role: L shooter > R shooter damage
const lw = SHEET_STAFF['ledger_witch'].stats;
const ts = SHEET_STAFF['team_spirit'].stats;
ok(lw.atk * lw.aspd > ts.atk * ts.aspd * 1.4, 'L shooter DPS > 1.4x R shooter');
// enemy weaker than staff same level (1v1 DPS race, Lv10 tax officer vs gate keeper)
const gk10 = statsAtLevel(gk, 10);
const staffDps = physicalDamage(gk10.atk, 100, to10.armor, 0, 0, () => 0.99).amount * gk10.aspd;
const enemyDpsVsGk = physicalDamage(to10.atk, 100, gk10.armor, 0, 0, () => 0.99).amount * to10.aspd;
ok(gk10.hp / enemyDpsVsGk > to10.hp / staffDps, `staff wins 1v1 (staff TTK ${(to10.hp / staffDps).toFixed(1)}s vs enemy TTK ${(gk10.hp / enemyDpsVsGk).toFixed(1)}s)`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
