import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArenaDefenseLog, ArenaTeamPreset, GameState } from '../types/game';
import { HERO_BY_ID } from '../data/heroes';
import {
  ARENA_BOT_CHAT_KEYS,
  BoardSize,
  PREP_PACK_BY_ID,
  PrepPackId,
  SUPPORT_BUTTONS,
  SupportId,
  arenaTeamPower,
  boardForMainCount,
  computeSynergies,
  maxHeroesForRank,
} from '../data/arena';
import { ArenaOpponent, buildBotOpponent, remapCells } from '../utils/arenaBot';
import { ArenaEvent, ArenaSideSetup, ArenaSim } from '../utils/arenaSim';
import { ARENA_RANKS, formatMoney, getArenaRank } from '../utils/balance';
import { getHeroLocalized, t } from '../utils/i18n';
import { sfx } from '../utils/sound';
import { GameIcon, HeroPixelPortrait, RoleBadge, StatChip, TactileButton } from './ChunkyUI';
import { RankBadge, RankIcon } from './RankBadge';
import { VipAvatar } from './VipFrames';
import { RichText } from './RichText';
import { ArenaChat, ArenaChatMessage } from './ArenaChat';
import { GoldDiamond, GoldRivet, OfficePixelPanel, PlaqueCorner } from '../ui/components/OfficePixelUI';
import { RankLadder11ModalContent, RankTrophy11 } from '../ui/components/RankTrophy11';
import { ArenaTeamBuilder, mainsOf, normalizePreset } from './ArenaTeamBuilder';
import { ArenaBattleCanvas, ArenaBattleHandle } from '../canvas/ArenaBattleCanvas';
import { Arena3D, preloadMannequin } from '../canvas/arena3d/Arena3D';
import { USE_PIXI } from '../canvas/pixi/PixiApp';

// Phần 1B (Chu 4/12 split): Arena renders in 3D (Three.js) by
// default; legacy Canvas2D stays as the fallback behind USE_PIXI and
// takes over if the mannequin GLB cannot load in time.
// Both take identical props + handle contract; arenaSim untouched.
import { Bot, FastForward, Flag, Heart, Search, Shield, Swords, Trophy } from 'lucide-react';

export interface ArenaResultInput {
  won: boolean;
  mode: 'quick' | 'run';
  opponentName: string;
  opponentPower: number;
  myPower: number;
}

export interface ArenaResultOutput {
  cupsDelta: number;
  stolenCash: number;
  rankUp: boolean;
  runRewardCups: number;
  runRewardGems: number;
}

interface Props {
  state: GameState;
  onClose: () => void;
  onSaveTeam: (idx: number, preset: ArenaTeamPreset) => void;
  onSelectTeam: (idx: number) => void;
  onArenaResult: (r: ArenaResultInput) => ArenaResultOutput;
  onClaimDefenseRewards: () => void;
  revengeTarget: { name: string; power: number } | null;
  onClearRevenge: () => void;
  onToggleChat: (enabled: boolean) => void;
}

type Phase = 'home' | 'builder' | 'matching' | 'scout' | 'arrange' | 'battle' | 'result';

const SCOUT_SEC = 10;

function remapEnemyCells(
  cells: Record<string, { col: number; row: number }>,
  from: BoardSize,
  to: BoardSize
): Record<string, { col: number; row: number }> {
  const colShift = Math.round((to.cols - from.cols) / 2);
  const out: Record<string, { col: number; row: number }> = {};
  const used = new Set<string>();
  for (const [id, c] of Object.entries(cells)) {
    let col = Math.max(0, Math.min(to.cols - 1, c.col + colShift));
    let row = c.row;
    let guard = 0;
    while (used.has(`${col},${row}`) && guard++ < 200) {
      col += 1;
      if (col >= to.cols) {
        col = 0;
        row = Math.min(to.rows / 2 - 1, row + 1);
      }
    }
    used.add(`${col},${row}`);
    out[id] = { col, row };
  }
  return out;
}

/* Nền của "trang" nội dung Arena — dấu tệp đang chọn dùng đúng nền này để
   hòa liền vào trang ở chỗ nối. */
const ARENA_PAGE_BG = '#1B1433';

/* Dấu tệp kiểu GIẤY NHỚ đánh dấu trang: thò ra từ mép trái của trang.
   - Đang chọn: cùng nền với trang, nằm ĐÈ LÊN mép trang (z cao hơn) và không có
     viền ở cạnh trong → dấu và trang là một mảnh liền mạch, đầu ngoài bo tròn.
   - Chưa chọn: ngắn + tối/mờ hơn, nằm DƯỚI trang (z thấp hơn) nên phần trong bị
     mép trang che — chỉ còn đầu ngoài thò ra như giấy nhớ kẹp sau trang.
   Chỉ hiện icon ở đầu ngoài — tiêu đề trang nằm ở plaque gỗ đầu vùng nội dung. */
