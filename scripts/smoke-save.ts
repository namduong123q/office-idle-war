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

// Removed-rooms migration (3/12): a 12-room save with staff in Clerical /
// Meeting Room / Director's Office must load into 9 rooms, move staff to
// the fallback rooms (max 3 each) and refund the removed rooms' cash.
const oldRoomsSave: any = JSON.parse(JSON.stringify(createInitialState(false, 'en')));
const mkRoom = (id: string, level: number, storedCash: number, trapLevel = 1) => ({
  id, unlocked: true, level, cycleProgressSec: 0, trapLevel, storedCash, vaultMult: 1,
});
oldRoomsSave.rooms = [
  mkRoom('gate', 1, 0), mkRoom('security', 5, 100), mkRoom('reception', 3, 50),
  mkRoom('admin', 4, 777, 3), mkRoom('accounting', 2, 0), mkRoom('hr', 1, 0),
  mkRoom('sales', 1, 0), mkRoom('it', 1, 0), mkRoom('marketing', 1, 0),
  mkRoom('meeting', 2, 555), mkRoom('vice_director', 1, 0), mkRoom('director', 3, 999, 2),
];
oldRoomsSave.cash = 1000;
oldRoomsSave.activeRoomIndex = 11; // was looking at the Director's Office
oldRoomsSave.ownedHeroes = {
  iron_stapler: { heroId: 'iron_stapler', level: 6, stars: 2, assignedRoomId: 'admin', equipment: {} },
  cold_ruler: { heroId: 'cold_ruler', level: 7, stars: 2, assignedRoomId: 'meeting', equipment: {} },
  aegis_director: { heroId: 'aegis_director', level: 9, stars: 3, assignedRoomId: 'director', equipment: {} },
  steel_umbrella: { heroId: 'steel_umbrella', level: 8, stars: 2, assignedRoomId: 'vice_director', equipment: {} },
};
store.set('office_idle_war_rooms_v3', JSON.stringify(oldRoomsSave));
const migrated = loadSavedState();
check('removed rooms: 9 rooms after migration', migrated.rooms.length === 9, `got ${migrated.rooms.length}`);
check('removed rooms: no admin/meeting/director left', !migrated.rooms.some((r: any) => ['admin', 'meeting', 'director'].includes(r.id)));
check('removed rooms: staff moved to fallback rooms',
  migrated.ownedHeroes['iron_stapler']?.assignedRoomId === 'reception' &&
  migrated.ownedHeroes['cold_ruler']?.assignedRoomId === 'sales' &&
  migrated.ownedHeroes['aegis_director']?.assignedRoomId === 'vice_director');
check('removed rooms: final room holds both guards',
  migrated.ownedHeroes['steel_umbrella']?.assignedRoomId === 'vice_director' &&
  migrated.ownedHeroes['aegis_director']?.assignedRoomId === 'vice_director');
check('removed rooms: stored cash + investment refunded', migrated.cash >= 1000 + 777 + 555 + 999 + 420 + 2400000 + 48000000, `cash=${Math.round(migrated.cash)}`);
check('removed rooms: active view lands on Vice Director', migrated.rooms[migrated.activeRoomIndex]?.id === 'vice_director');
check('removed rooms: kept rooms keep progress', migrated.rooms.find((r: any) => r.id === 'security')?.level === 5);

// Corrupt save must fall back to a fresh state, not crash.
store.set('office_idle_war_rooms_v3', '{not json');
const recovered = loadSavedState();
check('corrupt save falls back to fresh', recovered.playerLevel === 1 && recovered.cash === 0);

console.log(failures === 0 ? '\nALL SAVE CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
