import React from 'react';
import { AuditChestTier, GameState } from '../types/game';
import { ENEMY_BY_ID, buildScheduledAuditSquad, getScheduledChestTier } from '../data/enemies';
import { formatCycleTimer, formatMoney, getCompanyIncomePerSec } from '../utils/balance';
import { HeroPixelPortrait, SkullCoinIcon, TactileButton, WoodModal } from './ChunkyUI';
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
  onClose: () => void;
  onClearChestResult?: () => void;
  onTriggerAuditNow: () => void;
  onOpenChest: (tier: AuditChestTier) => void;
}

const CHEST_COLORS: Record<AuditChestTier, { label: string; border: string; text: string }> = {
  wooden: { label: 'WOODEN CHEST', border: '#92400E', text: '#FDBA74' },
  metallic: { label: 'METALLIC CHEST', border: '#64748B', text: '#E2E8F0' },
  golden: { label: 'GOLDEN CHEST', border: '#FFB703', text: '#FFD23F' },
  super: { label: 'SUPER VAULT CHEST', border: '#E11D74', text: '#FF8EC4' },
};

export const AuditModal: React.FC<AuditModalProps> = ({
  mode,
  state,
  chestResult,
  onClose,
  onClearChestResult,
  onTriggerAuditNow,
  onOpenChest,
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
      title={mode === 'schedule' ? 'SCHEDULED TAX AUDITS' : 'AUDIT CHESTS & KEYS'}
      onClose={onClose}
      maxWidth="max-w-xl"
    >
      <div className="space-y-4">
        {mode === 'schedule' && (
          <div className="card-gold-glow p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="font-display font-extrabold text-xl text-[#FFD23F] text-stroke-dark">
                  {preview.isMega
                    ? `MEGA AUDIT WAVE #${nextStreak} (${preview.wavesCount} SUB-WAVES!)`
                    : `AUDIT WAVE #${nextStreak} · ${preview.difficultyLabel}`}
                </div>
                <div className="text-xs text-[#E9D5FF]">
                  Enters via Room #1 Security Gate · Current Win Streak: {state.auditStreak}
                </div>
              </div>
              <div className="px-3 py-1 bg-[#12081F] border border-[#09040F] font-display font-extrabold text-sm text-[#1CCAD8]">
                ETA: {formatCycleTimer(secsUntil)}
              </div>
            </div>

            <div className="bg-[#12081F] border border-[#09040F] p-2.5 space-y-1 text-xs">
              <div className="font-display font-extrabold text-[#FB7185]">INCOMING SQUAD PREVIEW:</div>
              <div className="text-[#E9D5FF]">
                {preview.wavesCount}× Wave(s):{' '}
                {preview.enemies.map((g) => `${g.count}× ${ENEMY_BY_ID[g.type].name}`).join(', ')}
              </div>
              <div className="text-[#34D399] font-bold pt-1">
                VICTORY REWARD: +1 {CHEST_COLORS[nextChest].label} KEY +{' '}
                {formatMoney(Math.max(120, ips * 35))} BOUNTY
              </div>
            </div>

            <TactileButton
              variant="red"
              onClick={() => {
                onClose();
                onTriggerAuditNow();
              }}
              className="w-full"
            >
              <span className="flex items-center justify-center gap-2">
                <ShieldAlert className="w-4 h-4" />
                SUMMON AUDIT NOW (EARLY BONUS!)
              </span>
            </TactileButton>
          </div>
        )}

        {/* Keys & Chest Vault */}
        <div className="space-y-2.5">
          <div className="font-display font-extrabold text-sm text-[#FFD23F] flex items-center gap-1.5">
            <KeyRound className="w-4 h-4" />
            CHEST KEYS (WIN AUDITS & QUESTS FOR KEYS)
          </div>

          {chestResult && (
            <div className="fixed inset-0 z-[80] bg-black/70 flex items-center justify-center p-3" onClick={onClearChestResult}>
              <div className="card-gold-glow p-4 text-center space-y-2 w-full max-w-md max-h-[88dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="font-display font-extrabold text-xl text-[#FFD23F] text-stroke-dark flex items-center justify-center gap-2">
                <Sparkles className="w-5 h-5" />
                {CHEST_COLORS[chestResult.tier].label} OPENED!
              </div>
              <div className="flex items-center justify-center gap-4 flex-wrap">
                {HERO_BY_ID[chestResult.heroId] && (
                  <div className="flex items-center gap-2 bg-[#12081F] p-2 border border-[#FFB703]">
                    <HeroPixelPortrait hero={HERO_BY_ID[chestResult.heroId]} size={44} isNew goldGlow />
                    <div className="text-left">
                      <div className="font-display font-extrabold text-xs text-[#FFD23F]">
                        {getHeroLocalized(lang, HERO_BY_ID[chestResult.heroId]).name}
                      </div>
                      <div className="text-[10px] text-[#34D399]">+{chestResult.shardsGained ?? 0} {t(lang, 'shardsLabel')}</div>
                    </div>
                  </div>
                )}
                {chestResult.equipId && EQUIP_BY_ID[chestResult.equipId] && (
                  <div className="bg-[#12081F] p-2 border border-[#1CCAD8] text-left">
                    <div className="font-display font-extrabold text-xs text-[#1CCAD8]">
                      GEAR DROP!
                    </div>
                    <div className="text-[11px] font-bold text-white">
                      {EQUIP_BY_ID[chestResult.equipId].name}
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-1 font-display font-extrabold text-lg text-[#FFD23F]">
                  <SkullCoinIcon className="w-5 h-5" />+{formatMoney(chestResult.cash)}
              </div>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <TactileButton variant="green" onClick={() => onOpenChest(chestResult.tier)} className="!px-3 !py-1 text-xs">{t(lang, 'openBtn')}</TactileButton>
              <TactileButton variant="gold" onClick={onClearChestResult} className="!px-3 !py-1 text-xs">{t(lang, 'closeBtn')}</TactileButton>
            </div>
          </div>
          </div>
        )}

          <div className="grid grid-cols-2 gap-2.5">
            {(['wooden', 'metallic', 'golden', 'super'] as AuditChestTier[]).map((tier) => {
              const count = state.keys[tier] ?? 0;
              const info = CHEST_COLORS[tier];
              return (
                <div
                  key={tier}
                  style={{ borderColor: info.border }}
                  className="card-plum p-3 flex items-center justify-between gap-2 border-2"
                >
                  <div>
                    <div style={{ color: info.text }} className="font-display font-extrabold text-xs">
                      {info.label}
                    </div>
                    <div className="text-xs text-[#B8A6D9] font-bold">KEYS: {count}</div>
                  </div>
                  <TactileButton
                    variant={count > 0 ? 'gold' : 'gray'}
                    disabled={count <= 0}
                    onClick={() => onOpenChest(tier)}
                    className="!px-3 !py-1.5 text-xs"
                  >
                    OPEN
                  </TactileButton>
                </div>
              );
            })}
          </div>

          {/* Gacha Drop Rates & Pity Odds Box */}
          <div className="bg-[#12081F] border border-[#09040F] p-3 space-y-1.5 text-xs">
            <div className="font-display font-extrabold text-[#FFD23F] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> GACHA RARITY ODDS & PITY RATES
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-[#E9D5FF]">
              <div>• Wooden: 70% Common Staff, 25% Epic Gear, 5% Legendary</div>
              <div>• Metallic: 55% Epic Staff, 35% Epic Gear, 10% Legendary</div>
              <div>• Golden: 45% Epic, 40% Legendary, 15% Exclusive Gear (Pity 10)</div>
              <div>• Super Vault: 60% Legendary Staff, 30% Exclusive Gear, 10% Director Boss (Pity 5)</div>
            </div>
          </div>
        </div>
      </div>
    </WoodModal>
  );
};
