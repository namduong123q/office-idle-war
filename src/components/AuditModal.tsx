import React, { useEffect, useState } from 'react';
import { AuditChestTier, GameState, Rarity } from '../types/game';
import { ENEMIES, ENEMY_BY_ID, buildScheduledAuditSquad } from '../data/enemies';
import { formatCycleTimer, formatMoney, getCompanyIncomePerSec } from '../utils/balance';
import { GameIcon, StatChip, TactileButton, WoodModal } from './ChunkyUI';
import { CalendarClock, Info, KeyRound, ShieldAlert, Sparkles, X } from 'lucide-react';
import { RARITY_LABELS, getRarityName, t } from '../utils/i18n';
import { sfx } from '../utils/sound';
import { GoldDiamond, GoldRivet, PlaqueCorner } from '../ui/components/OfficePixelUI';

interface AuditModalProps {
  mode: 'schedule' | 'chest';
  state: GameState;
  chestResult: {
    tier: AuditChestTier;
    // Flip sequence of rarities (ascending); the LAST card is the prize.
    sequence: Rarity[];
    rarity: Rarity;
    shardsGained: number;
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
  const [subTab, setSubTab] = useState<'schedule' | 'chest'>(mode);
  const [showOdds, setShowOdds] = useState(false);
  // Chest flip-sequence progress: how many cards are face-up. Resets for
  // every new opening; clicking advances one card, with no input lock, so
  // rapid taps run straight to the final card.
  const [flipped, setFlipped] = useState(0);
  useEffect(() => {
    setFlipped(0);
  }, [chestResult]);

  const unlockedCount = state.rooms.filter((r) => r.unlocked).length;
  const preview = buildScheduledAuditSquad(Math.max(1, state.playerLevel), state.auditStreak, unlockedCount);
  const nextChest = preview.chestTier;
  const secsUntil = Math.max(0, Math.floor((state.nextAuditAt - Date.now()) / 1000));
  const ips = getCompanyIncomePerSec(state);
  const totalKeys = (Object.values(state.keys) as number[]).reduce((a, b) => a + b, 0);

  return (
    <WoodModal
      title={subTab === 'schedule' ? t(lang, 'livePanelTitle') : t(lang, 'chestPanelTitle')}
      onClose={onClose}
      maxWidth="max-w-xl"
      lang={lang}
    >
      <div>
        {/* Sub-Panel Switcher — fused tabs (Bố 07/12/2026): the active
            tab is one piece with the board below; the odds button is a
            plain shade chip beside the strip, not a tab. */}
        <div className="fused-tabs items-start">
          <button
            data-active={subTab === 'schedule'}
            onClick={() => { sfx.click(); setSubTab('schedule'); }}
            className="fused-tab flex-1 font-display font-extrabold text-[13px] flex items-center justify-center gap-1.5"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>{t(lang, 'livePanelTitle')}</span>
          </button>
          <button
            data-active={subTab === 'chest'}
            onClick={() => { sfx.click(); setSubTab('chest'); }}
            className="fused-tab flex-1 font-display font-extrabold text-[13px] flex items-center justify-center gap-1.5"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{t(lang, 'chestPanelTitle')} ({totalKeys})</span>
          </button>
          <button
            onClick={() => { sfx.click(); setShowOdds(true); }}
            className="shade-chip px-2 py-1 text-[#FFD23F] font-display font-extrabold text-[12px] flex items-center gap-1 cursor-pointer shrink-0 mt-0.5"
            title={t(lang, 'oddsTitle')}
          >
            <Info className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t(lang, 'oddsTitle')}</span>
          </button>
        </div>

        <div className="tab-board p-2.5 sm:p-3">
        {subTab === 'schedule' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="font-display font-extrabold text-[15px] text-[#FFD23F] text-stroke-dark">
                  {t(lang, 'campaignProgress')}: {(state.branches[state.activeCountry]?.highestStageCleared ?? 0)}/30
                </div>
                <div className="text-[12px] text-[#E9D5FF]">
                  {t(lang, 'nextStageLabel')}: {Math.min(30, (state.branches[state.activeCountry]?.highestStageCleared ?? 0) + 1)} · {t(lang, 'campaignCleared')}: {(state.branches[state.activeCountry]?.highestStageCleared ?? 0)}/30
                </div>
              </div>
              <div className="px-2.5 py-1 bg-[#12081F] border border-[#09040F] rounded-[6px] font-display font-extrabold text-[15px] text-[#34D399] tabular-nums">
                {formatMoney(ips)}/s
              </div>
            </div>
            <div className="h-2 bg-[#12081F] border border-[#09040F] rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-[#FF7A00] to-[#FFD23F]" style={{ width: `${Math.min(100, ((state.branches[state.activeCountry]?.highestStageCleared ?? 0) / 30) * 100)}%` }} />
            </div>

            <div className="bg-[#12081F] border border-[#09040F] rounded-[8px] p-2.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="font-display font-extrabold text-[14px] text-[#FB7185]">
                  🧾 {t(lang, 'nextAuditIn')}: {waveActive ? t(lang, 'auditWaveLive') : formatCycleTimer(secsUntil)}
                </div>
                <div className="text-[12px] font-semibold text-[#B8A6D9]">
                  {t(lang, 'auditStreakLabel')}: {state.auditStreak} · {t(lang, 'nextChestLabel')}: {t(lang, CHEST_COLORS[nextChest].labelKey)}
                </div>
              </div>
              <div className="text-[12px] text-[#E9D5FF]">
                {preview.enemies.map((e) => `${e.count}× ${ENEMY_BY_ID[e.type] ? (lang === 'vi' ? ENEMY_BY_ID[e.type].nameVi : ENEMY_BY_ID[e.type].name) : e.type}`).join(' · ')}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <TactileButton
                  variant={!waveActive && state.gems >= 10 && ENEMIES.length > 0 ? 'red' : 'gray'}
                  disabled={waveActive || state.gems < 10 || ENEMIES.length === 0}
                  onClick={() => onCallNow?.()}
                  className="!px-2.5 !py-1 text-[12px]"
                >
                  <span className="inline-flex items-center gap-1 tabular-nums">{t(lang, 'callAuditNow')}<GameIcon name="gem" className="w-4 h-4" />10 (+10% {t(lang, 'goldWord')})</span>
                </TactileButton>
                {waveActive && shredderUsed && (
                  <TactileButton
                    variant={state.cash >= shredderRebuyCost ? 'gold' : 'gray'}
                    disabled={state.cash < shredderRebuyCost}
                    onClick={() => onRebuyShredder?.()}
                    className="!px-2.5 !py-1 text-[12px]"
                  >
                    🗑️ {t(lang, 'shredderRebuy')} {formatMoney(shredderRebuyCost)}
                  </TactileButton>
                )}
                {waveActive && !shredderUsed && (
                  <span className="text-[12px] font-bold text-[#34D399]">🗑️ {t(lang, 'shredderReady')}</span>
                )}
              </div>
            </div>

            <TactileButton variant="green" onClick={() => { onClose(); onGoCampaign && onGoCampaign(); }} className="w-full text-[14px]">
              <ShieldAlert className="w-4 h-4" />
              {t(lang, 'goCampaign')}
            </TactileButton>
          </div>
        )}

        {subTab === 'chest' && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              {(['wooden', 'metallic', 'golden', 'super'] as AuditChestTier[]).map((tier) => {
                const count = state.keys[tier] ?? 0;
                const info = CHEST_COLORS[tier];
                return (
                  <div
                    key={tier}
                    style={{ borderColor: info.border }}
                    className="card-plum p-2.5 flex items-center justify-between gap-2 border-2"
                  >
                    <div className="min-w-0">
                      <div style={{ color: info.text }} className="font-display font-extrabold text-[13px] sm:text-[14px] truncate">
                        {t(lang, info.labelKey)}
                      </div>
                      <div className="text-[12px] text-[#B8A6D9] font-semibold tabular-nums">{t(lang, 'keysLabel')}: {count}</div>
                    </div>
                    <TactileButton
                      variant={count > 0 ? 'gold' : 'gray'}
                      disabled={count <= 0}
                      onClick={() => onOpenChest(tier)}
                      className="!px-2.5 !py-1 !min-h-[32px] text-[12px] shrink-0"
                    >
                      {t(lang, 'openBtn')}
                    </TactileButton>
                  </div>
                );
              })}
            </div>
            <div className="text-center text-[11px] text-[#B8A6D9]">
              {t(lang, 'chestKeysTitle')}
            </div>
          </div>
        )}
        </div>

