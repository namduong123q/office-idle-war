import React, { useEffect, useState } from 'react';
import {
  BillingProduct,
  GameState,
  PackCardResult,
} from '../types/game';
import { t } from '../utils/i18n';
import {
  GameIcon,
  TactileButton,
  WoodModal,
} from './ChunkyUI';
import { sfx } from '../utils/sound';
import { VipAvatar } from './VipFrames';
import { RichText } from './RichText';
import { Crown } from 'lucide-react';
import {
  BattlePassContent,
  BillingSheet,
  BoostsCard,
  CashExchangeCard,
  DealsContent,
  GemPacksGrid,
  OffersContent,
  PacksContent,
  PackKind,
  PackSubTab,
  OfferSubTab,
  VipContent,
  VipQuickLink,
  usePackOpening,
  useShopDerived,
} from './ShopPanels';

interface ShopModalProps {
  state: GameState;
  onClose: () => void;
  onOpenPackKind: (kind: PackKind) => PackCardResult[];
  onOpenEventPack: () => PackCardResult[];
  onCompleteBillingPurchase: (product: BillingProduct) => void;
  onSelectVipFrame: (frameId: number) => void;
  onBuyBoost: (boostId: string) => void;
  onExchangeCash: (gems: number) => void;
  onBuyShards: (heroId: string) => void;
  onBuyDailyDeal: (dealId: string, gemCost: number, kind: 'standard' | 'premium' | 'country' | 'event' | 'boost24h' | 'cash' | 'shards') => void;
  onClaimBattlePassTier: (level: number, track: 'free' | 'premium') => void;
  // Launch focus: when focusNonce changes, the shop jumps to the
  // requested tab (and pack sub-tab / VIP sub-panel).
  focusTab?: ShopTab;
  focusPackSubTab?: 'standard' | 'event' | 'shards';
  focusVip?: boolean;
  focusNonce?: number;
}

export type ShopTab = 'packs' | 'gems' | 'offers' | 'deals' | 'pass';

