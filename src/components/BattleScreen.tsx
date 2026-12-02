import React, { useState } from 'react';
import {
  BattlePlacement,
  CountryId,
  Language,
  OwnedHero,
  StageWave,
} from '../types/game';
import { HEROES, HERO_BY_ID } from '../data/heroes';
import { ENEMY_BY_ID } from '../data/enemies';
import { BattleCanvas } from '../canvas/BattleCanvas';
import { formatMoney, getArenaRank, getHeroCombatStats } from '../utils/balance';
import { t } from '../utils/i18n';
import {
  HeroPixelPortrait,
  rarityCardClass,
  RoleTag,
  SkullCoinIcon,
  TactileButton,
} from './ChunkyUI';
import { Swords, FastForward, Scissors, Flag, Check } from 'lucide-react';
import { RankBadge, RankIcon } from './RankBadge';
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
  arenaOpponentCups?: number;
  arenaOpponentTeam?: BattlePlacement[];
  arenaStealAmount?: number;
  arenaCupDelta?: number;
}

interface BattleScreenProps {
  lang: Language;
  config: BattleLaunchConfig;
  ownedHeroes: Record<string, OwnedHero>;
  relics?: Record<string, number>;
  arenaCups?: number;
  vipFrameId?: number;
  avatarId?: string;
  onFinishAndExit: (result: {
    won: boolean;
    goldEarned: number;
    config: BattleLaunchConfig;
  }) => void;
  onCancel: () => void;
}

