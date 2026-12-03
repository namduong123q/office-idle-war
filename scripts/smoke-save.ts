// Save-migration smoke test: an old-format save (pre batch-3/4 fields)
// must load without crashing and gain every new field with sane defaults.
// Run: npx tsx scripts/smoke-save.ts

// Minimal browser shims (App module reads localStorage/window lazily).
const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
};
(globalThis as any).window = globalThis;
try {
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-US' }, configurable: true });
} catch {
  /* node already provides navigator */
}

const { createInitialState, loadSavedState } = await import('../src/App');

let failures = 0;
const check = (name: string, cond: boolean, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`);
  if (!cond) failures++;
};

// Build a fresh state, then strip it down to an "old" save shape.
const fresh = createInitialState(false, 'en');
const oldSave: any = JSON.parse(JSON.stringify(fresh));
// Simulate progress in the old save.
oldSave.cash = 12345;
oldSave.playerLevel = 7;
oldSave.ownedHeroes = {
  iron_gate: { heroId: 'iron_gate', level: 5, stars: 2, assignedRoomId: 'security', equipment: {} },
};
oldSave.branches.global.highestStageCleared = 30;
oldSave.branches.usa.unlocked = true; // opened before the 30/30 gate existed on another branch
oldSave.branches.russia.unlocked = true; // must be re-locked (USA only 0/30)
// Remove every field added by later versions.
for (const k of [
  'saveVersion', 'universalShards', 'seenEnemies', 'login', 'dailyMissions',
  'starterOfferExpiresAt', 'freePacks', 'freeDailyLastDay', 'shardShop',
  'arenaSeason', 'lastBossPackDay', 'dailyDealsDay', 'vipDailyLastDay',
  'defenseSimLastAt', 'offlineDoubleArmed', 'levelShardsSpent',
]) delete oldSave[k];
delete oldSave.battlePass.seasonStart;
delete oldSave.battlePass.daily;
delete oldSave.battlePass.weeklyClaimed;
for (const b of Object.values(oldSave.branches) as any[]) {
  delete b.heroLevels;
  delete b.levelShardsSpent;
  delete b.equippedPets;
  delete b.branchLevel;
  delete b.branchXp;
}
oldSave.arenaDefenseLogs = [
  { id: 'x', attackerName: 'Old Rival', attackerPower: 500, wonDefense: true, cashReward: 300, cupsDelta: 12, ts: Date.now() - 3600000 },
];

store.set('office_idle_war_rooms_v3', JSON.stringify(oldSave));
const loaded = loadSavedState();

check('loads without crashing', !!loaded);
check('cash preserved (offline grant may add)', loaded.cash >= 12345, `cash=${Math.round(loaded.cash)}`);
check('playerLevel preserved', loaded.playerLevel === 7);
check('saveVersion stamped', loaded.saveVersion === 4);
check('universalShards present', typeof loaded.universalShards === 'object');
check('freePacks present', typeof loaded.freePacks?.standard === 'number');
check('login present', typeof loaded.login?.streak === 'number');
check('battlePass season fields present', typeof loaded.battlePass.seasonStart === 'number');
check('branch equippedPets seeded', Array.isArray(loaded.branches.global.equippedPets));
check('branch heroLevels seeded from owned', loaded.branches.global.heroLevels['iron_gate'] === 5);
check('russia re-locked by 30/30 gate repair', loaded.branches.russia.unlocked === false);
check('usa stays unlocked (global 30/30)', loaded.branches.usa.unlocked === true);
check('old defense log gained claimed/stolenCash', loaded.arenaDefenseLogs[0]?.claimed === false && loaded.arenaDefenseLogs[0]?.stolenCash === 0);
check('accumulatedCash not double-counted', loaded.accumulatedCash === 0);

// Round-trip: serialize loaded state and load again — must be stable.
store.set('office_idle_war_rooms_v3', JSON.stringify(loaded));
const reloaded = loadSavedState();
check('round-trip stable', reloaded.playerLevel === 7 && reloaded.branches.global.heroLevels['iron_gate'] === 5);

// Corrupt save must fall back to a fresh state, not crash.
store.set('office_idle_war_rooms_v3', '{not json');
const recovered = loadSavedState();
check('corrupt save falls back to fresh', recovered.playerLevel === 1 && recovered.cash === 0);

console.log(failures === 0 ? '\nALL SAVE CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
