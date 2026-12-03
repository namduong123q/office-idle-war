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
}

type ShopTab = 'packs' | 'gems' | 'offers' | 'deals' | 'pass';

// Pack reveal: cards flip one by one, rarity escalating (rarest last).
const RARITY_RANK: Record<Rarity, number> = { rare: 0, epic: 1, legendary: 2, heroic: 3 };
const REVEAL_FRAME: Record<Rarity, { frame: string; inner: string; color: string; particles: number }> = {
  rare: { frame: 'rarity-frame-rare p-[7px]', inner: 'rarity-frame-rare-inner overflow-hidden', color: '#38BDF8', particles: 5 },
  epic: { frame: 'rarity-frame-epic p-[5px]', inner: 'bg-[#1D0F2E] rounded-[7px] overflow-hidden', color: '#F97316', particles: 9 },
  legendary: { frame: 'rarity-frame-legendary p-[5px]', inner: 'bg-[#241326] rounded-[7px] overflow-hidden', color: '#FFD23F', particles: 15 },
  heroic: { frame: 'rarity-frame-heroic p-[6px]', inner: 'bg-[#2A0A12] rounded-[7px] overflow-hidden', color: '#EF4444', particles: 24 },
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
}) => {
  const [tab, setTab] = useState<ShopTab>('packs');
  const [packAnim, setPackAnim] = useState<'idle' | 'shaking' | 'revealed'>('idle');
  const [pulledCards, setPulledCards] = useState<PackCardResult[]>([]);
  const [revealCount, setRevealCount] = useState(0);
  const [checkoutProduct, setCheckoutProduct] = useState<BillingProduct | null>(null);
  const [showRates, setShowRates] = useState(false);
  const revealPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (packAnim === 'revealed') {
      revealPanelRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }, [packAnim]);

  const lang = state.language;
  const hasMonthly = state.monthlyCardExpiresAt > Date.now();
  const monthlyDaysLeft = hasMonthly ? Math.ceil((state.monthlyCardExpiresAt - Date.now()) / (24 * 3600 * 1000)) : 0;
  const nextVip = VIP_PERKS.find((v) => v.level === state.vipLevel + 1);
  const currentVip = VIP_PERKS.find((v) => v.level === state.vipLevel);
  const skipAnim = state.vipLevel >= 3; // VIP3 perk: skip pack animation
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

  // Daily deals: slot 1 fixed, slots 2–3 rotate by day of year.
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / (24 * 3600 * 1000));
  const slot2 = DAILY_DEAL_SLOT2[dayOfYear % DAILY_DEAL_SLOT2.length];
  const slot3 = DAILY_DEAL_SLOT3[dayOfYear % DAILY_DEAL_SLOT3.length];
  const dailyDeals: { id: string; label: string; gems: number; oldGems: number; kind: 'standard' | 'premium' | 'country' | 'event' | 'boost24h' | 'cash' | 'shards' }[] = [
    { id: 'deal_standard', label: t(lang, 'standardPackTitle'), gems: 70, oldGems: STANDARD_PACK_GEMS, kind: 'standard' },
    { id: slot2.id, label: lang === 'vi' ? slot2.labelVi : slot2.label, gems: slot2.gems, oldGems: Math.round(slot2.gems / 0.7), kind: slot2.pack },
    { id: slot3.id, label: lang === 'vi' ? slot3.labelVi : slot3.label, gems: slot3.gems, oldGems: slot3.kind === 'boost' ? 150 : slot3.kind === 'shards' ? 40 : 80, kind: slot3.kind === 'boost' ? 'boost24h' : slot3.kind },
  ];

  // Shard shop candidates: active-country heroes closest to unlock/upgrade.
  const shardCandidates = HEROES.filter((h) => h.country === state.activeCountry)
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
      >
        {credit > 0 ? (
          <span>{t(lang, 'freePackLabel')} ×{credit}</span>
        ) : (
          <span className="flex items-center gap-1.5">
            <PinkGemIcon className="w-4 h-4" />
            {gems.toLocaleString()}
          </span>
        )}
        <span className="sr-only">{label}</span>
      </TactileButton>
    );
  };

  return (
    <WoodModal title={t(lang, 'shopTitle')} onClose={onClose} maxWidth="max-w-3xl" lang={lang}>
      <div className="space-y-4">
        {/* VIP banner + frame gallery */}
        <div className="card-plum p-3 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={state.vipFrameId} size={64} />
              <div className="min-w-0">
                <div className="font-display font-extrabold text-[28px] text-[#FFD23F] leading-tight">
                  {t(lang, 'vipLevelLabel')} {state.vipLevel}/10
                </div>
                <div className="text-[19px] text-[#E9D5FF] font-bold tabular-nums">
                  <span className="inline-flex items-center gap-1.5"><GameIcon name="gem" className="w-6 h-6" />{state.purchasedGemsTotal.toLocaleString()}</span>
                </div>
                <div className="text-[19px] text-[#E9D5FF]">
                  {currentVip ? (
                    <>
                      {t(lang, 'activePerk')}: <RichText text={t(lang, `vip_perk_${currentVip.level}`)} />
                    </>
                  ) : (
                    t(lang, 'reachVipOne')
                  )}
                </div>
              </div>
            </div>
            {nextVip ? (
              <div className="w-full sm:w-56 space-y-0.5 shrink-0">
                <div className="text-[18px] text-[#B8A6D9] font-bold flex flex-wrap justify-between gap-1 leading-tight tabular-nums">
                  <span>{t(lang, 'nextVipLabel')} {nextVip.level}</span>
                  <span className="inline-flex items-center gap-1"><GameIcon name="gem" className="w-5 h-5" />{state.purchasedGemsTotal.toLocaleString()}/{nextVip.minGems.toLocaleString()}</span>
                </div>
                <SegmentedBar percent={Math.min(100, (state.purchasedGemsTotal / nextVip.minGems) * 100)} segments={5} />
              </div>
            ) : (
              <div className="font-display font-extrabold text-[24px] text-[#FFD23F] shrink-0">👑 {t(lang, 'vipMaxed')}</div>
            )}
          </div>

          <div>
            <div className="font-display font-extrabold text-[24px] text-[#FFD23F] flex items-center gap-1.5">
              <Crown className="w-5 h-5 shrink-0" /> {t(lang, 'vipFrameTitle')}
            </div>
            <p className="text-[18px] text-[#B8A6D9] font-semibold">{t(lang, 'vipFrameHint')}</p>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mt-2">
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
                    className={`p-2 border-2 border-[#09040F] rounded-[10px] flex flex-col items-center gap-1 btn-3d ${equipped ? 'bg-[#FFD23F] text-[#241533]' : unlocked ? 'bg-[#2A1B4A] text-[#F4ECFF] cursor-pointer hover:brightness-125' : 'bg-[#170D28] text-[#6B5B8F] opacity-70'}`}
                    title={unlocked ? t(lang, `vipFrame${p.level}`) : `${p.minGems.toLocaleString()} 💎`}
                  >
                    <span className={unlocked ? '' : 'grayscale opacity-60'}>
                      <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={p.level} size={56} />
                    </span>
                    <span className="text-[18px] font-display font-extrabold leading-tight text-center">
                      VIP {p.level} · {t(lang, `vipFrame${p.level}`)}
                    </span>
                    <span className="text-[14px] font-bold tabular-nums leading-none">
                      {equipped ? `✓ ${t(lang, 'vipFrameEquipped')}` : unlocked ? `${p.minGems.toLocaleString()}` : `${p.minGems.toLocaleString()}`}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-2 space-y-0.5">
              {VIP_PERKS.map((p) => (
                <div
                  key={p.level}
                  className={`flex flex-wrap gap-x-2 text-[18px] font-semibold leading-tight ${state.vipLevel >= p.level ? 'text-[#F4ECFF]' : 'text-[#8B7BB8]'}`}
                >
                  <span className="font-display font-extrabold text-[#FFD23F] shrink-0">VIP {p.level}</span>
                  <RichText text={t(lang, `vip_perk_${p.level}`)} />
                  <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="gem" className="w-4 h-4" />{p.minGems.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Tabs */}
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
              className={`px-3 py-2 border-[2.5px] border-[#09040F] font-display font-extrabold text-[24px] leading-tight text-center break-words cursor-pointer btn-3d ${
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
          <div className="space-y-4">
            {packAnim !== 'idle' && (
              <div ref={revealPanelRef} className="card-gold-glow p-3 text-center text-white space-y-2">
                {packAnim === 'shaking' ? (
                  <div className="py-8 flex flex-col items-center gap-3">
                    <div className="w-24 h-32 bg-gradient-to-b from-[#FFB703] to-[#C26D00] border-[3px] border-[#09040F] rounded-[12px] flex items-center justify-center shadow-2xl animate-pack-shake">
                      <Sparkles className="w-10 h-10 text-white" />
                    </div>
                    <div className="font-display font-extrabold text-2xl text-[#FFD23F] text-stroke-dark">
                      {t(lang, 'summoningRecruits')}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                      <span className="font-display font-extrabold text-2xl text-[#FFD23F] text-stroke-dark">
                        {t(lang, 'recruitmentResults')}
                      </span>
                      <span className="font-display font-extrabold text-[22px] text-[#1CCAD8] tabular-nums">
                        {t(lang, 'cardWord')} {revealCount}/{revealTotal}
                      </span>
                    </div>

                    <div
                      key={`reveal-stage-${revealCount}`}
                      className={`flex flex-col sm:flex-row items-center gap-4 ${currentCard && currentCard.rarity !== 'rare' ? 'pack-stage-shake' : ''}`}
                    >
                      {currentCard && currentHero && (
                        <div
                          onClick={revealNextCard}
                          title={t(lang, 'tapRevealNext')}
                          className={`relative shrink-0 ${allRevealed ? '' : 'cursor-pointer'}`}
                        >
                          <div key={`flip-${revealCount}`} className={`pack-card-flip ${REVEAL_FRAME[currentCard.rarity].frame}`}>
                            <div className={`${REVEAL_FRAME[currentCard.rarity].inner} relative w-48 sm:w-52 p-2 flex flex-col items-center gap-1 overflow-hidden`}>
                              {Array.from({ length: REVEAL_FRAME[currentCard.rarity].particles }).map((_, pi) => {
                                const count = REVEAL_FRAME[currentCard.rarity].particles;
                                const ang = (pi / Math.max(1, count)) * Math.PI * 2;
                                const base = currentCard.rarity === 'heroic' ? 118 : currentCard.rarity === 'legendary' ? 92 : currentCard.rarity === 'epic' ? 72 : 52;
                                const dist = base + (pi % 5) * 14;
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
                                size={64}
                                isNew={!currentCard.owned}
                                goldGlow={currentCard.rarity === 'legendary' || currentCard.rarity === 'heroic'}
                              />
                              <div className="font-display font-extrabold text-[24px] text-[#F4ECFF] text-stroke-sm break-words leading-tight text-center w-full">
                                {getHeroLocalized(lang, currentHero).name}
                              </div>
                              <RoleTag role={currentHero.role} lang={lang} />
                              <span style={{ color: REVEAL_FRAME[currentCard.rarity].color }} className="text-[20px] font-display font-extrabold uppercase leading-tight">
                                {currentCard.rarity === 'heroic' ? '★ ' : ''}{RARITY_LABELS[currentCard.rarity][lang === 'vi' ? 'vi' : 'en']}{currentCard.rarity === 'heroic' ? ' ★' : ''}
                              </span>
                              <div className="leading-tight">
                                <StatChip icon="shard" value={`+${currentCard.shardsGained}`} label={currentCard.universal ? t(lang, 'universalShards') : t(lang, 'shardsLabel')} color="#1CCAD8" iconClass="w-7 h-7" textClass="text-[28px] font-display" />
                              </div>
                              <div className="w-full">
                                <SegmentedBar
                                  percent={Math.min(100, Math.round((currentCard.shardsTotal / Math.max(1, currentCard.shardsNeeded)) * 100))}
                                  segments={5}
                                  heightClass="h-1.5"
                                />
                              </div>
                              <div className="text-[18px] text-[#B8A6D9] font-bold leading-tight text-center">
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <GameIcon name="shard" className="w-5 h-5" />
                                  {currentCard.owned
                                    ? currentCard.shardsTotal
                                    : `${currentCard.shardsTotal}/${currentCard.shardsNeeded}`}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="flex-1 w-full space-y-3">
                        <p className="text-[19px] text-[#E9D5FF] font-semibold leading-tight text-center sm:text-left">
                          {allRevealed ? t(lang, 'allRevealed') : t(lang, 'pack_open_hint')}
                        </p>
                        <div className="flex flex-wrap items-start justify-center sm:justify-start gap-2">
                          {pulledCards.map((card, i) => {
                            const h = HERO_BY_ID[card.heroId];
                            if (!h) return null;
                            if (i < revealCount) {
                              return (
                                <div
                                  key={`${card.heroId}_${i}`}
                                  style={{ borderColor: REVEAL_FRAME[card.rarity].color }}
                                  className="w-16 p-1 flex flex-col items-center gap-0.5 border-[3px] bg-[#12081F]"
                                >
                                  <HeroPixelPortrait hero={h} size={32} isNew={!card.owned} goldGlow={card.rarity === 'legendary' || card.rarity === 'heroic'} />
                                  <span className="text-[20px] font-display font-extrabold text-[#1CCAD8] leading-tight tabular-nums">
                                    <span className="inline-flex items-center gap-0.5">+{card.shardsGained}<GameIcon name="shard" className="w-5 h-5" /></span>
                                  </span>
                                </div>
                              );
                            }
                            const isNext = i === revealCount;
                            return (
                              <button
                                key={`back_${i}`}
                                onClick={revealNextCard}
                                className={`pack-card-back w-16 h-[72px] flex items-center justify-center font-display font-extrabold text-3xl text-[#FFD23F] text-stroke-dark ${isNext ? 'cursor-pointer ring-2 ring-[#FFD23F] animate-pulse' : 'cursor-pointer opacity-80 hover:opacity-100'}`}
                                aria-label={t(lang, 'unrevealedCard')}
                              >
                                ?
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                          {!allRevealed && (
                            <>
                              <TactileButton variant="gold" onClick={revealNextCard} className="text-[21px]">
                                {t(lang, 'revealNext')}
                              </TactileButton>
                              {revealCount >= 1 && (
                                <TactileButton variant="blue" onClick={revealAllCards} className="text-[21px]">
                                  {t(lang, 'revealAll')}
                                </TactileButton>
                              )}
                            </>
                          )}
                          {allRevealed && (
                            <TactileButton variant="gold" onClick={finishReveal} className="text-[21px]">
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

            {/* Pity + Rates */}
            <div className="card-plum p-3 space-y-2 text-[21px] text-[#E9D5FF]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold">{t(lang, 'gachaOddsHeader')}</span>
                <span className="font-display font-extrabold text-[#1CCAD8]">
                  {t(lang, 'legendaryGuaranteedIn')} {Math.max(0, PITY_LEGENDARY_HARD - state.pityLegendary)} {t(lang, 'cardsLabel')}
                </span>
                <TactileButton variant="blue" onClick={() => setShowRates((v) => !v)} className="!px-3 !py-1 text-[18px]">
                  {t(lang, 'ratesBtn')}
                </TactileButton>
              </div>
              {showRates && (
                <div className="bg-[#12081F] border border-[#09040F] p-3 space-y-1 text-[18px]">
                  <div>{t(lang, 'ratesStandard')}</div>
                  <div>{t(lang, 'ratesPremium')}</div>
                  <div>{t(lang, 'ratesCountry')}</div>
                  <div>{t(lang, 'ratesEvent')}</div>
                  <div>{t(lang, 'ratesFreeDaily')}</div>
                  <div className="text-[#FFD23F] font-bold">
                    {t(lang, 'pityLegendaryLabel')}: {state.pityLegendary}/{PITY_LEGENDARY_HARD} · {t(lang, 'eventPityLabel')}: {state.eventPity}/{PITY_EVENT_HARD}
                  </div>
                </div>
              )}
            </div>

            {/* Free Daily Pack */}
            <div className="card-plum p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-display font-extrabold text-lg text-[#34D399] text-stroke-sm">{t(lang, 'freeDailyTitle')}</h4>
                <p className="text-[21px] text-[#B8A6D9]">{FREE_DAILY_CARDS} {t(lang, 'cardsLabel')} · {t(lang, 'freeDailyDesc')}</p>
              </div>
              <TactileButton
                variant={freeDailyAvailable ? 'green' : 'gray'}
                disabled={!freeDailyAvailable || packAnim === 'shaking'}
                onClick={() => triggerPull('freeDaily')}
              >
                {freeDailyAvailable ? t(lang, 'claimFree') : t(lang, 'claimedToday')}
              </TactileButton>
            </div>

            {/* Seasonal Event Pack */}
            <div className="relative card-gold-glow p-4 pt-7 space-y-3 mt-5">
              <span className="absolute -top-3 left-3 px-2 py-1 text-[20px] leading-tight font-display font-extrabold tag-new">
                {t(lang, 'eventPackTag')} · {seasonDaysLeft} {t(lang, 'daysLeftLabel')}
              </span>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {limitedHero && <HeroPixelPortrait hero={limitedHero} size={64} goldGlow />}
                  <div>
                    <h4 className="font-display font-extrabold text-lg text-[#FFD23F] text-stroke-sm">{t(lang, 'eventPackTitle')}</h4>
                    <p className="text-[21px] text-[#E9D5FF]">
                      {t(lang, 'limitedHeroicLabel')}: {limitedHero ? getHeroLocalized(lang, limitedHero).name : ''} · {EVENT_PACK_CARDS} {t(lang, 'cardsLabel')}
                    </p>
                    <p className="text-[19px] text-[#B8A6D9]">{t(lang, 'eventRatesLabel')}</p>
                  </div>
                </div>
                <TactileButton
                  variant={state.eventFreePacks > 0 || state.gems >= EVENT_PACK_GEMS ? 'gold' : 'gray'}
                  disabled={state.eventFreePacks <= 0 && state.gems < EVENT_PACK_GEMS}
                  onClick={triggerEventPull}
                >
                  {state.eventFreePacks > 0 ? (
                    <span>{t(lang, 'freePackLabel')} ×{state.eventFreePacks}</span>
                  ) : (
                    <span className="flex items-center gap-1.5">
                      <PinkGemIcon className="w-4 h-4" />
                      {EVENT_PACK_GEMS}
                    </span>
                  )}
                </TactileButton>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[21px]">
                <div className="bg-[#12081F] border border-[#09040F] p-2">
                  <div className="font-display font-extrabold text-[#FF8EC4]">
                    {t(lang, 'eventPityLabel')}: {Math.max(0, PITY_EVENT_HARD - state.eventPity)} {t(lang, 'cardsLabel')}
                  </div>
                  <SegmentedBar percent={Math.min(100, (state.eventPity / PITY_EVENT_HARD) * 100)} segments={5} heightClass="h-1.5" />
                </div>
                <div className="bg-[#12081F] border border-[#09040F] p-2">
                  <div className="font-display font-extrabold text-[#34D399]">
                    {t(lang, 'eventMilestoneLabel')}: {state.eventPacksOpened}
                    {nextMilestone ? ` / ${nextMilestone}` : ' ✓'}
                  </div>
                  <div className="text-[19px] text-[#B8A6D9]">
                    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums">
                      <span className="inline-flex items-center gap-1">20 → 2 <GameIcon name="chest" className="w-5 h-5" /></span>
                      <span className="inline-flex items-center gap-1">50 → +50 <GameIcon name="shard" className="w-5 h-5" /></span>
                      <span className="inline-flex items-center gap-1">100 → +100 <GameIcon name="shard" className="w-5 h-5" /></span>
                    </span>
                  </div>
                </div>
              </div>
              {limitedHero && (
                <div className="text-[19px] text-[#E9D5FF]">
                  <span className="inline-flex items-center gap-2">
                    {getHeroLocalized(lang, limitedHero).name}:
                    <StatChip icon="shard" value={`${state.heroShards[limitedHero.id] ?? 0}/${UNLOCK_SHARDS[limitedHero.rarity]}`} label={t(lang, 'shardsLabel')} color="#1CCAD8" iconClass="w-5 h-5" textClass="text-[19px]" />
                  </span>
                </div>
              )}
            </div>

            {/* Regular packs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="card-plum p-4 flex items-center justify-between gap-3">
                <div>
                  <h4 className="font-display font-extrabold text-lg text-[#F4ECFF] text-stroke-sm">{t(lang, 'standardPackTitle')}</h4>
                  <p className="text-[21px] text-[#B8A6D9]">{STANDARD_PACK_CARDS} {t(lang, 'cardsLabel')} · {t(lang, 'standardPackDesc')}</p>
                </div>
                {packButton('standard', STANDARD_PACK_GEMS, state.freePacks.standard, t(lang, 'standardPackTitle'))}
              </div>
              <div className="relative card-gold-glow p-4 pt-7 flex flex-wrap items-center justify-between gap-3">
                <span className="absolute -top-3 left-3 px-2 py-1 text-[20px] leading-tight font-display font-extrabold tag-new">-10%</span>
                <div>
                  <h4 className="font-display font-extrabold text-lg text-[#FFD23F] text-stroke-sm">{t(lang, 'tenPackTitle')}</h4>
                  <p className="text-[21px] text-[#E9D5FF]">{STANDARD_PACK_CARDS * 10} {t(lang, 'cardsLabel')} · {t(lang, 'tenPackDesc')}</p>
                </div>
                {packButton('standard10', STANDARD_X10_GEMS, 0, t(lang, 'tenPackTitle'))}
              </div>
              <div className="card-plum p-4 flex items-center justify-between gap-3">
                <div>
                  <h4 className="font-display font-extrabold text-lg text-[#F4ECFF] text-stroke-sm">{t(lang, 'premiumPackTitle')}</h4>
                  <p className="text-[21px] text-[#B8A6D9]">{PREMIUM_PACK_CARDS} {t(lang, 'cardsLabel')} · {t(lang, 'premiumPackDesc')}</p>
                </div>
                {packButton('premium', PREMIUM_PACK_GEMS, state.freePacks.premium, t(lang, 'premiumPackTitle'))}
              </div>
              <div className="card-plum p-4 flex items-center justify-between gap-3">
                <div>
                  <h4 className="font-display font-extrabold text-lg text-[#F4ECFF] text-stroke-sm">{t(lang, 'countryPackTitle')}</h4>
                  <p className="text-[21px] text-[#B8A6D9]">{COUNTRY_PACK_CARDS} {t(lang, 'cardsLabel')} · {t(lang, 'countryPackDesc')}</p>
                </div>
                {packButton('country', COUNTRY_PACK_GEMS, state.freePacks.country, t(lang, 'countryPackTitle'))}
              </div>
            </div>

            {/* Shard Shop */}
            <div className="card-plum p-3 space-y-2">
              <div className="font-display font-extrabold text-[24px] text-[#FFD23F]">
                <span className="inline-flex items-center gap-2">
                  {t(lang, 'shardShopTitle')}
                  <StatChip icon="shard" value={SHARD_SHOP_PER_BUY} label={t(lang, 'shardsLabel')} color="#1CCAD8" iconClass="w-5 h-5" textClass="text-[19px]" />
                  <StatChip icon="cdr" value={SHARD_SHOP_WEEKLY_LIMIT} label={t(lang, 'maxPerWeek')} color="#B8A6D9" iconClass="w-5 h-5" textClass="text-[19px]" />
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {shardCandidates.map(({ hero, have }) => {
                  const price = SHARD_SHOP_PRICES[hero.rarity];
                  const buys = state.shardShop.weekKey === weekKey ? state.shardShop.buys[hero.id] ?? 0 : 0;
                  const soldOut = buys >= SHARD_SHOP_WEEKLY_LIMIT;
                  return (
                    <div key={hero.id} className="bg-[#12081F] border border-[#09040F] p-2 flex items-center justify-between gap-2">
                      <ShardChip heroId={hero.id} count={have} size={30} />
                      <div className="flex-1 min-w-0">
                        <div className="text-[18px] font-bold text-[#E9D5FF] truncate">{getHeroLocalized(lang, hero).name}</div>
                        <div className="text-[16px] text-[#B8A6D9]">{buys}/{SHARD_SHOP_WEEKLY_LIMIT}</div>
                      </div>
                      <TactileButton
                        variant={!soldOut && state.gems >= price ? 'gold' : 'gray'}
                        disabled={soldOut || state.gems < price}
                        onClick={() => onBuyShards(hero.id)}
                        className="!px-2.5 !py-1 text-[18px] shrink-0"
                      >
                        <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="gem" className="w-5 h-5" />{price}</span>
                      </TactileButton>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'gems' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {GEM_PACKS.map((pk) => {
                const firstBonus = !state.purchasedProducts.includes(pk.id);
                return (
                  <div key={pk.id} className="relative card-plum p-3 pt-6 flex flex-col justify-between gap-2">
                    {firstBonus && (
                      <span className="absolute -top-2 right-2 px-2 py-1 text-[18px] leading-tight font-display font-extrabold tag-new">
                        2× {t(lang, 'firstBuy')}
                      </span>
                    )}
                    <div>
                      <div className="font-display font-extrabold text-[32px] text-[#FF8EC4] text-stroke-sm flex items-center gap-1.5">
                        <PinkGemIcon className="w-4 h-4" />
                        {((pk.gems ?? 0) * (firstBonus ? 2 : 1)).toLocaleString()} {t(lang, 'gemsWord')}
                      </div>
                      <div className="text-[21px] text-[#E9D5FF] font-bold mt-0.5">{pk.title}</div>
                      <div className="text-[19px] text-[#B8A6D9]">{pk.desc}</div>
                    </div>
                    <TactileButton variant="blue" onClick={() => setCheckoutProduct(pk)} className="w-full text-[25px]">
                      ${pk.priceUsd.toFixed(2)}
                    </TactileButton>
                  </div>
                );
              })}
            </div>

            {/* Cash exchange: 1 Gem = 5 seconds of income */}
            <div className="card-plum p-3 space-y-2">
              <div className="font-display font-extrabold text-[24px] text-[#FFD23F]">{t(lang, 'cashExchangeTitle')}</div>
              <div className="text-[18px] text-[#B8A6D9]">{t(lang, 'cashExchangeDesc')} · {formatMoney(incomePerSec)}/s</div>
              <div className="flex flex-wrap gap-2">
                {[10, 50, 100].map((g) => (
                  <TactileButton
                    key={g}
                    variant={state.gems >= g ? 'green' : 'gray'}
                    disabled={state.gems < g}
                    onClick={() => onExchangeCash(g)}
                    className="!px-3 !py-1.5 text-[19px]"
                  >
                    <span className="inline-flex items-center gap-1.5 tabular-nums"><GameIcon name="gem" className="w-5 h-5" />{g} → <GameIcon name="banknote" className="w-5 h-5" />{formatMoney(Math.round(g * 5 * incomePerSec))}</span>
                  </TactileButton>
                ))}
              </div>
            </div>

            {/* Boosts */}
            <div className="card-plum p-3 space-y-2">
              <div className="font-display font-extrabold text-[24px] text-[#FFD23F]">{t(lang, 'boostsTitle')}</div>
              {state.motivationBoostUntil > Date.now() && (
                <div className="text-[18px] font-bold text-[#34D399]">
                  {t(lang, 'boostActiveUntil')} {new Date(state.motivationBoostUntil).toLocaleTimeString()}
                </div>
              )}
              {state.offlineDoubleArmed && (
                <div className="text-[18px] font-bold text-[#34D399]">{t(lang, 'offlineDoubleArmed')}</div>
              )}
              <div className="flex flex-wrap gap-2">
                {BOOSTS.map((b) => (
                  <TactileButton
                    key={b.id}
                    variant={state.gems >= b.gems ? 'gold' : 'gray'}
                    disabled={state.gems < b.gems}
                    onClick={() => onBuyBoost(b.id)}
                    className="!px-3 !py-1.5 text-[19px]"
                  >
                    <span className="inline-flex items-center gap-1.5 tabular-nums">{lang === 'vi' ? b.labelVi : b.label}<GameIcon name="gem" className="w-5 h-5" />{b.gems}</span>
                  </TactileButton>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'offers' && (
          <div className="space-y-3">
            {/* Login streak + daily missions summary */}
            <div className="card-plum p-3 space-y-2">
              <div className="font-display font-extrabold text-[24px] text-[#FFD23F]">
                {t(lang, 'loginStreakTitle')} · {t(lang, 'dayWord')} {state.login.streak % 7 + 1}/7
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LOGIN_REWARDS.map((g, i) => (
                  <span
                    key={i}
                    className={`px-2 py-1 border-2 border-[#09040F] font-display font-extrabold text-[20px] ${i === state.login.streak % 7 ? 'bg-[#FFD23F] text-[#09040F]' : 'bg-[#28173F] text-[#E9D5FF]'}`}
                  >
                    <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="gem" className="w-5 h-5" />{g}</span>
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {DAILY_GEM_MISSIONS.map((m) => {
                  const prog = state.dailyMissions.counts[m.counter] ?? 0;
                  const done = state.dailyMissions.claimed.includes(m.id);
                  return (
                    <div key={m.id} className="bg-[#12081F] border border-[#09040F] px-2 py-1 flex items-center justify-between text-[18px]">
                      <span className="text-[#E9D5FF]">{lang === 'vi' ? m.labelVi : m.label}</span>
                      <span className={done ? 'text-[#34D399] font-extrabold' : 'text-[#B8A6D9] font-bold'}>
                        <span className="inline-flex items-center gap-1.5 tabular-nums">{done ? '✓' : `${Math.min(prog, m.target)}/${m.target}`}<GameIcon name="gem" className="w-5 h-5" />{m.gems}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SPECIAL_OFFERS.map((offer) => {
                const isStarter = offer.kind === 'starter';
                const owned = isStarter ? state.starterPackBought : hasMonthly;
                if (isStarter && !starterVisible && !state.starterPackBought) return null;
                return (
                  <div key={offer.id} className="relative card-gold-glow p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="font-display font-extrabold text-xl text-[#FFD23F] text-stroke-dark">{offer.title}</div>
                      <p className="text-[21px] text-[#E9D5FF] mt-1">
                      {offer.kind === 'starter' ? (
                        <RichText text={t(lang, 'shop_starter_desc')} />
                      ) : offer.kind === 'monthly' ? (
                        <RichText text={t(lang, 'shop_monthly_desc')} />
                      ) : (
                        offer.desc
                      )}
                    </p>
                      <p className="text-[19px] text-[#34D399] font-bold mt-1">
                        <span className="inline-flex items-center gap-1.5 tabular-nums">+{vipGemsForProduct(offer).toLocaleString()}<GameIcon name="crown" className="w-5 h-5" /><GameIcon name="gem" className="w-5 h-5" /></span>
                      </p>
                      {isStarter && starterVisible && (
                        <p className="text-[19px] text-[#FB7185] font-bold"><span className="inline-flex items-center gap-1.5 tabular-nums"><GameIcon name="cdr" className="w-5 h-5" />{starterHoursLeft}h</span></p>
                      )}
                      {!isStarter && hasMonthly && (
                        <p className="text-[19px] text-[#34D399] font-bold"><span className="inline-flex items-center gap-1.5 tabular-nums"><GameIcon name="cdr" className="w-5 h-5" />{monthlyDaysLeft} · +60<GameIcon name="gem" className="w-5 h-5" />/{t(lang, 'dayWord')}</span></p>
                      )}
                    </div>
                    <TactileButton
                      variant={owned && isStarter ? 'gray' : 'green'}
                      disabled={owned && isStarter}
                      onClick={() => setCheckoutProduct(offer)}
                      className="w-full"
                    >
                      {owned && isStarter ? t(lang, 'ownedLabel') : `$${offer.priceUsd.toFixed(2)}`}
                    </TactileButton>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'deals' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {dailyDeals.map((d) => {
              const bought = state.dailyDealsPurchased.includes(d.id);
              return (
                <div key={d.id} className="relative card-plum p-3 pt-6 flex flex-col justify-between gap-2">
                  <span className="absolute -top-2 right-2 px-2 py-1 text-[18px] leading-tight font-display font-extrabold tag-new">
                    −{Math.round((1 - d.gems / d.oldGems) * 100)}%
                  </span>
                  <div>
                    <div className="font-display font-extrabold text-[28px] text-[#FFD23F] flex items-center gap-1">
                      <Tag className="w-4 h-4 text-[#FB7185]" />
                      {d.label}
                    </div>
                    <p className="text-[19px] text-[#B8A6D9] mt-1">{t(lang, 'dailyDealDesc')}</p>
                  </div>
                  <TactileButton
                    variant={bought ? 'gray' : state.gems >= d.gems ? 'gold' : 'gray'}
                    disabled={bought || state.gems < d.gems}
                    onClick={() => onBuyDailyDeal(d.id, d.gems, d.kind)}
                    className="w-full text-[21px]"
                  >
                    {bought ? (
                      t(lang, 'soldOutToday')
                    ) : (
                      <span className="flex items-center justify-center gap-1">
                        <span className="line-through opacity-60">{d.oldGems}</span>
                        <PinkGemIcon className="w-3.5 h-3.5" />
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
          <div className="space-y-4">
            {!state.battlePass.premiumUnlocked ? (
              <div className="card-gold-glow p-3 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div>
                  <div className="font-display font-extrabold text-lg text-[#FFD23F] text-stroke-sm">
                    {t(lang, 'battlePassTitle')} ({state.battlePass.points} {t(lang, 'pointsWord')})
                  </div>
                  <div className="text-[21px] text-[#E9D5FF]">{t(lang, 'battlePassDesc')}</div>
                  <p className="text-[19px] text-[#B8A6D9] font-semibold mt-1"><RichText text={t(lang, 'shop_pass_desc')} /></p>
                  <p className="text-[19px] text-[#B8A6D9] font-semibold"><RichText text={t(lang, 'shop_passplus_desc')} /></p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {BATTLE_PASS_OFFERS.map((bp) => (
                    <TactileButton
                      key={bp.id}
                      variant={bp.kind === 'pass_premium_plus' ? 'gold' : 'green'}
                      onClick={() => setCheckoutProduct(bp)}
                      className="!px-3 !py-1.5 text-[21px]"
                    >
                      {bp.title} (${bp.priceUsd.toFixed(2)})
                    </TactileButton>
                  ))}
                </div>
              </div>
            ) : (
              <div className="card-gold-glow p-3 font-display font-extrabold text-[28px] text-[#34D399]">
                ★ {t(lang, 'battlePassActive')} · {state.battlePass.points} {t(lang, 'pointsWord')}
              </div>
            )}

            {/* Daily missions (auto-granted) */}
            <div className="card-plum p-3 space-y-2">
              <div className="font-display font-extrabold text-[24px] text-[#FFD23F]">{t(lang, 'bpDailyMissions')}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {BATTLE_PASS_DAILY_MISSIONS.map((m) => {
                  const prog = state.battlePass.missionsCompleted[m.counter] ?? 0;
                  const done = state.battlePass.missionsClaimed.includes(m.id);
                  return (
                    <div key={m.id} className="bg-[#12081F] border border-[#09040F] p-2 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[21px] font-bold text-[#F4ECFF]">{lang === 'vi' ? m.labelVi : m.label}</div>
                        <div className="text-[18px] text-[#34D399]">
                          {Math.min(prog, m.target)}/{m.target} · +{m.points} {t(lang, 'pointsWord')}
                        </div>
                      </div>
                      <span className={`font-display font-extrabold text-[20px] ${done ? 'text-[#34D399]' : 'text-[#B8A6D9]'}`}>
                        {done ? `✓ ${t(lang, 'doneWord')}` : t(lang, 'inProgress')}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="text-[18px] text-[#B8A6D9]">
                {t(lang, 'bpWeeklyNote')}: +{BATTLE_PASS_WEEKLY_POINTS} {t(lang, 'pointsWord')}
              </div>
            </div>

            {/* 50 reward tiers */}
            <div className="max-h-72 overflow-y-auto parchment-scroll space-y-1.5 pr-1">
              {BATTLE_PASS_TIERS.map((tier) => {
                const unlocked = state.battlePass.points >= tier.pointsNeeded;
                const freeClaimed = state.battlePass.claimedFreeLevels.includes(tier.level);
                const premClaimed = state.battlePass.claimedPremiumLevels.includes(tier.level);
                return (
                  <div
                    key={tier.level}
                    className={`p-2 flex flex-wrap items-center justify-between gap-2 text-[21px] ${unlocked ? 'card-plum' : 'bg-[#12081F] border border-[#09040F] opacity-65'}`}
                  >
                    <span className="font-display font-extrabold text-[#FFD23F] w-20 shrink-0">LV.{tier.level}</span>
                    <div className="flex-1 min-w-[220px] flex flex-wrap items-center justify-between gap-2">
                      <span>{t(lang, 'freeLabel')}: {tier.freeLabel}</span>
                      <TactileButton
                        variant={unlocked && !freeClaimed ? 'green' : 'gray'}
                        disabled={!unlocked || freeClaimed}
                        onClick={() => onClaimBattlePassTier(tier.level, 'free')}
                        className="!px-2 !py-0.5 text-[18px]"
                      >
                        {freeClaimed ? t(lang, 'claimedWord') : t(lang, 'claim')}
                      </TactileButton>
                    </div>
                    <div className="flex-1 min-w-[220px] flex flex-wrap items-center justify-between gap-2 border-l border-[#3B2161] pl-2">
                      <span className="text-[#FF8EC4]">{t(lang, 'premLabel')}: {tier.premiumLabel}</span>
                      <TactileButton
                        variant={unlocked && state.battlePass.premiumUnlocked && !premClaimed ? 'gold' : 'gray'}
                        disabled={!unlocked || !state.battlePass.premiumUnlocked || premClaimed}
                        onClick={() => onClaimBattlePassTier(tier.level, 'premium')}
                        className="!px-2 !py-0.5 text-[18px]"
                      >
                        {premClaimed ? t(lang, 'claimedWord') : t(lang, 'claim')}
                      </TactileButton>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="text-[19px] text-[#B8A6D9] text-center font-semibold">{t(lang, 'shopFooterNote')}</div>
      </div>

      {/* Simulated in-app billing sheet (Google Play Billing replaces this on Android) */}
      {checkoutProduct && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#07030D]/85 p-4"
          onClick={() => setCheckoutProduct(null)}
        >
          <div
            className="w-full max-w-sm max-h-[94dvh] overflow-y-auto parchment-scroll panel-angular p-4 sm:p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-[#34D399] font-display font-extrabold text-[28px]">
              <ShieldCheck className="w-5 h-5" />
              <span>{t(lang, 'inAppCheckoutTitle')}</span>
            </div>
            <div className="card-gold-glow p-3 space-y-1">
              <div className="font-display font-extrabold text-lg text-[#FFD23F]">{checkoutProduct.title}</div>
              <div className="text-[21px] text-[#E9D5FF]">{checkoutProduct.desc}</div>
              <div className="text-[21px] font-bold text-[#34D399]">
                <span className="inline-flex items-center gap-1.5 tabular-nums">+{vipGemsForProduct(checkoutProduct).toLocaleString()}<GameIcon name="gem" className="w-5 h-5" /><GameIcon name="crown" className="w-5 h-5" />{state.vipLevel}</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 font-display font-extrabold text-xl">
              <span className="text-[#B8A6D9]">{t(lang, 'totalLabel')}:</span>
              <span className="text-[#FFD23F]">${checkoutProduct.priceUsd.toFixed(2)} USD</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <TactileButton variant="gray" onClick={() => setCheckoutProduct(null)} className="flex-1 text-[21px]">
                {t(lang, 'cancelPlacement')}
              </TactileButton>
              <TactileButton
                variant="green"
                onClick={() => {
                  sfx.victory();
                  onCompleteBillingPurchase(checkoutProduct);
                  setCheckoutProduct(null);
                }}
                className="flex-1 text-[25px]"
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
