import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArenaTeamPreset, GameState } from '../types/game';
import { HEROES, HERO_BY_ID } from '../data/heroes';
import {
  PREP_PACKS,
  PrepPackId,
  boardForMainCount,
  computeSynergies,
  getArenaStats,
  maxHeroesForRank,
  splitMainBench,
} from '../data/arena';
import { defaultFormation, remapCells } from '../utils/arenaBot';
import { computeLayout, hexCenter } from '../canvas/ArenaBattleCanvas';
import { getHeroLocalized, getRoleName, t } from '../utils/i18n';
import { GameIcon, HeroPixelPortrait, RarityShield, StatChip, TactileButton } from './ChunkyUI';
import { RichText } from './RichText';
import { sfx } from '../utils/sound';

// Team builder: pick heroes (max by rank), split 80/20 main/bench, place
// mains on own-half hexes, order the bench, choose 2 hidden prep packs.
// In `arrange` mode (10s scout) the brought roster is locked — only
// placement, main/bench swaps, bench order and packs can change.

interface Props {
  lang: GameState['language'];
  state: GameState;
  rankIndex: number;
  preset: ArenaTeamPreset;
  onChange: (preset: ArenaTeamPreset) => void;
  arrangeMode?: boolean;
}

export const emptyPreset = (): ArenaTeamPreset => ({
  heroIds: [],
  mainCells: {},
  benchOrder: [],
  packs: [],
  gearKind: 'atk',
});

export function mainsOf(preset: ArenaTeamPreset): string[] {
  return preset.heroIds.filter((id) => !preset.benchOrder.includes(id));
}

export function normalizePreset(preset: ArenaTeamPreset, rankIndex: number): ArenaTeamPreset {
  const max = maxHeroesForRank(rankIndex);
  const heroIds = preset.heroIds.filter((id) => HERO_BY_ID[id]).slice(0, max);
  const { main: mainCount, bench: benchCount } = splitMainBench(heroIds.length);
  let benchOrder = preset.benchOrder.filter((id) => heroIds.includes(id));
  // Rebalance bench to exactly benchCount (extra bench heroes become mains).
  while (benchOrder.length > benchCount) benchOrder = benchOrder.slice(0, -1);
  const mainsNow = heroIds.filter((id) => !benchOrder.includes(id));
  if (benchOrder.length < benchCount && mainsNow.length > mainCount) {
    benchOrder = [...benchOrder, ...mainsNow.slice(mainCount, mainCount + (benchCount - benchOrder.length))];
  }
  const mains = heroIds.filter((id) => !benchOrder.includes(id));
  const board = boardForMainCount(Math.max(1, mains.length));
  const storedBoard = boardForMainCount(Math.max(1, Object.keys(preset.mainCells).length));
  let mainCells = remapCells(
    Object.fromEntries(Object.entries(preset.mainCells).filter(([id]) => mains.includes(id))),
    storedBoard,
    board
  );
  const missing = mains.filter((id) => !mainCells[id]);
  if (missing.length > 0) {
    const auto = defaultFormation(mains, board, 'player');
    const used = new Set(Object.values(mainCells).map((c) => `${c.col},${c.row}`));
    for (const id of missing) {
      let cell = auto[id];
      if (!cell || used.has(`${cell.col},${cell.row}`)) {
        outer: for (let row = board.rows / 2; row < board.rows; row++) {
          for (let col = 0; col < board.cols; col++) {
            if (!used.has(`${col},${row}`)) {
              cell = { col, row };
              break outer;
            }
          }
        }
      }
      if (cell) {
        mainCells[id] = cell;
        used.add(`${cell.col},${cell.row}`);
      }
    }
  }
  return {
    heroIds,
    mainCells,
    benchOrder,
    packs: preset.packs.filter((p) => PREP_PACKS.some((d) => d.id === p)).slice(0, 2),
    gearHeroId: preset.gearHeroId && mains.includes(preset.gearHeroId) ? preset.gearHeroId : mains[0],
    gearKind: preset.gearKind ?? 'atk',
  };
}

