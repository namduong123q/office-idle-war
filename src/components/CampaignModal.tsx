import React, { useState } from 'react';
import {
  CountryBranchState,
  CountryId,
  Language,
  OwnedHero,
  StageDef,
} from '../types/game';
import { COUNTRIES, COUNTRY_BY_ID } from '../data/countries';
import { STAGES_BY_COUNTRY, getStageDisplayName, stageEnemyCounts, stageEnemyPower } from '../data/stages';
import { HERO_BY_ID } from '../data/heroes';
import { ENEMIES, ENEMY_BY_ID } from '../data/enemies';
import { UNLOCK_SHARDS, branchOpenCost, formatMoney, getCountryUnlockProgressForBranches, getHeroCombatStats } from '../utils/balance';
import { getCountryName, getEnemyLocalized, getHeroLocalized, t } from '../utils/i18n';
import { HeroPixelPortrait, SkullCoinIcon, StatChip, TactileButton, WoodModal } from './ChunkyUI';
import { Skull, Crown, Sparkles, Lock, Check } from 'lucide-react';

interface CampaignModalProps {
  lang: Language;
  cash: number;
  activeCountry: CountryId;
  branches: Record<CountryId, CountryBranchState>;
  ownedHeroes: Record<string, OwnedHero>;
  onClose: () => void;
  onSelectCountry: (country: CountryId) => void;
  onUnlockCountry: (country: CountryId) => void;
  onLaunchStage: (stage: StageDef) => void;
}

