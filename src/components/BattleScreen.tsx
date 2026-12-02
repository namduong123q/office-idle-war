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
import { formatMoney, getHeroCombatStats } from '../utils/balance';
import { t } from '../utils/i18n';
import {
  HeroPixelPortrait,
  RoleTag,
  SkullCoinIcon,
  TactileButton,
} from './ChunkyUI';
import { Swords, FastForward, Scissors, Flag, Check } from 'lucide-react';

export interface BattleLaunchConfig {
  mode: 'adventure' | 'arena' | 'bot';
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
  arenaStealAmount?: number;
  arenaCupDelta?: number;
}

interface BattleScreenProps {
  lang: Language;
  config: BattleLaunchConfig;
  ownedHeroes: Record<string, OwnedHero>;
  relics?: Record<string, number>;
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
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-gradient-to-r from-[#2D1445] via-[#3E1B5C] to-[#26113A] border-b-[3px] border-[#09040F] text-white">
        <div className="min-w-0">
          <div className="font-display font-extrabold text-xl sm:text-2xl text-[#FFD23F] text-stroke-dark truncate">
            {config.title}
          </div>
          <div className="text-xs text-[#E9D5FF] font-semibold truncate">
            {phase === 'prepare'
              ? `${t(lang, 'enemyPreview')}: ${enemySummary || config.arenaOpponentName}`
              : lang === 'vi'
              ? `ĐỢT ${waveProgress.cur}/${waveProgress.total}`
              : `WAVE ${waveProgress.cur}/${waveProgress.total}`}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {phase === 'fighting' && (
            <>
              <TactileButton
                variant="gold"
                onClick={() => setSpeedMult((s) => (s === 1 ? 2 : 1))}
                className="!px-3 !py-1.5 text-xs"
              >
                <span className="flex items-center gap-1">
                  <FastForward className="w-3.5 h-3.5" />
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
                className="!px-3 !py-1.5 text-xs"
              >
                <span className="flex items-center gap-1">
                  <Scissors className="w-3.5 h-3.5" />
                  {t(lang, 'shredder')}
                </span>
              </TactileButton>
            </>
          )}
          <TactileButton
            variant="gray"
            onClick={onCancel}
            className="!px-3 !py-1.5 text-xs"
          >
            <span className="flex items-center gap-1">
              <Flag className="w-3.5 h-3.5" />
              {phase === 'prepare' ? t(lang, 'cancelPlacement') : t(lang, 'retreat')}
            </span>
          </TactileButton>
        </div>
      </div>

      {/* Main Isometric Battle Arena */}
      <div className="relative flex-1 overflow-hidden">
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
          <div className="absolute top-4 left-1/2 -translate-x-1/2 px-6 py-1.5 card-gold-glow font-display font-extrabold text-lg sm:text-xl text-[#FFD23F] text-stroke-dark pointer-events-none">
            ⚡ {skillBanner}
          </div>
        )}

        {/* End of Battle Summary Modal */}
        {(phase === 'victory' || phase === 'defeat') && battleResult && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#07030D]/80 p-4">
            <div className="w-full max-w-md panel-angular p-5 text-center space-y-4">
              <h3
                className={`font-display font-extrabold text-4xl text-stroke-dark ${
                  battleResult.won ? 'text-[#34D399]' : 'text-[#FB7185]'
                }`}
              >
                {battleResult.won ? t(lang, 'victory') : t(lang, 'defeat')}
              </h3>

              <div className="card-plum p-3 space-y-1.5 text-sm text-[#F4ECFF]">
                <div className="flex items-center justify-center gap-1.5">
                  <span className="text-[#B8A6D9]">
                    {lang === 'vi' ? 'TIỀN THƯỞNG:' : 'BOUNTY GOLD:'}
                  </span>
                  <SkullCoinIcon className="w-4 h-4" />
                  <strong className="font-display font-extrabold text-lg text-[#FFD23F]">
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
                      <div className="text-xs font-display font-extrabold text-[#FFD23F] uppercase">
                        ★ {t(lang, 'newHeroUnlocked')}
                      </div>
                      <div className="font-display font-extrabold text-xl text-white text-stroke-dark">
                        {HERO_BY_ID[config.unlockHeroId].name}
                      </div>
                    </div>
                  </div>
                )}

              <div className="flex items-center justify-center gap-3">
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
        <div className="bg-gradient-to-b from-[#28173F] to-[#130820] border-t-[3px] border-[#09040F] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="text-xs sm:text-sm font-display font-extrabold text-[#E9D5FF]">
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
              className="px-6 py-2 text-base"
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
                  className={`relative flex items-center gap-2 px-2.5 py-1.5 shrink-0 cursor-pointer transition ${
                    isSelected
                      ? 'card-gold-glow -translate-y-0.5'
                      : isPlaced
                      ? 'bg-[#173628] border-[2.5px] border-[#34C759] shadow-[0_3px_0_#09040F]'
                      : 'card-plum hover:brightness-115'
                  }`}
                >
                  <HeroPixelPortrait hero={hero} size={42} goldGlow={isSelected} />
                  <div className="text-left">
                    <div className="font-display font-extrabold text-xs text-[#F4ECFF] text-stroke-sm whitespace-nowrap">
                      {heroDisplayName}
                    </div>
                    <div className="text-[10px] text-[#B8A6D9] flex items-center gap-1">
                      <RoleTag role={hero.role} lang={lang} />
                      <span className="text-[#FFD23F] font-bold">· {stats.power}P</span>
                    </div>
                    {isPlaced && (
                      <div className="text-[9px] font-display font-extrabold text-[#34D399] flex items-center gap-0.5">
                        <Check className="w-2.5 h-2.5 stroke-[3]" /> {lang === 'vi' ? 'ĐÃ XẾP' : 'DEPLOYED'}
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
