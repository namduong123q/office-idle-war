// Headless logic smoke test: exercises real balance/state code paths.
// Run: npx tsx scripts/smoke-logic.ts
import {
  computeOfflineEarnings,
  createDefaultRooms,
  getCountryUnlockProgress,
  previewSale,
  rollEventRarity,
  rollRegularRarity,
} from '../src/utils/balance';
import { COUNTRIES } from '../src/data/countries';
import { HEROES } from '../src/data/heroes';

let failures = 0;
const check = (name: string, cond: boolean, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`);
  if (!cond) failures++;
};

// 1. Fresh rooms: gate + security unlocked, rest locked (no minute-1 soft-lock).
const rooms = createDefaultRooms();
const byId = Object.fromEntries(rooms.map((r) => [r.id, r]));
check('gate unlocked at start', byId['gate']?.unlocked === true);
check('security unlocked at start', byId['security']?.unlocked === true);
check('reception locked at start', byId['reception']?.unlocked === false);
check('12 rooms total (gate + 11)', rooms.length === 12, `got ${rooms.length}`);

// 2. Legendary pity: 50th card guaranteed.
let pity = 49;
const r50 = rollRegularRarity(pity);
check('50th card is Legendary (hard pity)', r50.rarity === 'legendary' && r50.pity === 0);

// 3. Event pity: 80th card guaranteed Heroic.
const e80 = rollEventRarity(79);
check('80th event card is Heroic (hard pity)', e80.rarity === 'heroic' && e80.pity === 0);

// 4. Regular packs never roll Heroic (10k draws).
let heroicSeen = 0;
pity = 0;
for (let i = 0; i < 10000; i++) {
  const r = rollRegularRarity(pity);
  pity = r.pity;
  if (r.rarity === 'heroic') heroicSeen++;
}
check('regular packs never roll Heroic', heroicSeen === 0);

// 5. Country gate: USA locked until Global 30/30.
const fakeState: any = {
  branches: {
    global: { unlocked: true, highestStageCleared: 29 },
    usa: { unlocked: false, highestStageCleared: 0 },
  },
};
check('USA locked at Global 29/30', getCountryUnlockProgress(fakeState, 'usa').canUnlock === false);
fakeState.branches.global.highestStageCleared = 30;
check('USA openable at Global 30/30', getCountryUnlockProgress(fakeState, 'usa').canUnlock === true);

// 6. Offline earnings: 50% rate, 12h cap (no monthly).
const offState: any = { vipLevel: 0, monthlyCardExpiresAt: 0, relics: {} };
const off = computeOfflineEarnings(10, 20 * 3600, offState);
check('offline capped at 12h × 50%', off.earned === 10 * 12 * 3600 * 0.5, `earned=${off.earned}`);
const offMonthly: any = { vipLevel: 0, monthlyCardExpiresAt: Date.now() + 86400000, relics: {} };
const off2 = computeOfflineEarnings(10, 20 * 3600, offMonthly);
check('monthly offline 75% up to 24h', off2.earned === Math.round(10 * 20 * 3600 * 0.75), `earned=${off2.earned}`);

// 7. Sale preview requires 30/30 re-grind.
const sellState: any = {
  activeCountry: 'global',
  rooms,
  ownedHeroes: {},
  branches: { global: { unlocked: true, highestStageCleared: 12, sellCount: 0, prestigeEarned: 0 } },
  relics: {},
  vipLevel: 0,
  monthlyCardExpiresAt: 0,
  motivationBoostUntil: 0,
};
check('sell blocked before 30/30', previewSale(sellState, 'global').sellable === false);
sellState.branches.global.highestStageCleared = 30;
check('sell allowed at 30/30', previewSale(sellState, 'global').sellable === true);

// 8. Data integrity: 10 countries, every country has heroes.
check('10 countries', COUNTRIES.length === 10);
for (const c of COUNTRIES) {
  const n = HEROES.filter((h) => h.country === c.id).length;
  check(`heroes for ${c.id}`, n >= 8, `${n} heroes`);
}

console.log(failures === 0 ? '\nALL SMOKE CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