export const CampaignModal: React.FC<CampaignModalProps> = ({
  lang,
  cash,
  activeCountry,
  branches,
  ownedHeroes,
  onClose,
  onSelectCountry,
  onUnlockCountry,
  onLaunchStage,
}) => {
  const [selectedCountry, setSelectedCountry] = useState<CountryId>(activeCountry);
  const [previewStage, setPreviewStage] = useState<StageDef | null>(null);

  const countryDef = COUNTRY_BY_ID[selectedCountry];
  const stages = STAGES_BY_COUNTRY[selectedCountry];
  const branch = (branches[selectedCountry] ?? { country: selectedCountry, unlocked: false, branchLevel: 1, branchXp: 0, equippedPets: [], highestStageCleared: 0 }) as any;
  const cleared = branch.highestStageCleared;
  const unlockProgress = getCountryUnlockProgressForBranches(branches, selectedCountry);
const prevCountryDef = unlockProgress.previousCountryId ? COUNTRY_BY_ID[unlockProgress.previousCountryId] : null;

  const rows: StageDef[][] = [];
  for (let r = 0; r < 5; r++) {
    const slice = stages.slice(r * 6, r * 6 + 6);
    rows.push(r % 2 === 1 ? [...slice].reverse() : slice);
  }

  return (
    <WoodModal title={t(lang, 'campaignMap')} onClose={onClose} maxWidth="max-w-4xl" lang={lang}>
      <div className="space-y-2">
        {/* Country Selector Tabs */}
        <div className="flex flex-nowrap items-center gap-1 pb-0.5 overflow-x-auto parchment-scroll">
          {COUNTRIES.map((c) => {
            const b = (branches[c.id] ?? { unlocked: false, highestStageCleared: 0 }) as any;
            const active = selectedCountry === c.id;
            const progress = getCountryUnlockProgressForBranches(branches, c.id);
            return (
              <button
                key={c.id}
                onClick={() => {
                  setSelectedCountry(c.id);
                  setPreviewStage(null);
                  if (b.unlocked && !b.sold) onSelectCountry(c.id);
                }}
                className={`shrink-0 px-2 py-1 border-2 border-[#09040F] font-display font-bold text-[12px] leading-tight text-center whitespace-nowrap cursor-pointer flex items-center justify-center gap-1 btn-3d ${
                  active
                    ? 'bg-[#3A2560] text-[#FFD23F] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_2px_0_#09040F]'
                    : b.unlocked
                    ? 'bg-[#28173F] text-[#E9D5FF] hover:brightness-115'
                    : 'bg-[#191124] text-[#94A3B8] border-dashed'
                }`}
              >
                <span>{c.flag}</span>
                <span>{getCountryName(lang, c)}</span>
                {b.sold ? (
                  <span className="opacity-85 text-[11px]">({t(lang, 'soldCompany')})</span>
                ) : b.unlocked ? (
                  <span className="opacity-85 text-[11px] tabular-nums">({b.highestStageCleared}/30)</span>
                ) : (
                  <span className="opacity-85 text-[11px] flex items-center gap-0.5 tabular-nums"><Lock className="w-3 h-3" />{progress.clearedStage}/30</span>
                )}
              </button>
            );
          })}
        </div>

        {!branch.unlocked ? (
          /* Unlock Country Branch Card */
          <div className="card-gold-glow p-3 sm:p-4 text-center space-y-2">
            <div className="text-3xl">{countryDef.flag}</div>
            <h3 className="font-display font-bold text-lg text-[#FFD23F] text-stroke-dark">
              {getCountryName(lang, countryDef)}
            </h3>
            <p className="text-[12px] text-[#E9D5FF]">
              {t(lang, 'incomeMultiplier')}: <strong>×{countryDef.incomeMultiplier}</strong> · {t(lang, 'scenery')}: {countryDef.sceneryLabel}
            </p>
            <p className="text-[12px] text-[#FFD23F]">{t(lang, 'campaignRequirement')} {prevCountryDef ? getCountryName(lang, prevCountryDef) : ''}</p>
            <p className="text-[14px] font-bold text-[#FFD23F] tabular-nums">{unlockProgress.clearedStage}/30</p>
            <div className="h-2 rounded-full bg-black/40 overflow-hidden max-w-xs mx-auto"><div className="h-full bg-[#FFD23F]" style={{ width: Math.min(100, (unlockProgress.clearedStage / 30) * 100) + '%' }} /></div>
            <p className="text-[12px] font-bold text-[#E9D5FF]">
              {t(lang, 'branchOpenCost')}: {formatMoney(branchOpenCost(selectedCountry))}
              {cash < branchOpenCost(selectedCountry) && unlockProgress.canUnlock ? ` · ${t(lang, 'notEnoughCash')}` : ''}
            </p>
            <TactileButton
              variant={unlockProgress.canUnlock && cash >= branchOpenCost(selectedCountry) ? 'green' : 'gray'}
              disabled={!unlockProgress.canUnlock || cash < branchOpenCost(selectedCountry)}
              onClick={() => onUnlockCountry(selectedCountry)}
              className="text-[14px]"
            >
              <span className="flex items-center justify-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                {unlockProgress.canUnlock ? `${t(lang, 'openBranch')} · ${formatMoney(branchOpenCost(selectedCountry))}` : unlockProgress.clearedStage + '/30'}
              </span>
            </TactileButton>
          </div>
        ) : (
          /* Dark Guild Campaign Serpentine 30-Stage Path Map */
          <div className="relative bg-gradient-to-b from-[#130822] via-[#1C0E30] to-[#11071E] border-2 border-[#09040F] shadow-[inset_0_2px_0_#5C3A8B] p-2 overflow-hidden">
            <div className="text-[11px] font-semibold text-[#FFD23F] mb-1.5 flex items-center justify-between flex-wrap gap-1.5">
              <span>
                ★ {t(lang, 'campaignProgress')}: {cleared}/30 · <span className="text-[#B8A6D9]">{t(lang, 'shardStagesNote')}</span>
              </span>
              <span className="text-[#FB7185]">{t(lang, 'eliteBossNote')}</span>
            </div>

            <div className="space-y-1.5 relative">
              {rows.map((rowStages, rIdx) => {
                const isReversed = rIdx % 2 === 1;
                return (
                  <div key={rIdx} className="relative">
                    <div className="absolute left-5 right-5 top-1/2 -translate-y-1/2 h-1.5 bg-[#3B2161] border-y border-[#09040F] pointer-events-none" />
                    {rIdx < rows.length - 1 && (
                      <div
                        className={`absolute top-1/2 h-[calc(100%+10px)] w-1.5 bg-[#3B2161] border-x border-[#09040F] pointer-events-none ${
                          isReversed ? 'left-5' : 'right-5'
                        }`}
                      />
                    )}

                    <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5 relative z-10">
                      {rowStages.map((st) => {
                        const isCleared = st.stageNum <= cleared;
                        const isCurrent = st.stageNum === Math.min(30, cleared + 1);
                        const isLocked = st.stageNum > cleared + 1;
                        const unlockHero = st.unlockHeroId ? HERO_BY_ID[st.unlockHeroId] : null;

                        return (
                          <button
                            key={st.stageNum}
                            disabled={isLocked}
                            onClick={() => setPreviewStage(st)}
                            className={`relative flex flex-col items-center justify-center p-1 border-2 transition btn-3d cursor-pointer min-h-[44px] ${
                              isCurrent
                                ? 'card-gold-glow ring-2 ring-[#FFD23F]'
                                : isCleared
                                ? 'bg-gradient-to-b from-[#1A4731] to-[#0F2A1D] border-[#34C759] shadow-[0_2px_0_#09040F]'
                                : st.isBoss || st.isElite
                                ? 'bg-[#2C1022] border-[#09040F] opacity-75 cursor-not-allowed'
                                : 'bg-[#181224] border-[#09040F] opacity-60 cursor-not-allowed'
                            }`}
                          >
                            <div className="flex items-center gap-0.5 leading-none">
                              {st.isBoss && <Crown className="w-3 h-3 text-[#FFD23F]" />}
                              {st.isElite && !st.isBoss && <Skull className="w-3 h-3 text-[#FB7185]" />}
                              <span
                                className={`font-display font-extrabold text-[15px] sm:text-[17px] leading-none text-stroke-sm ${
                                  isCurrent
                                    ? 'text-[#FFD23F]'
                                    : isCleared
                                    ? 'text-[#6EE7B7]'
                                    : 'text-[#94A3B8]'
                                }`}
                              >
                                {st.stageNum}
                              </span>
                              {isCleared && <Check className="w-2.5 h-2.5 text-[#34D399] stroke-[3]" />}
                              {isLocked && <Lock className="w-2.5 h-2.5 text-[#64748B]" />}
                            </div>

                            {unlockHero ? (
                              <div className="mt-0.5 flex items-center gap-0.5">
                                <HeroPixelPortrait hero={unlockHero} size={18} />
                                <Sparkles className="w-2.5 h-2.5 text-[#FFD23F]" />
                              </div>
                            ) : (
                              <span
                                className={`text-[10px] font-semibold leading-tight text-center max-w-full truncate ${
                                  st.isBoss
                                    ? 'text-[#FFD23F]'
                                    : st.isElite
                                    ? 'text-[#FB7185]'
                                    : 'text-[#B8A6D9]'
                                }`}
                              >
                                {st.isBoss
                                  ? t(lang, 'campaign_stage_boss')
                                  : st.isElite
                                  ? t(lang, 'campaign_stage_mini_boss')
                                  : `${st.waves.length} ${t(lang, 'wavesWord')}`}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {branch.unlocked && previewStage && (
        <WoodModal
          title={`${t(lang, 'stage')} ${previewStage.stageNum}: ${getStageDisplayName(previewStage, lang)}`}
          onClose={() => setPreviewStage(null)}
          maxWidth="max-w-lg"
          lang={lang}
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-[12px] font-display font-bold px-2 py-0.5 leading-tight border border-[#09040F] ${
                  previewStage.isBoss
                    ? 'bg-[#D92B2B] text-white'
                    : previewStage.isElite
                    ? 'bg-[#FF7A00] text-[#09040F]'
                    : 'bg-[#1E8E3E] text-white'
                }`}
              >
                {previewStage.difficultyLabel}
              </span>
              {previewStage.isElite && !previewStage.isBoss && (
                <span className="text-[12px] text-[#FB7185] font-semibold">{t(lang, 'campaign_stage_elite')}</span>
              )}
            </div>

            <div className="text-[12px] leading-snug text-[#E9D5FF] flex items-center flex-wrap gap-x-2.5 gap-y-1 font-semibold">
              <span>{t(lang, 'wavesWord')}: {previewStage.waves.length}</span>
              <span>· {lang === 'vi' ? 'Địch tràn vào công ty, nhân viên giữ phòng' : 'Enemies invade the company, staff hold rooms'}</span>
              <span className="inline-flex items-center gap-1">
                <StatChip
                  icon="power"
                  value={Object.values(ownedHeroes).map((o) => { const h = HERO_BY_ID[o.heroId]; return h ? getHeroCombatStats(h, o).power : 0; }).sort((a, b) => b - a).slice(0, 8).reduce((s, v) => s + v, 0)}
                  label={t(lang, 'powerWord')}
                  color="#34D399"
                  iconClass="w-3.5 h-3.5"
                  textClass="text-[12px]"
                />
                <span>vs</span>
                <span className="text-[#FB7185]">{stageEnemyPower(previewStage)}</span>
              </span>
              <span className="flex items-center gap-1 text-[#FFD23F]">
                · {t(lang, 'rewardWord')}: <SkullCoinIcon className="w-3.5 h-3.5" /> ~{formatMoney(previewStage.rewardGold)} + {previewStage.rewardXp} XP
              </span>
            </div>

            {stageEnemyCounts(previewStage).some((e) => ENEMY_BY_ID[e.type]) && (
              <div className="card-plum p-2 text-[12px] leading-snug text-[#FB7185] font-semibold">
                {t(lang, 'enemiesTipsWord')}:{' '}
                {stageEnemyCounts(previewStage)
                  .filter((e) => ENEMY_BY_ID[e.type])
                  .map((e) => {
                    const loc = getEnemyLocalized(lang, ENEMY_BY_ID[e.type]);
                    return `${e.count}× ${loc.name} (${loc.counterTip})`;
                  })
                  .join(' · ')}
              </div>
            )}

            {previewStage.unlockHeroId && HERO_BY_ID[previewStage.unlockHeroId] && (
              <div className="flex items-center gap-2 text-[12px] leading-snug font-bold text-[#FFD23F] card-gold-glow p-2">
                <HeroPixelPortrait hero={HERO_BY_ID[previewStage.unlockHeroId]} size={36} goldGlow />
                <span>
                  {t(lang, 'firstClearReward')}: +{UNLOCK_SHARDS[HERO_BY_ID[previewStage.unlockHeroId].rarity]} {t(lang, 'shardsWord')} · {getHeroLocalized(lang, HERO_BY_ID[previewStage.unlockHeroId]).name}
                </span>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <TactileButton
                variant={ENEMIES.length > 0 ? 'green' : 'gray'}
                disabled={ENEMIES.length === 0}
                onClick={() => {
                  const st = previewStage;
                  setPreviewStage(null);
                  onLaunchStage(st);
                }}
                className="flex-1 text-[14px]"
              >
                {lang === 'vi' ? 'Về công ty đón sóng' : 'Defend the company'} →
              </TactileButton>
              <TactileButton variant="gray" onClick={() => setPreviewStage(null)} className="text-[13px]">
                {t(lang, 'closeBtn')}
              </TactileButton>
            </div>
          </div>
        </WoodModal>
      )}
    </WoodModal>
  );
};
