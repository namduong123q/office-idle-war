import React from 'react';
import { AuditChestTier, GameState } from '../types/game';
import { ENEMY_BY_ID, buildScheduledAuditSquad, getScheduledChestTier } from '../data/enemies';
import { formatCycleTimer, formatMoney, getCompanyIncomePerSec } from '../utils/balance';
import { GameIcon, HeroPixelPortrait, SkullCoinIcon, StatChip, TactileButton, WoodModal } from './ChunkyUI';
import { HERO_BY_ID } from '../data/heroes';
import { EQUIP_BY_ID } from '../data/heroes';
import { KeyRound, ShieldAlert, Sparkles } from 'lucide-react';
import { getHeroLocalized, t } from '../utils/i18n';

interface AuditModalProps {
  mode: 'schedule' | 'chest';
  state: GameState;
  chestResult: {
    tier: AuditChestTier;
    cash: number;
    heroId: string;
    equipId?: string;
    shardsGained?: number;
  } | null;
  waveActive?: boolean;
  shredderUsed?: boolean;
  shredderRebuyCost?: number;
  onClose: () => void;
  onClearChestResult?: () => void;
  onTriggerAuditNow?: () => void;
  onGoCampaign?: () => void;
  onOpenChest: (tier: AuditChestTier) => void;
  onCallNow?: () => void;
  onRebuyShredder?: () => void;
}

const CHEST_COLORS: Record<AuditChestTier, { labelKey: 'chestWooden' | 'chestMetallic' | 'chestGolden' | 'chestSuper'; border: string; text: string }> = {
  wooden: { labelKey: 'chestWooden', border: '#92400E', text: '#FDBA74' },
  metallic: { labelKey: 'chestMetallic', border: '#64748B', text: '#E2E8F0' },
  golden: { labelKey: 'chestGolden', border: '#FFB703', text: '#FFD23F' },
  super: { labelKey: 'chestSuper', border: '#E11D74', text: '#FF8EC4' },
};

