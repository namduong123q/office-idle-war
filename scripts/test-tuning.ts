// Tuning invariants: the numbers players are promised must match the code.
// Run: npx tsx scripts/test-tuning.ts
import {
  PITY_EVENT_HARD,
  PITY_EVENT_SOFT_START,
  PITY_LEGENDARY_HARD,
  PITY_LEGENDARY_SOFT_START,
  branchOpenCost,
  rollCountryRarity,
  rollEventRarity,
  rollFreeDailyRarity,
  rollPremiumRarity,
  rollRegularRarity,
  xpRequiredForLevel,
} from '../src/utils/balance';
import { COUNTRIES, countryFactor } from '../src/data/countries';
import { stackDamageMult, stackManaMult, STACK_MAX } from '../src/utils/combat';
import { statsAtLevel, SHEET_STAFF } from '../src/data/combatStats';

let failures = 0;
const check = (name: string, cond: boolean, extra = '') => {
  if (cond) console.log('PASS', name);
  else { failures++; console.log('FAIL', name, extra); }
};

// --- Pity: hard guarantees land exactly on the advertised card ---
check('regular hard pity on advertised card', rollRegularRarity(PITY_LEGENDARY_HARD - 1).rarity === 'legendary');
check('premium hard pity on advertised card', rollPremiumRarity(PITY_LEGENDARY_HARD - 1, false).rarity === 'legendary');
check('country hard pity on advertised card', rollCountryRarity(PITY_LEGENDARY_HARD - 1).rarity === 'legendary');
check('free-daily hard pity on advertised card', rollFreeDailyRarity(PITY_LEGENDARY_HARD - 1).rarity === 'legendary');
check('event hard pity on advertised card', rollEventRarity(PITY_EVENT_HARD - 1).rarity === 'heroic');
check('soft pity starts before hard pity', PITY_LEGENDARY_SOFT_START < PITY_LEGENDARY_HARD && PITY_EVENT_SOFT_START < PITY_EVENT_HARD);

// Regular packs never produce Heroic (Chu chốt: Heroic chỉ từ Event Pack).
let heroicSeen = 0;
for (let i = 0; i < 20000; i++) if (rollRegularRarity(i % PITY_LEGENDARY_HARD).rarity === 'heroic') heroicSeen++;
check('regular packs never roll Heroic', heroicSeen === 0, `saw ${heroicSeen}`);

// --- XP curve: strictly increasing, steepens with level ---
let xpOk = true;
for (let lv = 2; lv <= 60; lv++) if (!(xpRequiredForLevel(lv) > xpRequiredForLevel(lv - 1))) xpOk = false;
check('XP requirement strictly increases to level 60', xpOk);

// --- Country factor: one ×1.5^n source, branch price derives from it ---
check('country factor is 1.5^order', COUNTRIES.every((c, i) => Math.abs(countryFactor(i) - Math.pow(1.5, i)) < 1e-9));
check('branch price uses country factor', COUNTRIES.every((c, i) => branchOpenCost(c.id) === (i <= 0 ? 0 : Math.round(50000 * countryFactor(i - 1)))));

// --- Stack system bounds ---
check('stack damage mult at 0 stacks = 1', stackDamageMult(0) === 1);
check('stack damage mult grows with stacks', stackDamageMult(STACK_MAX) > stackDamageMult(1) && stackDamageMult(1) > 1);
check('stack mana mult grows with stacks', stackManaMult(STACK_MAX) > stackManaMult(0));

// --- Stat growth: every sheet character grows monotonically ---
let growthOk = true;
for (const [id, s] of Object.entries(SHEET_STAFF)) {
  const a = statsAtLevel(s.stats, 1); const b = statsAtLevel(s.stats, 20);
  if (!(b.hp > a.hp && b.atk >= a.atk)) { growthOk = false; console.log('  growth fail:', id); }
}
check('all sheet staff grow HP/ATK by level 20', growthOk);

// --- Per-character mana caps (Chu: unique cap per character, mages lowest) ---
const caps = Object.values(SHEET_STAFF).map((s) => s.stats.manaCap);
check('mana caps are per-character (not one universal value)', new Set(caps).size > 5, `distinct=${new Set(caps).size}`);
check('mana caps within designed band 16..52', caps.every((c) => c >= 16 && c <= 52), `min=${Math.min(...caps)} max=${Math.max(...caps)}`);

if (failures) { console.log(`\n${failures} TUNING CHECK(S) FAILED`); process.exit(1); }
console.log('\nALL TUNING CHECKS PASSED');
