import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArenaTeamPreset, GameState, OwnedHero } from '../types/game';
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
import { GameIcon, HeroPixelPortrait, RarityShield, RoleBadge, RoleIcon, StatChip, TactileButton, getRoleAdvice } from './ChunkyUI';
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

export function normalizePreset(preset: ArenaTeamPreset, rankIndex: number, ownedHeroes?: Record<string, OwnedHero>): ArenaTeamPreset {
  const max = maxHeroesForRank(rankIndex);
  const heroIds = preset.heroIds.filter((id) => HERO_BY_ID[id] && (!ownedHeroes || ownedHeroes[id])).slice(0, max);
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
  const [mobileTab, setMobileTab] = useState<'formation' | 'heroes' | 'synergies'>('formation');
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
  }, [mobileTab]);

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

  const emit = (next: ArenaTeamPreset) => onChange(normalizePreset(next, rankIndex, state.ownedHeroes));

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

  const layout = computeLayout(board, boardW, 175);
  const half = board.rows / 2;

  return (
    <div className="space-y-1.5">
      {/* Sub-tabs on mobile/landscape (< lg) so builder fits cleanly without vertical scrolling */}
      <div className="flex flex-wrap gap-1.5 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('formation')}
          className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-bold text-[12px] cursor-pointer btn-3d ${
            mobileTab === 'formation' ? 'bg-[#3D245E] text-[#FFD23F] border-[#09040F] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_2px_0_#09040F]' : 'bg-[#1D0F2E] text-[#B8A6D9]'
          }`}
        >
          {t(lang, 'arenaFormation')} ({preset.heroIds.length}/{maxHeroes})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('heroes')}
          className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-bold text-[12px] cursor-pointer btn-3d ${
            mobileTab === 'heroes' ? 'bg-[#3D245E] text-[#FFD23F] border-[#09040F] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_2px_0_#09040F]' : 'bg-[#1D0F2E] text-[#B8A6D9]'
          }`}
        >
          {arrangeMode ? (lang === 'vi' ? 'Tướng ra trận' : 'Battle Heroes') : t(lang, 'arenaPickHeroes')} ({preset.heroIds.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('synergies')}
          className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-bold text-[12px] cursor-pointer btn-3d ${
            mobileTab === 'synergies' ? 'bg-[#3D245E] text-[#FFD23F] border-[#09040F] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_2px_0_#09040F]' : 'bg-[#1D0F2E] text-[#B8A6D9]'
          }`}
        >
          {t(lang, 'arenaSynergies')} & {t(lang, 'arenaPrepPacks')} ({preset.packs.length}/2)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr_240px] gap-2 items-start">
        {/* Hero picker or Deployed Roster in arrange mode */}
        <div className={`card-plum p-2 lg:order-1 ${mobileTab === 'heroes' ? 'block' : 'hidden lg:block'}`}>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <div className="font-display font-extrabold text-[14px] text-[#FFD23F]">
              {arrangeMode ? (lang === 'vi' ? 'Tướng ra trận' : 'Battle Heroes') : t(lang, 'arenaPickHeroes')} ({preset.heroIds.length}/{maxHeroes})
            </div>
            <div className="inline-flex items-center gap-2 text-[11px] text-[#B8A6D9]">
              <StatChip icon="main" value={mainTarget} label={t(lang, 'arenaMainWord')} color="#FBBF24" iconClass="w-3.5 h-3.5" textClass="text-[12px]" />
              <StatChip icon="reserve" value={benchTarget} label={t(lang, 'arenaBenchWord')} color="#94A3B8" iconClass="w-3.5 h-3.5" textClass="text-[12px]" />
            </div>
          </div>
          <div className="text-[10px] text-[#B8A6D9] mt-0.5">
            {arrangeMode
              ? (lang === 'vi' ? 'Chạm tướng để chọn rồi chạm ô lục giác để đặt' : 'Tap hero to select then tap a hex cell to place')
              : (lang === 'vi' ? 'Chạm để thêm/bớt tướng vào đội hình' : 'Tap to add/remove hero from roster')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5 mt-1.5 max-h-[220px] overflow-y-auto parchment-scroll pr-1">
            {(arrangeMode ? preset.heroIds.map((id) => HERO_BY_ID[id]).filter(Boolean) : unlocked).map((h) => {
              const picked = preset.heroIds.includes(h.id);
              const isBench = preset.benchOrder.includes(h.id);
              const isSel = selected === h.id;
              const cell = preset.mainCells[h.id];
              return (
                <div
                  key={h.id}
                  onClick={() => {
                    if (arrangeMode) {
                      sfx.click();
                      setSelected(selected === h.id ? null : h.id);
                    } else {
                      toggleHero(h.id);
                    }
                  }}
                  className={`relative flex items-center gap-2 p-1.5 border-2 cursor-pointer btn-3d rounded ${
                    isSel ? 'border-[#FFD23F] bg-[#3A2A10] shadow-[0_0_8px_#FFD23F]' : (picked ? 'border-[#38BDF8] bg-[#1E1233]' : 'border-[#09040F] bg-[#140A24]')
                  }`}
                  title={`${getHeroLocalized(lang, h).name} · ${getRoleName(lang, h.role)} (${getRoleAdvice(h.role, lang)})`}
                >
                  <HeroPixelPortrait hero={h} size={36} showRole={false} />
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[12px] font-bold text-white truncate">
                        {getHeroLocalized(lang, h).name}
                      </span>
                      {picked && (
                        <span className={`text-[9px] font-extrabold px-1 rounded ${isBench ? 'bg-[#334155] text-[#94A3B8]' : 'bg-[#B45309] text-white'}`}>
                          {isBench ? t(lang, 'arenaBenchWord') : t(lang, 'arenaMainWord')}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <RoleBadge role={h.role} size={15} showLabel lang={lang} />
                      <span className="text-[10px] text-[#A7F3D0]/90 truncate">
                        · {getRoleAdvice(h.role, lang)}
                      </span>
                    </div>
                  </div>
                  {arrangeMode && (
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleMainBench(h.id);
                        }}
                        className="text-[10px] px-1.5 py-0.5 bg-[#2E1B4E] border border-[#09040F] text-[#FFD23F] font-extrabold rounded hover:bg-[#3E2468]"
                      >
                        {isBench ? '→ Chính' : '→ Dự bị'}
                      </button>
                      <span className="text-[9px] text-[#B8A6D9]">
                        {isBench ? `Dự bị #${preset.benchOrder.indexOf(h.id) + 1}` : (cell ? `Ô (${cell.col}, ${cell.row})` : 'Chưa đặt')}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {unlocked.length === 0 && <div className="text-[12px] text-[#FCA5A5] mt-1.5">{t(lang, 'arenaNoHeroes')}</div>}
        </div>

        {/* Board + bench */}
        <div className={`card-plum p-2 lg:order-2 ${mobileTab === 'formation' ? 'block' : 'hidden lg:block'}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-display font-extrabold text-[14px] text-[#FFD23F] inline-flex items-center gap-2">
              {t(lang, 'arenaFormation')}
              <StatChip icon="power" value={teamPower} label={t(lang, 'powerWord')} color="#C084FC" iconClass="w-4 h-4" textClass="text-[13px]" />
            </div>
            <div className="text-[11px] text-[#B8A6D9]">{t(lang, 'arenaTapHeroThenHex')}</div>
          </div>

          {/* Selected hero banner indicator */}
          {selected && HERO_BY_ID[selected] && (
            <div className="mt-1 px-2 py-1 bg-[#2E1848] border-2 border-[#FFD23F] rounded flex flex-wrap items-center gap-2 text-[12px]">
              <span className="font-extrabold text-[#FFD23F]">{lang === 'vi' ? 'Đang chọn:' : 'Selected:'}</span>
              <HeroPixelPortrait hero={HERO_BY_ID[selected]} size={24} showRole={false} />
              <span className="font-bold text-white">{getHeroLocalized(lang, HERO_BY_ID[selected]).name}</span>
              <RoleBadge role={HERO_BY_ID[selected].role} size={16} showLabel lang={lang} />
              <span className="text-[11px] text-[#A7F3D0]">· {getRoleAdvice(HERO_BY_ID[selected].role, lang)}</span>
              <span className="ml-auto text-[11px] text-[#FFD23F] font-bold animate-pulse">
                {lang === 'vi' ? 'Chạm ô lục giác xanh để đặt' : 'Tap blue hex to place'}
              </span>
            </div>
          )}

          {/* Row hint labels */}
          <div className="flex items-center justify-between text-[10px] text-[#B8A6D9] mt-1 px-1">
            <span className="text-[#F87171]/80">↑ {lang === 'vi' ? 'Sân địch' : 'Enemy'}</span>
            <span className="text-[#38BDF8] font-bold">🛡️ {lang === 'vi' ? 'Hàng đầu: Đỡ Đòn / Đấu Sĩ' : 'Front: Tank / Brawler'}</span>
            <span className="text-[#FFD23F] font-bold">🎯 {lang === 'vi' ? 'Hàng sau: Xạ Thủ / Pháp Sư' : 'Back: Marksman / Mage'}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_210px] lg:grid-cols-1 gap-2 items-start mt-1">
            <div ref={boardWrapRef} className="relative w-full" style={{ height: 175 }}>
              {Array.from({ length: board.rows }, (_, row) =>
                Array.from({ length: board.cols }, (_, col) => {
                  const c = hexCenter(board, { col, row }, layout);
                  const mine = row >= half;
                  const isFrontRow = row === half;
                  const isBackRow = row === board.rows - 1;
                  const occupantId = Object.entries(preset.mainCells).find(([, cc]) => cc.col === col && cc.row === row)?.[0];
                  const occupant = occupantId ? HERO_BY_ID[occupantId] : null;
                  return (
                    <button
                      key={`${col}-${row}`}
                      onClick={() => (occupantId ? setSelected(occupantId) : placeAt(col, row))}
                      disabled={!mine}
                      className="absolute flex items-center justify-center group"
                      style={{
                        left: c.x - layout.w / 2,
                        top: c.y - layout.h / 2,
                        width: layout.w,
                        height: layout.h,
                        clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)',
                        background: mine
                          ? (selected ? 'rgba(56,130,246,0.38)' : 'rgba(56,130,246,0.28)')
                          : 'rgba(239,68,68,0.14)',
                        outline: selected && occupantId === selected ? '3px solid #FFD23F' : (selected && mine && !occupant ? '2px dashed #93C5FD' : undefined),
                        cursor: mine ? 'pointer' : 'default',
                      }}
                      title={occupant ? `${getHeroLocalized(lang, occupant).name} · ${getRoleName(lang, occupant.role)} (${getRoleAdvice(occupant.role, lang)})` : (mine ? (isFrontRow ? (lang === 'vi' ? 'Hàng đầu (Đỡ đòn / Đấu sĩ)' : 'Front row') : (isBackRow ? (lang === 'vi' ? 'Hàng sau (Xạ thủ / Pháp sư)' : 'Back row') : '')) : '')}
                    >
                      {occupant ? (
                        <div className="relative flex flex-col items-center justify-center">
                          <HeroPixelPortrait hero={occupant} size={Math.round(layout.w * 0.68)} showRole />
                        </div>
                      ) : (
                        mine && (
                          <span className="text-[9px] font-bold text-[#93C5FD]/60 pointer-events-none select-none">
                            {isFrontRow ? (lang === 'vi' ? 'Đầu' : 'Front') : (isBackRow ? (lang === 'vi' ? 'Sau' : 'Back') : '')}
                          </span>
                        )
                      )}
                    </button>
                  );
                })
              )}
            </div>
            <div className="space-y-1.5 max-h-[175px] overflow-y-auto parchment-scroll pr-1">
              {/* Main/bench toggle chips */}
              <div className="flex flex-wrap gap-1">
                {preset.heroIds.map((id) => {
                  const h = HERO_BY_ID[id];
                  if (!h) return null;
                  const isBench = preset.benchOrder.includes(id);
                  return (
                    <button
                      key={id}
                      onClick={() => (isBench ? toggleMainBench(id) : setSelected(id))}
                      onDoubleClick={() => toggleMainBench(id)}
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 border text-[10px] sm:text-[11px] font-bold cursor-pointer btn-3d rounded ${
                        selected === id ? 'border-[#FFD23F] bg-[#3A2A10] text-white shadow-[0_0_6px_#FFD23F]' : 'border-[#09040F] bg-[#1E1233] text-[#E9D5FF]'
                      }`}
                      title={t(lang, 'arenaToggleMainBenchHint')}
                    >
                      <HeroPixelPortrait hero={h} size={18} showRole={false} />
                      <span className="truncate max-w-[65px]">{getHeroLocalized(lang, h).name}</span>
                      <RoleIcon role={h.role} size={13} />
                      <GameIcon name={isBench ? 'reserve' : 'main'} className="w-3 h-3 shrink-0" />
                    </button>
                  );
                })}
              </div>
              {/* Bench order */}
              {preset.benchOrder.length > 0 && (
                <div className="pt-1 border-t border-[#3D245E]/60">
                  <div className="text-[10px] font-bold text-[#B8A6D9]">{t(lang, 'arenaBenchOrder')}</div>
                  <div className="flex flex-wrap gap-1 mt-0.5">
                    {preset.benchOrder.map((id, i) => {
                      const h = HERO_BY_ID[id];
                      if (!h) return null;
                      return (
                        <span key={id} className="inline-flex items-center gap-1 px-1 py-0.5 bg-[#12081F] border border-[#09040F] text-[10px] font-bold text-[#E9D5FF] rounded">
                          {i + 1}. <HeroPixelPortrait hero={h} size={16} showRole={false} />
                          <span className="truncate max-w-[55px]">{getHeroLocalized(lang, h).name}</span>
                          <RoleIcon role={h.role} size={11} />
                          <button onClick={() => moveBench(i, -1)} className="px-0.5 cursor-pointer text-[#FFD23F] hover:scale-110" aria-label="up">▲</button>
                          <button onClick={() => moveBench(i, 1)} className="px-0.5 cursor-pointer text-[#FFD23F] hover:scale-110" aria-label="down">▼</button>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Synergies + packs */}
        <div className={`card-plum p-2 lg:order-3 ${mobileTab === 'synergies' ? 'block' : 'hidden lg:block'}`}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            <div>
              <div className="font-display font-extrabold text-[14px] text-[#FFD23F]">{t(lang, 'arenaSynergies')}</div>
              <div className="space-y-1 mt-1 max-h-[140px] overflow-y-auto parchment-scroll pr-1">
                {synergies.lines.length === 0 && <div className="text-[12px] text-[#8B7BB5]">{t(lang, 'arenaSynergyNone')}</div>}
                {synergies.lines.map((l) => (
                  <div key={`${l.kind}-${l.id}`} className={`text-[11px] leading-tight ${l.tier > 0 ? 'text-[#A7F3D0]' : 'text-[#8B7BB5]'}`}>
                    <span className="font-extrabold">{t(lang, l.nameKey)}</span> {l.count}
                    {l.nextAt ? `/${l.nextAt}` : ' ★'} — <RichText text={t(lang, l.descKey)} />
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="font-display font-extrabold text-[14px] text-[#FFD23F]">
                {t(lang, 'arenaPrepPacks')} ({preset.packs.length}/2)
              </div>
              <div className="text-[11px] text-[#B8A6D9]">{t(lang, 'arenaPrepPacksHidden')}</div>
              <div className="grid grid-cols-2 gap-1.5 mt-1">
                {PREP_PACKS.map((p) => {
                  const active = preset.packs.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      onClick={() => togglePack(p.id)}
                      className={`text-left p-1.5 border-2 cursor-pointer btn-3d ${active ? 'border-[#FFD23F] bg-[#3A2A10]' : 'border-[#09040F] bg-[#1E1233]'}`}
                    >
                      <div className="text-[12px] font-extrabold text-white leading-tight">
                        {p.icon} {t(lang, p.nameKey)}
                      </div>
                      <div className="text-[10px] text-[#B8A6D9] leading-tight">
                        <RichText text={t(lang, p.descKey)} />
                      </div>
                    </button>
                  );
                })}
              </div>
              {preset.packs.includes('gear_up') && mains.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-[#B8A6D9]">{t(lang, 'arenaGearTarget')}:</span>
                  <select
                    value={preset.gearHeroId ?? mains[0]}
                    onChange={(e) => emit({ ...preset, gearHeroId: e.target.value })}
                    className="bg-[#12081F] border-2 border-[#09040F] text-[11px] text-white px-1 py-0.5"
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
                    className="!px-2 !py-0.5 text-[11px]"
                  >
                    {preset.gearKind === 'atk' ? t(lang, 'arenaGearAtk') : t(lang, 'arenaGearHp')}
                  </TactileButton>
                </div>
              )}
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#8B7BB5]">
                <RarityShield rarity="legendary" size={14} />
                {t(lang, 'arenaAccountCapNote')}
              </div>
              <div className="mt-2 p-1.5 bg-[#12081F] border border-[#09040F] rounded text-[11px] space-y-1">
                <div className="font-extrabold text-[#FFD23F]">{lang === 'vi' ? 'Vai trò & Vị trí khuyên dùng:' : 'Roles & Placement Guide:'}</div>
                <div className="grid grid-cols-2 gap-1 text-[10px]">
                  <div className="flex items-center gap-1 text-[#38BDF8]"><RoleIcon role="tank" size={13} /> <span><strong>Đỡ Đòn:</strong> Hàng đầu</span></div>
                  <div className="flex items-center gap-1 text-[#FF6B4A]"><RoleIcon role="brawler" size={13} /> <span><strong>Đấu Sĩ:</strong> Hàng đầu/giữa</span></div>
                  <div className="flex items-center gap-1 text-[#FFD23F]"><RoleIcon role="marksman" size={13} /> <span><strong>Xạ Thủ:</strong> Hàng sau</span></div>
                  <div className="flex items-center gap-1 text-[#C084FC]"><RoleIcon role="mage" size={13} /> <span><strong>Pháp Sư:</strong> Hàng sau</span></div>
                  <div className="flex items-center gap-1 text-[#FB7185]"><RoleIcon role="assassin" size={13} /> <span><strong>Sát Thủ:</strong> Đặt cánh</span></div>
                  <div className="flex items-center gap-1 text-[#34D399]"><RoleIcon role="support" size={13} /> <span><strong>Trợ Thủ:</strong> Hàng sau</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
