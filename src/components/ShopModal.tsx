import React, { useEffect, useRef, useState } from 'react';
import {
  BillingProduct,
  GameState,
  PackCardResult,
  Rarity,
} from '../types/game';
import { HEROES, HERO_BY_ID } from '../data/heroes';
import {
  EVENT_MILESTONES,
  EVENT_PACK_CARDS,
  EVENT_PACK_GEMS,
  EVENT_SEASON_MS,
  UNLOCK_SHARDS,
  getLimitedHeroicId,
} from '../utils/balance';
import {
  BATTLE_PASS_MISSIONS,
  BATTLE_PASS_OFFERS,
  BATTLE_PASS_TIERS,
  GEM_PACKS,
  SPECIAL_OFFERS,
  VIP_PERKS,
  vipGemsForProduct,
} from '../data/shop';
import { RARITY_LABELS, t } from '../utils/i18n';
import {
  HeroPixelPortrait,
  PinkGemIcon,
  RoleTag,
  SegmentedBar,
  TactileButton,
  WoodModal,
} from './ChunkyUI';
import { sfx } from '../utils/sound';
import { VipAvatar } from './VipFrames';
import { ShardIcon } from './ShardIcon';
import { Crown, ShieldCheck, Sparkles, Tag } from 'lucide-react';

interface ShopModalProps {
  state: GameState;
  onClose: () => void;
  onOpenPack: (packCostGems: number, count: number) => PackCardResult[];
  onOpenEventPack: () => PackCardResult[];
  onCompleteBillingPurchase: (product: BillingProduct) => void;
  onSelectVipFrame: (frameId: number) => void;
  onBuyDailyDealWithGems: (dealId: string, gemCost: number, reward: { cash?: number; key?: 'metallic' | 'golden'; heroId?: string }) => void;
  onClaimBattlePassTier: (level: number, track: 'free' | 'premium') => void;
  onClaimMission: (missionId: string, points: number) => void;
}

type ShopTab = 'packs' | 'gems' | 'offers' | 'deals' | 'pass';

// Pack reveal presentation: cards flip one by one with rarity escalating
// (least rare first, rarest last). Rolls/pity/shards are untouched — only
// the display order changes.
const RARITY_RANK: Record<Rarity, number> = { rare: 0, epic: 1, legendary: 2, heroic: 3 };
const REVEAL_FRAME: Record<Rarity, { frame: string; inner: string; color: string; particles: number }> = {
  rare: { frame: 'rarity-frame-rare p-[7px]', inner: 'rarity-frame-rare-inner', color: '#38BDF8', particles: 5 },
  epic: { frame: 'rarity-frame-epic p-[5px]', inner: 'bg-[#1D0F2E]', color: '#F97316', particles: 9 },
  legendary: { frame: 'rarity-frame-legendary p-[5px]', inner: 'bg-[#241326]', color: '#FFD23F', particles: 15 },
  heroic: { frame: 'rarity-frame-heroic p-[6px]', inner: 'bg-[#2A0A12]', color: '#EF4444', particles: 24 },
};
const sortForReveal = (cards: PackCardResult[]): PackCardResult[] =>
  cards
    .map((card, idx) => ({ card, idx }))
    .sort((a, b) => RARITY_RANK[a.card.rarity] - RARITY_RANK[b.card.rarity] || a.idx - b.idx)
    .map(({ card }) => card);

