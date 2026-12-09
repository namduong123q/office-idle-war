import React, { useMemo, useRef, useState } from 'react';
import {
  BattlePlacement,
  CountryId,
  EnemyType,
  Language,
  OwnedHero,
  PetId,
  RelicId,
  RoomId,
  StageWave,
} from '../types/game';
import { HEROES, HERO_BY_ID } from '../data/heroes';
import { ENEMY_BY_ID } from '../data/enemies';
import type { BattleCanvas } from '../canvas/BattleCanvas';
import { USE_PIXI } from '../canvas/pixi/PixiApp';

// Phần 1B: PixiJS battle renderer by default; legacy Canvas2D stays
// as the fallback behind the core USE_PIXI switch (?pixi0).
// Lazy (09/12/2026, giảm build): renderer trận đấu chỉ tải khi vào trận,
// không nằm trong tải đầu; chỉ đúng renderer được chọn mới được tải.
const BattleView = React.lazy(() =>
  USE_PIXI
    ? import('../canvas/pixi/PixiBattle').then((m) => ({ default: m.PixiBattle as typeof BattleCanvas }))
    : import('../canvas/BattleCanvas').then((m) => ({ default: m.BattleCanvas }))
);
import { RichText } from './RichText';
import { WarningBoardModal } from './WarningBoardModal';
import { enemyDescText, enemySkillText } from '../data/descriptions';
import { ROOM_STAFF_CAP, formatMoney, getEnemyGold, getHeroCombatStats } from '../utils/balance';
import { shredderRebuyCost } from '../utils/combat';
import { stageEnemyCounts, stageEnemyPower } from '../data/stages';
import { getEnemyLocalized, t, getHeroLocalized } from '../utils/i18n';
import { ROOM_BY_ID } from '../data/rooms';
import {
  HeroPixelPortrait,
  rarityCardClass,
  RoleTag,
  SkullCoinIcon,
  TactileButton,
  GameIcon,
  StatChip,
} from './ChunkyUI';
import { Swords, FastForward, Scissors, Flag, Check } from 'lucide-react';
import { VipAvatar } from './VipFrames';

export interface BattleLaunchConfig {
  mode: 'campaign' | 'arena' | 'bot';
  country: CountryId;
  title: string;
  stageNum?: number;
  slotsAvailable: number;
  waves: StageWave[];
  enemyLevel: number;
  rewardGold: number;
  rewardXp: number;
  unlockHeroId?: string;
  arenaOpponentName?: string;
  arenaOpponentTeam?: BattlePlacement[];
  arenaOpponentPower?: number;
  arenaStealAmount?: number;
  arenaCupDelta?: number;
}

interface BattleScreenProps {
  lang: Language;
  config: BattleLaunchConfig;
  ownedHeroes: Record<string, OwnedHero>;
  /** Campaign: the company's rooms in order with their current staff. */
  initialRoomStaffing?: { roomId: RoomId; heroIds: string[] }[];
  relics?: Record<string, number>;
  equippedPets?: PetId[];
  activeCountry?: CountryId;
  seenEnemies?: EnemyType[];
  gems?: number;
  onSpendGems?: (n: number) => void;
  vipFrameId?: number;
  avatarId?: string;
  avatarImage?: string;
  onFinishAndExit: (result: {
    won: boolean;
    goldEarned: number;
    kills?: number;
    totalEnemyHp?: number;
    config: BattleLaunchConfig;
  }) => void;
  onCancel: () => void;
}