export const AuditModal: React.FC<AuditModalProps> = ({
  mode,
  state,
  chestResult,
  waveActive = false,
  shredderUsed = false,
  shredderRebuyCost = 0,
  onClose,
  onClearChestResult,
  onGoCampaign,
  onOpenChest,
  onCallNow,
  onRebuyShredder,
}) => {
  const lang = state.language;
  const nextStreak = state.auditStreak + 1;
  const unlockedCount = state.rooms.filter((r) => r.unlocked).length;
  const preview = buildScheduledAuditSquad(Math.max(1, state.playerLevel), state.auditStreak, unlockedCount);
  const nextChest = preview.chestTier;
  const secsUntil = Math.max(0, Math.floor((state.nextAuditAt - Date.now()) / 1000));
  const ips = getCompanyIncomePerSec(state);

  return (
    <WoodModal
      title={mode === 'schedule' ? t(lang, 'livePanelTitle') : t(lang, 'chestPanelTitle')}
      onClose={onClose}
      maxWidth="max-w-xl"
      lang={lang}
    >
      <div className="space-y-4">
        {mode === 'schedule' && (
          <div className="card-gold-glow p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="font-display font-extrabold text-xl text-[#FFD23F] text-stroke-dark">
                  {t(lang, 'campaignProgress')}: {(state.branches[state.activeCountry]?.highestStageCleared ?? 0)}/30
                </div>
                <div className="text-[21px] text-[#E9D5FF]">
                  {t(lang, 'nextStageLabel')}: {Math.min(30, (state.branches[state.activeCountry]?.highestStageCleared ?? 0) + 1)} · {t(lang, 'campaignCleared')}: {(state.branches[state.activeCountry]?.highestStageCleared ?? 0)}/30
                </div>
              </div>
              <div className="px-3 py-1 bg-[#12081F] border border-[#09040F] font-display font-extrabold text-[28px] text-[#34D399]">
                {formatMoney(ips)}/s
              </div>
            </div>
            <div className="h-2.5 bg-[#12081F] border border-[#09040F] overflow-hidden">
              <div className="h-full bg-gradient-to-r from-[#FF7A00] to-[#FFD23F]" style={{ width: `${Math.min(100, ((state.branches[state.activeCountry]?.highestStageCleared ?? 0) / 30) * 100)}%` }} />
            </div>
            {/* Next scheduled Tax Audit */}
            <div className="bg-[#12081F] border border-[#09040F] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-display font-extrabold text-[24px] text-[#FB7185]">
                  🧾 {t(lang, 'nextAuditIn')}: {waveActive ? t(lang, 'auditWaveLive') : formatCycleTimer(secsUntil)}
                </div>
                <div className="text-[18px] font-bold text-[#B8A6D9]">
                  {t(lang, 'auditStreakLabel')}: {state.auditStreak} · {t(lang, 'nextChestLabel')}: {t(lang, CHEST_COLORS[nextChest].labelKey)}
                </div>
              </div>
              <div className="text-[18px] text-[#E9D5FF]">
                {preview.enemies.map((e) => `${e.count}× ${ENEMY_BY_ID[e.type] ? (lang === 'vi' ? ENEMY_BY_ID[e.type].nameVi : ENEMY_BY_ID[e.type].name) : e.type}`).join(' · ')}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <TactileButton
                  variant={!waveActive && state.gems >= 10 ? 'red' : 'gray'}
                  disabled={waveActive || state.gems < 10}
                  onClick={() => onCallNow?.()}
                  className="!px-3 !py-1.5 text-[19px]"
                >
                  <span className="inline-flex items-center gap-1.5 tabular-nums">{t(lang, 'callAuditNow')}<GameIcon name="gem" className="w-5 h-5" />10 (+10% {t(lang, 'goldWord')})</span>
                </TactileButton>
                {waveActive && shredderUsed && (
                  <TactileButton
                    variant={state.cash >= shredderRebuyCost ? 'gold' : 'gray'}
                    disabled={state.cash < shredderRebuyCost}
                    onClick={() => onRebuyShredder?.()}
                    className="!px-3 !py-1.5 text-[19px]"
                  >
                    🗑️ {t(lang, 'shredderRebuy')} {formatMoney(shredderRebuyCost)}
                  </TactileButton>
                )}
                {waveActive && !shredderUsed && (
                  <span className="text-[18px] font-bold text-[#34D399]">🗑️ {t(lang, 'shredderReady')}</span>
                )}
              </div>
            </div>
            <TactileButton variant="green" onClick={() => { onClose(); onGoCampaign && onGoCampaign(); }} className="w-full">
              <span className="flex items-center justify-center gap-2">
                <ShieldAlert className="w-4 h-4" />
                {t(lang, 'goCampaign')}
              </span>
            </TactileButton>
          </div>
        )}

        {/* Keys & Chest Vault */}
        <div className="space-y-2.5">
          <div className="font-display font-extrabold text-[28px] text-[#FFD23F] flex items-center gap-1.5">
            <KeyRound className="w-4 h-4" />
            {t(lang, 'chestKeysTitle')}
          </div>

          {chestResult && (
            <div className="fixed inset-0 z-[80] bg-black/70 flex items-center justify-center p-3" onClick={onClearChestResult}>
              <div className="card-gold-glow p-4 text-center space-y-2 w-full max-w-md max-h-[94dvh] overflow-y-auto parchment-scroll" onClick={(e) => e.stopPropagation()}>
              <div className="font-display font-extrabold text-xl text-[#FFD23F] text-stroke-dark flex items-center justify-center gap-2">
                <Sparkles className="w-5 h-5" />
                {t(lang, CHEST_COLORS[chestResult.tier].labelKey)} {t(lang, 'chestOpened')}
              </div>
              <div className="flex items-center justify-center gap-4 flex-wrap">
                {HERO_BY_ID[chestResult.heroId] && (
                  <div className="flex items-center gap-2 bg-[#12081F] p-2 border border-[#FFB703]">
                    <HeroPixelPortrait hero={HERO_BY_ID[chestResult.heroId]} size={44} isNew goldGlow />
                    <div className="text-left">
                      <div className="font-display font-extrabold text-[24px] text-[#FFD23F]">
                        {getHeroLocalized(lang, HERO_BY_ID[chestResult.heroId]).name}
                      </div>
                      <div><StatChip icon="shard" value={`+${chestResult.shardsGained ?? 0}`} label={t(lang, 'shardsLabel')} color="#34D399" iconClass="w-5 h-5" textClass="text-[18px]" /></div>
                    </div>
                  </div>
                )}
                {chestResult.equipId && EQUIP_BY_ID[chestResult.equipId] && (
                  <div className="bg-[#12081F] p-2 border border-[#1CCAD8] text-left">
                    <div className="font-display font-extrabold text-[24px] text-[#1CCAD8]">
                      {t(lang, 'gearDrop')}
                    </div>
                    <div className="text-[19px] font-bold text-white">
                      {EQUIP_BY_ID[chestResult.equipId].name}
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-1 font-display font-extrabold text-[36px] text-[#FFD23F]">
                  <SkullCoinIcon className="w-5 h-5" />+{formatMoney(chestResult.cash)}
              </div>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <TactileButton variant="green" onClick={() => onOpenChest(chestResult.tier)} className="!px-3 !py-1 text-[21px]">{t(lang, 'openBtn')}</TactileButton>
              <TactileButton variant="gold" onClick={onClearChestResult} className="!px-3 !py-1 text-[21px]">{t(lang, 'closeBtn')}</TactileButton>
            </div>
          </div>
          </div>
        )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(['wooden', 'metallic', 'golden', 'super'] as AuditChestTier[]).map((tier) => {
              const count = state.keys[tier] ?? 0;
              const info = CHEST_COLORS[tier];
              return (
                <div
                  key={tier}
                  style={{ borderColor: info.border }}
                  className="card-plum p-3 flex flex-wrap items-center justify-between gap-2 border-2"
                >
                  <div>
                    <div style={{ color: info.text }} className="font-display font-extrabold text-[24px]">
                      {t(lang, info.labelKey)}
                    </div>
                    <div className="text-[21px] text-[#B8A6D9] font-bold">{t(lang, 'keysLabel')}: {count}</div>
                  </div>
                  <TactileButton
                    variant={count > 0 ? 'gold' : 'gray'}
                    disabled={count <= 0}
                    onClick={() => onOpenChest(tier)}
                    className="!px-3 !py-1.5 text-[21px]"
                  >
                    {t(lang, 'openBtn')}
                  </TactileButton>
                </div>
              );
            })}
          </div>

          {/* Chest contents (matches the real chest logic) */}
          <div className="bg-[#12081F] border border-[#09040F] p-3 space-y-1.5 text-[21px]">
            <div className="font-display font-extrabold text-[#FFD23F] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> {t(lang, 'oddsTitle')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[19px] text-[#E9D5FF]">
              <div>• {t(lang, CHEST_COLORS.wooden.labelKey)}: {t(lang, 'chestOddsWooden')}</div>
              <div>• {t(lang, CHEST_COLORS.metallic.labelKey)}: {t(lang, 'chestOddsMetallic')}</div>
              <div>• {t(lang, CHEST_COLORS.golden.labelKey)}: {t(lang, 'chestOddsGolden')}</div>
              <div>• {t(lang, CHEST_COLORS.super.labelKey)}: {t(lang, 'chestOddsSuper')}</div>
            </div>
          </div>
        </div>
      </div>
    </WoodModal>
  );
};