export const ArenaTeamBuilder: React.FC<Props> = ({ lang, state, rankIndex, preset, onChange, arrangeMode = false }) => {
  const maxHeroes = maxHeroesForRank(rankIndex);
  const mains = mainsOf(preset);
  const { main: mainTarget, bench: benchTarget } = splitMainBench(preset.heroIds.length);
  const board = boardForMainCount(Math.max(1, mains.length));
  const [selected, setSelected] = useState<string | null>(null);
  const boardWrapRef = useRef<HTMLDivElement | null>(null);
  const [boardW, setBoardW] = useState(520);

  useEffect(() => {
    const el = boardWrapRef.current;
    if (!el) return;
    const measure = () => setBoardW(el.clientWidth || 520);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const unlocked = useMemo(
    () =>
      HEROES.filter((h) => state.ownedHeroes[h.id]).sort(
        (a, b) =>
          getArenaStats(b, state.ownedHeroes[b.id], state.relics).power -
          getArenaStats(a, state.ownedHeroes[a.id], state.relics).power
      ),
    [state.ownedHeroes, state.relics]
  );

  const teamPower = preset.heroIds.reduce(
    (s, id) => s + (HERO_BY_ID[id] ? getArenaStats(HERO_BY_ID[id], state.ownedHeroes[id], state.relics).power : 0),
    0
  );
  const synergies = useMemo(() => computeSynergies(mains), [preset]);

  const emit = (next: ArenaTeamPreset) => onChange(normalizePreset(next, rankIndex));

  const toggleHero = (heroId: string) => {
    if (arrangeMode) return;
    sfx.click();
    if (preset.heroIds.includes(heroId)) {
      emit({ ...preset, heroIds: preset.heroIds.filter((id) => id !== heroId) });
    } else if (preset.heroIds.length < maxHeroes) {
      emit({ ...preset, heroIds: [...preset.heroIds, heroId] });
    }
  };

  const toggleMainBench = (heroId: string) => {
    sfx.click();
    if (preset.benchOrder.includes(heroId)) {
      // bench → main: swap with the last main to keep the 80/20 split
      const lastMain = mains[mains.length - 1];
      if (!lastMain) return;
      emit({
        ...preset,
        benchOrder: preset.benchOrder.map((id) => (id === heroId ? lastMain : id)),
      });
    } else {
      // main → bench: swap with first bench hero (or just move if bench short)
      const firstBench = preset.benchOrder[0];
      if (firstBench) {
        emit({ ...preset, benchOrder: preset.benchOrder.map((id) => (id === firstBench ? heroId : id)) });
      } else if (preset.benchOrder.length < benchTarget) {
        emit({ ...preset, benchOrder: [...preset.benchOrder, heroId] });
      }
    }
    setSelected(null);
  };

  const moveBench = (idx: number, dir: -1 | 1) => {
    const next = [...preset.benchOrder];
    const j = idx + dir;
    if (j < 0 || j >= next.length) return;
    [next[idx], next[j]] = [next[j], next[idx]];
    emit({ ...preset, benchOrder: next });
  };

  const placeAt = (col: number, row: number) => {
    if (!selected || !mains.includes(selected)) return;
    sfx.click();
    const occupant = Object.entries(preset.mainCells).find(([, c]) => c.col === col && c.row === row)?.[0];
    const mainCells = { ...preset.mainCells };
    const from = mainCells[selected];
    if (occupant && occupant !== selected && from) mainCells[occupant] = from;
    mainCells[selected] = { col, row };
    emit({ ...preset, mainCells });
  };

  const togglePack = (packId: PrepPackId) => {
    sfx.click();
    if (preset.packs.includes(packId)) {
      emit({ ...preset, packs: preset.packs.filter((p) => p !== packId) });
    } else if (preset.packs.length < 2) {
      emit({ ...preset, packs: [...preset.packs, packId] });
    }
  };

  const layout = computeLayout(board, boardW, 228);
  const half = board.rows / 2;

  return (
    <div className="grid grid-cols-[1fr_auto] lg:grid-cols-[250px_1fr_250px] gap-2 items-start">
      {/* Hero picker */}
      {!arrangeMode && (
        <div className="card-plum p-2 order-2 lg:order-1 col-span-2 lg:col-span-1">
          <div className="font-display font-extrabold text-[20px] text-[#FFD23F]">
            {t(lang, 'arenaPickHeroes')} ({preset.heroIds.length}/{maxHeroes})
          </div>
          <div className="text-[16px] text-[#B8A6D9]">
            <span className="inline-flex items-center gap-3">
              <StatChip icon="main" value={mainTarget} label={t(lang, 'arenaMainWord')} color="#FBBF24" iconClass="w-5 h-5" textClass="text-[18px]" />
              <StatChip icon="reserve" value={benchTarget} label={t(lang, 'arenaBenchWord')} color="#94A3B8" iconClass="w-5 h-5" textClass="text-[18px]" />
            </span>
          </div>
          <div className="grid grid-cols-5 lg:grid-cols-3 gap-1.5 mt-1.5 max-h-[240px] overflow-y-auto parchment-scroll pr-1">
            {unlocked.map((h) => {
              const picked = preset.heroIds.includes(h.id);
              const isBench = preset.benchOrder.includes(h.id);
              return (
                <button
                  key={h.id}
                  onClick={() => toggleHero(h.id)}
                  className={`relative flex flex-col items-center p-1 border-2 cursor-pointer btn-3d ${
                    picked ? 'border-[#FFD23F] bg-[#3A2A10]' : 'border-[#09040F] bg-[#1E1233]'
                  }`}
                  title={`${getHeroLocalized(lang, h).name} · ${getRoleName(lang, h.role)}`}
                >
                  <HeroPixelPortrait hero={h} size={44} />
                  <span className="text-[12px] font-bold text-[#E9D5FF] leading-tight text-center break-words w-full">
                    {getHeroLocalized(lang, h).name}
                  </span>
                  {picked && (
                    <span className={`absolute top-0.5 left-0.5 p-0.5 border border-[#09040F] ${isBench ? 'bg-[#334155]' : 'bg-[#B45309]'}`} title={isBench ? t(lang, 'arenaBenchWord') : t(lang, 'arenaMainWord')}>
                      <GameIcon name={isBench ? 'reserve' : 'main'} className="w-4 h-4" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {unlocked.length === 0 && <div className="text-[17px] text-[#FCA5A5] mt-2">{t(lang, 'arenaNoHeroes')}</div>}
        </div>
      )}

      {/* Board + bench */}
      <div className="card-plum p-2 order-1 lg:order-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-display font-extrabold text-[20px] text-[#FFD23F]">
            <span className="inline-flex items-center gap-2">
              {t(lang, 'arenaFormation')}
              <StatChip icon="power" value={teamPower} label={t(lang, 'powerWord')} color="#C084FC" iconClass="w-6 h-6" textClass="text-[20px]" />
            </span>
          </div>
          <div className="text-[16px] text-[#B8A6D9]">{t(lang, 'arenaTapHeroThenHex')}</div>
        </div>
        <div ref={boardWrapRef} className="relative w-full mt-1" style={{ height: 228 }}>
          {Array.from({ length: board.rows }, (_, row) =>
            Array.from({ length: board.cols }, (_, col) => {
              const c = hexCenter(board, { col, row }, layout);
              const mine = row >= half;
              const occupantId = Object.entries(preset.mainCells).find(([, cc]) => cc.col === col && cc.row === row)?.[0];
              const occupant = occupantId ? HERO_BY_ID[occupantId] : null;
              return (
                <button
                  key={`${col}-${row}`}
                  onClick={() => (occupantId ? setSelected(occupantId) : placeAt(col, row))}
                  disabled={!mine}
                  className="absolute flex items-center justify-center"
                  style={{
                    left: c.x - layout.w / 2,
                    top: c.y - layout.h / 2,
                    width: layout.w,
                    height: layout.h,
                    clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)',
                    background: mine ? 'rgba(56,130,246,0.30)' : 'rgba(239,68,68,0.14)',
                    outline: selected && occupantId === selected ? '3px solid #FFD23F' : undefined,
                    cursor: mine ? 'pointer' : 'default',
                  }}
                >
                  {occupant && <HeroPixelPortrait hero={occupant} size={Math.round(layout.w * 0.78)} />}
                </button>
              );
            })
          )}
        </div>
        {/* Main/bench toggle chips */}
        <div className="flex flex-wrap gap-1 mt-1">
          {preset.heroIds.map((id) => {
            const h = HERO_BY_ID[id];
            if (!h) return null;
            const isBench = preset.benchOrder.includes(id);
            return (
              <button
                key={id}
                onClick={() => (isBench ? toggleMainBench(id) : setSelected(id))}
                onDoubleClick={() => toggleMainBench(id)}
                className={`flex items-center gap-1 px-1.5 py-0.5 border-2 text-[14px] font-bold cursor-pointer btn-3d ${
                  selected === id ? 'border-[#FFD23F] bg-[#3A2A10] text-white' : 'border-[#09040F] bg-[#1E1233] text-[#E9D5FF]'
                }`}
                title={t(lang, 'arenaToggleMainBenchHint')}
              >
                <HeroPixelPortrait hero={h} size={22} />
                {getHeroLocalized(lang, h).name}
                <GameIcon name={isBench ? 'reserve' : 'main'} className="w-5 h-5" />
              </button>
            );
          })}
        </div>
        {/* Bench order */}
        {preset.benchOrder.length > 0 && (
          <div className="mt-1.5">
            <div className="text-[16px] font-bold text-[#B8A6D9]">{t(lang, 'arenaBenchOrder')}</div>
            <div className="flex flex-wrap gap-1 mt-0.5">
              {preset.benchOrder.map((id, i) => {
                const h = HERO_BY_ID[id];
                if (!h) return null;
                return (
                  <span key={id} className="flex items-center gap-1 px-1.5 py-0.5 bg-[#12081F] border-2 border-[#09040F] text-[14px] font-bold text-[#E9D5FF]">
                    {i + 1}. {getHeroLocalized(lang, h).name}
                    <button onClick={() => moveBench(i, -1)} className="px-1 cursor-pointer" aria-label="up">▲</button>
                    <button onClick={() => moveBench(i, 1)} className="px-1 cursor-pointer" aria-label="down">▼</button>
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Synergies + packs */}
      <div className="card-plum p-2 order-3 col-span-2 lg:col-span-1">
        <div className="font-display font-extrabold text-[20px] text-[#FFD23F]">{t(lang, 'arenaSynergies')}</div>
        <div className="space-y-1 mt-1 max-h-[120px] overflow-y-auto parchment-scroll pr-1">
          {synergies.lines.length === 0 && <div className="text-[16px] text-[#8B7BB5]">{t(lang, 'arenaSynergyNone')}</div>}
          {synergies.lines.map((l) => (
            <div key={`${l.kind}-${l.id}`} className={`text-[15px] leading-tight ${l.tier > 0 ? 'text-[#A7F3D0]' : 'text-[#8B7BB5]'}`}>
              <span className="font-extrabold">{t(lang, l.nameKey)}</span> {l.count}
              {l.nextAt ? `/${l.nextAt}` : ' ★'} — <RichText text={t(lang, l.descKey)} />
            </div>
          ))}
        </div>
        <div className="font-display font-extrabold text-[20px] text-[#FFD23F] mt-2">
          {t(lang, 'arenaPrepPacks')} ({preset.packs.length}/2)
        </div>
        <div className="text-[15px] text-[#B8A6D9]">{t(lang, 'arenaPrepPacksHidden')}</div>
        <div className="grid grid-cols-2 gap-1.5 mt-1">
          {PREP_PACKS.map((p) => {
            const active = preset.packs.includes(p.id);
            return (
              <button
                key={p.id}
                onClick={() => togglePack(p.id)}
                className={`text-left p-1.5 border-2 cursor-pointer btn-3d ${active ? 'border-[#FFD23F] bg-[#3A2A10]' : 'border-[#09040F] bg-[#1E1233]'}`}
              >
                <div className="text-[16px] font-extrabold text-white leading-tight">
                  {p.icon} {t(lang, p.nameKey)}
                </div>
                <div className="text-[13px] text-[#B8A6D9] leading-tight">
                  <RichText text={t(lang, p.descKey)} />
                </div>
              </button>
            );
          })}
        </div>
        {preset.packs.includes('gear_up') && mains.length > 0 && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[15px] font-bold text-[#B8A6D9]">{t(lang, 'arenaGearTarget')}:</span>
            <select
              value={preset.gearHeroId ?? mains[0]}
              onChange={(e) => emit({ ...preset, gearHeroId: e.target.value })}
              className="bg-[#12081F] border-2 border-[#09040F] text-[15px] text-white px-1 py-0.5"
            >
              {mains.map((id) => (
                <option key={id} value={id}>
                  {getHeroLocalized(lang, HERO_BY_ID[id]).name}
                </option>
              ))}
            </select>
            <TactileButton
              variant={preset.gearKind === 'atk' ? 'gold' : 'blue'}
              onClick={() => emit({ ...preset, gearKind: preset.gearKind === 'atk' ? 'hp' : 'atk' })}
              className="!px-2 !py-0.5 text-[15px]"
            >
              {preset.gearKind === 'atk' ? t(lang, 'arenaGearAtk') : t(lang, 'arenaGearHp')}
            </TactileButton>
          </div>
        )}
        <div className="mt-2 flex items-center gap-2 text-[15px] text-[#8B7BB5]">
          <RarityShield rarity="legendary" size={18} />
          {t(lang, 'arenaAccountCapNote')}
        </div>
      </div>
    </div>
  );
};