export const BattleScreen: React.FC<BattleScreenProps> = ({
  lang,
  config,
  ownedHeroes,
  initialRoomStaffing,
  relics,
  equippedPets = [],
  seenEnemies = [],
  gems = 0,
  onSpendGems,
  vipFrameId = 0,
  avatarId = '🦁',
  avatarImage,
  onFinishAndExit,
  onCancel,
}) => {
  const unlockedHeroes = useMemo(
    () =>
      HEROES.filter((h) => Boolean(ownedHeroes[h.id])).sort(
        (a, b) =>
          getHeroCombatStats(b, ownedHeroes[b.id], relics as Record<RelicId, number> | undefined).power -
          getHeroCombatStats(a, ownedHeroes[a.id], relics as Record<RelicId, number> | undefined).power
      ),
    [ownedHeroes, relics]
  );

  const [placements, setPlacements] = useState<BattlePlacement[]>(() =>
    unlockedHeroes.slice(0, config.slotsAvailable).map((h, i) => ({ heroId: h.id, slot: i }))
  );
  const [selectedHero, setSelectedHero] = useState<string | null>(unlockedHeroes[0]?.id ?? null);
  const isCampaign = config.mode === 'campaign';
  // Campaign defense: exactly one person per room (owner rule 08/12/2026,
  // ROOM_STAFF_CAP). Normalize the incoming staffing so an old save with
  // extras — or the same hero listed in two rooms — can never field more
  // than the cap: first room in order keeps the hero, extras stand down.
  const [roomStaffing, setRoomStaffing] = useState<{ roomId: RoomId; heroIds: string[] }[]>(() => {
    const placed = new Set<string>();
    return (initialRoomStaffing ?? []).map((r) => ({
      roomId: r.roomId,
      heroIds: r.heroIds.slice(0, ROOM_STAFF_CAP).filter((id) => {
        if (placed.has(id)) return false;
        placed.add(id);
        return true;
      }),
    }));
  });
  const [previewRoomIdx, setPreviewRoomIdx] = useState(0);
  const [deepestRoomId, setDeepestRoomId] = useState<string | null>(null);

  const assignToRoom = (heroId: string, roomIdx: number, slotIdx: number) => {
    setRoomStaffing((prev) => {
      const next = prev.map((r) => ({ ...r, heroIds: [...r.heroIds] }));
      // Remove the hero from wherever they currently stand.
      let prevRoom = -1;
      let prevSlot = -1;
      next.forEach((r, ri) => {
        const si = r.heroIds.indexOf(heroId);
        if (si >= 0) { prevRoom = ri; prevSlot = si; }
      });
      const occupant = next[roomIdx]?.heroIds[slotIdx];
      if (prevRoom >= 0) next[prevRoom].heroIds.splice(prevSlot, 1);
      if (occupant && occupant !== heroId && prevRoom >= 0) {
        // Swap: occupant takes the hero's old spot.
        next[prevRoom].heroIds.splice(prevSlot, 0, occupant);
        next[roomIdx].heroIds.splice(slotIdx, 1);
      } else if (occupant && occupant !== heroId) {
        next[roomIdx].heroIds.splice(slotIdx, 1);
      }
      const room = next[roomIdx];
      // One person per room: an occupied room is only entered by swapping
      // with (or replacing) its occupant above, never by adding a second.
      if (room && room.heroIds.length < ROOM_STAFF_CAP && !room.heroIds.includes(heroId)) {
        room.heroIds.splice(Math.min(slotIdx, room.heroIds.length), 0, heroId);
      }
      return next;
    });
  };

  const handleRoomSlotClick = (roomIdx: number, slotIdx: number) => {
    if (phase !== 'prepare') return;
    setPreviewRoomIdx(roomIdx);
    const occupant = roomStaffing[roomIdx]?.heroIds[slotIdx];
    if (occupant && (!selectedHero || occupant === selectedHero)) {
      setRoomStaffing((prev) => prev.map((r, ri) => (ri === roomIdx ? { ...r, heroIds: r.heroIds.filter((_, i) => i !== slotIdx) } : r)));
      return;
    }
    if (selectedHero) assignToRoom(selectedHero, roomIdx, slotIdx);
  };

  const roomOfHero = (heroId: string) => roomStaffing.findIndex((r) => r.heroIds.includes(heroId));
  const campaignStaffTotal = roomStaffing.reduce((n, r) => n + r.heroIds.length, 0);
  const [phase, setPhase] = useState<'prepare' | 'fighting' | 'victory' | 'defeat'>('prepare');
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [shredderSignal, setShredderSignal] = useState(0);
  const [shredderCharges, setShredderCharges] = useState(1);
  const [skillBanner, setSkillBanner] = useState<string | null>(null);
  const [waveProgress, setWaveProgress] = useState({ cur: 0, total: config.waves.length });
  const [battleResult, setBattleResult] = useState<{
    won: boolean;
    goldEarned: number;
    kills: number;
    totalEnemyHp: number;
    deskHpPct: number;
  } | null>(null);
  const partialRef = useRef({ gold: 0, kills: 0, totalEnemyHp: 0 });
  const [introDismissed, setIntroDismissed] = useState(false);

  const placeHero = (heroId: string, slot: number) => {
    setPlacements((prev) => {
      const withoutHero = prev.filter((p) => p.heroId !== heroId);
      const occupant = withoutHero.find((p) => p.slot === slot);
      const heroOldSlot = prev.find((p) => p.heroId === heroId)?.slot;
      let next = withoutHero.filter((p) => p.slot !== slot);
      if (occupant && heroOldSlot !== undefined) {
        next = [...next, { heroId: occupant.heroId, slot: heroOldSlot }];
      }
      if (next.length >= config.slotsAvailable && heroOldSlot === undefined) return prev;
      return [...next, { heroId, slot }];
    });
  };

  const handleSlotClick = (slot: number) => {
    if (phase !== 'prepare') return;
    const occupant = placements.find((p) => p.slot === slot);
    if (occupant && (!selectedHero || occupant.heroId === selectedHero)) {
      setPlacements((prev) => prev.filter((p) => p.slot !== slot));
      return;
    }
    if (selectedHero) placeHero(selectedHero, slot);
  };

  const handleSkillBanner = (txt: string) => {
    setSkillBanner(txt);
    setTimeout(() => {
      setSkillBanner((cur) => (cur === txt ? null : cur));
    }, 1600);
  };

  const teamPower = (isCampaign ? roomStaffing.flatMap((r) => r.heroIds) : placements.map((pl) => pl.heroId)).reduce((sum, heroId) => {
    const h = HERO_BY_ID[heroId];
    return h ? sum + getHeroCombatStats(h, ownedHeroes[heroId], relics as Record<RelicId, number> | undefined).power : sum;
  }, 0);

  const pseudoStage = useMemo(
    () =>
      ({
        id: 'battle',
        country: config.country,
        stageNum: config.stageNum ?? config.enemyLevel,
        waves: config.waves,
      }) as never,
    [config]
  );
  const enemyCounts = useMemo(
    () => (config.mode === 'campaign' ? stageEnemyCounts(pseudoStage) : []),
    [config, pseudoStage]
  );
  const enemyPower = useMemo(() => {
    if (config.mode === 'campaign') return stageEnemyPower(pseudoStage);
    return config.arenaOpponentPower ?? 0;
  }, [config, pseudoStage]);

  const newEnemyType: EnemyType | null = useMemo(() => {
    if (config.mode !== 'campaign') return null;
    const types = Array.from(new Set(config.waves.flatMap((w) => w.enemies.map((e) => e.type))));
    return types.find((tp) => !seenEnemies.includes(tp)) ?? null;
  }, [config, seenEnemies]);

  const waveGoldEstimate = useMemo(
    () =>
      config.waves.reduce(
        (sum, w) =>
          sum +
          w.enemies.reduce(
            (s, e) => s + getEnemyGold(ENEMY_BY_ID[e.type].goldReward, config.enemyLevel, config.country) * e.count,
            0
          ),
        0
      ),
    [config]
  );
  const rebuyCost = shredderRebuyCost(Math.max(90, waveGoldEstimate));

  const enemySummary = enemyCounts
    .map((e) => `${e.count}× ${getEnemyLocalized(lang, ENEMY_BY_ID[e.type]).name}`)
    .join(' · ');

  const finish = (won: boolean, goldEarned: number, kills: number, totalEnemyHp: number) =>
    onFinishAndExit({ won, goldEarned, kills, totalEnemyHp, config });

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0D0617]">
      {/* Top Battle HUD */}
      <div className="battle-hud flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 sm:px-3 bg-gradient-to-r from-[#2D1445] via-[#3E1B5C] to-[#26113A] border-b-[3px] border-[#09040F] text-white">
        <div className="battle-hud-left min-w-0 flex-1 basis-[260px]">
          <div className="battle-title font-display font-extrabold text-[15px] sm:text-lg text-[#FFD23F] text-stroke-dark break-words leading-tight">
            {config.title}
          </div>
          <div className="battle-sub text-[12px] text-[#E9D5FF] font-semibold break-words leading-tight">
            {phase === 'prepare'
              ? `${t(lang, 'enemyPreview')}: ${enemySummary || config.arenaOpponentName || ''}`
              : `${t(lang, 'waveWord')} ${waveProgress.cur}/${waveProgress.total}`}
          </div>
          <div className="flex items-center gap-2 leading-tight mt-0.5">
            <StatChip icon="power" value={teamPower} label={t(lang, 'powerWord')} color="#34D399" iconClass="w-4 h-4" textClass="text-[13px]" />
            <span className="text-[12px] font-bold text-[#B8A6D9]">vs</span>
            <StatChip icon="power" value={enemyPower} label={t(lang, 'powerWord')} color="#FB7185" iconClass="w-4 h-4" textClass="text-[13px]" />
          </div>
          {config.mode !== 'campaign' && (
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
              <VipAvatar avatar={avatarId} image={avatarImage} frameLevel={vipFrameId} size={28} />
              <span className="font-display font-extrabold text-[#FB7185] text-[14px]">VS</span>
              <span className="text-[13px] font-bold text-[#E9D5FF] leading-tight">{config.arenaOpponentName}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
          {phase === 'fighting' && (
            <>
              <TactileButton
                variant="gold"
                onClick={() => setSpeedMult((s) => (s === 1 ? 2 : 1))}
                className="battle-btn !px-2.5 !py-1 text-[13px]"
              >
                <span className="flex items-center gap-1">
                  <FastForward className="w-4 h-4" />
                  {speedMult}×
                </span>
              </TactileButton>
              {config.mode === 'campaign' && (
                <TactileButton
                  variant={shredderCharges > 0 ? 'gray' : 'red'}
                  disabled={shredderCharges > 0 || gems < rebuyCost}
                  onClick={() => {
                    onSpendGems?.(rebuyCost);
                    setShredderSignal((n) => n + 1);
                  }}
                  className="battle-btn !px-2.5 !py-1 text-[13px]"
                >
                  <span className="flex items-center gap-1">
                    <Scissors className="w-4 h-4" />
                    {shredderCharges > 0
                      ? `${t(lang, 'shredder')} ✓`
                      : (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          {t(lang, 'shredderRebuy')} <GameIcon name="gem" className="w-4 h-4" />{rebuyCost}
                        </span>
                      )}
                  </span>
                </TactileButton>
              )}
            </>
          )}
          <TactileButton
            variant="gray"
            onClick={() => {
              if (phase === 'fighting') {
                // Retreat keeps gold already earned from kills.
                finish(false, partialRef.current.gold, partialRef.current.kills, partialRef.current.totalEnemyHp);
              } else {
                onCancel();
              }
            }}
            className="battle-btn !px-2.5 !py-1 text-[13px]"
          >
            <span className="flex items-center gap-1">
              <Flag className="w-4 h-4" />
              {phase === 'prepare' ? t(lang, 'cancelPlacement') : t(lang, 'retreat')}
            </span>
          </TactileButton>
        </div>
      </div>

      {/* Flat-stage battle area */}
      <div className="relative flex-1 min-h-[120px] overflow-hidden">
        <React.Suspense fallback={null}>
        <BattleView
          country={config.country}
          lang={lang}
          phase={phase}
          placements={placements}
          selectedHeroToPlace={selectedHero}
          ownedHeroes={ownedHeroes}
          relics={relics}
          waves={config.waves}
          enemyLevel={config.enemyLevel}
          stageNum={config.stageNum ?? config.enemyLevel}
          isArena={config.mode !== 'campaign'}
          roomStaffing={isCampaign ? roomStaffing : undefined}
          previewRoomIdx={previewRoomIdx}
          arenaEnemyTeam={config.arenaOpponentTeam}
          arenaOpponentPower={config.arenaOpponentPower}
          speedMult={speedMult}
          shredderSignal={shredderSignal}
          equippedPets={equippedPets}
          onSlotClickPrepare={handleSlotClick}
          onSkillBanner={handleSkillBanner}
          onWaveProgress={(cur, total) => setWaveProgress({ cur, total })}
          onShredderCharges={setShredderCharges}
          onProgress={(gold, kills, totalEnemyHp) => {
            partialRef.current = { gold, kills, totalEnemyHp };
          }}
          onBattleEnd={(won, goldEarned, kills, totalEnemyHp, deskHpPct, deepest) => {
            setPhase(won ? 'victory' : 'defeat');
            setBattleResult({ won, goldEarned, kills, totalEnemyHp, deskHpPct });
            setDeepestRoomId(deepest ?? null);
          }}
        />
        </React.Suspense>

        {skillBanner && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 max-w-[92vw] text-center break-words leading-tight px-3 py-1 card-gold-glow font-display font-extrabold text-[14px] sm:text-base text-[#FFD23F] text-stroke-dark pointer-events-none">
            ⚡ {skillBanner}
          </div>
        )}

        {/* Formidable enemies get the full warning board on first sight */}
        {phase === 'prepare' && newEnemyType && !introDismissed && ['undercover_auditor', 'audit_robot', 'chief_inspector', 'copycat_auditor'].includes(newEnemyType) && (
          <WarningBoardModal lang={lang} enemyType={newEnemyType} onClose={() => setIntroDismissed(true)} />
        )}

        {/* New-enemy introduction */}
        {phase === 'prepare' && newEnemyType && !introDismissed && !['undercover_auditor', 'audit_robot', 'chief_inspector', 'copycat_auditor'].includes(newEnemyType) && (
          <div className="absolute top-2 right-2 max-w-[270px] card-plum p-2.5 space-y-1 z-10">
            <div className="text-[12px] font-display font-extrabold text-[#FB7185]">
              {t(lang, 'newEnemyTitle')}
            </div>
            <div className="font-display font-extrabold text-[15px] text-white text-stroke-dark leading-tight">
              {getEnemyLocalized(lang, ENEMY_BY_ID[newEnemyType]).name}
            </div>
            <div className="text-[12px] text-[#E9D5FF] leading-tight">
              {enemyDescText(newEnemyType, lang) ? (
                <RichText text={enemyDescText(newEnemyType, lang)!} />
              ) : (
                getEnemyLocalized(lang, ENEMY_BY_ID[newEnemyType]).mechanic
              )}
            </div>
            {enemySkillText(newEnemyType, lang) && (
              <div className="text-[11px] text-[#FCA5A5] leading-tight">
                <RichText text={enemySkillText(newEnemyType, lang)!} />
              </div>
            )}
            <div className="text-[11px] text-[#34D399] leading-tight">
              💡 {getEnemyLocalized(lang, ENEMY_BY_ID[newEnemyType]).counterTip}
            </div>
            <TactileButton variant="blue" onClick={() => setIntroDismissed(true)} className="!px-2.5 !py-1 text-[12px]">
              {t(lang, 'gotIt')}
            </TactileButton>
          </div>
        )}

        {/* End-of-battle summary */}
        {(phase === 'victory' || phase === 'defeat') && battleResult && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#07030D]/80 p-3">
            <div className="w-full max-w-sm max-h-[94dvh] overflow-y-auto parchment-scroll panel-angular p-3 sm:p-4 text-center space-y-2.5">
              <h3
                className={`font-display font-extrabold text-[22px] text-stroke-dark ${
                  battleResult.won ? 'text-[#34D399]' : 'text-[#FB7185]'
                }`}
              >
                {config.mode === 'campaign'
                  ? t(lang, battleResult.won ? 'campaign_victory_title' : 'campaign_defeat_title')
                  : battleResult.won ? t(lang, 'victory') : t(lang, 'defeat')}
              </h3>
              {config.mode === 'campaign' && (
                <p className="text-[13px] text-[#E9D5FF] font-semibold -mt-1">
                  {t(lang, battleResult.won ? 'campaign_victory_body' : 'campaign_defeat_body')}
                </p>
              )}

              <div className="card-plum p-2.5 space-y-1 text-[14px] text-[#F4ECFF]">
                <div className="flex flex-wrap items-center justify-center gap-1.5 text-center">
                  <span className="text-[#B8A6D9]">{t(lang, 'bountyGold')}</span>
                  <SkullCoinIcon className="w-4 h-4" />
                  <strong className="font-display font-extrabold text-[20px] text-[#FFD23F]">
                    {formatMoney(battleResult.goldEarned)}
                  </strong>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <StatChip icon="crit" value={battleResult.kills} label={t(lang, 'killsWord')} color="#E9D5FF" iconClass="w-4 h-4" textClass="text-[13px]" />
                </div>
                {config.mode === 'campaign' && deepestRoomId && ROOM_BY_ID[deepestRoomId as RoomId] && (
                  <div className="text-[#FCA5A5] text-[12px] font-bold">
                    {t(lang, 'deepestRoom')}: {t(lang, ROOM_BY_ID[deepestRoomId as RoomId].nameKey)}
                  </div>
                )}
                {battleResult.won && config.mode === 'arena' && config.arenaStealAmount ? (
                  <div className="flex items-center justify-center gap-2">
                    <StatChip icon="banknote" value={`+${formatMoney(config.arenaStealAmount)}`} label={t(lang, 'heistLoot')} color="#FFD23F" iconClass="w-4 h-4" textClass="text-[13px]" />
                    <StatChip icon="trophy" value="+30" label={t(lang, 'cupsWord')} color="#FFD23F" iconClass="w-4 h-4" textClass="text-[13px]" />
                  </div>
                ) : null}
                {!battleResult.won && config.mode === 'arena' ? (
                  <div className="flex justify-center">
                    <StatChip icon="trophy" value="−20" label={t(lang, 'cupsWord')} color="#FB7185" iconClass="w-4 h-4" textClass="text-[13px]" />
                  </div>
                ) : null}
              </div>

              {battleResult.won && config.unlockHeroId && HERO_BY_ID[config.unlockHeroId] && (
                <div className="card-gold-glow p-2 flex items-center gap-2.5 text-left">
                  <HeroPixelPortrait hero={HERO_BY_ID[config.unlockHeroId]} size={40} goldGlow />
                  <div>
                    <div className="text-[12px] font-display font-extrabold text-[#FFD23F]">
                      ★ {t(lang, 'shardsWord')}
                    </div>
                    <div className="font-display font-extrabold text-[15px] text-white text-stroke-dark">
                      {getHeroLocalized(lang, HERO_BY_ID[config.unlockHeroId]).name}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2">
                {!battleResult.won && (
                  <TactileButton
                    variant="gold"
                    onClick={() => {
                      setBattleResult(null);
                      setPhase('prepare');
                    }}
                    className="!px-3 !py-1.5 text-[13px]"
                  >
                    {t(lang, 'retry')}
                  </TactileButton>
                )}
                <TactileButton
                  variant="green"
                  onClick={() =>
                    finish(battleResult.won, battleResult.goldEarned, battleResult.kills, battleResult.totalEnemyHp)
                  }
                  className="!px-3 !py-1.5 text-[13px]"
                >
                  {battleResult.won ? t(lang, 'claimContinue') : t(lang, 'backToOffice')}
                </TactileButton>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Placement bar: slots + hero strip (tap or drag) */}
      {phase === 'prepare' && (
        <div className="battle-prep shrink-0 max-h-[44dvh] overflow-y-auto parchment-scroll bg-gradient-to-b from-[#28173F] to-[#130820] border-t-[3px] border-[#09040F] p-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-[14px] sm:text-[16px] font-display font-extrabold text-[#E9D5FF] leading-tight break-words min-w-0 flex-1 basis-[260px]">
              {isCampaign ? t(lang, 'defenseTitle') : t(lang, 'tapSlotPlace')} ·{' '}
              <span className="text-[#FFD23F]">
                {isCampaign
                  ? `${campaignStaffTotal} ${t(lang, 'deployedWord')}`
                  : `${t(lang, 'slotsUsed')}: ${placements.length}/${config.slotsAvailable}`}
              </span>
              <StatChip icon="power" value={teamPower} label={t(lang, 'powerWord')} color="#1CCAD8" iconClass="w-4 h-4" textClass="text-[13px]" className="ml-2 align-middle" />
            </div>
            <TactileButton
              variant="green"
              disabled={
                isCampaign
                  ? campaignStaffTotal === 0 || roomStaffing.some((r) => r.heroIds.length > ROOM_STAFF_CAP)
                  : placements.length === 0
              }
              onClick={() => setPhase('fighting')}
              className="!px-4 !py-1.5 text-[15px]"
            >
              <span className="flex items-center gap-1.5">
                <Swords className="w-4 h-4" />
                {t(lang, 'startBattle')}
              </span>
            </TactileButton>
          </div>

          {/* Campaign: room defense cards (staff fight in their own room) */}
          {isCampaign ? (
            <div className="flex items-stretch gap-1.5 overflow-x-auto pb-0.5">
              {roomStaffing.map((room, roomIdx) => {
                const def = ROOM_BY_ID[room.roomId];
                const roomPower = room.heroIds.reduce((sum, id) => {
                  const h = HERO_BY_ID[id];
                  return h ? sum + getHeroCombatStats(h, ownedHeroes[id], relics as Record<RelicId, number> | undefined).power : sum;
                }, 0);
                const isPreview = previewRoomIdx === roomIdx;
                return (
                  <div
                    key={room.roomId}
                    onClick={() => setPreviewRoomIdx(roomIdx)}
                    className={`shrink-0 w-[160px] border-2 p-1.5 cursor-pointer ${isPreview ? 'border-[#FFD23F] bg-[#3B2A10]' : 'border-[#09040F] bg-[#241533]'}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display font-extrabold text-[12px] text-[#F4ECFF] leading-tight truncate">
                        {roomIdx + 1}. {def ? t(lang, def.nameKey) : room.roomId}
                      </span>
                      <span className="text-[#FFD23F] font-bold text-[11px] shrink-0">{roomPower}P</span>
                    </div>
                    <div className="flex items-center gap-1 mt-1">
                      {Array.from({ length: ROOM_STAFF_CAP }, (_, slotIdx) => {
                        const occupant = room.heroIds[slotIdx];
                        return (
                          <button
                            key={slotIdx}
                            onClick={(e) => { e.stopPropagation(); handleRoomSlotClick(roomIdx, slotIdx); }}
                            className={`relative w-[42px] h-[42px] border-2 border-[#09040F] shadow-[0_2px_0_#09040F] flex items-center justify-center cursor-pointer ${occupant ? 'bg-[#1E3A2A]' : 'bg-[#2A1B4A] hover:brightness-125'}`}
                            aria-label={`${def ? t(lang, def.nameKey) : room.roomId} ${slotIdx + 1}`}
                          >
                            {occupant ? (
                              <HeroPixelPortrait hero={HERO_BY_ID[occupant]} size={34} />
                            ) : (
                              <span className="text-[#8F7CC9] font-display font-extrabold text-[15px]">+</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {room.heroIds.length === 0 && (
                      <div className="text-[#FCA5A5] text-[11px] font-bold leading-tight mt-0.5">{t(lang, 'emptyRoomWarn')}</div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
          <>
          {/* Slot chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {Array.from({ length: 8 }, (_, slot) => {
              const occupant = placements.find((p) => p.slot === slot);
              const locked = slot >= config.slotsAvailable;
              return (
                <button
                  key={slot}
                  disabled={locked}
                  onClick={() => handleSlotClick(slot)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const heroId = e.dataTransfer.getData('text/hero-id');
                    if (heroId) placeHero(heroId, slot);
                  }}
                  className={`relative w-[46px] h-[46px] border-2 border-[#09040F] shadow-[0_2px_0_#09040F] flex items-center justify-center cursor-pointer ${
                    locked ? 'bg-[#241533] opacity-40' : occupant ? 'bg-[#1E3A2A]' : 'bg-[#2A1B4A] hover:brightness-125'
                  }`}
                  aria-label={`${t(lang, 'slotWord')} ${slot + 1}`}
                >
                  {occupant ? (
                    <HeroPixelPortrait hero={HERO_BY_ID[occupant.heroId]} size={38} />
                  ) : (
                    <span className="text-[#8F7CC9] font-display font-extrabold text-[15px]">{slot + 1}</span>
                  )}
                </button>
              );
            })}
          </div>
          </>
          )}

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 pt-0.5">
            {unlockedHeroes.map((hero) => {
              const owned = ownedHeroes[hero.id];
              const stats = getHeroCombatStats(hero, owned, relics as Record<RelicId, number> | undefined);
              const heroRoomIdx = isCampaign ? roomOfHero(hero.id) : -1;
              const isPlaced = isCampaign ? heroRoomIdx >= 0 : placements.some((p) => p.heroId === hero.id);
              const isSelected = selectedHero === hero.id;
              const heroDisplayName = getHeroLocalized(lang, hero).name;
              return (
                <button
                  key={hero.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('text/hero-id', hero.id)}
                  onClick={() => setSelectedHero(hero.id)}
                  className={`relative flex items-center gap-1.5 px-2 py-1 shrink-0 cursor-pointer transition ${rarityCardClass(hero.rarity)} ${
                    isSelected ? '-translate-y-0.5 ring-2 ring-white/70' : 'hover:brightness-115'
                  }`}
                  style={isPlaced && !isSelected ? { outline: '2px solid #34C759', outlineOffset: 2 } : undefined}
                >
                  <HeroPixelPortrait hero={hero} size={38} goldGlow={isSelected} />
                  <div className="text-left">
                    <div className="font-display font-extrabold text-[13px] text-[#F4ECFF] text-stroke-sm break-words leading-tight max-w-[130px]">
                      {heroDisplayName}
                    </div>
                    <div className="text-[11px] text-[#B8A6D9] flex flex-wrap items-center gap-1 leading-tight">
                      <RoleTag role={hero.role} lang={lang} />
                      <span className="text-[#FFD23F] font-bold">· {stats.power}P</span>
                    </div>
                    {isPlaced && (
                      <div className="text-[10px] font-display font-extrabold text-[#34D399] flex items-center gap-0.5">
                        <Check className="w-3 h-3 stroke-[3]" />{' '}
                        {isCampaign && heroRoomIdx >= 0 && ROOM_BY_ID[roomStaffing[heroRoomIdx].roomId]
                          ? t(lang, ROOM_BY_ID[roomStaffing[heroRoomIdx].roomId].nameKey)
                          : t(lang, 'deployedWord')}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
