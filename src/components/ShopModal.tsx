import React, { useEffect, useRef, useState } from 'react';
import {
  BillingProduct,
  GameState,
  PackCardResult,
  Rarity,
} from '../types/game';
import { HEROES, HERO_BY_ID } from '../data/heroes';
import {
  COUNTRY_PACK_CARDS,
  COUNTRY_PACK_GEMS,
  EVENT_MILESTONES,
  EVENT_PACK_CARDS,
  EVENT_PACK_GEMS,
  EVENT_SEASON_MS,
  FREE_DAILY_CARDS,
  PREMIUM_PACK_CARDS,
  PREMIUM_PACK_GEMS,
  STANDARD_PACK_CARDS,
  STANDARD_PACK_GEMS,
  STANDARD_X10_GEMS,
  UNLOCK_SHARDS,
  formatMoney,
  getCompanyIncomePerSec,
  getLimitedHeroicId,
  PITY_EVENT_HARD,
  PITY_LEGENDARY_HARD,
} from '../utils/balance';
import {
  BATTLE_PASS_DAILY_MISSIONS,
  BATTLE_PASS_OFFERS,
  BATTLE_PASS_TIERS,
  BATTLE_PASS_WEEKLY_POINTS,
  BOOSTS,
  DAILY_DEAL_SLOT2,
  DAILY_DEAL_SLOT3,
  DAILY_GEM_MISSIONS,
  GEM_PACKS,
  LOGIN_REWARDS,
  SHARD_SHOP_PER_BUY,
  SHARD_SHOP_PRICES,
  SHARD_SHOP_WEEKLY_LIMIT,
  SPECIAL_OFFERS,
  VIP_PERKS,
  vipGemsForProduct,
} from '../data/shop';
import { getHeroLocalized, RARITY_LABELS, t } from '../utils/i18n';
import {
  GameIcon,
  HeroPixelPortrait,
  PinkGemIcon,
  StatChip,
  RarityShield,
  RoleTag,
  SegmentedBar,
  TactileButton,
  WoodModal,
} from './ChunkyUI';
import { ShardChip } from './RosterModal';
import { sfx } from '../utils/sound';
import { VipAvatar } from './VipFrames';
import { RichText } from './RichText';
import { Crown, ShieldCheck, Sparkles, Tag } from 'lucide-react';

type PackKind = 'standard' | 'standard10' | 'premium' | 'country' | 'freeDaily' | 'event';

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
  // HUD launch focus: when focusNonce changes, the shop jumps to the
  // requested tab (and pack sub-tab / VIP sub-panel) — this is how tapping
  // cash/gems/avatar on the HUD or the Battle Pass edge cell lands the
  // player on exactly the right shop section.
  focusTab?: ShopTab;
  focusPackSubTab?: 'standard' | 'event' | 'shards';
  focusVip?: boolean;
  focusNonce?: number;
}

export type ShopTab = 'packs' | 'gems' | 'offers' | 'deals' | 'pass';

const RARITY_RANK: Record<Rarity, number> = { rare: 0, epic: 1, legendary: 2, heroic: 3 };
const REVEAL_FRAME: Record<Rarity, { frame: string; inner: string; color: string; particles: number }> = {
  rare: { frame: 'rarity-frame-rare p-[5px]', inner: 'rarity-frame-rare-inner overflow-hidden', color: '#38BDF8', particles: 5 },
  epic: { frame: 'rarity-frame-epic p-[4px]', inner: 'bg-[#1D0F2E] rounded-[7px] overflow-hidden', color: '#F97316', particles: 9 },
  legendary: { frame: 'rarity-frame-legendary p-[4px]', inner: 'bg-[#241326] rounded-[7px] overflow-hidden', color: '#FFD23F', particles: 15 },
  heroic: { frame: 'rarity-frame-heroic p-[5px]', inner: 'bg-[#2A0A12] rounded-[7px] overflow-hidden', color: '#EF4444', particles: 24 },
};
const sortForReveal = (cards: PackCardResult[]): PackCardResult[] =>
  cards
    .map((card, idx) => ({ card, idx }))
    .sort((a, b) => RARITY_RANK[a.card.rarity] - RARITY_RANK[b.card.rarity] || a.idx - b.idx)
    .map(({ card }) => card);