// The full shop (opened from the cart button) keeps every tab exactly as
// before; all tab bodies are the shared blocks from ShopPanels, which
// the standalone shortcut panels also use on their own.
export const ShopModal: React.FC<ShopModalProps> = ({
  state,
  onClose,
  onOpenPackKind,
  onOpenEventPack,
  onCompleteBillingPurchase,
  onSelectVipFrame,
  onBuyBoost,
  onExchangeCash,
  onBuyShards,
  onBuyDailyDeal,
  onClaimBattlePassTier,
  focusTab,
  focusPackSubTab,
  focusVip,
  focusNonce,
}) => {
  const [tab, setTab] = useState<ShopTab>('packs');
  const [packSubTab, setPackSubTab] = useState<PackSubTab>('standard');
  const [offerSubTab, setOfferSubTab] = useState<OfferSubTab>('special');
  const [checkoutProduct, setCheckoutProduct] = useState<BillingProduct | null>(null);
  const [showVipModal, setShowVipModal] = useState(false);

  // External launch focus (cart button / legacy HUD focus calls).
  useEffect(() => {
    if (!focusNonce) return;
    if (focusTab) setTab(focusTab);
    if (focusPackSubTab) setPackSubTab(focusPackSubTab);
    if (focusVip) setShowVipModal(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNonce]);

  const d = useShopDerived(state);
  const { lang, vi } = d;
  const pack = usePackOpening(state, d, {
    onOpenPackKind,
    onOpenEventPack,
    // Buying a pack from the gems tab jumps to the packs tab so the
    // reveal panel shows there (original behaviour).
    onJumpToPacks: (sub) => {
      setTab('packs');
      setPackSubTab(sub);
    },
  });

  // VIP sub-panel quick links navigate within the shop, exactly as the
  // rows did before the blocks were shared.
  const handleVipQuickLink = (target: VipQuickLink) => {
    setShowVipModal(false);
    if (target === 'freeDaily') {
      setTab('packs');
      setPackSubTab('standard');
    } else if (target === 'deals') {
      setTab('deals');
    } else if (target === 'starter' || target === 'monthly') {
      setTab('offers');
      setOfferSubTab('special');
    } else if (target === 'shards') {
      setTab('packs');
      setPackSubTab('shards');
    }
  };

  return (
    <WoodModal title={t(lang, 'shopTitle')} onClose={onClose} maxWidth="max-w-3xl" lang={lang}>
      <div className="space-y-2">
        {/* Compact 1-line VIP Bar + Sub-panel button */}
        <div className="card-plum px-2.5 py-1.5 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={state.vipFrameId} size={32} />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display font-bold text-[13px] text-[#FFD23F]">
                  {t(lang, 'vipLevelLabel')} {state.vipLevel}/10
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#E9D5FF] font-semibold tabular-nums">
                  <GameIcon name="gem" className="w-3.5 h-3.5" />{state.purchasedGemsTotal.toLocaleString()}
                  {d.nextVip ? `/${d.nextVip.minGems.toLocaleString()}` : ` · 👑 ${t(lang, 'vipMaxed')}`}
                </span>
              </div>
              <div className="text-[11px] text-[#B8A6D9] truncate max-w-[260px] sm:max-w-[380px]">
                {d.currentVip ? <RichText text={t(lang, `vip_perk_${d.currentVip.level}`)} /> : t(lang, 'reachVipOne')}
              </div>
            </div>
          </div>
          <TactileButton variant="blue" onClick={() => setShowVipModal(true)} className="!px-2.5 !py-1 !min-h-[28px] text-[11px] shrink-0">
            <span className="inline-flex items-center gap-1">
              <Crown className="w-3.5 h-3.5" />
              {vi ? 'Khung & Quyền VIP' : 'VIP Frames & Perks'}
            </span>
          </TactileButton>
        </div>

        {/* Main Shop Tabs — fused strip (Bố 07/12/2026): active tab is
            one piece with the board below; inactive tabs tuck behind
            the board's top edge. */}
        <div>
          <div className="fused-tabs">
            {(
              [
                { id: 'packs', label: t(lang, 'tabPacks') },
                { id: 'gems', label: t(lang, 'tabGems') },
                { id: 'offers', label: t(lang, 'tabOffers') },
                { id: 'deals', label: t(lang, 'tabDeals') },
                { id: 'pass', label: t(lang, 'tabPass') },
              ] as { id: ShopTab; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                data-active={tab === item.id}
                onClick={() => {
                  sfx.click();
                  setTab(item.id);
                }}
                className="fused-tab font-display font-bold text-[12px] sm:text-[13px] leading-tight text-center whitespace-nowrap"
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="tab-board p-2 sm:p-2.5">
            {tab === 'packs' && (
              <PacksContent state={state} d={d} pack={pack} subTab={packSubTab} setSubTab={setPackSubTab} onBuyShards={onBuyShards} />
            )}

            {tab === 'gems' && (
              <div className="space-y-2">
                <GemPacksGrid state={state} d={d} onCheckout={setCheckoutProduct} />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <CashExchangeCard state={state} d={d} onExchangeCash={onExchangeCash} />
                  <BoostsCard state={state} d={d} onBuyBoost={onBuyBoost} />
                </div>

                {/* Card packs ALSO live in the gems section (Bố 07/12/2026) —
                    same blocks/handlers as the packs tab, which stays as-is. */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-[13px] text-[#FFD23F]">{t(lang, 'tabPacks')}</span>
                    <span className="flex-1 h-[2px] bg-[#3B2161]" />
                  </div>
                  {pack.standardPackGrid}
                  {pack.eventPackCard}
                </div>
              </div>
            )}

            {tab === 'offers' && (
              <OffersContent state={state} d={d} subTab={offerSubTab} setSubTab={setOfferSubTab} onCheckout={setCheckoutProduct} />
            )}

            {tab === 'deals' && (
              <DealsContent state={state} d={d} onBuyDailyDeal={onBuyDailyDeal} />
            )}

            {tab === 'pass' && (
              <BattlePassContent state={state} d={d} onClaimBattlePassTier={onClaimBattlePassTier} onCheckout={setCheckoutProduct} />
            )}
          </div>
        </div>

        <div className="text-[11px] text-[#B8A6D9] text-center">{t(lang, 'shopFooterNote')}</div>
      </div>

      {/* Sub-panel: VIP Frames & Perks */}
      {showVipModal && (
        <WoodModal title={`${t(lang, 'vipFrameTitle')} — VIP ${state.vipLevel}/10`} onClose={() => setShowVipModal(false)} maxWidth="max-w-2xl" lang={lang}>
          <VipContent state={state} d={d} onSelectVipFrame={onSelectVipFrame} onQuickLink={handleVipQuickLink} />
        </WoodModal>
      )}

      {/* Simulated in-app billing sheet */}
      {checkoutProduct && (
        <BillingSheet
          product={checkoutProduct}
          state={state}
          onClose={() => setCheckoutProduct(null)}
          onComplete={onCompleteBillingPurchase}
        />
      )}
    </WoodModal>
  );
};
