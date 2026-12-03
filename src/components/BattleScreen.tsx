import React, { useMemo, useRef, useState } from 'react';
import {
  BattlePlacement,
  CountryId,
  EnemyType,
  Language,
  OwnedHero,
  PetId,
  RelicId,
  StageWave,
} from '../types/game';
import { HEROES, HERO_BY_ID } from '../data/heroes';
import { ENEMY_BY_ID } from '../data/enemies';
import { BattleCanvas } from '../canvas/BattleCanvas';
import { RichText } from './RichText';
import { WarningBoardModal } from './WarningBoardModal';
import { enemyDescText, enemySkillText } from '../data/descriptions';
import { formatMoney, getEnemyGold, getHeroCombatStats } from '../utils/balance';
import { shredderRebuyCost } from '../utils/combat';
import { stageEnemyCounts, stageEnemyPower } from '../data/stages';
import { getEnemyLocalized, t, getHeroLocalized } from '../utils/i18n';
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

  const teamPower = placements.reduce((sum, pl) => {
    const h = HERO_BY_ID[pl.heroId];
    return h ? sum + getHeroCombatStats(h, ownedHeroes[pl.heroId], relics as Record<RelicId, number> | undefined).power : sum;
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
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4 bg-gradient-to-r from-[#2D1445] via-[#3E1B5C] to-[#26113A] border-b-[3px] border-[#09040F] text-white">
        <div className="min-w-0 flex-1 basis-[320px]">
          <div className="font-display font-extrabold text-xl sm:text-2xl text-[#FFD23F] text-stroke-dark break-words leading-tight">
            {config.title}
          </div>
          <div className="text-[24px] text-[#E9D5FF] font-semibold break-words leading-tight">
            {phase === 'prepare'
              ? `${t(lang, 'enemyPreview')}: ${enemySummary || config.arenaOpponentName || ''}`
              : `${t(lang, 'waveWord')} ${waveProgress.cur}/${waveProgress.total}`}
          </div>
          <div className="flex items-center gap-2 leading-tight">
            <StatChip icon="power" value={teamPower} label={t(lang, 'powerWord')} color="#34D399" iconClass="w-5 h-5" textClass="text-[20px]" />
            <span className="text-[18px] font-bold text-[#B8A6D9]">vs</span>
            <StatChip icon="power" value={enemyPower} label={t(lang, 'powerWord')} color="#FB7185" iconClass="w-5 h-5" textClass="text-[20px]" />
          </div>
          {config.mode !== 'campaign' && (
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <VipAvatar avatar={avatarId} image={avatarImage} frameLevel={vipFrameId} size={38} />
              <span className="font-display font-extrabold text-[#FB7185] text-[22px]">VS</span>
              <span className="text-[20px] font-bold text-[#E9D5FF] leading-tight">{config.arenaOpponentName}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
          {phase === 'fighting' && (
            <>
              <TactileButton
                variant="gold"
                onClick={() => setSpeedMult((s) => (s === 1 ? 2 : 1))}
                className="!px-3 !py-2 text-[24px]"
              >
                <span className="flex items-center gap-1">
                  <FastForward className="w-5 h-5" />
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
                  className="!px-3 !py-2 text-[24px]"
                >
                  <span className="flex items-center gap-1">
                    <Scissors className="w-5 h-5" />
                    {shredderCharges > 0
                      ? `${t(lang, 'shredder')} ✓`
                      : (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          {t(lang, 'shredderRebuy')} <GameIcon name="gem" className="w-5 h-5" />{rebuyCost}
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
            className="!px-3 !py-2 text-[24px]"
          >
            <span className="flex items-center gap-1">
              <Flag className="w-5 h-5" />
              {phase === 'prepare' ? t(lang, 'cancelPlacement') : t(lang, 'retreat')}
            </span>
          </TactileButton>
        </div>
      </div>

      {/* Flat-stage battle area */}
      <div className="relative flex-1 min-h-[120px] overflow-hidden">
        <BattleCanvas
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
          onBattleEnd={(won, goldEarned, kills, totalEnemyHp, deskHpPct) => {
            setPhase(won ? 'victory' : 'defeat');
            setBattleResult({ won, goldEarned, kills, totalEnemyHp, deskHpPct });
          }}
        />

        {skillBanner && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 max-w-[92vw] text-center break-words leading-tight px-5 py-2 card-gold-glow font-display font-extrabold text-lg sm:text-xl text-[#FFD23F] text-stroke-dark pointer-events-none">
            ⚡ {skillBanner}
          </div>
        )}

        {/* Formidable enemies get the full warning board on first sight */}
        {phase === 'prepare' && newEnemyType && !introDismissed && ['undercover_auditor', 'audit_robot', 'chief_inspector', 'copycat_auditor'].includes(newEnemyType) && (
          <WarningBoardModal lang={lang} enemyType={newEnemyType} onClose={() => setIntroDismissed(true)} />
        )}

        {/* New-enemy introduction */}
        {phase === 'prepare' && newEnemyType && !introDismissed && !['undercover_auditor', 'audit_robot', 'chief_inspector', 'copycat_auditor'].includes(newEnemyType) && (
          <div className="absolute top-3 right-3 max-w-[340px] card-plum p-3 space-y-1 z-10">
            <div className="text-[20px] font-display font-extrabold text-[#FB7185] uppercase">
              {t(lang, 'newEnemyTitle')}
            </div>
            <div className="font-display font-extrabold text-[24px] text-white text-stroke-dark leading-tight">
              {getEnemyLocalized(lang, ENEMY_BY_ID[newEnemyType]).name}
            </div>
            <div className="text-[20px] text-[#E9D5FF] leading-tight">
              {enemyDescText(newEnemyType, lang) ? (
                <RichText text={enemyDescText(newEnemyType, lang)!} />
              ) : (
                getEnemyLocalized(lang, ENEMY_BY_ID[newEnemyType]).mechanic
              )}
            </div>
            {enemySkillText(newEnemyType, lang) && (
              <div className="text-[20px] text-[#FCA5A5] leading-tight">
                <RichText text={enemySkillText(newEnemyType, lang)!} />
              </div>
            )}
            <div className="text-[20px] text-[#34D399] leading-tight">
              💡 {getEnemyLocalized(lang, ENEMY_BY_ID[newEnemyType]).counterTip}
            </div>
            <TactileButton variant="blue" onClick={() => setIntroDismissed(true)} className="!px-3 !py-1 text-[20px]">
              {t(lang, 'gotIt')}
            </TactileButton>
          </div>
        )}

        {/* End-of-battle summary */}
        {(phase === 'victory' || phase === 'defeat') && battleResult && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#07030D]/80 p-4">
            <div className="w-full max-w-md max-h-[94dvh] overflow-y-auto parchment-scroll panel-angular p-4 sm:p-5 text-center space-y-4">
              <h3
                className={`font-display font-extrabold text-4xl text-stroke-dark ${
                  battleResult.won ? 'text-[#34D399]' : 'text-[#FB7185]'
                }`}
              >
                {config.mode === 'campaign'
                  ? t(lang, battleResult.won ? 'campaign_victory_title' : 'campaign_defeat_title')
                  : battleResult.won ? t(lang, 'victory') : t(lang, 'defeat')}
              </h3>
              {config.mode === 'campaign' && (
                <p className="text-[24px] text-[#E9D5FF] font-semibold -mt-2">
                  {t(lang, battleResult.won ? 'campaign_victory_body' : 'campaign_defeat_body')}
                </p>
              )}

              <div className="card-plum p-3 space-y-1.5 text-[28px] text-[#F4ECFF]">
                <div className="flex flex-wrap items-center justify-center gap-1.5 text-center">
                  <span className="text-[#B8A6D9]">{t(lang, 'bountyGold')}</span>
                  <SkullCoinIcon className="w-4 h-4" />
                  <strong className="font-display font-extrabold text-[36px] text-[#FFD23F]">
                    {formatMoney(battleResult.goldEarned)}
                  </strong>
                </div>
                <div className="flex items-center gap-2">
                  <StatChip icon="crit" value={battleResult.kills} label={t(lang, 'killsWord')} color="#E9D5FF" iconClass="w-6 h-6" textClass="text-[22px]" />
                </div>
                {battleResult.won && config.mode === 'arena' && config.arenaStealAmount ? (
                  <div className="flex items-center gap-3">
                    <StatChip icon="banknote" value={`+${formatMoney(config.arenaStealAmount)}`} label={t(lang, 'heistLoot')} color="#FFD23F" iconClass="w-6 h-6" textClass="text-[22px]" />
                    <StatChip icon="trophy" value="+30" label={t(lang, 'cupsWord')} color="#FFD23F" iconClass="w-6 h-6" textClass="text-[22px]" />
                  </div>
                ) : null}
                {!battleResult.won && config.mode === 'arena' ? (
                  <StatChip icon="trophy" value="−20" label={t(lang, 'cupsWord')} color="#FB7185" iconClass="w-6 h-6" textClass="text-[22px]" />
                ) : null}
              </div>

              {battleResult.won && config.unlockHeroId && HERO_BY_ID[config.unlockHeroId] && (
                <div className="card-gold-glow p-3 flex items-center gap-3 text-left">
                  <HeroPixelPortrait hero={HERO_BY_ID[config.unlockHeroId]} size={52} goldGlow />
                  <div>
                    <div className="text-[24px] font-display font-extrabold text-[#FFD23F] uppercase">
                      ★ {t(lang, 'shardsWord')}
                    </div>
                    <div className="font-display font-extrabold text-xl text-white text-stroke-dark">
                      {getHeroLocalized(lang, HERO_BY_ID[config.unlockHeroId]).name}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3">
                {!battleResult.won && (
                  <TactileButton
                    variant="gold"
                    onClick={() => {
                      setBattleResult(null);
                      setPhase('prepare');
                    }}
                  >
                    {t(lang, 'retry')}
                  </TactileButton>
                )}
                <TactileButton
                  variant="green"
                  onClick={() =>
                    finish(battleResult.won, battleResult.goldEarned, battleResult.kills, battleResult.totalEnemyHp)
                  }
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
        <div className="shrink-0 max-h-[46dvh] overflow-y-auto parchment-scroll bg-gradient-to-b from-[#28173F] to-[#130820] border-t-[3px] border-[#09040F] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="text-[24px] sm:text-[28px] font-display font-extrabold text-[#E9D5FF] leading-tight break-words min-w-0 flex-1 basis-[320px]">
              {t(lang, 'tapSlotPlace')} ·{' '}
              <span className="text-[#FFD23F]">
                {t(lang, 'slotsUsed')}: {placements.length}/{config.slotsAvailable}
              </span>
              <StatChip icon="power" value={teamPower} label={t(lang, 'powerWord')} color="#1CCAD8" iconClass="w-5 h-5" textClass="text-[20px]" className="ml-2 align-middle" />
            </div>
            <TactileButton
              variant="green"
              disabled={placements.length === 0}
              onClick={() => setPhase('fighting')}
              className="px-6 py-3 text-[32px]"
            >
              <span className="flex items-center gap-2">
                <Swords className="w-5 h-5" />
                {t(lang, 'startBattle')}
              </span>
            </TactileButton>
          </div>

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
                  className={`relative w-[64px] h-[64px] border-2 border-[#09040F] shadow-[0_2px_0_#09040F] flex items-center justify-center cursor-pointer ${
                    locked ? 'bg-[#241533] opacity-40' : occupant ? 'bg-[#1E3A2A]' : 'bg-[#2A1B4A] hover:brightness-125'
                  }`}
                  aria-label={`${t(lang, 'slotWord')} ${slot + 1}`}
                >
                  {occupant ? (
                    <HeroPixelPortrait hero={HERO_BY_ID[occupant.heroId]} size={52} />
                  ) : (
                    <span className="text-[#8F7CC9] font-display font-extrabold text-[22px]">{slot + 1}</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 overflow-x-auto pb-1 pt-1">
            {unlockedHeroes.map((hero) => {
              const owned = ownedHeroes[hero.id];
              const stats = getHeroCombatStats(hero, owned, relics as Record<RelicId, number> | undefined);
              const isPlaced = placements.some((p) => p.heroId === hero.id);
              const isSelected = selectedHero === hero.id;
              const heroDisplayName = getHeroLocalized(lang, hero).name;
              return (
                <button
                  key={hero.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('text/hero-id', hero.id)}
                  onClick={() => setSelectedHero(hero.id)}
                  className={`relative flex items-center gap-2 px-3 py-2 shrink-0 cursor-pointer transition ${rarityCardClass(hero.rarity)} ${
                    isSelected ? '-translate-y-0.5 ring-2 ring-white/70' : 'hover:brightness-115'
                  }`}
                  style={isPlaced && !isSelected ? { outline: '2px solid #34C759', outlineOffset: 2 } : undefined}
                >
                  <HeroPixelPortrait hero={hero} size={56} goldGlow={isSelected} />
                  <div className="text-left">
                    <div className="font-display font-extrabold text-[24px] text-[#F4ECFF] text-stroke-sm break-words leading-tight max-w-[180px]">
                      {heroDisplayName}
                    </div>
                    <div className="text-[20px] text-[#B8A6D9] flex flex-wrap items-center gap-1 leading-tight">
                      <RoleTag role={hero.role} lang={lang} />
                      <span className="text-[#FFD23F] font-bold">· {stats.power}P</span>
                    </div>
                    {isPlaced && (
                      <div className="text-[18px] font-display font-extrabold text-[#34D399] flex items-center gap-0.5">
                        <Check className="w-4 h-4 stroke-[3]" /> {t(lang, 'deployedWord')}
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
