// Arena bot opponents (disguised humans) + formation helpers (spec §1, §4).

import { HeroDef, OwnedHero } from '../types/game';
import { HEROES, HERO_BY_ID } from '../data/heroes';
import {
  ARENA_BOT_NAMES,
  BoardSize,
  HexCoord,
  PrepPackId,
  PREP_PACKS,
  boardForMainCount,
  getArenaStats,
  maxHeroesForRank,
  splitMainBench,
} from '../data/arena';
import { ArenaSideSetup } from './arenaSim';

export interface ArenaOpponent {
  name: string;
  cups: number;
  power: number;
  setup: ArenaSideSetup;
  heroIds: string[]; // every hero brought (mains + bench) for the 2-frame display
}

const synthOwned = (heroId: string, level: number, stars: number): OwnedHero => ({
  heroId,
  level,
  stars,
  shards: 0,
  assignedRoomId: null,
  equipment: {},
});

/** Default formation on one half: tanks/brawlers front, ranged mid, support back, assassin flank. */
export function defaultFormation(
  heroIds: string[],
  board: BoardSize,
  side: 'player' | 'enemy'
): Record<string, HexCoord> {
  const half = board.rows / 2;
  // Player front row = half (nearest the middle); enemy front row = half-1.
  const frontRow = side === 'player' ? half : half - 1;
  const backRow = side === 'player' ? board.rows - 1 : 0;
  const midRow = side === 'player' ? Math.min(board.rows - 1, half + 1) : Math.max(0, half - 2);
  const used = new Set<string>();
  const cells: Record<string, HexCoord> = {};
  const heroes = heroIds.map((id) => HERO_BY_ID[id]).filter(Boolean) as HeroDef[];
  const rowFor = (h: HeroDef): number => {
    if (h.role === 'tank' || h.role === 'brawler') return frontRow;
    if (h.role === 'support') return backRow;
    return midRow;
  };
  const place = (h: HeroDef, row: number, colPref: number[]) => {
    for (const col of colPref) {
      const key = `${col},${row}`;
      if (!used.has(key)) {
        used.add(key);
        cells[h.id] = { col, row };
        return;
      }
    }
    // spill to any free cell on own half
    for (let r = 0; r < board.rows; r++) {
      const own = side === 'player' ? r >= half : r < half;
      if (!own) continue;
      for (let c = 0; c < board.cols; c++) {
        const key = `${c},${r}`;
        if (!used.has(key)) {
          used.add(key);
          cells[h.id] = { col: c, row: r };
          return;
        }
      }
    }
  };
  const centerCols = [...Array(board.cols).keys()].sort(
    (a, b) => Math.abs(a - board.cols / 2) - Math.abs(b - board.cols / 2)
  );
  const edgeCols = [0, board.cols - 1, 1, board.cols - 2, ...centerCols];
  // Assassins first to the flanks, then front line, then the rest.
  for (const h of heroes.filter((x) => x.role === 'assassin')) place(h, midRow, edgeCols);
  for (const h of heroes.filter((x) => x.role !== 'assassin')) place(h, rowFor(h), centerCols);
  return cells;
}

/** Remap preset cells (stored for `from` board) onto `to` board, anchored to the player's back rows. */
export function remapCells(
  cells: Record<string, HexCoord>,
  from: BoardSize,
  to: BoardSize
): Record<string, HexCoord> {
  const colShift = Math.round((to.cols - from.cols) / 2);
  const out: Record<string, HexCoord> = {};
  const used = new Set<string>();
  for (const [id, c] of Object.entries(cells)) {
    const fromBack = from.rows - 1 - c.row;
    let col = Math.max(0, Math.min(to.cols - 1, c.col + colShift));
    let row = to.rows - 1 - fromBack;
    // resolve collisions by nudging right, then to any free own-half cell
    let guard = 0;
    while (used.has(`${col},${row}`) && guard++ < 200) {
      col += 1;
      if (col >= to.cols) {
        col = 0;
        row = Math.max(to.rows / 2, row - 1);
      }
    }
    used.add(`${col},${row}`);
    out[id] = { col, row };
  }
  return out;
}