export const BattleScreen: React.FC<BattleScreenProps> = ({
  lang,
  config,
  ownedHeroes,
  relics,
  arenaCups = 0,
  vipFrameId = 0,
  avatarId = '🦁',
  onFinishAndExit,
  onCancel,
}) => {
  const unlockedHeroes = HEROES.filter((h) => Boolean(ownedHeroes[h.id]));

  const [placements, setPlacements] = useState<BattlePlacement[]>(() => {
    const defaultCoords = [
      { gx: 0, gy: 1 },
      { gx: 1, gy: 0 },
      { gx: -1, gy: 1 },
      { gx: 0, gy: -1 },
      { gx: 1, gy: -1 },
      { gx: 1, gy: 1 },
      { gx: -1, gy: -1 },
      { gx: -2, gy: 0 },
    ];
    return unlockedHeroes
      .slice(0, Math.min(config.slotsAvailable, unlockedHeroes.length))
      .map((h, i) => ({
        heroId: h.id,
        gx: defaultCoords[i].gx,
        gy: defaultCoords[i].gy,
      }));
  });

  const [selectedHero, setSelectedHero] = useState<string | null>(
    unlockedHeroes[0]?.id ?? null
  );
  const [phase, setPhase] = useState<'prepare' | 'fighting' | 'victory' | 'defeat'>(
    'prepare'
  );
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [shredderSignal, setShredderSignal] = useState(0);
  const [shredderUsed, setShredderUsed] = useState(false);
  const [skillBanner, setSkillBanner] = useState<string | null>(null);
  const [waveProgress, setWaveProgress] = useState({ cur: 0, total: config.waves.length });
  const [battleResult, setBattleResult] = useState<{
    won: boolean;
    goldEarned: number;
    bossHpPct: number;
  } | null>(null);

  const handleTileClickPrepare = (gx: number, gy: number) => {
    if (phase !== 'prepare') return;
    const existingAtTile = placements.find((p) => p.gx === gx && p.gy === gy);

    if (existingAtTile && (!selectedHero || existingAtTile.heroId === selectedHero)) {
      setPlacements((prev) => prev.filter((p) => !(p.gx === gx && p.gy === gy)));
      return;
    }

    if (!selectedHero) return;

    setPlacements((prev) => {
      const withoutSameHero = prev.filter((p) => p.heroId !== selectedHero);
      const withoutTargetTile = withoutSameHero.filter(
        (p) => !(p.gx === gx && p.gy === gy)
      );
      if (withoutTargetTile.length >= config.slotsAvailable) {
        return prev;
      }
      return [...withoutTargetTile, { heroId: selectedHero, gx, gy }];
    });
  };

  const handleSkillBanner = (txt: string) => {
    setSkillBanner(txt);
    setTimeout(() => {
      setSkillBanner((cur) => (cur === txt ? null : cur));
    }, 1600);
  };

  const teamPower = placements.reduce((sum, pl) => {
    const h = HERO_BY_ID[pl.heroId];
    return h ? sum + getHeroCombatStats(h, ownedHeroes[pl.heroId], relics as any).power : sum;
  }, 0);

  const enemySummary = Array.from(
    new Set(config.waves.flatMap((w) => w.enemies.map((e) => e.type)))
  )
    .map((et) => (lang === 'vi' ? ENEMY_BY_ID[et].nameVi : ENEMY_BY_ID[et].name))
    .join(' · ');

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0D0617]">
      {/* Top Dark Plum Battle HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4 bg-gradient-to-r from-[#2D1445] via-[#3E1B5C] to-[#26113A] border-b-[3px] border-[#09040F] text-white">
        <div className="min-w-0 flex-1 basis-[320px]">
          <div className="font-display font-extrabold text-xl sm:text-2xl text-[#FFD23F] text-stroke-dark break-words leading-tight">
            {config.title}
          </div>
          <div className="text-[24px] text-[#E9D5FF] font-semibold break-words leading-tight">
            {phase === 'prepare'
              ? `${t(lang, 'enemyPreview')}: ${enemySummary || config.arenaOpponentName}`
              : lang === 'vi'
              ? `ĐỢT ${waveProgress.cur}/${waveProgress.total}`
              : `WAVE ${waveProgress.cur}/${waveProgress.total}`}
          </div>
          {config.mode === 'arena' && (
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className="flex items-center gap-1.5">
                <VipAvatar avatar={avatarId} frameLevel={vipFrameId} size={38} />
                <RankBadge cups={arenaCups} lang={lang} size={30} />
              </span>
              <span className="font-display font-extrabold text-[#FB7185] text-[22px]">VS</span>
              <span className="flex items-center gap-1.5">
                <RankIcon rank={getArenaRank(config.arenaOpponentCups ?? 0)} size={30} />
                <span className="text-[20px] font-bold text-[#E9D5FF] leading-tight">
                  {t(lang, 'opponentRank')}: {lang === 'vi' ? getArenaRank(config.arenaOpponentCups ?? 0).nameVi : getArenaRank(config.arenaOpponentCups ?? 0).nameEn} · {(config.arenaOpponentCups ?? 0).toLocaleString()} 🏆
                </span>
              </span>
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
              <TactileButton
                variant="red"
                disabled={shredderUsed}
                onClick={() => {
                  setShredderUsed(true);
                  setShredderSignal((n) => n + 1);
                }}
                className="!px-3 !py-2 text-[24px]"
              >
                <span className="flex items-center gap-1">
                  <Scissors className="w-5 h-5" />
                  {t(lang, 'shredder')}
                </span>
              </TactileButton>
            </>
          )}
          <TactileButton
            variant="gray"
            onClick={onCancel}
            className="!px-3 !py-2 text-[24px]"
          >
            <span className="flex items-center gap-1">
              <Flag className="w-5 h-5" />
              {phase === 'prepare' ? t(lang, 'cancelPlacement') : t(lang, 'retreat')}
            </span>
          </TactileButton>
        </div>
      </div>

      {/* Main Isometric Battle Arena */}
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
          isArena={config.mode === 'arena'}
          arenaEnemyTeam={config.arenaOpponentTeam}
          speedMult={speedMult}
          shredderSignal={shredderSignal}
          onTileClickPrepare={handleTileClickPrepare}
          onSkillBanner={handleSkillBanner}
          onWaveProgress={(cur, total) => setWaveProgress({ cur, total })}
          onBattleEnd={(won, goldEarned, bossHpPct) => {
            setPhase(won ? 'victory' : 'defeat');
            setBattleResult({ won, goldEarned, bossHpPct });
          }}
        />

        {/* High-Contrast Skill Callout Banner */}
        {skillBanner && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 max-w-[92vw] text-center break-words leading-tight px-5 py-2 card-gold-glow font-display font-extrabold text-lg sm:text-xl text-[#FFD23F] text-stroke-dark pointer-events-none">
            ⚡ {skillBanner}
          </div>
        )}

        {/* End of Battle Summary Modal */}
        {(phase === 'victory' || phase === 'defeat') && battleResult && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#07030D]/80 p-4">
            <div className="w-full max-w-md max-h-[94dvh] overflow-y-auto parchment-scroll panel-angular p-4 sm:p-5 text-center space-y-4">
              <h3
                className={`font-display font-extrabold text-4xl text-stroke-dark ${
                  battleResult.won ? 'text-[#34D399]' : 'text-[#FB7185]'
                }`}
              >
                {battleResult.won ? t(lang, 'victory') : t(lang, 'defeat')}
              </h3>

              <div className="card-plum p-3 space-y-1.5 text-[28px] text-[#F4ECFF]">
                <div className="flex flex-wrap items-center justify-center gap-1.5 text-center">
                  <span className="text-[#B8A6D9]">
                    {lang === 'vi' ? 'TIỀN THƯỞNG:' : 'BOUNTY GOLD:'}
                  </span>
                  <SkullCoinIcon className="w-4 h-4" />
                  <strong className="font-display font-extrabold text-[36px] text-[#FFD23F]">
                    {formatMoney(
                      battleResult.goldEarned +
                        (battleResult.won ? config.rewardGold : 0)
                    )}
                  </strong>
                </div>
                {battleResult.won && (
                  <div className="text-[#E9D5FF]">
                    {lang === 'vi' ? 'KINH NGHIỆM NHẬN:' : 'XP EARNED:'}{' '}
                    <strong className="text-[#34D399]">+{config.rewardXp} XP</strong>
                  </div>
                )}
                {battleResult.won && config.arenaStealAmount ? (
                  <div className="text-[#FFD23F] font-extrabold">
                    {lang === 'vi' ? 'TIỀN CƯỚP ĐƯỢC (10%):' : 'HEIST LOOT (10%):'} +{formatMoney(config.arenaStealAmount)} · +
                    {config.arenaCupDelta ?? 25} {lang === 'vi' ? 'CÚP!' : 'CUPS!'}
                  </div>
                ) : null}
                {config.mode === 'arena' && (
                  <div className="flex flex-col items-center gap-1 pt-1">
                    <div className={`font-display font-extrabold text-[28px] ${battleResult.won ? 'text-[#34D399]' : 'text-[#FB7185]'}`}>
                      {battleResult.won ? `+${config.arenaCupDelta ?? 28}` : '−12'} {lang === 'vi' ? 'CÚP' : 'CUPS'}
                    </div>
                    <RankBadge
                      cups={Math.max(0, arenaCups + (battleResult.won ? config.arenaCupDelta ?? 28 : -12))}
                      lang={lang}
                      size={40}
                    />
                  </div>
                )}
              </div>

              {battleResult.won &&
                config.unlockHeroId &&
                !ownedHeroes[config.unlockHeroId] && (
                  <div className="card-gold-glow p-3 flex items-center gap-3 text-left">
                    <HeroPixelPortrait
                      hero={HERO_BY_ID[config.unlockHeroId]}
                      size={52}
                      isNew
                      goldGlow
                    />
                    <div>
                      <div className="text-[24px] font-display font-extrabold text-[#FFD23F] uppercase">
                        ★ {t(lang, 'newHeroUnlocked')}
                      </div>
                      <div className="font-display font-extrabold text-xl text-white text-stroke-dark">
                        {HERO_BY_ID[config.unlockHeroId].name}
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
                      setShredderUsed(false);
                      setPhase('prepare');
                    }}
                  >
                    {t(lang, 'retry')}
                  </TactileButton>
                )}
                <TactileButton
                  variant="green"
                  onClick={() =>
                    onFinishAndExit({
                      won: battleResult.won,
                      goldEarned: battleResult.goldEarned,
                      config,
                    })
                  }
                >
                  {battleResult.won ? 'CLAIM & CONTINUE' : t(lang, 'backToOffice')}
                </TactileButton>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Team Select & Placement Bar (Dungeon Inc Choose Attack Party Style) */}
      {phase === 'prepare' && (
        <div className="shrink-0 max-h-[46dvh] overflow-y-auto parchment-scroll bg-gradient-to-b from-[#28173F] to-[#130820] border-t-[3px] border-[#09040F] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="text-[24px] sm:text-[28px] font-display font-extrabold text-[#E9D5FF] leading-tight break-words min-w-0 flex-1 basis-[320px]">
              {t(lang, 'tapTilePlace')} ·{' '}
              <span className="text-[#FFD23F]">
                {t(lang, 'slotsUsed')}: {placements.length}/{config.slotsAvailable}
              </span>
              <span className="text-[#1CCAD8] ml-2">
                · {lang === 'vi' ? 'LỰC CHIẾN' : 'POWER'}: {teamPower}
              </span>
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

          <div className="flex items-center gap-2.5 overflow-x-auto pb-1 pt-1">
            {unlockedHeroes.map((hero) => {
              const owned = ownedHeroes[hero.id];
              const stats = getHeroCombatStats(hero, owned, relics as any);
              const isPlaced = placements.some((p) => p.heroId === hero.id);
              const isSelected = selectedHero === hero.id;
              const anyHero = hero as any;
              const heroDisplayName = lang === 'vi' && anyHero.nameVi ? anyHero.nameVi : hero.name;
              return (
                <button
                  key={hero.id}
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
                        <Check className="w-4 h-4 stroke-[3]" /> {lang === 'vi' ? 'ĐÃ XẾP' : 'DEPLOYED'}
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