        {/* Sub-Panel: Chest Result — same approved panel + plaque build
            as every WoodModal (đồng bộ 06/12/2026): .panel-angular frame,
            .wood-nameplate title plaque with the panel's own ornaments,
            .wood-modal-close button. Content and handlers unchanged. */}
        {chestResult && (
          <div
            className="fixed inset-0 z-[80] bg-black/75 flex items-center justify-center p-3 pt-6"
            onClick={() => {
              sfx.click();
              onClearChestResult?.();
            }}
          >
            <div
              className="panel-angular relative w-full max-w-sm"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="wood-nameplate">
                <PlaqueCorner position="top-left" />
                <PlaqueCorner position="top-right" />
                <PlaqueCorner position="bottom-left" />
                <PlaqueCorner position="bottom-right" />
                <GoldDiamond className="absolute left-1/2 -translate-x-1/2 -top-[5px] z-10" size={8} />
                <GoldRivet className="absolute left-[6px] top-1/2 -translate-y-1/2" />
                <GoldRivet className="absolute right-[6px] top-1/2 -translate-y-1/2" />
                <GoldDiamond className="mr-2 shrink-0" />
                <GoldRivet className="mr-2.5 shrink-0" />
                <h2 className="wood-modal-title font-display font-extrabold text-[13px] text-[#FFE9B0] text-stroke-dark text-center whitespace-nowrap leading-tight">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#FFD23F]" />
                    {t(lang, CHEST_COLORS[chestResult.tier].labelKey)} {t(lang, 'chestOpened')}
                  </span>
                </h2>
                <GoldRivet className="ml-2.5 shrink-0" />
                <GoldDiamond className="ml-2 shrink-0" />
              </div>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onClearChestResult?.();
                }}
                className="wood-modal-close absolute -top-[14px] right-3 z-40 w-8 h-8 flex items-center justify-center text-white btn-3d cursor-pointer"
                aria-label={t(lang, 'closeBtn')}
              >
                <X className="w-5 h-5 stroke-[5]" />
              </button>
              <div className="max-h-[92dvh] overflow-y-auto parchment-scroll p-4 pt-7 text-center space-y-2.5">
              {(() => {
                const seq = chestResult.sequence;
                const total = seq.length;
                const complete = flipped >= total;
                const advance = () => {
                  if (complete) return;
                  const next = flipped + 1;
                  setFlipped(next);
                  if (next >= total) sfx.victory();
                  else sfx.click();
                };
                return (
                  <>
                    <div className="text-[12px] font-display font-bold text-[#B8A6D9] tabular-nums">
                      {complete ? t(lang, 'chestFinalCard') : `${t(lang, 'chestFlipHint')} · ${flipped}/${total}`}
                    </div>
                    <div
                      className="flex flex-wrap items-stretch justify-center gap-1.5 cursor-pointer select-none"
                      onClick={advance}
                      role="button"
                      aria-label={t(lang, 'chestFlipHint')}
                    >
                      {seq.map((r, i) => {
                        const up = i < flipped;
                        const isFinal = i === total - 1;
                        const lab = RARITY_LABELS[r] ?? RARITY_LABELS.rare;
                        return (
                          <div
                            key={i === flipped - 1 ? `flip-${i}-${flipped}` : `card-${i}`}
                            className={`w-11 min-h-[62px] rounded-[6px] border-2 flex flex-col items-center justify-center gap-0.5 px-0.5 py-1 ${
                              i === flipped - 1 ? 'chest-flip-in' : ''
                            } ${isFinal && complete ? 'card-gold-glow scale-110 z-10' : ''}`}
                            style={
                              up
                                ? { background: lab.bg, borderColor: lab.border }
                                : { background: '#241640', borderColor: '#4C3575' }
                            }
                          >
                            {up ? (
                              <>
                                <GameIcon name="shard" className="w-4 h-4" />
                                <span className="font-display font-extrabold text-[9px] leading-tight text-center" style={{ color: lab.text }}>
                                  {getRarityName(lang, r)}
                                </span>
                                {isFinal && (
                                  <span className="text-[8px] font-display font-extrabold text-[#FFD23F] leading-none">★</span>
                                )}
                              </>
                            ) : (
                              <GameIcon name="chest" className="w-4 h-4 opacity-50" />
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {complete && (
                      <div className="flex items-center justify-center">
                        <StatChip
                          icon="shard"
                          value={`+${chestResult.shardsGained}`}
                          label={`${t(lang, 'universalShards')} · ${getRarityName(lang, chestResult.rarity)}`}
                          color="#34D399"
                          iconClass="w-4 h-4"
                          textClass="text-[13px]"
                        />
                      </div>
                    )}
                    <div className="flex items-center justify-center gap-2 pt-1">
                      {(state.keys[chestResult.tier] ?? 0) > 0 && (
                        <TactileButton variant="green" onClick={() => onOpenChest(chestResult.tier)} className="!px-3 !py-1 text-[13px]">
                          {t(lang, 'openBtn')} ({(state.keys[chestResult.tier] ?? 0)})
                        </TactileButton>
                      )}
                      <TactileButton
                        variant="gold"
                        onClick={() => {
                          sfx.click();
                          onClearChestResult?.();
                        }}
                        className="!px-4 !py-1 text-[13px]"
                      >
                        {t(lang, 'closeBtn')}
                      </TactileButton>
                    </div>
                  </>
                );
              })()}
              </div>
            </div>
          </div>
        )}

        {/* Sub-Panel: Chest Odds */}
        {showOdds && (
          <WoodModal title={t(lang, 'oddsTitle')} onClose={() => setShowOdds(false)} maxWidth="max-w-md" lang={lang}>
            <div className="space-y-1.5 text-[12px] text-[#E9D5FF]">
              <div className="card-plum p-2">• <strong>{t(lang, CHEST_COLORS.wooden.labelKey)}:</strong> {t(lang, 'chestOddsWooden')}</div>
              <div className="card-plum p-2">• <strong>{t(lang, CHEST_COLORS.metallic.labelKey)}:</strong> {t(lang, 'chestOddsMetallic')}</div>
              <div className="card-plum p-2">• <strong>{t(lang, CHEST_COLORS.golden.labelKey)}:</strong> {t(lang, 'chestOddsGolden')}</div>
              <div className="card-plum p-2">• <strong>{t(lang, CHEST_COLORS.super.labelKey)}:</strong> {t(lang, 'chestOddsSuper')}</div>
            </div>
          </WoodModal>
        )}
      </div>
    </WoodModal>
  );
};