const StickyTabButton: React.FC<{
  active: boolean;
  onClick: () => void;
  label: string;
  badge?: boolean;
  top: number;
  tint: string;
  activeIconColor: string;
  tilt?: number;
  children: React.ReactNode;
}> = ({ active, onClick, label, badge, top, tint, activeIconColor, tilt = 0, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    title={label}
    className="absolute flex items-center cursor-pointer"
    style={{
      top,
      left: active ? -32 : -26,
      width: active ? 46 : 42,
      height: 38,
      paddingLeft: active ? 7 : 5,
      background: active ? ARENA_PAGE_BG : tint,
      border: '2px solid #09040F',
      borderRight: 'none',
      borderTopLeftRadius: 10,
      borderBottomLeftRadius: 10,
      color: active ? activeIconColor : 'rgba(14,9,22,0.68)',
      boxShadow: active ? 'none' : '-2px 2px 0 rgba(9,8,16,0.5)',
      transform: active ? 'none' : `rotate(${tilt}deg)`,
      transformOrigin: 'right center',
      zIndex: active ? 2 : 0,
    }}
  >
    {children}
    {badge && (
      <span className="absolute -top-[5px] left-[3px] w-2.5 h-2.5 bg-[#34D399] border border-[#09040F]" />
    )}
  </button>
);

export const ArenaScreen: React.FC<Props> = ({
  state,
  onClose,
  onSaveTeam,
  onSelectTeam,
  onArenaResult,
  onClaimDefenseRewards,
  revengeTarget,
  onClearRevenge,
  onToggleChat,
}) => {
  const lang = state.language;
  const rank = getArenaRank(state.arenaCups);
  const nextRank = ARENA_RANKS[rank.index] ?? null;
  const preset = useMemo(
    () => normalizePreset(state.arenaTeams[state.arenaTeamIdx] ?? { heroIds: [], mainCells: {}, benchOrder: [], packs: [] }, rank.index, state.ownedHeroes),
    [state.arenaTeams, state.arenaTeamIdx, rank.index, state.ownedHeroes]
  );
  const myPower = arenaTeamPower(preset.heroIds, state.ownedHeroes, state.relics);
  const canMatch = preset.heroIds.length >= 3;

  // Warm the 3D mannequin while the player is on the Arena home/team
  // screens so battles start with characters ready; if the model
  // cannot load, the battle falls back to the 2D arena renderer.
  const [arena3dFailed, setArena3dFailed] = useState(false);
  useEffect(() => {
    if (USE_PIXI) preloadMannequin();
  }, []);
  const ArenaView = (USE_PIXI && !arena3dFailed ? Arena3D : ArenaBattleCanvas) as typeof ArenaBattleCanvas;

  const [phase, setPhase] = useState<Phase>('home');
  const [homeTab, setHomeTab] = useState<'overview' | 'history' | 'defense'>('overview');
  const [showLadder, setShowLadder] = useState(false);
  const [draft, setDraft] = useState<ArenaTeamPreset>(preset);
  const [matchMode, setMatchMode] = useState<'quick' | 'run'>('quick');
  const [opponent, setOpponent] = useState<ArenaOpponent | null>(null);
  const [scoutLeft, setScoutLeft] = useState(SCOUT_SEC);

  const [messages, setMessages] = useState<ArenaChatMessage[]>([]);
  const [bubble, setBubble] = useState<string | null>(null);
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [result, setResult] = useState<{
    won: boolean;
    out: ArenaResultOutput;
    stats: ReturnType<ArenaSim['resultStats']>;
    enemyPacks: PrepPackId[];
  } | null>(null);
  const [uiTick, setUiTick] = useState(0);
  const handleRef = useRef<ArenaBattleHandle>({ sim: null });
  const timersRef = useRef<number[]>([]);
  const botChatAtRef = useRef(0);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => () => timersRef.current.forEach((id) => window.clearTimeout(id)), []);

  const pushBotChat = useCallback(
    (keyPool: string[]) => {
      if (!state.arenaChatEnabled) return;
      const now = Date.now();
      if (now - botChatAtRef.current < 6000) return;
      botChatAtRef.current = now;
      const text = t(lang, keyPool[Math.floor(Math.random() * keyPool.length)]);
      setMessages((m) => [...m.slice(-29), { from: 'opp', text, ts: now }]);
      setBubble(text);
      later(() => setBubble(null), 3500);
    },
    [lang, later, state.arenaChatEnabled]
  );

  const startMatch = useCallback(
    (mode: 'quick' | 'run', fixedOpponent?: ArenaOpponent) => {
      if (!canMatch) return;
      sfx.click();
      setMatchMode(mode);
      setOpponent(null);
      setMessages([]);
      setBubble(null);
      setScoutLeft(SCOUT_SEC);
      setResult(null);
      setPhase('matching');
      const waitMs = fixedOpponent ? 1500 : 3000 + Math.random() * 5000;
      later(() => {
        const opp =
          fixedOpponent ??
          buildBotOpponent({
            playerPower: Math.max(1, myPower),
            playerCups: state.arenaCups,
            playerRankIndex: rank.index,
            playerChosenCount: preset.heroIds.length,
          });
        setOpponent(opp);
        setPhase('scout');
        later(() => pushBotChat(ARENA_BOT_CHAT_KEYS.scout), 1200);
      }, waitMs);
    },
    [canMatch, later, myPower, preset.heroIds.length, pushBotChat, rank.index, state.arenaCups]
  );

  // Revenge: jump straight into a match against the attacker.
  useEffect(() => {
    if (revengeTarget && phase === 'home') {
      const opp = buildBotOpponent({
        playerPower: Math.max(1, revengeTarget.power),
        playerCups: state.arenaCups,
        playerRankIndex: rank.index,
        playerChosenCount: preset.heroIds.length,
      });
      opp.name = revengeTarget.name;
      opp.power = revengeTarget.power;
      onClearRevenge();
      startMatch('quick', opp);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revengeTarget]);

  // Scout countdown.
  useEffect(() => {
    if (phase !== 'scout') return;
    const iv = window.setInterval(() => {
      setScoutLeft((s) => {
        if (s <= 1) {
          window.clearInterval(iv);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(iv);
  }, [phase]);

  // Battle UI poll (support cooldowns, bench, timer).
  useEffect(() => {
    if (phase !== 'battle') return;
    const iv = window.setInterval(() => setUiTick((x) => x + 1), 200);
    return () => window.clearInterval(iv);
  }, [phase]);

  const battleSetups = useMemo(() => {
    if (!opponent) return null;
    const myMains = mainsOf(preset);
    const board = boardForMainCount(Math.max(myMains.length, opponent.setup.mains.length, 1));
    const myBoard = boardForMainCount(Math.max(1, myMains.length));
    const myCells = remapCells(preset.mainCells, myBoard, board);
    const player: ArenaSideSetup = {
      mains: myMains
        .filter((id) => state.ownedHeroes[id])
        .map((id) => ({ heroId: id, owned: state.ownedHeroes[id], cell: myCells[id] })),
      bench: preset.benchOrder
        .filter((id) => state.ownedHeroes[id])
        .map((id) => ({ heroId: id, owned: state.ownedHeroes[id] })),
      packs: preset.packs as PrepPackId[],
      gearHeroId: preset.gearHeroId,
      gearKind: preset.gearKind,
    };
    const oppBoard = boardForMainCount(Math.max(1, opponent.setup.mains.length));
    const oppCells = remapEnemyCells(
      Object.fromEntries(opponent.setup.mains.map((m) => [m.heroId, m.cell])),
      oppBoard,
      board
    );
    const enemy: ArenaSideSetup = {
      ...opponent.setup,
      mains: opponent.setup.mains.map((m) => ({ ...m, cell: oppCells[m.heroId] })),
    };
    return { board, player, enemy };
  }, [opponent, preset, state.ownedHeroes]);

  const handleBattleEvent = useCallback(
    (ev: ArenaEvent) => {
      if (ev.type === 'firstBlood') {
        pushBotChat(ev.side === 'enemy' ? ARENA_BOT_CHAT_KEYS.winning : ARENA_BOT_CHAT_KEYS.losing);
      } else if (ev.type === 'skill' && ev.side === 'enemy' && Math.random() < 0.35) {
        pushBotChat(ARENA_BOT_CHAT_KEYS.winning);
      } else if (ev.type === 'benchIn' && ev.side === 'player' && Math.random() < 0.5) {
        pushBotChat(ARENA_BOT_CHAT_KEYS.losing);
      }
    },
    [pushBotChat]
  );

  const handleFinish = useCallback(
    (winner: 'player' | 'enemy', sim: ArenaSim) => {
      const won = winner === 'player';
      const out = onArenaResult({
        won,
        mode: matchMode,
        opponentName: opponent?.name ?? '???',
        opponentPower: opponent?.power ?? 0,
        myPower,
      });
      setResult({ won, out, stats: sim.resultStats(), enemyPacks: opponent?.setup.packs ?? [] });
      setPhase('result');
      later(() => pushBotChat(won ? ARENA_BOT_CHAT_KEYS.endLose : ARENA_BOT_CHAT_KEYS.endWin), 600);
    },
    [later, matchMode, myPower, onArenaResult, opponent, pushBotChat]
  );

  const sendChat = (text: string) => {
    setMessages((m) => [...m.slice(-29), { from: 'me', text, ts: Date.now() }]);
    if (Math.random() < 0.45) later(() => pushBotChat(ARENA_BOT_CHAT_KEYS.scout), 1500 + Math.random() * 1500);
  };

  // -------------------------------------------------------------------------
  // Shared bits
  // -------------------------------------------------------------------------

  const teamFrame = (opts: {
    title: string;
    cups: number;
    power: number;
    heroIds: string[] | null; // null = searching
    mine?: boolean;
  }) => (
    <div className="card-plum p-2 flex-1 min-w-0">
      <div className="flex items-center gap-2">
        {opts.mine ? (
          <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={state.vipFrameId} size={32} />
        ) : (
          <span className="w-8 h-8 flex items-center justify-center bg-[#2E1B4E] border-2 border-[#09040F]"><GameIcon name="power" className="w-5 h-5" /></span>
        )}
        <div className="min-w-0">
          <div className="font-display font-extrabold text-[15px] text-white leading-tight break-words">{opts.title}</div>
          {opts.heroIds !== null && (
            <div className="flex items-center gap-2.5 leading-tight">
              <StatChip icon="trophy" value={opts.cups} label={t(lang, 'cupsWord')} color="#FFD23F" iconClass="w-4 h-4" textClass="text-[12px]" />
              <StatChip icon="power" value={opts.power} label={t(lang, 'powerWord')} color="#C084FC" iconClass="w-4 h-4" textClass="text-[12px]" />
            </div>
          )}
        </div>
        {opts.heroIds !== null && (
          <span className="ml-auto">
            <RankIcon rank={getArenaRank(opts.cups)} size={28} />
          </span>
        )}
      </div>
      {opts.heroIds === null ? (
        <div className="mt-2 flex flex-col items-center gap-1.5 py-4">
          <Search className="w-6 h-6 text-[#FFD23F] animate-pulse" />
          <div className="text-[13px] font-bold text-[#B8A6D9]">{t(lang, 'arenaSearching')}</div>
        </div>
      ) : (
        <div className="grid grid-cols-5 gap-1 mt-1.5">
          {opts.heroIds.map((id) => {
            const h = HERO_BY_ID[id];
            if (!h) return null;
            return (
              <div key={id} className="flex flex-col items-center" title={getHeroLocalized(lang, h).name}>
                <HeroPixelPortrait hero={h} size={36} />
                <span className="text-[10px] font-bold text-[#E9D5FF] leading-tight text-center break-words w-full">
                  {getHeroLocalized(lang, h).name}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const chatDock = (opponent !== null && (phase === 'scout' || phase === 'battle' || phase === 'result')) && (
    <div className="fixed bottom-4 right-4 z-[80]">
      <ArenaChat lang={lang} messages={messages} onSend={sendChat} chatEnabled={state.arenaChatEnabled} onToggleEnabled={onToggleChat} />
    </div>
  );

  // -------------------------------------------------------------------------
  // Screens
  // -------------------------------------------------------------------------

  if (phase === 'builder') {
    return (
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {[0, 1, 2].map((i) => (
            <TactileButton
              key={i}
              variant={state.arenaTeamIdx === i ? 'gold' : 'blue'}
              onClick={() => {
                onSelectTeam(i);
                setDraft(normalizePreset(state.arenaTeams[i] ?? { heroIds: [], mainCells: {}, benchOrder: [], packs: [] }, rank.index));
              }}
              className="!px-2.5 !py-1 text-[13px]"
            >
              {t(lang, 'arenaTeamSlot')} {i + 1}
            </TactileButton>
          ))}
          <span className="text-[12px] text-[#B8A6D9]">
            {t(lang, 'arenaMaxHeroesByRank')}: {maxHeroesForRank(rank.index)}
          </span>
          <div className="ml-auto flex items-center gap-1.5">
            <TactileButton
              variant="gold"
              disabled={draft.heroIds.length < 3}
              onClick={() => {
                onSaveTeam(state.arenaTeamIdx, draft);
                sfx.click();
                setPhase('home');
              }}
              className="!px-3 !py-1 text-[13px]"
            >
              {t(lang, 'arenaSaveTeam')}
            </TactileButton>
            <TactileButton variant="blue" onClick={() => setPhase('home')} className="!px-2.5 !py-1 text-[13px]">
              {t(lang, 'backBtn')}
            </TactileButton>
          </div>
        </div>
        {draft.heroIds.length < 3 && <div className="text-[12px] text-[#FCA5A5]">{t(lang, 'arenaNeedHeroes')}</div>}
        <ArenaTeamBuilder lang={lang} state={state} rankIndex={rank.index} preset={draft} onChange={setDraft} />
      </div>
    );
  }

  if (phase === 'matching' || phase === 'scout') {
    return (
      <div className="relative space-y-2">
        <div className="flex gap-2 items-stretch">
          {teamFrame({
            title: state.account.managerName || t(lang, 'arenaYourTeam'),
            cups: state.arenaCups,
            power: myPower,
            heroIds: preset.heroIds,
            mine: true,
          })}
          <div className="flex flex-col items-center justify-center px-1">
            <span className="font-display font-extrabold text-[20px] text-[#FFD23F] text-stroke-sm">VS</span>
            {phase === 'scout' && (
              <span className="font-display font-extrabold text-[24px] text-white tabular-nums">{scoutLeft}</span>
            )}
          </div>
          {teamFrame({
            title: opponent ? opponent.name : t(lang, 'arenaOpponent'),
            cups: opponent?.cups ?? 0,
            power: opponent?.power ?? 0,
            heroIds: opponent ? opponent.heroIds : null,
          })}
        </div>

        {phase === 'scout' && (
          <div className="card-plum p-2 space-y-1.5">
            <div className="text-[13px] font-bold text-[#E9D5FF]">
              {scoutLeft > 0 ? t(lang, 'arenaScoutHint') : t(lang, 'arenaChienReady')}
            </div>
            <div className="flex flex-wrap gap-2">
              <TactileButton
                variant="gold"
                disabled={scoutLeft > 0}
                onClick={() => setPhase('arrange')}
                className="flex-1 min-w-[150px] !py-1.5 !text-[15px]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <GameIcon name="power" className="w-5 h-5" />
                  {t(lang, 'arenaChienBtn')} {scoutLeft > 0 ? `(${scoutLeft}s)` : ''}
                </span>
              </TactileButton>
              <TactileButton
                variant="red"
                onClick={() => {
                  setOpponent(null);
                  setPhase('home');
                }}
                className="min-w-[100px] !py-1.5 text-[13px]"
              >
                {t(lang, 'arenaLeaveMatch')}
              </TactileButton>
            </div>
            {bubble && <div className="text-[12px] text-[#FDE68A]">💬 {bubble}</div>}
          </div>
        )}
        {phase === 'matching' && (
          <div className="text-center text-[13px] text-[#B8A6D9]">{t(lang, 'arenaFairMatchNote')}</div>
        )}
        {chatDock}
      </div>
    );
  }

  if (phase === 'arrange') {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 px-2.5 py-1 bg-[#1A0E2B] border border-[#09040F] rounded min-h-[36px]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display font-extrabold text-[13px] sm:text-[14px] text-[#FFD23F] flex items-center gap-1.5 shrink-0">
              <Swords className="w-4 h-4 text-[#FFD23F]" /> {t(lang, 'arenaArrangeTeam')}
            </span>
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-[#3D245E] text-[10px]">
              <RoleBadge role="tank" size={14} showLabel lang={lang} />
              <RoleBadge role="brawler" size={14} showLabel lang={lang} />
              <RoleBadge role="marksman" size={14} showLabel lang={lang} />
              <RoleBadge role="mage" size={14} showLabel lang={lang} />
              <RoleBadge role="assassin" size={14} showLabel lang={lang} />
              <RoleBadge role="support" size={14} showLabel lang={lang} />
            </div>
          </div>
          <TactileButton
            variant="gold"
            onClick={() => setPhase('battle')}
            className="!px-3.5 !py-1 !text-[13px] shrink-0"
          >
            <span className="inline-flex items-center gap-1.5"><GameIcon name="power" className="w-4 h-4" />{t(lang, 'arenaChienBtn')}</span>
          </TactileButton>
        </div>
        <ArenaTeamBuilder
          lang={lang}
          state={state}
          rankIndex={rank.index}
          preset={preset}
          arrangeMode
          onChange={(p) => onSaveTeam(state.arenaTeamIdx, p)}
        />
        {chatDock}
      </div>
    );
  }

  if (phase === 'battle' && battleSetups && opponent) {
    const sim = handleRef.current.sim;
    void uiTick;
    const benchStrip = (side: 'player' | 'enemy') => {
      const bs = sim?.benchState(side) ?? { waiting: [], fallen: [] };
      return (
        <div className="flex flex-col gap-1 items-center">
          <div className="text-[10px] font-extrabold text-[#B8A6D9]">{t(lang, 'arenaBenchWord')}</div>
          {bs.waiting.map((id) => (
            <HeroPixelPortrait key={`w-${id}`} hero={HERO_BY_ID[id]} size={28} />
          ))}
          {bs.fallen.map((id) => (
            <span key={`f-${id}`} className="relative opacity-50 grayscale">
              <HeroPixelPortrait hero={HERO_BY_ID[id]} size={28} />
              <span className="absolute inset-0 flex items-center justify-center text-[#F87171] font-extrabold text-[14px]">✕</span>
            </span>
          ))}
          {bs.waiting.length === 0 && bs.fallen.length === 0 && <span className="text-[10px] text-[#8B7BB5]">—</span>}
        </div>
      );
    };
    return (
      <div className="relative space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="font-display font-extrabold text-[15px] text-white truncate">
            {state.account.managerName || t(lang, 'arenaYourTeam')} vs {opponent.name}
          </span>
          <span className="ml-auto text-[13px] font-bold text-[#B8A6D9] tabular-nums">
            {sim ? `${Math.max(0, Math.ceil(90 - sim.time))}s` : ''}
          </span>
          <TactileButton variant="blue" onClick={() => setSpeedMult(speedMult === 1 ? 2 : 1)} className="!px-2 !py-0.5 text-[12px]">
            <FastForward className="w-3.5 h-3.5 inline" /> {speedMult}×
          </TactileButton>
          <TactileButton
            variant="red"
            onClick={() => {
              const s = handleRef.current.sim;
              if (s && !s.ended) {
                s.ended = true;
                s.winner = 'enemy';
              }
            }}
            className="!px-2 !py-0.5 text-[12px]"
          >
            <Flag className="w-3.5 h-3.5 inline" /> {t(lang, 'arenaForfeit')}
          </TactileButton>
        </div>
        {bubble && (
          <div className="absolute top-9 right-3 z-20 max-w-[220px] px-2 py-1 bg-[#2E1B4E] border-2 border-[#09040F] text-[12px] font-bold text-[#E9D5FF]">
            💬 {bubble}
          </div>
        )}
        <div className="grid grid-cols-[44px_1fr_44px] gap-1.5 items-start">
          {benchStrip('player')}
          <div className="arena-stage relative h-[196px] sm:h-[218px] border-2 border-[#09040F] bg-[#241533] overflow-hidden">
            <ArenaView
              lang={lang}
              board={battleSetups.board}
              player={battleSetups.player}
              enemy={battleSetups.enemy}
              relics={state.relics}
              speedMult={speedMult}
              handleRef={handleRef}
              onEvent={handleBattleEvent}
              onFinish={handleFinish}
              {...(USE_PIXI && !arena3dFailed ? { onLoadFail: () => setArena3dFailed(true) } : {})}
            />
          </div>
          {benchStrip('enemy')}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {SUPPORT_BUTTONS.map((s) => {
            const st = sim?.supportState('player')[s.id];
            const ready = st && st.chargesLeft > 0 && sim && sim.time >= st.readyAt;
            const cdLeft = st && sim ? Math.max(0, Math.ceil(st.readyAt - sim.time)) : 0;
            return (
              <button
                key={s.id}
                disabled={!ready}
                onClick={() => handleRef.current.sim?.useSupport('player', s.id)}
                className={`arena-support-btn relative px-2 py-1 border-2 border-[#09040F] text-[12px] font-extrabold btn-3d ${
                  ready ? 'bg-gradient-to-b from-[#FFD23F] to-[#D97706] text-[#241533] cursor-pointer' : 'bg-[#2E1B4E] text-[#8B7BB5]'
                }`}
              >
                {s.icon} {t(lang, s.nameKey)}
                {st && <span className="ml-1">{'●'.repeat(st.chargesLeft)}</span>}
                {!ready && cdLeft > 0 && <span className="ml-1 tabular-nums">{cdLeft}s</span>}
              </button>
            );
          })}
          <span className="ml-auto text-[11px] text-[#8B7BB5]">{t(lang, 'arenaSupportHint')}</span>
        </div>
        {chatDock}
      </div>
    );
  }

  if (phase === 'result' && result && opponent) {
    const myStats = result.stats.filter((s) => s.side === 'player');
    const packLine = (packs: PrepPackId[]) =>
      packs.length === 0
        ? '—'
        : packs.map((p) => `${PREP_PACK_BY_ID[p]?.icon ?? ''} ${t(lang, PREP_PACK_BY_ID[p]?.nameKey ?? p)}`).join(' · ');
    return (
      <div className="relative space-y-2">
        <div className={`card-plum p-2.5 text-center ${result.won ? 'card-gold-glow' : ''}`}>
          <div className={`font-display font-extrabold text-[22px] ${result.won ? 'text-[#FFD23F]' : 'text-[#F87171]'}`}>
            {result.won ? (
              <span className="inline-flex items-center gap-1.5"><GameIcon name="trophy" className="w-6 h-6" />{t(lang, 'arenaVictory')}</span>
            ) : (
              t(lang, 'arenaDefeat')
            )}
          </div>
          <div className="text-[14px] font-bold text-[#E9D5FF] mt-0.5">
            <span className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5">
              <StatChip icon="trophy" value={result.out.cupsDelta >= 0 ? `+${result.out.cupsDelta}` : result.out.cupsDelta} label={t(lang, 'cupsWord')} color={result.out.cupsDelta >= 0 ? '#FFD23F' : '#F87171'} iconClass="w-4 h-4" textClass="text-[14px]" />
              {result.out.stolenCash > 0 && (
                <StatChip icon="banknote" value={`+${formatMoney(result.out.stolenCash)}`} color="#34D399" iconClass="w-4 h-4" textClass="text-[14px]" />
              )}
              {result.out.rankUp && (
                <span className="inline-flex items-center gap-1">
                  <GameIcon name="levelUp" className="w-4 h-4" />
                  {t(lang, 'arenaRankUp')}: {getArenaRank(state.arenaCups).nameVi}
                </span>
              )}
            </span>
          </div>
          {result.out.runRewardCups > 0 && (
            <div className="text-[13px] font-bold text-[#A7F3D0]">
              <span className="inline-flex items-center gap-2">
                <span>{t(lang, 'arenaRunReward')}:</span>
                <StatChip icon="trophy" value={`+${result.out.runRewardCups}`} label={t(lang, 'cupsWord')} color="#A7F3D0" iconClass="w-4 h-4" textClass="text-[13px]" />
                <StatChip icon="gem" value={`+${result.out.runRewardGems}`} color="#7DD3FC" iconClass="w-4 h-4" textClass="text-[13px]" />
              </span>
            </div>
          )}
          <div className="text-[11px] text-[#B8A6D9] mt-1">
            {t(lang, 'arenaPacksRevealed')}: {t(lang, 'arenaYourTeam')}: {packLine(preset.packs as PrepPackId[])} · {opponent.name}: {packLine(result.enemyPacks)}
          </div>
        </div>
        <div className="card-plum p-2">
          <div className="font-display font-extrabold text-[14px] text-[#FFD23F]">{t(lang, 'arenaDamageTable')}</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 mt-1 max-h-[140px] overflow-y-auto parchment-scroll pr-1">
            {myStats
              .sort((a, b) => b.dmgDealt - a.dmgDealt)
              .map((s) => {
                const h = HERO_BY_ID[s.heroId];
                if (!h) return null;
                return (
                  <div key={s.heroId} className="flex items-center gap-1.5 bg-[#12081F] border border-[#09040F] px-1.5 py-1">
                    <HeroPixelPortrait hero={h} size={26} />
                    <div className="text-[11px] leading-tight text-[#E9D5FF]">
                      <div className="font-bold">
                        {getHeroLocalized(lang, h).name} {s.died ? '✕' : ''}
                      </div>
                      <div>
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <StatChip icon="sword" value={s.dmgDealt} label={lang === 'vi' ? 'Sát thương' : 'Damage'} color="#F87171" iconClass="w-3.5 h-3.5" textClass="text-[10px]" />
                          <StatChip icon="heart" value={s.healDone} label={lang === 'vi' ? 'Hồi máu' : 'Healing'} color="#4ADE80" iconClass="w-3.5 h-3.5" textClass="text-[10px]" />
                          <StatChip icon="crit" value={s.kills} label={lang === 'vi' ? 'Hạ gục' : 'Kills'} color="#E9D5FF" iconClass="w-3.5 h-3.5" textClass="text-[10px]" />
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {matchMode === 'run' && state.arenaRun.active ? (
            <TactileButton variant="gold" onClick={() => startMatch('run')} className="flex-1 min-w-[140px] !py-1.5 text-[14px]">
              <span className="inline-flex items-center gap-1.5">
                {t(lang, 'arenaRunNext')}
                <StatChip icon="heart" value={state.arenaRun.hearts} color="#F87171" iconClass="w-4 h-4" textClass="text-[13px]" />
                <StatChip icon="trophy" value={`${state.arenaRun.trophies}/10`} label={t(lang, 'cupsWord')} color="#FFD23F" iconClass="w-4 h-4" textClass="text-[13px]" />
              </span>
            </TactileButton>
          ) : (
            <TactileButton variant="gold" onClick={() => startMatch('quick')} className="flex-1 min-w-[140px] !py-1.5 text-[14px]">
              {t(lang, 'arenaRematch')}
            </TactileButton>
          )}
          <TactileButton variant="blue" onClick={() => setPhase('home')} className="min-w-[110px] !py-1.5 text-[14px]">
            {t(lang, 'arenaBackHome')}
          </TactileButton>
        </div>
        {chatDock}
      </div>
    );
  }

  // Home
  const run = state.arenaRun;
  const progress = nextRank
    ? Math.min(1, (state.arenaCups - rank.cupsRequired) / Math.max(1, nextRank.cupsRequired - rank.cupsRequired))
    : 1;
  const pendingDefenseCash = state.arenaDefenseLogs
    .filter((l) => l.wonDefense && !l.claimed && l.cashReward > 0)
    .reduce((acc, l) => acc + l.cashReward, 0);
  const synergyLines = computeSynergies(mainsOf(preset)).lines.filter((l) => l.tier > 0);

  const pageTitle =
    homeTab === 'overview'
      ? lang === 'vi'
        ? 'ĐẤU TRƯỜNG'
        : 'ARENA'
      : homeTab === 'history'
        ? `${t(lang, 'arenaHistoryTitle')} (${state.arenaHistory.length})`.toUpperCase()
        : `${t(lang, 'defenseLogsTitle')} (${state.arenaDefenseLogs.length})`.toUpperCase();
  const pageTitleSize = pageTitle.length <= 16 ? 'text-lg' : pageTitle.length <= 26 ? 'text-base' : 'text-sm';

  return (
    <div className="relative" style={{ marginLeft: 30 }}>
      {/* Dấu tệp giấy nhớ — thò ra từ mép trái trang, xếp dọc lệch nhau.
          Dấu đang chọn gắn liền với trang; dấu chưa chọn lùi sau mép trang. */}
      <StickyTabButton
        active={homeTab === 'overview'}
        onClick={() => setHomeTab('overview')}
        label={lang === 'vi' ? 'Đấu trường' : 'Arena'}
        top={64}
        tint="#B08D4F"
        activeIconColor="#FFD23F"
        tilt={-1.5}
      >
        <Swords className="w-5 h-5" />
      </StickyTabButton>
      <StickyTabButton
        active={homeTab === 'history'}
        onClick={() => setHomeTab('history')}
        label={t(lang, 'arenaHistoryTitle')}
        top={112}
        tint="#7E6BA8"
        activeIconColor="#C4B5FD"
        tilt={1.5}
      >
        <Trophy className="w-5 h-5" />
      </StickyTabButton>
      <StickyTabButton
        active={homeTab === 'defense'}
        onClick={() => setHomeTab('defense')}
        label={t(lang, 'defenseLogsTitle')}
        badge={pendingDefenseCash > 0}
        top={160}
        tint="#5E7F86"
        activeIconColor="#6EE7B7"
        tilt={-1}
      >
        <Shield className="w-5 h-5" />
      </StickyTabButton>

      {/* TRANG nội dung — dấu đang chọn cùng nền, đè lên mép trái và hòa liền vào trang.
          min-h giữ trang đủ cao để cả 3 dấu tệp (dấu cuối kết thúc ở 198px) luôn
          nằm gọn dọc mép trái, kể cả khi nội dung tab ngắn (Nhật ký trống). */}
      <div
        className="relative min-w-0 space-y-2 border-2 border-[#09040F] px-2.5 pb-2.5 pt-1 min-h-[212px]"
        style={{ zIndex: 1, background: ARENA_PAGE_BG, boxShadow: 'inset 0 0 0 2px #2A1F4D, 3px 3px 0 #090810' }}
      >
        {/* Tiêu đề trang đang chọn — plaque gỗ chuẩn .wood-nameplate */}
        <div className="relative h-[36px] mb-0.5">
          <div className="wood-nameplate" style={{ top: '50%' }}>
            <PlaqueCorner position="top-left" />
            <PlaqueCorner position="top-right" />
            <PlaqueCorner position="bottom-left" />
            <PlaqueCorner position="bottom-right" />
            <GoldDiamond className="absolute left-1/2 -translate-x-1/2 -top-[5px] z-10" size={8} />
            <GoldRivet className="absolute left-[6px] top-1/2 -translate-y-1/2" />
            <GoldRivet className="absolute right-[6px] top-1/2 -translate-y-1/2" />
            <GoldDiamond className="mr-2 shrink-0" />
            <GoldRivet className="mr-2.5 shrink-0" />
            <h2 className={`wood-modal-title font-display font-extrabold ${pageTitleSize} text-[#FFE9B0] text-stroke-dark text-center whitespace-nowrap leading-tight`}>
              {pageTitle}
            </h2>
            <GoldRivet className="ml-2.5 shrink-0" />
            <GoldDiamond className="ml-2 shrink-0" />
          </div>
        </div>

      {homeTab === 'overview' && (
        <div className="space-y-2">
          {/* Player rank & quick actions */}
          <div className="card-gold-glow p-2.5 flex flex-wrap items-center gap-2.5">
            <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={state.vipFrameId} size={42} />
            {/* Cúp bậc hiện tại — bấm vào cúp mở bảng xếp hạng Arena */}
            <button
              type="button"
              onClick={() => setShowLadder(true)}
              className="shrink-0 cursor-pointer p-0 bg-transparent border-0"
              title={lang === 'vi' ? 'Bấm vào cúp để xem bảng xếp hạng Arena' : 'Tap the trophy to view the Arena rank ladder'}
            >
              <RankTrophy11 tierIndex={rank.index - 1} size={96} showTitle={false} />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <RankBadge cups={state.arenaCups} lang={lang} size={30} showCups={false} />
                <StatChip icon="trophy" value={state.arenaCups} label={t(lang, 'cupsWord')} color="#FFD23F" iconClass="w-4 h-4" textClass="text-[16px] font-display" />
                <StatChip icon="power" value={myPower} label={t(lang, 'powerWord')} color="#C084FC" iconClass="w-4 h-4" textClass="text-[16px] font-display" />
              </div>
              {nextRank ? (
                <div className="w-[210px] max-w-full mt-1">
                  <div className="h-2 bg-[#12081F] border border-[#09040F]">
                    <div className="h-full bg-gradient-to-r from-[#FFD23F] to-[#D97706]" style={{ width: `${Math.round(progress * 100)}%` }} />
                  </div>
                  <div className="text-[11px] text-[#B8A6D9] mt-0.5 inline-flex items-center gap-1">
                    {lang === 'vi' ? nextRank.nameVi : nextRank.nameEn}
                    <StatChip icon="trophy" value={nextRank.cupsRequired - state.arenaCups} label={t(lang, 'cupsWord')} color="#B8A6D9" iconClass="w-3.5 h-3.5" textClass="text-[11px]" />
                  </div>
                </div>
              ) : (
                <div className="text-[11px] font-bold text-[#FFD23F] mt-0.5">{t(lang, 'arenaTopRank')}</div>
              )}
            </div>
            <div className="flex flex-wrap sm:flex-col gap-1.5 ml-auto">
              <TactileButton
                variant="gold"
                onClick={() => {
                  setDraft(preset);
                  setPhase('builder');
                }}
                className="!px-3 !py-1.5 text-[13px]"
              >
                <Swords className="w-3.5 h-3.5 inline" /> {t(lang, 'arenaBuildTeam')}
              </TactileButton>
              <TactileButton variant="blue" disabled={!canMatch} onClick={() => startMatch('quick')} className="!px-3 !py-1.5 text-[13px]">
                <Search className="w-3.5 h-3.5 inline" /> {t(lang, 'findMatch')}
              </TactileButton>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {/* Current team summary */}
            <div className="card-plum p-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-display font-extrabold text-[14px] text-[#FFD23F]">
                  {t(lang, 'arenaTeamSlot')} {state.arenaTeamIdx + 1}
                </span>
                {[0, 1, 2].map((i) => (
                  <button
                    key={i}
                    onClick={() => onSelectTeam(i)}
                    className={`px-1.5 py-0.5 border-2 text-[11px] font-extrabold cursor-pointer btn-3d ${
                      state.arenaTeamIdx === i ? 'border-[#FFD23F] bg-[#3A2A10] text-white' : 'border-[#09040F] bg-[#1E1233] text-[#B8A6D9]'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
                {!canMatch && <span className="text-[11px] text-[#FCA5A5]">{t(lang, 'arenaNeedHeroes')}</span>}
              </div>
              {preset.heroIds.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {preset.heroIds.map((id) => {
                    const h = HERO_BY_ID[id];
                    if (!h) return null;
                    const isBench = preset.benchOrder.includes(id);
                    return (
                      <span key={id} className="relative" title={`${getHeroLocalized(lang, h).name} · ${isBench ? t(lang, 'arenaBenchWord') : t(lang, 'arenaMainWord')}`}>
                        <HeroPixelPortrait hero={h} size={34} />
                        <span className={`absolute -bottom-1 -right-1 text-[9px] font-extrabold px-0.5 border border-[#09040F] ${isBench ? 'bg-[#334155] text-white' : 'bg-[#B45309] text-white'}`}>
                          {isBench ? t(lang, 'arenaBenchShort') : t(lang, 'arenaMainShort')}
                        </span>
                      </span>
                    );
                  })}
                </div>
              ) : (
                <div className="text-[12px] text-[#8B7BB5] mt-1">{t(lang, 'arenaNoTeamYet')}</div>
              )}
              {synergyLines.length > 0 && (
                <div className="text-[11px] text-[#A7F3D0] mt-1">
                  {synergyLines.map((l) => `${t(lang, l.nameKey)} ${l.count}`).join(' · ')}
                </div>
              )}
            </div>

            {/* Tournament run */}
            <div className="card-plum p-2 flex flex-col justify-between gap-2">
              <div>
                <div className="font-display font-extrabold text-[14px] text-[#1CCAD8] flex items-center gap-1.5">
                  <Trophy className="w-4 h-4" /> {t(lang, 'arenaRunTitle')}
                </div>
                <div className="text-[11px] text-[#B8A6D9] leading-tight mt-0.5">{t(lang, 'arenaRunDesc')}</div>
                {run.active && (
                  <div className="text-[12px] font-bold text-white flex items-center gap-2 mt-1">
                    <StatChip icon="heart" value={run.hearts} label={lang === 'vi' ? 'Tim' : 'Hearts'} color="#F87171" iconClass="w-4 h-4" textClass="text-[12px]" />
                    <StatChip icon="trophy" value={`${run.trophies}/10`} label={t(lang, 'cupsWord')} color="#FFD23F" iconClass="w-4 h-4" textClass="text-[12px]" />
                    <span className="text-[#B8A6D9] text-[11px]">
                      {run.wins}W · {run.losses}L
                    </span>
                  </div>
                )}
              </div>
              <TactileButton variant="blue" disabled={!canMatch} onClick={() => startMatch('run')} className="!py-1.5 text-[13px] w-full">
                <Bot className="w-3.5 h-3.5 inline" /> {run.active ? t(lang, 'arenaRunContinue') : t(lang, 'arenaRunStart')}
              </TactileButton>
            </div>
          </div>
        </div>
      )}

      {homeTab === 'history' && (
        <div className="card-plum p-2.5">
          {state.arenaHistory.length === 0 ? (
            <div className="text-[12px] text-[#94A3B8]">{t(lang, 'arenaHistoryEmpty')}</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[260px] overflow-y-auto parchment-scroll pr-1">
              {state.arenaHistory.map((log) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between gap-1.5 bg-[#12081F] border border-[#09040F] px-2 py-1 text-[12px]">
                  <span className="min-w-0">
                    <strong className={log.won ? 'text-[#34D399]' : 'text-[#FB7185]'}>
                      {log.won ? t(lang, 'arenaVictory') : t(lang, 'arenaDefeat')}
                    </strong>{' '}
                    vs {log.opponentName}{' '}
                    <StatChip icon="power" value={log.opponentPower} label={t(lang, 'powerWord')} color="#C084FC" iconClass="w-3.5 h-3.5" textClass="text-[11px]" />
                    {log.mode === 'run' && <span className="text-[#1CCAD8] text-[11px]"> · {t(lang, 'arenaRunTitle')}</span>}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <StatChip icon="trophy" value={log.cupsDelta >= 0 ? `+${log.cupsDelta}` : log.cupsDelta} label={t(lang, 'cupsWord')} color="#FFD23F" iconClass="w-4 h-4" textClass="text-[13px] font-display" />
                    {log.stolenCash > 0 && <StatChip icon="banknote" value={`+${formatMoney(log.stolenCash)}`} color="#34D399" iconClass="w-4 h-4" textClass="text-[13px] font-display" />}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {homeTab === 'defense' && (
        <div className="card-plum p-2.5">
          {pendingDefenseCash > 0 && (
            <div className="flex flex-wrap items-center justify-end gap-2 mb-1.5">
              <TactileButton variant="green" onClick={onClaimDefenseRewards} className="!px-2.5 !py-1 text-[12px]">
                {t(lang, 'claim')} +{formatMoney(pendingDefenseCash)}
              </TactileButton>
            </div>
          )}
          {state.arenaDefenseLogs.length === 0 ? (
            <div className="text-[12px] text-[#94A3B8]">{t(lang, 'defenseLogsEmpty')}</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[260px] overflow-y-auto parchment-scroll pr-1">
              {state.arenaDefenseLogs.map((log: ArenaDefenseLog) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between gap-1.5 bg-[#12081F] border border-[#09040F] px-2 py-1 text-[12px]">
                  <span className="min-w-0">
                    <strong className={log.wonDefense ? 'text-[#34D399]' : 'text-[#FB7185]'}>
                      {log.wonDefense ? t(lang, 'defendedWord') : t(lang, 'breachedWord')}
                    </strong>{' '}
                    vs {log.attackerName}{' '}
                    <StatChip icon="power" value={log.attackerPower} label={t(lang, 'powerWord')} color="#C084FC" iconClass="w-3.5 h-3.5" textClass="text-[11px]" />
                  </span>
                  <span className="flex items-center gap-1.5">
                    <StatChip icon="trophy" value={log.cupsDelta >= 0 ? `+${log.cupsDelta}` : log.cupsDelta} label={t(lang, 'cupsWord')} color="#FFD23F" iconClass="w-4 h-4" textClass="text-[13px] font-display" />
                    {log.cashReward > 0 && !log.claimed && <StatChip icon="banknote" value={`+${formatMoney(log.cashReward)}`} color="#34D399" iconClass="w-4 h-4" textClass="text-[13px] font-display" />}
                    {log.stolenCash > 0 && <StatChip icon="banknote" value={`−${formatMoney(log.stolenCash)}`} color="#F87171" iconClass="w-4 h-4" textClass="text-[13px] font-display" />}
                    {!log.wonDefense && (
                      <TactileButton
                        variant="red"
                        onClick={() => {
                          const opp = buildBotOpponent({
                            playerPower: Math.max(1, log.attackerPower),
                            playerCups: state.arenaCups,
                            playerRankIndex: rank.index,
                            playerChosenCount: preset.heroIds.length,
                          });
                          opp.name = log.attackerName;
                          opp.power = log.attackerPower;
                          startMatch('quick', opp);
                        }}
                        className="!px-2 !py-0.5 text-[11px]"
                      >
                        <Swords className="w-3 h-3 inline" /> {t(lang, 'revenge')}
                      </TactileButton>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      </div>

      {/* Bảng xếp hạng Arena — mở khi bấm vào cúp trong thẻ rank */}
      {showLadder && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-3"
          onClick={() => setShowLadder(false)}
        >
          <div className="w-full max-w-[480px] pt-[18px]" onClick={(e) => e.stopPropagation()}>
            <OfficePixelPanel title="BẢNG XẾP HẠNG ARENA" onClose={() => setShowLadder(false)}>
              <RankLadder11ModalContent currentTierIndex={rank.index - 1} />
            </OfficePixelPanel>
          </div>
        </div>
      )}
    </div>
  );
};
