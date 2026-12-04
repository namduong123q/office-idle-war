// Room batch-upgrade semantics (Chu chốt 4/12/2026):
//   ×1  = exactly 1 level (if affordable)
//   ×10 = up to 10 levels — buy as many as cash allows (4 levels' worth of
//         cash buys exactly 4 levels), never more than 10
//   MAX = every level cash allows, stopping at the room cap (50)
// Price = cumulative sum of per-level roomUpgradeCost (discount + country
// multiplier included). When cash cannot cover the next level the plan buys
// 0 levels and reports the exact shortfall for the disabled-button reason.
// Run: npx tsx scripts/test-room-upgrade.ts
import {
  ROOM_LEVEL_CAP,
  roomBatchUpgradePlan,
  roomUpgradeCost,
} from '../src/utils/balance';
import { ROOM_BY_ID } from '../src/data/rooms';
import type { CountryId, UpgradeBatch } from '../src/types/game';

let failures = 0;
const check = (name: string, cond: boolean, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`);
  if (!cond) failures++;
};

const def = ROOM_BY_ID['security']; // upgradeBaseCost 12, global ×1
const sumCosts = (fromLv: number, n: number, discount = 0, country: CountryId = 'global') => {
  let s = 0;
  for (let i = 0; i < n; i++) s += roomUpgradeCost(def, fromLv + i, discount, country);
  return s;
};
const plan = (lv: number, batch: UpgradeBatch, cash: number, discount = 0, country: CountryId = 'global') =>
  roomBatchUpgradePlan(def, lv, batch, cash, discount, country);

console.log('=== Room batch upgrade: numeric evidence ===');
console.log(`room=security baseCost=${def.upgradeBaseCost} cap=${ROOM_LEVEL_CAP}`);
console.log(`per-level costs lv1..12: ${Array.from({ length: 12 }, (_, i) => roomUpgradeCost(def, i + 1)).join(', ')}`);

// --- Case 1: low level + plenty of cash, ×10 -> exactly +10, exact total ---
{
  const cash = 1_000_000;
  const p = plan(1, 10, cash);
  const expected = sumCosts(1, 10);
  console.log(`[1] lv1 ×10 cash=${cash}: levels=${p.levelsBought} target=${p.targetLevel} total=${p.totalCost} expected=${expected} cashAfter=${cash - p.totalCost}`);
  check('case1 ×10 buys exactly 10 levels', p.levelsBought === 10 && p.targetLevel === 11);
  check('case1 ×10 total = cumulative sum of 10 level costs', p.totalCost === expected);
  check('case1 cash after = cash - total, never negative', cash - p.totalCost >= 0);
}

// --- Case 2: MAX with limited cash -> stops at cash limit, leftover < next cost ---
{
  const lv = 5;
  const seven = sumCosts(lv, 7);
  const eighth = roomUpgradeCost(def, lv + 7);
  const cash = seven + eighth - 1; // enough for 7, one dollar short of the 8th
  const p = plan(lv, 'MAX', cash);
  const leftover = cash - p.totalCost;
  console.log(`[2] lv${lv} MAX cash=${cash}: levels=${p.levelsBought} target=${p.targetLevel} total=${p.totalCost} leftover=${leftover} nextCost=${p.nextLevelCost}`);
  check('case2 MAX buys exactly the 7 affordable levels', p.levelsBought === 7 && p.targetLevel === lv + 7);
  check('case2 MAX total = cumulative sum of 7 level costs', p.totalCost === seven);
  check('case2 leftover cash < next level cost', leftover >= 0 && p.nextLevelCost !== null && leftover < p.nextLevelCost);
}

// --- Case 3: ×10 with cash for only 4 levels -> buys exactly 4 ---
{
  const lv = 3;
  const four = sumCosts(lv, 4);
  const fifth = roomUpgradeCost(def, lv + 4);
  const pExact = plan(lv, 10, four);
  const pAlmost = plan(lv, 10, four + fifth - 1);
  console.log(`[3] lv${lv} ×10 cash=${four}: levels=${pExact.levelsBought} target=${pExact.targetLevel} total=${pExact.totalCost}; cash=${four + fifth - 1}: levels=${pAlmost.levelsBought}`);
  check('case3 ×10 with 4-level cash buys exactly 4', pExact.levelsBought === 4 && pExact.targetLevel === lv + 4 && pExact.totalCost === four);
  check('case3 ×10 one dollar short of 5th level still buys 4', pAlmost.levelsBought === 4 && pAlmost.totalCost === four);
}

// --- Case 4: cannot afford next level -> 0 levels + exact shortfall reason ---
{
  const lv = 8;
  const next = roomUpgradeCost(def, lv);
  const p = plan(lv, 10, next - 1);
  const pZero = plan(lv, 'MAX', 0);
  console.log(`[4] lv${lv} ×10 cash=${next - 1} nextCost=${next}: levels=${p.levelsBought} total=${p.totalCost} shortfall=${p.shortfall} atCap=${p.atCap}`);
  check('case4 unaffordable next level buys 0', p.levelsBought === 0 && p.totalCost === 0 && p.targetLevel === lv);
  check('case4 shortfall = nextCost - cash (disabled-button reason)', p.shortfall === 1 && p.nextLevelCost === next && p.atCap === false);
  check('case4 zero cash: shortfall = full next cost', pZero.levelsBought === 0 && pZero.shortfall === next);
}

// --- Case 5: level cap 50 ---
{
  const rich = 1_000_000_000;
  const p49 = plan(49, 'MAX', rich);
  const p45 = plan(45, 10, rich);
  const p50a = plan(50, 'MAX', rich);
  const p50b = plan(50, 1, rich);
  console.log(`[5] lv49 MAX: levels=${p49.levelsBought} target=${p49.targetLevel}; lv45 ×10: levels=${p45.levelsBought} target=${p45.targetLevel}; lv50 MAX: levels=${p50a.levelsBought} atCap=${p50a.atCap}`);
  check('case5 MAX from 49 stops at cap 50 (+1)', p49.levelsBought === 1 && p49.targetLevel === 50 && p49.atCap === true);
  check('case5 ×10 from 45 buys only 5 (cap)', p45.levelsBought === 5 && p45.targetLevel === 50);
  check('case5 at cap 50 nothing is bought (no overshoot to 51)', p50a.levelsBought === 0 && p50b.levelsBought === 0 && p50a.nextLevelCost === null && p50a.atCap === true);
}

// --- Case 6: ×1 exactness ---
{
  const lv = 6;
  const next = roomUpgradeCost(def, lv);
  const p = plan(lv, 1, next);
  const pShort = plan(lv, 1, next - 1);
  console.log(`[6] lv${lv} ×1 cash=${next}: levels=${p.levelsBought} total=${p.totalCost}; cash=${next - 1}: levels=${pShort.levelsBought} shortfall=${pShort.shortfall}`);
  check('case6 ×1 with exact cash buys 1 at next-level cost', p.levelsBought === 1 && p.totalCost === next && p.targetLevel === lv + 1);
  check('case6 ×1 one dollar short buys 0', pShort.levelsBought === 0 && pShort.shortfall === 1);
}

// --- Case 7: discount + country multiplier stay inside the cumulative sum ---
{
  const lv = 4;
  const discount = 0.2;
  const country: CountryId = 'usa';
  const p = plan(lv, 10, 1_000_000, discount, country);
  const expected = sumCosts(lv, 10, discount, country);
  const plain = sumCosts(lv, 10, 0, 'global');
  console.log(`[7] lv${lv} ×10 discount=20% country=usa: total=${p.totalCost} expected=${expected} plainGlobal=${plain}`);
  check('case7 discounted/country total = cumulative per-level sum', p.levelsBought === 10 && p.totalCost === expected);
  check('case7 discount+country actually change the price', p.totalCost !== plain);
}

// --- Case 8: batch 50 (type exists) follows the same partial semantics ---
{
  const lv = 1;
  const twelve = sumCosts(lv, 12);
  const p = plan(lv, 50, twelve);
  console.log(`[8] lv${lv} ×50 cash=${twelve}: levels=${p.levelsBought} total=${p.totalCost}`);
  check('case8 ×50 with 12-level cash buys exactly 12', p.levelsBought === 12 && p.totalCost === twelve);
}

// --- Case 9: MAX and ×10 agree when cash covers exactly 10 but not 11 ---
{
  const lv = 2;
  const ten = sumCosts(lv, 10);
  const p10 = plan(lv, 10, ten);
  const pMax = plan(lv, 'MAX', ten);
  console.log(`[9] lv${lv} cash=${ten}: ×10 levels=${p10.levelsBought}, MAX levels=${pMax.levelsBought}, totals ${p10.totalCost}/${pMax.totalCost}`);
  check('case9 ×10 and MAX both buy 10 at exactly-10 cash', p10.levelsBought === 10 && pMax.levelsBought === 10 && p10.totalCost === pMax.totalCost);
}

if (failures > 0) {
  console.error(`\nROOM UPGRADE TEST FAILED: ${failures} failure(s)`);
  process.exit(1);
}
console.log('\nROOM UPGRADE TEST PASSED: ×1/×10/MAX semantics verified numerically.');