export function buildBotOpponent(opts: {
  playerPower: number;
  playerCups: number;
  playerRankIndex: number;
  playerChosenCount: number;
}): ArenaOpponent {
  const maxHeroes = maxHeroesForRank(opts.playerRankIndex);
  const count = Math.max(5, Math.min(maxHeroes, opts.playerChosenCount + (Math.random() < 0.5 ? 0 : 1)));
  const { main: mainCount } = splitMainBench(count);

  // Pick a believable imperfect team near the player's power: choose heroes
  // whose base arena power sits near target/count (country tier multipliers
  // make raw random picks wildly unfair), keeping a role mix.
  const target = opts.playerPower * (0.88 + Math.random() * 0.24);
  const perHero = target / count;
  const scored = HEROES.map((h) => ({
    h,
    p: getArenaStats(h, synthOwned(h.id, 1, 1)).power,
    jitter: Math.random() * 0.35,
  })).sort((a, b) => Math.abs(a.p * (1 + a.jitter) - perHero) - Math.abs(b.p * (1 + b.jitter) - perHero));
  const pool = scored.slice(0, 36).map((x) => x.h);
  const picked: HeroDef[] = [];
  const take = (pred: (h: HeroDef) => boolean, n: number) => {
    for (const h of pool) {
      if (picked.length >= count || n <= 0) break;
      if (pred(h) && !picked.includes(h)) {
        picked.push(h);
        n--;
      }
    }
  };
  take((h) => h.role === 'tank' || h.role === 'brawler', Math.max(1, Math.round(mainCount * 0.3)));
  take((h) => h.role === 'support', 1);
  take(() => true, count);
  if (picked.length < count) {
    for (const { h } of scored) {
      if (picked.length >= count) break;
      if (!picked.includes(h)) picked.push(h);
    }
  }

  // Search the level/stars landing total arena power inside ±15% of the player.
  let best = { level: 8, stars: 2, diff: Infinity };
  for (let level = 1; level <= 20; level++) {
    for (let stars = 1; stars <= 3; stars++) {
      const power = picked.reduce((s, h) => s + getArenaStats(h, synthOwned(h.id, level, stars)).power, 0);
      const diff = Math.abs(power - target);
      if (diff < best.diff) best = { level, stars, diff };
    }
  }
  const ownedOf = (h: HeroDef) => synthOwned(h.id, best.level, best.stars);
  const power = picked.reduce((s, h) => s + getArenaStats(h, ownedOf(h)).power, 0);

  const mains = picked.slice(0, mainCount);
  const bench = picked.slice(mainCount);
  const board = boardForMainCount(Math.max(mainCount, 1));
  const cells = defaultFormation(mains.map((h) => h.id), board, 'enemy');
  // Slight imperfection: swap two mains' cells sometimes.
  if (mains.length >= 3 && Math.random() < 0.5) {
    const a = mains[0].id;
    const b = mains[mains.length - 1].id;
    const tmp = cells[a];
    cells[a] = cells[b];
    cells[b] = tmp;
  }
  const packs = [...PREP_PACKS].sort(() => Math.random() - 0.5).slice(0, 2).map((p) => p.id) as PrepPackId[];
  const setup: ArenaSideSetup = {
    mains: mains.map((h) => ({ heroId: h.id, owned: ownedOf(h), cell: cells[h.id] })),
    bench: bench.map((h) => ({ heroId: h.id, owned: ownedOf(h) })),
    packs,
    gearHeroId: packs.includes('gear_up') ? mains[0]?.id : undefined,
    gearKind: Math.random() < 0.5 ? 'atk' : 'hp',
  };
  return {
    name: ARENA_BOT_NAMES[Math.floor(Math.random() * ARENA_BOT_NAMES.length)],
    cups: Math.max(0, Math.round(opts.playerCups * (0.88 + Math.random() * 0.24))),
    power,
    setup,
    heroIds: picked.map((h) => h.id),
  };
}