export const ShopModal: React.FC<ShopModalProps> = ({
  state,
  onClose,
  onOpenPack,
  onOpenEventPack,
  onCompleteBillingPurchase,
  onSelectVipFrame,
  onBuyDailyDealWithGems,
  onClaimBattlePassTier,
  onClaimMission,
}) => {
  const [tab, setTab] = useState<ShopTab>('packs');
  const [packAnim, setPackAnim] = useState<'idle' | 'shaking' | 'revealed'>('idle');
  const [pulledCards, setPulledCards] = useState<PackCardResult[]>([]);
  const [revealCount, setRevealCount] = useState(0);
  const [checkoutProduct, setCheckoutProduct] = useState<BillingProduct | null>(null);
  const revealPanelRef = useRef<HTMLDivElement | null>(null);

  // Keep the reveal stage in view on short (phone-landscape) screens.
  useEffect(() => {
    if (packAnim === 'revealed') {
      revealPanelRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }, [packAnim]);

  const lang = state.language;
  const hasMonthly = state.monthlyCardExpiresAt > Date.now();
  const nextVip = VIP_PERKS.find((v) => v.level === state.vipLevel + 1);
  const currentVip = VIP_PERKS.find((v) => v.level === state.vipLevel);

  const limitedHero = HERO_BY_ID[getLimitedHeroicId(state.eventSeasonIndex)];
  const seasonDaysLeft = Math.max(
    0,
    Math.ceil((state.eventSeasonStart + EVENT_SEASON_MS - Date.now()) / (24 * 60 * 60 * 1000))
  );
  const nextMilestone = EVENT_MILESTONES.find((m) => !state.eventMilestonesClaimed.includes(m));

  const revealTotal = pulledCards.length;
  const currentCard = revealCount > 0 ? pulledCards[revealCount - 1] : null;
  const currentHero = currentCard ? HERO_BY_ID[currentCard.heroId] : null;
  const allRevealed = revealTotal > 0 && revealCount >= revealTotal;

  const triggerPull = (cost: number, count: number) => {
    if (state.gems < cost || packAnim === 'shaking') return;
    sfx.click();
    setPackAnim('shaking');
    setRevealCount(0);
    setTimeout(() => {
      const results = onOpenPack(cost, count);
      sfx.victory();
      setPulledCards(sortForReveal(results));
      setRevealCount(results.length > 0 ? 1 : 0);
      setPackAnim('revealed');
    }, 850);
  };

  const triggerEventPull = () => {
    if (packAnim === 'shaking') return;
    if (state.eventFreePacks <= 0 && state.gems < EVENT_PACK_GEMS) return;
    sfx.click();
    setPackAnim('shaking');
    setRevealCount(0);
    setTimeout(() => {
      const results = onOpenEventPack();
      sfx.victory();
      setPulledCards(sortForReveal(results));
      setRevealCount(results.length > 0 ? 1 : 0);
      setPackAnim('revealed');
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

  const dailyDeals = [
    {
      id: 'deal_keys',
      title: '2× Metallic Audit Keys',
      desc: 'Guaranteed equipment & staff rolls',
      gemCost: 90,
      oldCost: 150,
      reward: { key: 'metallic' as const },
    },
    {
      id: 'deal_golden',
      title: 'Golden Key + $5,000',
      desc: 'High-tier audit chest unlock',
      gemCost: 180,
      oldCost: 300,
      reward: { key: 'golden' as const, cash: 5000 },
    },
    {
      id: 'deal_ledger',
      title: 'Ledger Witch Guarantee',
      desc: 'Instant Accounting Producer / Shards',
      gemCost: 240,
      oldCost: 400,
      reward: { heroId: 'ledger_witch' },
    },
  ];

  return (
    <WoodModal title={t(lang, 'shopTitle')} onClose={onClose} maxWidth="max-w-3xl">
      <div className="space-y-4">
        {/* VIP 1-10 Banner + Avatar Frame Gallery */}
        <div className="card-plum p-3 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={state.vipFrameId} size={64} />
              <div className="min-w-0">
                <div className="font-display font-extrabold text-[28px] text-[#FFD23F] leading-tight">
                  {t(lang, 'vipLevelLabel')} {state.vipLevel}/10
                </div>
                <div className="text-[22px] text-[#E9D5FF] font-bold tabular-nums">
                  💎 {state.purchasedGemsTotal.toLocaleString()} {t(lang, 'vipPurchasedGems')}
                </div>
                <div className="text-[22px] text-[#E9D5FF]">
                  {currentVip ? `${t(lang, 'activePerk')}: ${lang === 'vi' ? currentVip.labelVi : currentVip.label}` : t(lang, 'reachVipOne')}
                </div>
              </div>
            </div>
            {nextVip ? (
              <div className="w-full sm:w-56 space-y-0.5 shrink-0">
                <div className="text-[20px] text-[#B8A6D9] font-bold flex flex-wrap justify-between gap-1 leading-tight tabular-nums">
                  <span>{t(lang, 'nextVipLabel')} {nextVip.level}</span>
                  <span>{state.purchasedGemsTotal.toLocaleString()}/{nextVip.minGems.toLocaleString()} 💎</span>
                </div>
                <SegmentedBar
                  percent={Math.min(100, (state.purchasedGemsTotal / nextVip.minGems) * 100)}
                  segments={5}
                />
              </div>
            ) : (
              <div className="font-display font-extrabold text-[24px] text-[#FFD23F] shrink-0">👑 {t(lang, 'vipMaxed')}</div>
            )}
          </div>

          <div>
            <div className="font-display font-extrabold text-[24px] text-[#FFD23F] flex items-center gap-1.5">
              <Crown className="w-5 h-5 shrink-0" /> {t(lang, 'vipFrameTitle')}
            </div>
            <p className="text-[20px] text-[#B8A6D9] font-semibold">{t(lang, 'vipFrameHint')}</p>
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
                    className={`p-2 border-2 border-[#09040F] flex flex-col items-center gap-1 ${equipped ? 'bg-[#FFD23F] text-[#241533]' : unlocked ? 'bg-[#2A1B4A] text-[#F4ECFF] cursor-pointer hover:brightness-125' : 'bg-[#170D28] text-[#6B5B8F] opacity-70'}`}
                    title={unlocked ? t(lang, `vipFrame${p.level}`) : `${p.minGems.toLocaleString()} 💎`}
                  >
                    <span className={unlocked ? '' : 'grayscale opacity-60'}>
                      <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={p.level} size={56} />
                    </span>
                    <span className="text-[18px] font-display font-extrabold leading-tight text-center">
                      VIP {p.level} · {t(lang, `vipFrame${p.level}`)}
                    </span>
                    <span className="text-[16px] font-bold tabular-nums leading-none">
                      {equipped ? `✓ ${t(lang, 'vipFrameEquipped')}` : unlocked ? `💎 ${p.minGems.toLocaleString()}` : `🔒 ${p.minGems.toLocaleString()} 💎`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 5 Shop Tabs */}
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
                    <div className="w-24 h-32 bg-gradient-to-b from-[#FFB703] to-[#C26D00] border-[3px] border-[#09040F] flex items-center justify-center shadow-2xl animate-pack-shake">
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
                        {lang === 'vi' ? `Thẻ ${revealCount}/${revealTotal}` : `Card ${revealCount}/${revealTotal}`}
                      </span>
                    </div>

                    <div
                      key={`reveal-stage-${revealCount}`}
                      className={`flex flex-col sm:flex-row items-center gap-4 ${
                        currentCard && currentCard.rarity !== 'rare' ? 'pack-stage-shake' : ''
                      }`}
                    >
                      {/* Spotlight: latest flipped card (tap to flip the next one) */}
                      {currentCard && currentHero && (
                        <div
                          onClick={revealNextCard}
                          title={lang === 'vi' ? 'Chạm để lật thẻ tiếp' : 'Tap to reveal the next card'}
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
                                {currentHero.name}
                              </div>
                              <RoleTag role={currentHero.role} lang={lang} />
                              <span
                                style={{ color: REVEAL_FRAME[currentCard.rarity].color }}
                                className="text-[20px] font-display font-extrabold uppercase leading-tight"
                              >
                                {currentCard.rarity === 'heroic' ? '★ ' : ''}{RARITY_LABELS[currentCard.rarity][lang === 'vi' ? 'vi' : 'en']}{currentCard.rarity === 'heroic' ? ' ★' : ''}
                              </span>
                              <div className="flex items-center gap-2">
                                <ShardIcon heroId={currentCard.heroId} rarity={currentCard.rarity} count={currentCard.shardsGained} size={52} />
                                <span className="font-display font-extrabold text-[28px] text-[#1CCAD8] leading-tight">
                                  +{currentCard.shardsGained} {t(lang, 'shardsLabel')}
                                </span>
                              </div>
                              {(currentCard.universalShardsGained ?? 0) > 0 && (
                                <div className="flex items-center gap-2">
                                  <ShardIcon count={currentCard.universalShardsGained} size={40} />
                                  <span className="text-[20px] font-bold text-[#E5E7EB]">
                                    +{currentCard.universalShardsGained} {t(lang, 'universalShards')} ({t(lang, 'shardConverted')})
                                  </span>
                                </div>
                              )}
                              <div className="w-full">
                                <SegmentedBar
                                  percent={Math.min(100, Math.round((currentCard.shardsTotal / Math.max(1, currentCard.shardsNeeded)) * 100))}
                                  segments={5}
                                  heightClass="h-1.5"
                                />
                              </div>
                              <div className="text-[20px] text-[#B8A6D9] font-bold leading-tight text-center">
                                {currentCard.owned
                                  ? `${currentCard.shardsTotal} ${t(lang, 'shardsLabel')}`
                                  : `${currentCard.shardsTotal}/${currentCard.shardsNeeded} ${t(lang, 'unlockProgressLabel')}`}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Revealed thumbnails + face-down backs + controls */}
                      <div className="flex-1 w-full space-y-3">
                        <p className="text-[22px] text-[#E9D5FF] font-semibold leading-tight text-center sm:text-left">
                          {allRevealed
                            ? lang === 'vi' ? 'Đã lật hết các thẻ!' : 'All cards revealed!'
                            : lang === 'vi' ? 'Chạm vào thẻ để lật thẻ tiếp theo — độ hiếm tăng dần!' : 'Tap the card to flip the next one — rarity keeps rising!'}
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
                                  <ShardIcon heroId={card.heroId} rarity={card.rarity} count={card.shardsGained} size={34} />
                                </div>
                              );
                            }
                            const isNext = i === revealCount;
                            return (
                              <button
                                key={`back_${i}`}
                                onClick={revealNextCard}
                                className={`pack-card-back w-16 h-[72px] flex items-center justify-center font-display font-extrabold text-3xl text-[#FFD23F] text-stroke-dark ${isNext ? 'cursor-pointer ring-2 ring-[#FFD23F] animate-pulse' : 'cursor-pointer opacity-80 hover:opacity-100'}`}
                                aria-label={lang === 'vi' ? 'Thẻ chưa lật' : 'Unrevealed card'}
                              >
                                ?
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                          {!allRevealed && (
                            <>
                              <TactileButton variant="gold" onClick={revealNextCard} className="text-[24px]">
                                {lang === 'vi' ? 'Lật thẻ tiếp' : 'Reveal next card'}
                              </TactileButton>
                              {revealCount >= 1 && (
                                <TactileButton variant="blue" onClick={revealAllCards} className="text-[24px]">
                                  {lang === 'vi' ? 'Lật hết' : 'Reveal all'}
                                </TactileButton>
                              )}
                            </>
                          )}
                          {allRevealed && (
                            <TactileButton variant="gold" onClick={finishReveal} className="text-[24px]">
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

            <div className="card-plum p-3 flex flex-wrap items-center justify-between gap-2 text-[24px] text-[#E9D5FF]">
              <span className="font-bold">
                {t(lang, 'gachaOddsHeader')}
              </span>
              <span className="font-display font-extrabold text-[#1CCAD8]">
                {t(lang, 'legendaryGuaranteedIn')} {Math.max(0, 45 - state.pityLegendary)} {t(lang, 'cardsLabel')}
              </span>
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
                    <h4 className="font-display font-extrabold text-lg text-[#FFD23F] text-stroke-sm">
                      {t(lang, 'eventPackTitle')}
                    </h4>
                    <p className="text-[24px] text-[#E9D5FF]">
                      {t(lang, 'limitedHeroicLabel')}: {limitedHero?.name} · {EVENT_PACK_CARDS} {t(lang, 'cardsLabel')}
                    </p>
                    <p className="text-[22px] text-[#B8A6D9]">{t(lang, 'eventRatesLabel')}</p>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[24px]">
                <div className="bg-[#12081F] border border-[#09040F] p-2">
                  <div className="font-display font-extrabold text-[#FF8EC4]">
                    {t(lang, 'eventPityLabel')}: {Math.max(0, 80 - state.eventPity)} {t(lang, 'cardsLabel')}
                  </div>
                  <SegmentedBar percent={Math.min(100, (state.eventPity / 80) * 100)} segments={5} heightClass="h-1.5" />
                </div>
                <div className="bg-[#12081F] border border-[#09040F] p-2">
                  <div className="font-display font-extrabold text-[#34D399]">
                    {t(lang, 'eventMilestoneLabel')}: {state.eventPacksOpened}
                    {nextMilestone ? ` / ${nextMilestone}` : ' ✓'}
                  </div>
                  <div className="text-[22px] text-[#B8A6D9]">
                    20 → 2 {t(lang, 'freePackLabel')} · 50 → +50 {t(lang, 'shardsLabel')} · 100 → +100 {t(lang, 'shardsLabel')}
                  </div>
                </div>
              </div>
              {limitedHero && (
                <div className="text-[22px] text-[#E9D5FF]">
                  {limitedHero.name}: {state.heroShards[limitedHero.id] ?? 0}/{UNLOCK_SHARDS[limitedHero.rarity]}{' '}
                  {t(lang, 'shardsLabel')}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="card-plum p-4 flex items-center justify-between gap-3">
                <div>
                  <h4 className="font-display font-extrabold text-lg text-[#F4ECFF] text-stroke-sm">
                    {t(lang, 'singlePackTitle')}
                  </h4>
                  <p className="text-[24px] text-[#B8A6D9]">{t(lang, 'singlePackDesc')}</p>
                </div>
                <TactileButton
                  variant="blue"
                  disabled={state.gems < 90}
                  onClick={() => triggerPull(90, 1)}
                >
                  <span className="flex items-center gap-1.5">
                    <PinkGemIcon className="w-4 h-4" />
                    90
                  </span>
                </TactileButton>
              </div>

              <div className="relative card-gold-glow p-4 pt-7 flex flex-wrap items-center justify-between gap-3">
                <span className="absolute -top-3 left-3 px-2 py-1 text-[20px] leading-tight font-display font-extrabold tag-new">
                  HOT! -22%
                </span>
                <div>
                  <h4 className="font-display font-extrabold text-lg text-[#FFD23F] text-stroke-sm">
                    {t(lang, 'tenPackTitle')}
                  </h4>
                  <p className="text-[24px] text-[#E9D5FF]">{t(lang, 'tenPackDesc')}</p>
                </div>
                <TactileButton
                  variant="gold"
                  disabled={state.gems < 700}
                  onClick={() => triggerPull(700, 10)}
                >
                  <span className="flex items-center gap-1.5">
                    <PinkGemIcon className="w-4 h-4" />
                    700
                  </span>
                </TactileButton>
              </div>
            </div>
          </div>
        )}

        {tab === 'gems' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {GEM_PACKS.map((pk) => {
              const firstBonus = !state.purchasedProducts.includes(pk.id);
              return (
                <div key={pk.id} className="relative card-plum p-3 pt-6 flex flex-col justify-between gap-2">
                  {firstBonus && (
                    <span className="absolute -top-2 right-2 px-2 py-1 text-[18px] leading-tight font-display font-extrabold tag-new">
                      2× FIRST BUY
                    </span>
                  )}
                  <div>
                    <div className="font-display font-extrabold text-[32px] text-[#FF8EC4] text-stroke-sm flex items-center gap-1.5">
                      <PinkGemIcon className="w-4 h-4" />
                      {pk.gems?.toLocaleString('en-US')} GEMS
                    </div>
                    <div className="text-[24px] text-[#E9D5FF] font-bold mt-0.5">{pk.title}</div>
                    <div className="text-[22px] text-[#B8A6D9]">{pk.desc}</div>
                  </div>
                  <TactileButton
                    variant="blue"
                    onClick={() => setCheckoutProduct(pk)}
                    className="w-full text-[28px]"
                  >
                    ${pk.priceUsd.toFixed(2)}
                  </TactileButton>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'offers' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SPECIAL_OFFERS.map((offer) => {
              const owned =
                (offer.kind === 'starter' && state.starterPackBought) ||
                (offer.kind === 'monthly' && hasMonthly);
              return (
                <div key={offer.id} className="relative card-gold-glow p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="font-display font-extrabold text-xl text-[#FFD23F] text-stroke-dark">
                      {offer.title}
                    </div>
                    <p className="text-[24px] text-[#E9D5FF] mt-1">{offer.desc}</p>
                    <p className="text-[22px] text-[#34D399] font-bold mt-1">
                      +{vipGemsForProduct(offer).toLocaleString()} VIP 💎
                    </p>
                  </div>
                  <TactileButton
                    variant={owned ? 'gray' : 'green'}
                    disabled={owned}
                    onClick={() => setCheckoutProduct(offer)}
                    className="w-full"
                  >
                    {owned ? 'ACTIVE / OWNED' : `$${offer.priceUsd.toFixed(2)}`}
                  </TactileButton>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'deals' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {dailyDeals.map((d) => {
              const bought = state.dailyDealsPurchased.includes(d.id);
              return (
                <div key={d.id} className="relative card-plum p-3 pt-6 flex flex-col justify-between gap-2">
                  <span className="absolute -top-2 right-2 px-2 py-1 text-[18px] leading-tight font-display font-extrabold tag-new">
                    -40%
                  </span>
                  <div>
                    <div className="font-display font-extrabold text-[32px] text-[#FFD23F] flex items-center gap-1">
                      <Tag className="w-4 h-4 text-[#FB7185]" />
                      {d.title}
                    </div>
                    <p className="text-[24px] text-[#B8A6D9] mt-1">{d.desc}</p>
                  </div>
                  <TactileButton
                    variant={bought ? 'gray' : state.gems >= d.gemCost ? 'gold' : 'gray'}
                    disabled={bought || state.gems < d.gemCost}
                    onClick={() => onBuyDailyDealWithGems(d.id, d.gemCost, d.reward)}
                    className="w-full text-[24px]"
                  >
                    {bought ? (
                      t(lang, 'soldOutToday')
                    ) : (
                      <span className="flex items-center justify-center gap-1">
                        <span className="line-through opacity-60">{d.oldCost}</span>
                        <PinkGemIcon className="w-3.5 h-3.5" />
                        {d.gemCost}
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
            {/* Premium Unlock Banner */}
            {!state.battlePass.premiumUnlocked ? (
              <div className="card-gold-glow p-3 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div>
                  <div className="font-display font-extrabold text-lg text-[#FFD23F] text-stroke-sm">
                    SEASON 1: TAX REBELLION PASS ({state.battlePass.points} XP)
                  </div>
                  <div className="text-[24px] text-[#E9D5FF]">
                    Tier 20 Premium Reward: {HERO_BY_ID['coffee_storm']?.name} (Heroic)!
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {BATTLE_PASS_OFFERS.map((bp) => (
                    <TactileButton
                      key={bp.id}
                      variant={bp.kind === 'pass_premium_plus' ? 'gold' : 'green'}
                      onClick={() => setCheckoutProduct(bp)}
                      className="!px-3 !py-1.5 text-[24px]"
                    >
                      {bp.kind === 'pass_premium_plus' ? 'PASS+ ($19.99)' : 'PASS ($9.99)'}
                    </TactileButton>
                  ))}
                </div>
              </div>
            ) : (
              <div className="card-gold-glow p-3 font-display font-extrabold text-[28px] text-[#34D399]">
                {lang === 'vi'
                  ? `★ VÉ CHIẾN ĐẤU CAO CẤP ĐANG KÍCH HOẠT · ĐIỂM: ${state.battlePass.points} XP`
                  : `★ GUILD BATTLE PASS PREMIUM ACTIVE · POINTS: ${state.battlePass.points} XP`}
              </div>
            )}

            {/* Seasonal Missions */}
            <div className="card-plum p-3 space-y-2">
              <div className="font-display font-extrabold text-[24px] text-[#FFD23F]">
                {lang === 'vi' ? 'NHIỆM VỤ MÙA GIẢI (NHẬN ĐIỂM VÉ CHIẾN ĐẤU)' : 'SEASONAL MISSIONS (EARN PASS XP)'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {BATTLE_PASS_MISSIONS.map((m) => {
                  const prog = state.battlePass.missionsCompleted[m.id] ?? 0;
                  const claimed = state.battlePass.missionsClaimed.includes(m.id);
                  const ready = prog >= m.target && !claimed;
                  return (
                    <div key={m.id} className="bg-[#12081F] border border-[#09040F] p-2 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[24px] font-bold text-[#F4ECFF]">{m.label}</div>
                        <div className="text-[20px] text-[#34D399]">
                          {Math.min(prog, m.target)}/{m.target} · +{m.points} XP
                        </div>
                      </div>
                      <TactileButton
                        variant={ready ? 'green' : 'gray'}
                        disabled={!ready}
                        onClick={() => onClaimMission(m.id, m.points)}
                        className="!px-2.5 !py-1 text-[20px]"
                      >
                        {claimed ? 'DONE' : ready ? 'CLAIM' : 'IN PROG'}
                      </TactileButton>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 20 Reward Tiers */}
            <div className="max-h-72 overflow-y-auto parchment-scroll space-y-1.5 pr-1">
              {BATTLE_PASS_TIERS.map((tier) => {
                const unlocked = state.battlePass.points >= tier.pointsNeeded;
                const freeClaimed = state.battlePass.claimedFreeLevels.includes(tier.level);
                const premClaimed = state.battlePass.claimedPremiumLevels.includes(tier.level);
                return (
                  <div
                    key={tier.level}
                    className={`p-2 flex flex-wrap items-center justify-between gap-2 text-[24px] ${
                      unlocked ? 'card-plum' : 'bg-[#12081F] border border-[#09040F] opacity-65'
                    }`}
                  >
                    <span className="font-display font-extrabold text-[#FFD23F] w-20 shrink-0">
                      LV.{tier.level}
                    </span>
                    <div className="flex-1 min-w-[220px] flex flex-wrap items-center justify-between gap-2">
                      <span>{t(lang, 'freeLabel')}: {tier.freeLabel}</span>
                      <TactileButton
                        variant={unlocked && !freeClaimed ? 'green' : 'gray'}
                        disabled={!unlocked || freeClaimed}
                        onClick={() => onClaimBattlePassTier(tier.level, 'free')}
                        className="!px-2 !py-0.5 text-[20px]"
                      >
                        {freeClaimed ? 'CLAIMED' : 'CLAIM'}
                      </TactileButton>
                    </div>
                    <div className="flex-1 min-w-[220px] flex flex-wrap items-center justify-between gap-2 border-l border-[#3B2161] pl-2">
                      <span className="text-[#FF8EC4]">{t(lang, 'premLabel')}: {tier.premiumShards ? t(lang, 'bpLv20Reward') : tier.premiumLabel}</span>
                      <TactileButton
                        variant={
                          unlocked && state.battlePass.premiumUnlocked && !premClaimed
                            ? 'gold'
                            : 'gray'
                        }
                        disabled={!unlocked || !state.battlePass.premiumUnlocked || premClaimed}
                        onClick={() => onClaimBattlePassTier(tier.level, 'premium')}
                        className="!px-2 !py-0.5 text-[20px]"
                      >
                        {premClaimed ? 'CLAIMED' : 'CLAIM'}
                      </TactileButton>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="text-[22px] text-[#B8A6D9] text-center font-semibold">
          Pool: {HEROES.length} Staff across 7 Countries · All PvE & Arena content fair and grindable.
        </div>
      </div>

      {/* SIMULATED IN-APP BILLING SHEET */}
      {checkoutProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07030D]/85 p-4"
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
              <div className="font-display font-extrabold text-lg text-[#FFD23F]">
                {checkoutProduct.title}
              </div>
              <div className="text-[24px] text-[#E9D5FF]">{checkoutProduct.desc}</div>
              <div className="text-[24px] font-bold text-[#34D399]">
                +{(checkoutProduct.gems ?? 0).toLocaleString()} 💎 {t(lang, 'vipPurchasedGems')} · VIP {state.vipLevel}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 font-display font-extrabold text-xl">
              <span className="text-[#B8A6D9]">{t(lang, 'totalLabel')}:</span>
              <span className="text-[#FFD23F]">${checkoutProduct.priceUsd.toFixed(2)} USD</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <TactileButton
                variant="gray"
                onClick={() => setCheckoutProduct(null)}
                className="flex-1 text-[24px]"
              >
                {t(lang, 'cancelPlacement')}
              </TactileButton>
              <TactileButton
                variant="green"
                onClick={() => {
                  sfx.victory();
                  onCompleteBillingPurchase(checkoutProduct);
                  setCheckoutProduct(null);
                }}
                className="flex-1 text-[28px]"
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