const localDayKey = (ts: number): string => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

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
  const [packSubTab, setPackSubTab] = useState<'standard' | 'event' | 'shards'>('standard');
  const [offerSubTab, setOfferSubTab] = useState<'special' | 'missions'>('special');
  const [passSubTab, setPassSubTab] = useState<'rewards' | 'missions'>('rewards');
  const [packAnim, setPackAnim] = useState<'idle' | 'shaking' | 'revealed'>('idle');
  const [pulledCards, setPulledCards] = useState<PackCardResult[]>([]);
  const [revealCount, setRevealCount] = useState(0);
  const [checkoutProduct, setCheckoutProduct] = useState<BillingProduct | null>(null);
  const [showRates, setShowRates] = useState(false);
  const [showVipModal, setShowVipModal] = useState(false);
  const revealPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (packAnim === 'revealed') {
      revealPanelRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }, [packAnim]);

  // External launch focus (HUD cash/gems/avatar, stage-edge cells).
  useEffect(() => {
    if (!focusNonce) return;
    if (focusTab) setTab(focusTab);
    if (focusPackSubTab) setPackSubTab(focusPackSubTab);
    if (focusVip) setShowVipModal(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNonce]);

  const lang = state.language;
  const vi = lang === 'vi';
  const hasMonthly = state.monthlyCardExpiresAt > Date.now();
  const monthlyDaysLeft = hasMonthly ? Math.ceil((state.monthlyCardExpiresAt - Date.now()) / (24 * 3600 * 1000)) : 0;
  const nextVip = VIP_PERKS.find((v) => v.level === state.vipLevel + 1);
  const currentVip = VIP_PERKS.find((v) => v.level === state.vipLevel);
  const skipAnim = state.vipLevel >= 3;
  const incomePerSec = getCompanyIncomePerSec(state);

  const limitedHero = HERO_BY_ID[getLimitedHeroicId(state.eventSeasonIndex)];
  const seasonDaysLeft = Math.max(
    0,
    Math.ceil((state.eventSeasonStart + EVENT_SEASON_MS - Date.now()) / (24 * 60 * 60 * 1000))
  );
  const nextMilestone = EVENT_MILESTONES.find((m) => !state.eventMilestonesClaimed.includes(m));
  const freeDailyAvailable = state.freeDailyLastDay !== localDayKey(Date.now());

  const revealTotal = pulledCards.length;
  const currentCard = revealCount > 0 ? pulledCards[revealCount - 1] : null;
  const currentHero = currentCard ? HERO_BY_ID[currentCard.heroId] : null;
  const allRevealed = revealTotal > 0 && revealCount >= revealTotal;

  const presentResults = (results: PackCardResult[]) => {
    const sorted = sortForReveal(results);
    setPulledCards(sorted);
    setRevealCount(skipAnim ? sorted.length : sorted.length > 0 ? 1 : 0);
    setPackAnim('revealed');
  };

  const triggerPull = (kind: PackKind) => {
    if (packAnim === 'shaking') return;
    // Packs also surface inside the gems tab (Bố 07/12/2026): buying one
    // there jumps back to the packs tab so the reveal panel shows.
    setTab('packs');
    setPackSubTab('standard');
    sfx.click();
    if (skipAnim) {
      presentResults(onOpenPackKind(kind));
      sfx.victory();
      return;
    }
    setPackAnim('shaking');
    setRevealCount(0);
    setTimeout(() => {
      presentResults(onOpenPackKind(kind));
      sfx.victory();
    }, 850);
  };

  const triggerEventPull = () => {
    if (packAnim === 'shaking') return;
    if (state.eventFreePacks <= 0 && state.gems < EVENT_PACK_GEMS) return;
    setTab('packs');
    setPackSubTab('event');
    sfx.click();
    if (skipAnim) {
      presentResults(onOpenEventPack());
      sfx.victory();
      return;
    }
    setPackAnim('shaking');
    setRevealCount(0);
    setTimeout(() => {
      presentResults(onOpenEventPack());
      sfx.victory();
    }, 850);
  };

  const revealNextCard = () => {
    if (packAnim !== 'revealed' || revealCount >= pulledCards.length) return;
    const next = pulledCards[revealCount];
    if (next?.rarity === 'heroic' || next?.rarity === 'legendary') sfx.victory();
    else if (next?.rarity === 'epic') sfx.coin();
    else sfx.click();
    setRevealCount((c) => Math.min(pulledCards.length, c + 1));
  };

  const revealAllCards = () => {
    if (packAnim !== 'revealed' || revealCount < 1) return;
    sfx.victory();
    setRevealCount(pulledCards.length);
  };

  const finishReveal = () => {
    setPackAnim('idle');
    setRevealCount(0);
    setPulledCards([]);
  };

  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / (24 * 3600 * 1000));
  const slot2 = DAILY_DEAL_SLOT2[dayOfYear % DAILY_DEAL_SLOT2.length];
  const slot3 = DAILY_DEAL_SLOT3[dayOfYear % DAILY_DEAL_SLOT3.length];
  const dailyDeals: { id: string; label: string; gems: number; oldGems: number; kind: 'standard' | 'premium' | 'country' | 'event' | 'boost24h' | 'cash' | 'shards' }[] = [
    { id: 'deal_standard', label: t(lang, 'standardPackTitle'), gems: 70, oldGems: STANDARD_PACK_GEMS, kind: 'standard' },
    { id: slot2.id, label: lang === 'vi' ? slot2.labelVi : slot2.label, gems: slot2.gems, oldGems: Math.round(slot2.gems / 0.7), kind: slot2.pack },
    { id: slot3.id, label: lang === 'vi' ? slot3.labelVi : slot3.label, gems: slot3.gems, oldGems: slot3.kind === 'boost' ? 150 : slot3.kind === 'shards' ? 40 : 80, kind: slot3.kind === 'boost' ? 'boost24h' : slot3.kind },
  ];

  // Rare (R) heroes need no shards at all (money-only unlock/upgrade), so they
  // are never shard-shop candidates.
  const shardCandidates = HEROES.filter((h) => h.country === state.activeCountry && h.rarity !== 'rare')
    .map((h) => {
      const owned = state.ownedHeroes[h.id];
      const have = state.heroShards[h.id] ?? 0;
      const need = owned ? 999 : UNLOCK_SHARDS[h.rarity];
      return { hero: h, have, gap: need - have };
    })
    .sort((a, b) => a.gap - b.gap)
    .slice(0, 8);
  const weekKey = (() => {
    const d = new Date();
    const day = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - day);
    return localDayKey(d.getTime());
  })();

  const starterOffer = SPECIAL_OFFERS.find((o) => o.kind === 'starter');
  const monthlyOffer = SPECIAL_OFFERS.find((o) => o.kind === 'monthly');
  const starterHoursLeft =
    state.starterOfferExpiresAt > Date.now()
      ? Math.max(0, Math.ceil((state.starterOfferExpiresAt - Date.now()) / 3600000))
      : 0;
  const starterVisible = !state.starterPackBought && state.starterOfferExpiresAt > 0 && starterHoursLeft > 0;

  const packButton = (
    kind: PackKind,
    gems: number,
    credit: number,
    label: string
  ) => {
    const canAfford = credit > 0 || state.gems >= gems;
    return (
      <TactileButton
        variant={canAfford ? 'gold' : 'gray'}
        disabled={!canAfford || packAnim === 'shaking'}
        onClick={() => triggerPull(kind)}
        className="!px-2.5 !py-1 !min-h-[30px] text-[12px] shrink-0"
      >
        {credit > 0 ? (
          <span>{t(lang, 'freePackLabel')} ×{credit}</span>
        ) : (
          <span className="flex items-center gap-1 tabular-nums">
            <PinkGemIcon className="w-3.5 h-3.5" />
            {gems.toLocaleString()}
          </span>
        )}
        <span className="sr-only">{label}</span>
      </TactileButton>
    );
  };

  // Card-pack blocks shared by the packs tab AND the gems tab (Bố
  // 07/12/2026: the packs were added into the gems section too — same
  // data, same buy handlers; the packs tab itself is unchanged).
  const standardPackGrid = (
<div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="card-plum p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-display font-bold text-[14px] text-[#F4ECFF]">{t(lang, 'standardPackTitle')}</h4>
                      <p className="text-[11px] text-[#B8A6D9] leading-snug">{STANDARD_PACK_CARDS} {t(lang, 'cardsLabel')} · {t(lang, 'standardPackDesc')}</p>
                    </div>
                    {packButton('standard', STANDARD_PACK_GEMS, state.freePacks.standard, t(lang, 'standardPackTitle'))}
                  </div>
                  <div className="relative card-gold-glow p-2.5 flex items-center justify-between gap-2">
                    <span className="absolute -top-2 left-2 px-1.5 py-0.5 text-[10px] leading-tight font-display font-bold tag-new">-10%</span>
                    <div className="min-w-0">
                      <h4 className="font-display font-bold text-[14px] text-[#FFD23F]">{t(lang, 'tenPackTitle')}</h4>
                      <p className="text-[11px] text-[#E9D5FF] leading-snug">{STANDARD_PACK_CARDS * 10} {t(lang, 'cardsLabel')} · {t(lang, 'tenPackDesc')}</p>
                    </div>
                    {packButton('standard10', STANDARD_X10_GEMS, 0, t(lang, 'tenPackTitle'))}
                  </div>
                  <div className="card-plum p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-display font-bold text-[14px] text-[#F4ECFF]">{t(lang, 'premiumPackTitle')}</h4>
                      <p className="text-[11px] text-[#B8A6D9] leading-snug">{PREMIUM_PACK_CARDS} {t(lang, 'cardsLabel')} · {t(lang, 'premiumPackDesc')}</p>
                    </div>
                    {packButton('premium', PREMIUM_PACK_GEMS, state.freePacks.premium, t(lang, 'premiumPackTitle'))}
                  </div>
                  <div className="card-plum p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-display font-bold text-[14px] text-[#F4ECFF]">{t(lang, 'countryPackTitle')}</h4>
                      <p className="text-[11px] text-[#B8A6D9] leading-snug">{COUNTRY_PACK_CARDS} {t(lang, 'cardsLabel')} · {t(lang, 'countryPackDesc')}</p>
                    </div>
                    {packButton('country', COUNTRY_PACK_GEMS, state.freePacks.country, t(lang, 'countryPackTitle'))}
                  </div>
                </div>
  );

  const eventPackCard = (
<div className="relative card-gold-glow p-3 pt-5 space-y-2 mt-2">
                <span className="absolute -top-2.5 left-2.5 px-2 py-0.5 text-[11px] leading-tight font-display font-bold tag-new">
                  {t(lang, 'eventPackTag')} · {seasonDaysLeft} {t(lang, 'daysLeftLabel')}
                </span>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {limitedHero && <HeroPixelPortrait hero={limitedHero} size={48} goldGlow />}
                    <div>
                      <h4 className="font-display font-bold text-[15px] text-[#FFD23F]">{t(lang, 'eventPackTitle')}</h4>
                      <p className="text-[12px] text-[#E9D5FF]">
                        {t(lang, 'limitedHeroicLabel')}: {limitedHero ? getHeroLocalized(lang, limitedHero).name : ''} · {EVENT_PACK_CARDS} {t(lang, 'cardsLabel')}
                      </p>
                      <p className="text-[11px] text-[#B8A6D9]">{t(lang, 'eventRatesLabel')}</p>
                    </div>
                  </div>
                  <TactileButton
                    variant={state.eventFreePacks > 0 || state.gems >= EVENT_PACK_GEMS ? 'gold' : 'gray'}
                    disabled={state.eventFreePacks <= 0 && state.gems < EVENT_PACK_GEMS}
                    onClick={triggerEventPull}
                    className="!px-3 !py-1.5 text-[13px]"
                  >
                    {state.eventFreePacks > 0 ? (
                      <span>{t(lang, 'freePackLabel')} ×{state.eventFreePacks}</span>
                    ) : (
                      <span className="flex items-center gap-1 tabular-nums">
                        <PinkGemIcon className="w-3.5 h-3.5" />
                        {EVENT_PACK_GEMS}
                      </span>
                    )}
                  </TactileButton>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px]">
                  <div className="bg-[#12081F] border border-[#09040F] p-2 space-y-1">
                    <div className="font-display font-bold text-[#FF8EC4]">
                      {t(lang, 'eventPityLabel')}: {Math.max(0, PITY_EVENT_HARD - state.eventPity)} {t(lang, 'cardsLabel')}
                    </div>
                    <SegmentedBar percent={Math.min(100, (state.eventPity / PITY_EVENT_HARD) * 100)} segments={5} heightClass="h-1.5" />
                  </div>
                  <div className="bg-[#12081F] border border-[#09040F] p-2">
                    <div className="font-display font-bold text-[#34D399]">
                      {t(lang, 'eventMilestoneLabel')}: {state.eventPacksOpened}{nextMilestone ? ` / ${nextMilestone}` : ' ✓'}
                    </div>
                    <div className="text-[11px] text-[#B8A6D9] flex flex-wrap gap-x-2.5 tabular-nums">
                      <span>20 → 2 Rương</span>
                      <span>50 → +50 Mảnh</span>
                      <span>100 → +100 Mảnh</span>
                    </div>
                  </div>
                </div>
                {limitedHero && (
                  <div className="text-[12px] text-[#E9D5FF] flex items-center gap-2">
                    <span>{getHeroLocalized(lang, limitedHero).name}:</span>
                    <StatChip icon="shard" value={`${state.heroShards[limitedHero.id] ?? 0}/${UNLOCK_SHARDS[limitedHero.rarity]}`} label={t(lang, 'shardsLabel')} color="#1CCAD8" iconClass="w-3.5 h-3.5" textClass="text-[12px]" />
                  </div>
                )}
              </div>
  );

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
                  {nextVip ? `/${nextVip.minGems.toLocaleString()}` : ` · 👑 ${t(lang, 'vipMaxed')}`}
                </span>
              </div>
              <div className="text-[11px] text-[#B8A6D9] truncate max-w-[260px] sm:max-w-[380px]">
                {currentVip ? <RichText text={t(lang, `vip_perk_${currentVip.level}`)} /> : t(lang, 'reachVipOne')}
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

        {/* Main Shop Tabs */}
        <div className="flex flex-wrap gap-1.5">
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
              onClick={() => {
                sfx.click();
                setTab(item.id);
              }}
              className={`px-2.5 py-1 border-2 border-[#09040F] font-display font-bold text-[13px] leading-tight text-center cursor-pointer btn-3d ${
                tab === item.id
                  ? 'bg-gradient-to-b from-[#FFB703] to-[#D97706] text-[#09040F]'
                  : 'bg-[#28173F] text-[#E9D5FF] hover:brightness-115'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'packs' && (
          <div className="space-y-2">
            {packAnim !== 'idle' && (
              <div ref={revealPanelRef} className="card-gold-glow p-2.5 text-center text-white space-y-2">
                {packAnim === 'shaking' ? (
                  <div className="py-4 flex flex-col items-center gap-2">
                    <div className="w-16 h-20 bg-gradient-to-b from-[#FFB703] to-[#C26D00] border-2 border-[#09040F] rounded-[10px] flex items-center justify-center shadow-xl animate-pack-shake">
                      <Sparkles className="w-7 h-7 text-white" />
                    </div>
                    <div className="font-display font-bold text-base text-[#FFD23F] text-stroke-dark">
                      {t(lang, 'summoningRecruits')}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
                      <span className="font-display font-bold text-base text-[#FFD23F] text-stroke-dark">
                        {t(lang, 'recruitmentResults')}
                      </span>
                      <span className="font-display font-bold text-[13px] text-[#1CCAD8] tabular-nums">
                        {t(lang, 'cardWord')} {revealCount}/{revealTotal}
                      </span>
                    </div>

                    <div
                      key={`reveal-stage-${revealCount}`}
                      className={`flex flex-col sm:flex-row items-center gap-3 ${currentCard && currentCard.rarity !== 'rare' ? 'pack-stage-shake' : ''}`}
                    >
                      {currentCard && currentHero && (
                        <div
                          onClick={revealNextCard}
                          title={t(lang, 'tapRevealNext')}
                          className={`relative shrink-0 ${allRevealed ? '' : 'cursor-pointer'}`}
                        >
                          <div key={`flip-${revealCount}`} className={`pack-card-flip ${REVEAL_FRAME[currentCard.rarity].frame}`}>
                            <div className={`${REVEAL_FRAME[currentCard.rarity].inner} relative w-36 sm:w-40 p-2 flex flex-col items-center gap-0.5 overflow-hidden`}>
                              {Array.from({ length: REVEAL_FRAME[currentCard.rarity].particles }).map((_, pi) => {
                                const count = REVEAL_FRAME[currentCard.rarity].particles;
                                const ang = (pi / Math.max(1, count)) * Math.PI * 2;
                                const base = currentCard.rarity === 'heroic' ? 86 : currentCard.rarity === 'legendary' ? 72 : currentCard.rarity === 'epic' ? 56 : 42;
                                const dist = base + (pi % 5) * 10;
                                return (
                                  <span
                                    key={pi}
                                    className="pack-particle"
                                    style={{
                                      color: REVEAL_FRAME[currentCard.rarity].color,
                                      backgroundColor: REVEAL_FRAME[currentCard.rarity].color,
                                      ['--tx' as string]: `${Math.round(Math.cos(ang) * dist)}px`,
                                      ['--ty' as string]: `${Math.round(Math.sin(ang) * dist)}px`,
                                      ['--delay' as string]: `${pi * 18}ms`,
                                    } as React.CSSProperties}
                                  />
                                );
                              })}
                              <HeroPixelPortrait
                                hero={currentHero}
                                size={48}
                                isNew={!currentCard.owned}
                                goldGlow={currentCard.rarity === 'legendary' || currentCard.rarity === 'heroic'}
                              />
                              <div className="font-display font-bold text-[14px] text-[#F4ECFF] text-stroke-sm break-words leading-tight text-center w-full">
                                {getHeroLocalized(lang, currentHero).name}
                              </div>
                              <RoleTag role={currentHero.role} lang={lang} />
                              <span style={{ color: REVEAL_FRAME[currentCard.rarity].color }} className="text-[12px] font-display font-bold leading-tight">
                                {currentCard.rarity === 'heroic' ? '★ ' : ''}{RARITY_LABELS[currentCard.rarity][lang === 'vi' ? 'vi' : 'en']}{currentCard.rarity === 'heroic' ? ' ★' : ''}
                              </span>
                              <StatChip icon="shard" value={`+${currentCard.shardsGained}`} label={currentCard.universal ? t(lang, 'universalShards') : t(lang, 'shardsLabel')} color="#1CCAD8" iconClass="w-4 h-4" textClass="text-[14px] font-display" />
                              <div className="w-full">
                                <SegmentedBar
                                  percent={Math.min(100, Math.round((currentCard.shardsTotal / Math.max(1, currentCard.shardsNeeded)) * 100))}
                                  segments={5}
                                  heightClass="h-1.5"
                                />
                              </div>
                              <div className="text-[11px] text-[#B8A6D9] font-semibold leading-tight text-center">
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <GameIcon name="shard" className="w-3.5 h-3.5" />
                                  {currentCard.owned
                                    ? currentCard.shardsTotal
                                    : `${currentCard.shardsTotal}/${currentCard.shardsNeeded}`}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="flex-1 w-full space-y-2">
                        <p className="text-[12px] text-[#E9D5FF] leading-tight text-center sm:text-left">
                          {allRevealed ? t(lang, 'allRevealed') : t(lang, 'pack_open_hint')}
                        </p>
                        <div className="flex flex-wrap items-start justify-center sm:justify-start gap-1.5">
                          {pulledCards.map((card, i) => {
                            const h = HERO_BY_ID[card.heroId];
                            if (!h) return null;
                            if (i < revealCount) {
                              return (
                                <div
                                  key={`${card.heroId}_${i}`}
                                  style={{ borderColor: REVEAL_FRAME[card.rarity].color }}
                                  className="w-12 p-1 flex flex-col items-center gap-0.5 border-2 bg-[#12081F]"
                                >
                                  <HeroPixelPortrait hero={h} size={26} isNew={!card.owned} goldGlow={card.rarity === 'legendary' || card.rarity === 'heroic'} />
                                  <span className="text-[11px] font-display font-bold text-[#1CCAD8] leading-tight tabular-nums">
                                    +{card.shardsGained}
                                  </span>
                                </div>
                              );
                            }
                            const isNext = i === revealCount;
                            return (
                              <button
                                key={`back_${i}`}
                                onClick={revealNextCard}
                                className={`pack-card-back w-12 h-[54px] flex items-center justify-center font-display font-bold text-lg text-[#FFD23F] text-stroke-dark ${isNext ? 'cursor-pointer ring-2 ring-[#FFD23F] animate-pulse' : 'cursor-pointer opacity-80 hover:opacity-100'}`}
                                aria-label={t(lang, 'unrevealedCard')}
                              >
                                ?
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                          {!allRevealed && (
                            <>
                              <TactileButton variant="gold" onClick={revealNextCard} className="!px-2.5 !py-1 !min-h-[30px] text-[12px]">
                                {t(lang, 'revealNext')}
                              </TactileButton>
                              {revealCount >= 1 && (
                                <TactileButton variant="blue" onClick={revealAllCards} className="!px-2.5 !py-1 !min-h-[30px] text-[12px]">
                                  {t(lang, 'revealAll')}
                                </TactileButton>
                              )}
                            </>
                          )}
                          {allRevealed && (
                            <TactileButton variant="gold" onClick={finishReveal} className="!px-3 !py-1 !min-h-[30px] text-[13px]">
                              {t(lang, 'collectAll')}
                            </TactileButton>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Sub-tabs + Rates sub-panel button */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => { sfx.click(); setPackSubTab('standard'); }}
                  className={`px-2.5 py-1 rounded border border-[#4C3575] text-[12px] font-bold cursor-pointer ${packSubTab === 'standard' ? 'bg-[#34C759] text-[#09040F]' : 'bg-[#1D1132] text-[#E9D5FF]'}`}
                >
                  {vi ? 'Gói thẻ thường' : 'Card Packs'}
                </button>
                <button
                  onClick={() => { sfx.click(); setPackSubTab('event'); }}
                  className={`px-2.5 py-1 rounded border border-[#4C3575] text-[12px] font-bold cursor-pointer ${packSubTab === 'event' ? 'bg-[#FFD23F] text-[#09040F]' : 'bg-[#1D1132] text-[#E9D5FF]'}`}
                >
                  {t(lang, 'eventPackTitle')}
                </button>
                <button
                  onClick={() => { sfx.click(); setPackSubTab('shards'); }}
                  className={`px-2.5 py-1 rounded border border-[#4C3575] text-[12px] font-bold cursor-pointer ${packSubTab === 'shards' ? 'bg-[#1CCAD8] text-[#09040F]' : 'bg-[#1D1132] text-[#E9D5FF]'}`}
                >
                  {t(lang, 'shardShopTitle')}
                </button>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="text-[#1CCAD8] font-bold">
                  {t(lang, 'legendaryGuaranteedIn')} {Math.max(0, PITY_LEGENDARY_HARD - state.pityLegendary)} {t(lang, 'cardsLabel')}
                </span>
                <TactileButton variant="blue" onClick={() => setShowRates(true)} className="!px-2 !py-0.5 !min-h-[26px] text-[11px]">
                  {t(lang, 'ratesBtn')}
                </TactileButton>
              </div>
            </div>

            {packSubTab === 'standard' && (
              <div className="space-y-2">
                <div className="card-plum px-2.5 py-2 flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <div className="font-display font-bold text-[14px] text-[#34D399]">{t(lang, 'freeDailyTitle')}</div>
                    <p className="text-[11px] text-[#B8A6D9]">{FREE_DAILY_CARDS} {t(lang, 'cardsLabel')} · {t(lang, 'freeDailyDesc')}</p>
                  </div>
                  <TactileButton
                    variant={freeDailyAvailable ? 'green' : 'gray'}
                    disabled={!freeDailyAvailable || packAnim === 'shaking'}
                    onClick={() => triggerPull('freeDaily')}
                    className="!px-2.5 !py-1 !min-h-[30px] text-[12px]"
                  >
                    {freeDailyAvailable ? t(lang, 'claimFree') : t(lang, 'claimedToday')}
                  </TactileButton>
                </div>

                {standardPackGrid}
              </div>
            )}

            {packSubTab === 'event' && eventPackCard}

            {packSubTab === 'shards' && (
              <div className="card-plum p-2.5 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-[13px] font-display font-bold text-[#FFD23F]">
                  <span>{t(lang, 'shardShopTitle')}</span>
                  <StatChip icon="shard" value={SHARD_SHOP_PER_BUY} label={t(lang, 'shardsLabel')} color="#1CCAD8" iconClass="w-3.5 h-3.5" textClass="text-[11px]" />
                  <StatChip icon="cdr" value={SHARD_SHOP_WEEKLY_LIMIT} label={t(lang, 'maxPerWeek')} color="#B8A6D9" iconClass="w-3.5 h-3.5" textClass="text-[11px]" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {shardCandidates.map(({ hero, have }) => {
                    const price = SHARD_SHOP_PRICES[hero.rarity];
                    const buys = state.shardShop.weekKey === weekKey ? state.shardShop.buys[hero.id] ?? 0 : 0;
                    const soldOut = buys >= SHARD_SHOP_WEEKLY_LIMIT;
                    return (
                      <div key={hero.id} className="bg-[#12081F] border border-[#09040F] p-1.5 flex items-center justify-between gap-2">
                        <ShardChip heroId={hero.id} count={have} size={24} />
                        <div className="flex-1 min-w-0">
                          <div className="text-[12px] font-bold text-[#E9D5FF] truncate">{getHeroLocalized(lang, hero).name}</div>
                          <div className="text-[11px] text-[#B8A6D9]">{buys}/{SHARD_SHOP_WEEKLY_LIMIT}</div>
                        </div>
                        <TactileButton
                          variant={!soldOut && state.gems >= price ? 'gold' : 'gray'}
                          disabled={soldOut || state.gems < price}
                          onClick={() => onBuyShards(hero.id)}
                          className="!px-2 !py-0.5 !min-h-[28px] text-[11px] shrink-0"
                        >
                          <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="gem" className="w-3.5 h-3.5" />{price}</span>
                        </TactileButton>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'gems' && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {GEM_PACKS.map((pk) => {
                const firstBonus = !state.purchasedProducts.includes(pk.id);
                return (
                  <div key={pk.id} className="relative card-plum p-2 pt-4 flex flex-col justify-between gap-1.5">
                    {firstBonus && (
                      <span className="absolute -top-2 right-1.5 px-1.5 py-0.5 text-[10px] leading-tight font-display font-bold tag-new">
                        2× {t(lang, 'firstBuy')}
                      </span>
                    )}
                    <div>
                      <div className="font-display font-bold text-[15px] text-[#FF8EC4] flex items-center gap-1">
                        <PinkGemIcon className="w-3.5 h-3.5" />
                        {((pk.gems ?? 0) * (firstBonus ? 2 : 1)).toLocaleString()} {t(lang, 'gemsWord')}
                      </div>
                      <div className="text-[12px] text-[#E9D5FF] font-semibold">{pk.title}</div>
                      <div className="text-[11px] text-[#B8A6D9] leading-snug">{pk.desc}</div>
                    </div>
                    <TactileButton variant="blue" onClick={() => setCheckoutProduct(pk)} className="w-full !py-1 !min-h-[28px] text-[13px]">
                      ${pk.priceUsd.toFixed(2)}
                    </TactileButton>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="card-plum p-2 space-y-1">
                <div className="font-display font-bold text-[13px] text-[#FFD23F]">{t(lang, 'cashExchangeTitle')}</div>
                <div className="text-[11px] text-[#B8A6D9]">{t(lang, 'cashExchangeDesc')} · {formatMoney(incomePerSec)}/s</div>
                <div className="flex flex-wrap gap-1.5">
                  {[10, 50, 100].map((g) => (
                    <TactileButton
                      key={g}
                      variant={state.gems >= g ? 'green' : 'gray'}
                      disabled={state.gems < g}
                      onClick={() => onExchangeCash(g)}
                      className="!px-2 !py-1 !min-h-[28px] text-[11px]"
                    >
                      <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="gem" className="w-3.5 h-3.5" />{g} → {formatMoney(Math.round(g * 5 * incomePerSec))}</span>
                    </TactileButton>
                  ))}
                </div>
              </div>

              <div className="card-plum p-2 space-y-1">
                <div className="font-display font-bold text-[13px] text-[#FFD23F]">{t(lang, 'boostsTitle')}</div>
                {state.motivationBoostUntil > Date.now() && (
                  <div className="text-[11px] font-semibold text-[#34D399]">
                    {t(lang, 'boostActiveUntil')} {new Date(state.motivationBoostUntil).toLocaleTimeString()}
                  </div>
                )}
                {state.offlineDoubleArmed && (
                  <div className="text-[11px] font-semibold text-[#34D399]">{t(lang, 'offlineDoubleArmed')}</div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {BOOSTS.map((b) => (
                    <TactileButton
                      key={b.id}
                      variant={state.gems >= b.gems ? 'gold' : 'gray'}
                      disabled={state.gems < b.gems}
                      onClick={() => onBuyBoost(b.id)}
                      className="!px-2 !py-1 !min-h-[28px] text-[11px]"
                    >
                      <span className="inline-flex items-center gap-1 tabular-nums">{lang === 'vi' ? b.labelVi : b.label} <GameIcon name="gem" className="w-3.5 h-3.5" />{b.gems}</span>
                    </TactileButton>
                  ))}
                </div>
              </div>
            </div>

            {/* Card packs ALSO live in the gems section (Bố 07/12/2026) —
                same blocks/handlers as the packs tab, which stays as-is. */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-[13px] text-[#FFD23F]">{t(lang, 'tabPacks')}</span>
                <span className="flex-1 h-[2px] bg-[#3B2161]" />
              </div>
              {standardPackGrid}
              {eventPackCard}
            </div>
          </div>
        )}

        {tab === 'offers' && (
          <div className="space-y-2">
            <div className="flex gap-1.5">
              <button
                onClick={() => { sfx.click(); setOfferSubTab('special'); }}
                className={`px-2.5 py-1 rounded border border-[#4C3575] text-[12px] font-bold cursor-pointer ${offerSubTab === 'special' ? 'bg-[#FFD23F] text-[#09040F]' : 'bg-[#1D1132] text-[#E9D5FF]'}`}
              >
                {vi ? 'Gói đặc biệt' : 'Special Offers'}
              </button>
              <button
                onClick={() => { sfx.click(); setOfferSubTab('missions'); }}
                className={`px-2.5 py-1 rounded border border-[#4C3575] text-[12px] font-bold cursor-pointer ${offerSubTab === 'missions' ? 'bg-[#34C759] text-[#09040F]' : 'bg-[#1D1132] text-[#E9D5FF]'}`}
              >
                {t(lang, 'loginStreakTitle')} ({state.login.streak % 7 + 1}/7)
              </button>
            </div>

            {offerSubTab === 'special' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SPECIAL_OFFERS.map((offer) => {
                  const isStarter = offer.kind === 'starter';
                  const owned = isStarter ? state.starterPackBought : hasMonthly;
                  if (isStarter && !starterVisible && !state.starterPackBought) return null;
                  return (
                    <div key={offer.id} className="relative card-gold-glow p-3 flex flex-col justify-between gap-2">
                      <div>
                        <div className="font-display font-bold text-[15px] text-[#FFD23F]">{offer.title}</div>
                        <p className="text-[12px] text-[#E9D5FF] mt-0.5 leading-snug">
                          {offer.kind === 'starter' ? (
                            <RichText text={t(lang, 'shop_starter_desc')} />
                          ) : offer.kind === 'monthly' ? (
                            <RichText text={t(lang, 'shop_monthly_desc')} />
                          ) : (
                            offer.desc
                          )}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px]">
                          <span className="inline-flex items-center gap-1 text-[#34D399] font-bold tabular-nums">
                            +{vipGemsForProduct(offer).toLocaleString()}<GameIcon name="crown" className="w-3.5 h-3.5" /><GameIcon name="gem" className="w-3.5 h-3.5" />
                          </span>
                          {isStarter && starterVisible && (
                            <span className="inline-flex items-center gap-1 text-[#FB7185] font-bold"><GameIcon name="cdr" className="w-3.5 h-3.5" />{starterHoursLeft}h</span>
                          )}
                          {!isStarter && hasMonthly && (
                            <span className="inline-flex items-center gap-1 text-[#34D399] font-bold"><GameIcon name="cdr" className="w-3.5 h-3.5" />{monthlyDaysLeft} · +60💎/{t(lang, 'dayWord')}</span>
                          )}
                        </div>
                      </div>
                      <TactileButton
                        variant={owned && isStarter ? 'gray' : 'green'}
                        disabled={owned && isStarter}
                        onClick={() => setCheckoutProduct(offer)}
                        className="w-full !py-1 text-[13px]"
                      >
                        {owned && isStarter ? t(lang, 'ownedLabel') : `$${offer.priceUsd.toFixed(2)}`}
                      </TactileButton>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="card-plum p-2.5 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {LOGIN_REWARDS.map((g, i) => (
                    <span
                      key={i}
                      className={`px-2 py-0.5 border border-[#09040F] font-display font-bold text-[12px] ${i === state.login.streak % 7 ? 'bg-[#FFD23F] text-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF]'}`}
                    >
                      <span className="inline-flex items-center gap-1 tabular-nums">{t(lang, 'dayWord')} {i + 1}: <GameIcon name="gem" className="w-3.5 h-3.5" />{g}</span>
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {DAILY_GEM_MISSIONS.map((m) => {
                    const prog = state.dailyMissions.counts[m.counter] ?? 0;
                    const done = state.dailyMissions.claimed.includes(m.id);
                    return (
                      <div key={m.id} className="bg-[#12081F] border border-[#09040F] px-2 py-1 flex items-center justify-between text-[12px]">
                        <span className="text-[#E9D5FF]">{lang === 'vi' ? m.labelVi : m.label}</span>
                        <span className={done ? 'text-[#34D399] font-bold' : 'text-[#B8A6D9] font-semibold'}>
                          <span className="inline-flex items-center gap-1 tabular-nums">{done ? '✓' : `${Math.min(prog, m.target)}/${m.target}`}<GameIcon name="gem" className="w-3.5 h-3.5" />{m.gems}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'deals' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {dailyDeals.map((d) => {
              const bought = state.dailyDealsPurchased.includes(d.id);
              return (
                <div key={d.id} className="relative card-plum p-2.5 pt-4 flex flex-col justify-between gap-2">
                  <span className="absolute -top-2 right-1.5 px-1.5 py-0.5 text-[10px] leading-tight font-display font-bold tag-new">
                    −{Math.round((1 - d.gems / d.oldGems) * 100)}%
                  </span>
                  <div>
                    <div className="font-display font-bold text-[14px] text-[#FFD23F] flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5 text-[#FB7185] shrink-0" />
                      {d.label}
                    </div>
                    <p className="text-[11px] text-[#B8A6D9] mt-0.5 leading-snug">{t(lang, 'dailyDealDesc')}</p>
                  </div>
                  <TactileButton
                    variant={bought ? 'gray' : state.gems >= d.gems ? 'gold' : 'gray'}
                    disabled={bought || state.gems < d.gems}
                    onClick={() => onBuyDailyDeal(d.id, d.gems, d.kind)}
                    className="w-full !py-1 !min-h-[30px] text-[12px]"
                  >
                    {bought ? (
                      t(lang, 'soldOutToday')
                    ) : (
                      <span className="flex items-center justify-center gap-1">
                        <span className="line-through opacity-60">{d.oldGems}</span>
                        <PinkGemIcon className="w-3 h-3" />
                        {d.gems}
                      </span>
                    )}
                  </TactileButton>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'pass' && (
          <div className="space-y-2">
            {!state.battlePass.premiumUnlocked ? (
              <div className="card-gold-glow p-2.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="font-display font-bold text-[14px] text-[#FFD23F]">
                    {t(lang, 'battlePassTitle')} ({state.battlePass.points} {t(lang, 'pointsWord')})
                  </div>
                  <div className="text-[11px] text-[#E9D5FF]">{t(lang, 'battlePassDesc')}</div>
                </div>
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  {BATTLE_PASS_OFFERS.map((bp) => (
                    <TactileButton
                      key={bp.id}
                      variant={bp.kind === 'pass_premium_plus' ? 'gold' : 'green'}
                      onClick={() => setCheckoutProduct(bp)}
                      className="!px-2.5 !py-1 !min-h-[28px] text-[12px]"
                    >
                      {bp.title} (${bp.priceUsd.toFixed(2)})
                    </TactileButton>
                  ))}
                </div>
              </div>
            ) : (
              <div className="card-gold-glow px-2.5 py-1.5 font-display font-bold text-[14px] text-[#34D399]">
                ★ {t(lang, 'battlePassActive')} · {state.battlePass.points} {t(lang, 'pointsWord')}
              </div>
            )}

            <div className="flex gap-1.5">
              <button
                onClick={() => { sfx.click(); setPassSubTab('rewards'); }}
                className={`px-2.5 py-1 rounded border border-[#4C3575] text-[12px] font-bold cursor-pointer ${passSubTab === 'rewards' ? 'bg-[#FFD23F] text-[#09040F]' : 'bg-[#1D1132] text-[#E9D5FF]'}`}
              >
                {vi ? 'Phần thưởng 50 cấp' : '50 Reward Tiers'}
              </button>
              <button
                onClick={() => { sfx.click(); setPassSubTab('missions'); }}
                className={`px-2.5 py-1 rounded border border-[#4C3575] text-[12px] font-bold cursor-pointer ${passSubTab === 'missions' ? 'bg-[#34C759] text-[#09040F]' : 'bg-[#1D1132] text-[#E9D5FF]'}`}
              >
                {t(lang, 'bpDailyMissions')}
              </button>
            </div>

            {passSubTab === 'missions' ? (
              <div className="card-plum p-2.5 space-y-1.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {BATTLE_PASS_DAILY_MISSIONS.map((m) => {
                    const prog = state.battlePass.missionsCompleted[m.counter] ?? 0;
                    const done = state.battlePass.missionsClaimed.includes(m.id);
                    return (
                      <div key={m.id} className="bg-[#12081F] border border-[#09040F] p-2 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[12px] font-bold text-[#F4ECFF]">{lang === 'vi' ? m.labelVi : m.label}</div>
                          <div className="text-[11px] text-[#34D399]">
                            {Math.min(prog, m.target)}/{m.target} · +{m.points} {t(lang, 'pointsWord')}
                          </div>
                        </div>
                        <span className={`font-display font-bold text-[11px] ${done ? 'text-[#34D399]' : 'text-[#B8A6D9]'}`}>
                          {done ? `✓ ${t(lang, 'doneWord')}` : t(lang, 'inProgress')}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="text-[11px] text-[#B8A6D9]">
                  {t(lang, 'bpWeeklyNote')}: +{BATTLE_PASS_WEEKLY_POINTS} {t(lang, 'pointsWord')}
                </div>
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto parchment-scroll space-y-1 pr-1">
                {BATTLE_PASS_TIERS.map((tier) => {
                  const unlocked = state.battlePass.points >= tier.pointsNeeded;
                  const freeClaimed = state.battlePass.claimedFreeLevels.includes(tier.level);
                  const premClaimed = state.battlePass.claimedPremiumLevels.includes(tier.level);
                  return (
                    <div
                      key={tier.level}
                      className={`px-2 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[12px] ${unlocked ? 'card-plum' : 'bg-[#12081F] border border-[#09040F] opacity-70'}`}
                    >
                      <span className="font-display font-bold text-[#FFD23F] w-12 shrink-0">Lv.{tier.level}</span>
                      <div className="flex-1 min-w-[140px] flex items-center justify-between gap-1.5">
                        <span className="truncate">{t(lang, 'freeLabel')}: {tier.freeLabel}</span>
                        <TactileButton
                          variant={unlocked && !freeClaimed ? 'green' : 'gray'}
                          disabled={!unlocked || freeClaimed}
                          onClick={() => onClaimBattlePassTier(tier.level, 'free')}
                          className="!px-2 !py-0.5 !min-h-[24px] text-[11px] shrink-0"
                        >
                          {freeClaimed ? t(lang, 'claimedWord') : t(lang, 'claim')}
                        </TactileButton>
                      </div>
                      <div className="flex-1 min-w-[140px] flex items-center justify-between gap-1.5 border-l border-[#3B2161] pl-2">
                        <span className="text-[#FF8EC4] truncate">{t(lang, 'premLabel')}: {tier.premiumLabel}</span>
                        <TactileButton
                          variant={unlocked && state.battlePass.premiumUnlocked && !premClaimed ? 'gold' : 'gray'}
                          disabled={!unlocked || !state.battlePass.premiumUnlocked || premClaimed}
                          onClick={() => onClaimBattlePassTier(tier.level, 'premium')}
                          className="!px-2 !py-0.5 !min-h-[24px] text-[11px] shrink-0"
                        >
                          {premClaimed ? t(lang, 'claimedWord') : t(lang, 'claim')}
                        </TactileButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="text-[11px] text-[#B8A6D9] text-center">{t(lang, 'shopFooterNote')}</div>
      </div>

      {/* Sub-panel: VIP Frames & Perks */}
      {showVipModal && (
        <WoodModal title={`${t(lang, 'vipFrameTitle')} — VIP ${state.vipLevel}/10`} onClose={() => setShowVipModal(false)} maxWidth="max-w-2xl" lang={lang}>
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-[12px] text-[#B8A6D9]">{t(lang, 'vipFrameHint')}</p>
              {nextVip && (
                <div className="w-44 space-y-0.5">
                  <div className="text-[11px] text-[#B8A6D9] font-semibold flex justify-between tabular-nums">
                    <span>{t(lang, 'nextVipLabel')} {nextVip.level}</span>
                    <span>{state.purchasedGemsTotal.toLocaleString()}/{nextVip.minGems.toLocaleString()}</span>
                  </div>
                  <SegmentedBar percent={Math.min(100, (state.purchasedGemsTotal / nextVip.minGems) * 100)} segments={5} heightClass="h-1.5" />
                </div>
              )}
            </div>
            {/* Avatar-panel quick links (Bố 07/12/2026): the sections that
                used to sit as stage-edge cells now live here — one compact
                row each, jumping to the exact same shop tab/sub-tab the
                edge cells opened. */}
            <div className="card-plum p-2 space-y-1">
              <div className="font-display font-bold text-[12px] text-[#FFD23F] px-0.5">
                {vi ? 'Lối tắt cửa hàng' : 'Shop Shortcuts'}
              </div>
              {freeDailyAvailable && (
                <button
                  onClick={() => { sfx.click(); setShowVipModal(false); setTab('packs'); setPackSubTab('standard'); }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 bg-[#14532D]/60 border border-[#09040F] cursor-pointer hover:brightness-125 text-left"
                >
                  <GameIcon name="ticket" className="w-4 h-4 shrink-0" />
                  <span className="flex-1 min-w-0 truncate text-[12px] font-bold text-[#BBF7D0]">{t(lang, 'freeDailyTitle')}</span>
                  <span className="text-[12px] font-display font-extrabold text-[#34D399] shrink-0">{t(lang, 'claimFree')}</span>
                </button>
              )}
              {dailyDeals.map((d) => {
                const bought = state.dailyDealsPurchased.includes(d.id);
                return (
                  <button
                    key={d.id}
                    disabled={bought}
                    onClick={() => { sfx.click(); setShowVipModal(false); setTab('deals'); }}
                    className="w-full flex items-center gap-2 px-2 py-1.5 bg-[#12081F] border border-[#09040F] cursor-pointer hover:brightness-125 text-left disabled:opacity-45 disabled:cursor-default"
                  >
                    <GameIcon name="ticket" className="w-4 h-4 shrink-0" />
                    <span className="flex-1 min-w-0 truncate text-[12px] font-bold text-[#E9D5FF]">{d.label}</span>
                    <span className="inline-flex items-center gap-1 text-[12px] font-display font-extrabold text-[#FF8EC4] tabular-nums shrink-0">
                      {bought ? '✓' : (<><GameIcon name="gem" className="w-3.5 h-3.5" />{d.gems.toLocaleString()}</>)}
                    </span>
                  </button>
                );
              })}
              {starterVisible && starterOffer && (
                <button
                  onClick={() => { sfx.click(); setShowVipModal(false); setTab('offers'); setOfferSubTab('special'); }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 bg-[#3A2A05]/70 border border-[#09040F] cursor-pointer hover:brightness-125 text-left"
                >
                  <GameIcon name="star" className="w-4 h-4 shrink-0" />
                  <span className="flex-1 min-w-0 truncate text-[12px] font-bold text-[#FEF08A]">{starterOffer.title}</span>
                  <span className="text-[12px] font-display font-extrabold text-[#FFD23F] shrink-0">${starterOffer.priceUsd.toFixed(2)}</span>
                </button>
              )}
              {monthlyOffer && (
                <button
                  onClick={() => { sfx.click(); setShowVipModal(false); setTab('offers'); setOfferSubTab('special'); }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 bg-[#12081F] border border-[#09040F] cursor-pointer hover:brightness-125 text-left"
                >
                  <GameIcon name="crown" className="w-4 h-4 shrink-0" />
                  <span className="flex-1 min-w-0 truncate text-[12px] font-bold text-[#E9D5FF]">{monthlyOffer.title}</span>
                  <span className="text-[12px] font-display font-extrabold text-[#C084FC] shrink-0">{hasMonthly ? 'ON' : `$${monthlyOffer.priceUsd.toFixed(2)}`}</span>
                </button>
              )}
              <button
                onClick={() => { sfx.click(); setShowVipModal(false); setTab('packs'); setPackSubTab('shards'); }}
                className="w-full flex items-center gap-2 px-2 py-1.5 bg-[#12081F] border border-[#09040F] cursor-pointer hover:brightness-125 text-left"
              >
                <GameIcon name="shard" className="w-4 h-4 shrink-0" />
                <span className="flex-1 min-w-0 truncate text-[12px] font-bold text-[#E9D5FF]">{t(lang, 'shardShopTitle')}</span>
                <span className="text-[12px] font-display font-extrabold text-[#1CCAD8] shrink-0">›</span>
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {VIP_PERKS.map((p) => {
                const unlocked = state.vipLevel >= p.level;
                const equipped = state.vipFrameId === p.level;
                return (
                  <button
                    key={p.level}
                    disabled={!unlocked}
                    onClick={() => {
                      if (!unlocked) return;
                      sfx.click();
                      onSelectVipFrame(p.level);
                    }}
                    className={`p-1.5 border-2 border-[#09040F] rounded-[8px] flex flex-col items-center gap-0.5 btn-3d ${equipped ? 'bg-[#FFD23F] text-[#241533]' : unlocked ? 'bg-[#2A1B4A] text-[#F4ECFF] cursor-pointer' : 'bg-[#170D28] text-[#6B5B8F] opacity-70'}`}
                  >
                    <span className={unlocked ? '' : 'grayscale opacity-60'}>
                      <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={p.level} size={36} />
                    </span>
                    <span className="text-[11px] font-display font-bold leading-tight text-center">VIP {p.level}</span>
                    <span className="text-[10px] tabular-nums leading-none">
                      {equipped ? `✓` : p.minGems.toLocaleString()}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px]">
              {VIP_PERKS.map((p) => (
                <div
                  key={p.level}
                  className={`flex items-center gap-1.5 px-2 py-1 bg-[#12081F] border border-[#09040F] ${state.vipLevel >= p.level ? 'text-[#F4ECFF]' : 'text-[#8B7BB8]'}`}
                >
                  <span className="font-display font-bold text-[#FFD23F] shrink-0">VIP {p.level}:</span>
                  <span className="truncate flex-1"><RichText text={t(lang, `vip_perk_${p.level}`)} /></span>
                </div>
              ))}
            </div>
          </div>
        </WoodModal>
      )}

      {/* Sub-panel: Gacha Drop Rates & Pity */}
      {showRates && (
        <WoodModal title={t(lang, 'gachaOddsHeader')} onClose={() => setShowRates(false)} maxWidth="max-w-md" lang={lang}>
          <div className="space-y-1.5 text-[12px] text-[#E9D5FF] leading-snug">
            <div className="card-plum p-2">{t(lang, 'ratesStandard')}</div>
            <div className="card-plum p-2">{t(lang, 'ratesPremium')}</div>
            <div className="card-plum p-2">{t(lang, 'ratesCountry')}</div>
            <div className="card-plum p-2">{t(lang, 'ratesEvent')}</div>
            <div className="card-plum p-2">{t(lang, 'ratesFreeDaily')}</div>
            <div className="text-[#FFD23F] font-bold pt-1">
              {t(lang, 'pityLegendaryLabel')}: {state.pityLegendary}/{PITY_LEGENDARY_HARD} · {t(lang, 'eventPityLabel')}: {state.eventPity}/{PITY_EVENT_HARD}
            </div>
          </div>
        </WoodModal>
      )}

      {/* Simulated in-app billing sheet */}
      {checkoutProduct && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#07030D]/85 p-3"
          onClick={() => setCheckoutProduct(null)}
        >
          <div
            className="w-full max-w-sm max-h-[94dvh] overflow-y-auto parchment-scroll panel-angular p-3.5 space-y-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-[#34D399] font-display font-bold text-[16px]">
              <ShieldCheck className="w-4 h-4" />
              <span>{t(lang, 'inAppCheckoutTitle')}</span>
            </div>
            <div className="card-gold-glow p-2.5 space-y-1">
              <div className="font-display font-bold text-[15px] text-[#FFD23F]">{checkoutProduct.title}</div>
              <div className="text-[12px] text-[#E9D5FF]">{checkoutProduct.desc}</div>
              <div className="text-[12px] font-bold text-[#34D399]">
                <span className="inline-flex items-center gap-1 tabular-nums">+{vipGemsForProduct(checkoutProduct).toLocaleString()}<GameIcon name="gem" className="w-3.5 h-3.5" /><GameIcon name="crown" className="w-3.5 h-3.5" />VIP {state.vipLevel}</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 font-display font-bold text-[15px]">
              <span className="text-[#B8A6D9]">{t(lang, 'totalLabel')}:</span>
              <span className="text-[#FFD23F]">${checkoutProduct.priceUsd.toFixed(2)} USD</span>
            </div>
            <div className="flex gap-2">
              <TactileButton variant="gray" onClick={() => setCheckoutProduct(null)} className="flex-1 text-[13px]">
                {t(lang, 'cancelPlacement')}
              </TactileButton>
              <TactileButton
                variant="green"
                onClick={() => {
                  sfx.victory();
                  onCompleteBillingPurchase(checkoutProduct);
                  setCheckoutProduct(null);
                }}
                className="flex-1 text-[14px]"
              >
                {t(lang, 'oneTapBuy')}
              </TactileButton>
            </div>
          </div>
        </div>
      )}
    </WoodModal>
  );
};
