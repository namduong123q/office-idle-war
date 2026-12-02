import React, { useState } from 'react';
import {
  BillingProduct,
  GameState,
  PackCardResult,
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
import { Crown, ShieldCheck, Sparkles, Tag } from 'lucide-react';

interface ShopModalProps {
  state: GameState;
  onClose: () => void;
  onOpenPack: (packCostGems: number, count: number) => PackCardResult[];
  onOpenEventPack: () => PackCardResult[];
  onCompleteBillingPurchase: (product: BillingProduct) => void;
  onBuyDailyDealWithGems: (dealId: string, gemCost: number, reward: { cash?: number; key?: 'metallic' | 'golden'; heroId?: string }) => void;
  onClaimBattlePassTier: (level: number, track: 'free' | 'premium') => void;
  onClaimMission: (missionId: string, points: number) => void;
}

type ShopTab = 'packs' | 'gems' | 'offers' | 'deals' | 'pass';

export const ShopModal: React.FC<ShopModalProps> = ({
  state,
  onClose,
  onOpenPack,
  onOpenEventPack,
  onCompleteBillingPurchase,
  onBuyDailyDealWithGems,
  onClaimBattlePassTier,
  onClaimMission,
}) => {
  const [tab, setTab] = useState<ShopTab>('packs');
  const [packAnim, setPackAnim] = useState<'idle' | 'shaking' | 'revealed'>('idle');
  const [pulledCards, setPulledCards] = useState<PackCardResult[]>([]);
  const [checkoutProduct, setCheckoutProduct] = useState<BillingProduct | null>(null);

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

  const triggerPull = (cost: number, count: number) => {
    if (state.gems < cost || packAnim === 'shaking') return;
    sfx.click();
    setPackAnim('shaking');
    setTimeout(() => {
      const results = onOpenPack(cost, count);
      sfx.victory();
      setPulledCards(results);
      setPackAnim('revealed');
    }, 850);
  };

  const triggerEventPull = () => {
    if (packAnim === 'shaking') return;
    if (state.eventFreePacks <= 0 && state.gems < EVENT_PACK_GEMS) return;
    sfx.click();
    setPackAnim('shaking');
    setTimeout(() => {
      const results = onOpenEventPack();
      sfx.victory();
      setPulledCards(results);
      setPackAnim('revealed');
    }, 850);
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
        {/* VIP 1-10 Banner */}
        <div className="card-plum p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crown className="w-5 h-5 text-[#FFD23F] shrink-0" />
            <div>
              <div className="font-display font-extrabold text-sm text-[#FFD23F]">
                {t(lang, 'vipLevelLabel')} {state.vipLevel}/10 · ${state.totalSpentUsd.toFixed(2)} {t(lang, 'spentLabel')}
              </div>
              <div className="text-[11px] text-[#E9D5FF]">
                {currentVip ? `${t(lang, 'activePerk')}: ${currentVip.label}` : t(lang, 'reachVipOne')}
              </div>
            </div>
          </div>
          {nextVip && (
            <div className="w-full sm:w-44 space-y-0.5">
              <div className="text-[10px] text-[#B8A6D9] font-bold flex justify-between">
                <span>{t(lang, 'nextVipLabel')} {nextVip.level}</span>
                <span>${nextVip.minSpend}</span>
              </div>
              <SegmentedBar
                percent={Math.min(100, (state.totalSpentUsd / nextVip.minSpend) * 100)}
                segments={5}
              />
            </div>
          )}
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
              className={`px-3 py-1.5 border-[2.5px] border-[#09040F] font-display font-extrabold text-xs cursor-pointer btn-3d ${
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
              <div className="card-gold-glow p-5 text-center text-white space-y-4">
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
                  <div className="space-y-4">
                    <div className="font-display font-extrabold text-2xl text-[#FFD23F] text-stroke-dark">
                      {t(lang, 'recruitmentResults')}
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      {pulledCards.map((card, i) => {
                        const h = HERO_BY_ID[card.heroId];
                        if (!h) return null;
                        const rar = RARITY_LABELS[card.rarity];
                        const isGold = card.rarity === 'legendary' || card.rarity === 'heroic';
                        const progressPct = Math.min(
                          100,
                          Math.round((card.shardsTotal / Math.max(1, card.shardsNeeded)) * 100)
                        );
                        return (
                          <div
                            key={`${card.heroId}_${i}`}
                            style={{ borderColor: rar.border }}
                            className={`w-28 p-2 flex flex-col items-center gap-1 border-[3px] ${
                              isGold ? 'card-gold-glow' : 'card-plum'
                            }`}
                          >
                            <HeroPixelPortrait hero={h} size={56} isNew={!card.owned} goldGlow={isGold} />
                            <div className="font-display font-extrabold text-xs text-[#F4ECFF] text-stroke-sm truncate w-full">
                              {h.name}
                            </div>
                            <RoleTag role={h.role} lang={lang} />
                            <span
                              style={{ color: rar.text }}
                              className="text-[10px] font-display font-extrabold uppercase"
                            >
                              {rar[lang === 'vi' ? 'vi' : 'en']}
                            </span>
                            <div className="font-display font-extrabold text-sm text-[#1CCAD8]">
                              +{card.shardsGained} {t(lang, 'shardsLabel')}
                            </div>
                            <div className="w-full">
                              <SegmentedBar percent={progressPct} segments={5} heightClass="h-1.5" />
                            </div>
                            <div className="text-[10px] text-[#B8A6D9] font-bold">
                              {card.owned
                                ? `${card.shardsTotal} ${t(lang, 'shardsLabel')}`
                                : `${card.shardsTotal}/${card.shardsNeeded} ${t(lang, 'unlockProgressLabel')}`}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <TactileButton variant="gold" onClick={() => setPackAnim('idle')}>
                      {t(lang, 'collectAll')}
                    </TactileButton>
                  </div>
                )}
              </div>
            )}

            <div className="card-plum p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#E9D5FF]">
              <span className="font-bold">
                {t(lang, 'gachaOddsHeader')}
              </span>
              <span className="font-display font-extrabold text-[#1CCAD8]">
                {t(lang, 'legendaryGuaranteedIn')} {Math.max(0, 50 - state.pityLegendary)} {t(lang, 'cardsLabel')}
              </span>
            </div>

            {/* Seasonal Event Pack */}
            <div className="relative card-gold-glow p-4 space-y-3">
              <span className="absolute -top-2.5 left-3 px-1.5 py-0.5 text-[10px] font-display font-extrabold tag-new">
                {t(lang, 'eventPackTag')} · {seasonDaysLeft} {t(lang, 'daysLeftLabel')}
              </span>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {limitedHero && <HeroPixelPortrait hero={limitedHero} size={56} goldGlow />}
                  <div>
                    <h4 className="font-display font-extrabold text-lg text-[#FFD23F] text-stroke-sm">
                      {t(lang, 'eventPackTitle')}
                    </h4>
                    <p className="text-xs text-[#E9D5FF]">
                      {t(lang, 'limitedHeroicLabel')}: {limitedHero?.name} · {EVENT_PACK_CARDS} {t(lang, 'cardsLabel')}
                    </p>
                    <p className="text-[11px] text-[#B8A6D9]">{t(lang, 'eventRatesLabel')}</p>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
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
                  <div className="text-[11px] text-[#B8A6D9]">
                    20 → 2 {t(lang, 'freePackLabel')} · 50 → +50 {t(lang, 'shardsLabel')} · 100 → +100 {t(lang, 'shardsLabel')}
                  </div>
                </div>
              </div>
              {limitedHero && (
                <div className="text-[11px] text-[#E9D5FF]">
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
                  <p className="text-xs text-[#B8A6D9]">{t(lang, 'singlePackDesc')}</p>
                </div>
                <TactileButton
                  variant="blue"
                  disabled={state.gems < 120}
                  onClick={() => triggerPull(120, 1)}
                >
                  <span className="flex items-center gap-1.5">
                    <PinkGemIcon className="w-4 h-4" />
                    120
                  </span>
                </TactileButton>
              </div>

              <div className="relative card-gold-glow p-4 flex items-center justify-between gap-3">
                <span className="absolute -top-2.5 left-3 px-1.5 py-0.5 text-[10px] font-display font-extrabold tag-new">
                  HOT! -17%
                </span>
                <div>
                  <h4 className="font-display font-extrabold text-lg text-[#FFD23F] text-stroke-sm">
                    {t(lang, 'tenPackTitle')}
                  </h4>
                  <p className="text-xs text-[#E9D5FF]">{t(lang, 'tenPackDesc')}</p>
                </div>
                <TactileButton
                  variant="gold"
                  disabled={state.gems < 1000}
                  onClick={() => triggerPull(1000, 10)}
                >
                  <span className="flex items-center gap-1.5">
                    <PinkGemIcon className="w-4 h-4" />
                    1,000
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
                <div key={pk.id} className="relative card-plum p-3 flex flex-col justify-between gap-2">
                  {firstBonus && (
                    <span className="absolute -top-2 right-2 px-1.5 py-0.2 text-[9px] font-display font-extrabold tag-new">
                      2× FIRST BUY
                    </span>
                  )}
                  <div>
                    <div className="font-display font-extrabold text-base text-[#FF8EC4] text-stroke-sm flex items-center gap-1.5">
                      <PinkGemIcon className="w-4 h-4" />
                      {pk.gems?.toLocaleString('en-US')} GEMS
                    </div>
                    <div className="text-xs text-[#E9D5FF] font-bold mt-0.5">{pk.title}</div>
                    <div className="text-[11px] text-[#B8A6D9]">{pk.desc}</div>
                  </div>
                  <TactileButton
                    variant="blue"
                    onClick={() => setCheckoutProduct(pk)}
                    className="w-full text-sm"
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
                    <p className="text-xs text-[#E9D5FF] mt-1">{offer.desc}</p>
                    <p className="text-[11px] text-[#34D399] font-bold mt-1">
                      +{offer.vipPoints} VIP PTS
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
                <div key={d.id} className="relative card-plum p-3 flex flex-col justify-between gap-2">
                  <span className="absolute -top-2 right-2 px-1.5 py-0.2 text-[9px] font-display font-extrabold tag-new">
                    -40%
                  </span>
                  <div>
                    <div className="font-display font-extrabold text-base text-[#FFD23F] flex items-center gap-1">
                      <Tag className="w-4 h-4 text-[#FB7185]" />
                      {d.title}
                    </div>
                    <p className="text-xs text-[#B8A6D9] mt-1">{d.desc}</p>
                  </div>
                  <TactileButton
                    variant={bought ? 'gray' : state.gems >= d.gemCost ? 'gold' : 'gray'}
                    disabled={bought || state.gems < d.gemCost}
                    onClick={() => onBuyDailyDealWithGems(d.id, d.gemCost, d.reward)}
                    className="w-full text-xs"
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
                  <div className="text-xs text-[#E9D5FF]">
                    Tier 20 Premium Reward: {HERO_BY_ID['coffee_storm']?.name} (Heroic)!
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  {BATTLE_PASS_OFFERS.map((bp) => (
                    <TactileButton
                      key={bp.id}
                      variant={bp.kind === 'pass_premium_plus' ? 'gold' : 'green'}
                      onClick={() => setCheckoutProduct(bp)}
                      className="!px-3 !py-1.5 text-xs"
                    >
                      {bp.kind === 'pass_premium_plus' ? 'PASS+ ($19.99)' : 'PASS ($9.99)'}
                    </TactileButton>
                  ))}
                </div>
              </div>
            ) : (
              <div className="card-gold-glow p-3 font-display font-extrabold text-sm text-[#34D399]">
                {lang === 'vi'
                  ? `★ VÉ CHIẾN ĐẤU CAO CẤP ĐANG KÍCH HOẠT · ĐIỂM: ${state.battlePass.points} XP`
                  : `★ GUILD BATTLE PASS PREMIUM ACTIVE · POINTS: ${state.battlePass.points} XP`}
              </div>
            )}

            {/* Seasonal Missions */}
            <div className="card-plum p-3 space-y-2">
              <div className="font-display font-extrabold text-xs text-[#FFD23F]">
                {lang === 'vi' ? 'NHIỆM VỤ MÙA GIẢI (NHẬN ĐIỂM VÉ CHIẾN ĐẤU)' : 'SEASONAL MISSIONS (EARN PASS XP)'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {BATTLE_PASS_MISSIONS.map((m) => {
                  const prog = state.battlePass.missionsCompleted[m.id] ?? 0;
                  const claimed = state.battlePass.missionsClaimed.includes(m.id);
                  const ready = prog >= m.target && !claimed;
                  return (
                    <div key={m.id} className="bg-[#12081F] border border-[#09040F] p-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#F4ECFF]">{m.label}</div>
                        <div className="text-[10px] text-[#34D399]">
                          {Math.min(prog, m.target)}/{m.target} · +{m.points} XP
                        </div>
                      </div>
                      <TactileButton
                        variant={ready ? 'green' : 'gray'}
                        disabled={!ready}
                        onClick={() => onClaimMission(m.id, m.points)}
                        className="!px-2.5 !py-1 text-[10px]"
                      >
                        {claimed ? 'DONE' : ready ? 'CLAIM' : 'IN PROG'}
                      </TactileButton>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 20 Reward Tiers */}
            <div className="max-h-56 overflow-y-auto parchment-scroll space-y-1.5 pr-1">
              {BATTLE_PASS_TIERS.map((tier) => {
                const unlocked = state.battlePass.points >= tier.pointsNeeded;
                const freeClaimed = state.battlePass.claimedFreeLevels.includes(tier.level);
                const premClaimed = state.battlePass.claimedPremiumLevels.includes(tier.level);
                return (
                  <div
                    key={tier.level}
                    className={`p-2 flex items-center justify-between gap-2 text-xs ${
                      unlocked ? 'card-plum' : 'bg-[#12081F] border border-[#09040F] opacity-65'
                    }`}
                  >
                    <span className="font-display font-extrabold text-[#FFD23F] w-14">
                      LV.{tier.level}
                    </span>
                    <div className="flex-1 flex items-center justify-between gap-2">
                      <span>{t(lang, 'freeLabel')}: {tier.freeLabel}</span>
                      <TactileButton
                        variant={unlocked && !freeClaimed ? 'green' : 'gray'}
                        disabled={!unlocked || freeClaimed}
                        onClick={() => onClaimBattlePassTier(tier.level, 'free')}
                        className="!px-2 !py-0.5 text-[10px]"
                      >
                        {freeClaimed ? 'CLAIMED' : 'CLAIM'}
                      </TactileButton>
                    </div>
                    <div className="flex-1 flex items-center justify-between gap-2 border-l border-[#3B2161] pl-2">
                      <span className="text-[#FF8EC4]">{t(lang, 'premLabel')}: {tier.premiumShards ? t(lang, 'bpLv20Reward') : tier.premiumLabel}</span>
                      <TactileButton
                        variant={
                          unlocked && state.battlePass.premiumUnlocked && !premClaimed
                            ? 'gold'
                            : 'gray'
                        }
                        disabled={!unlocked || !state.battlePass.premiumUnlocked || premClaimed}
                        onClick={() => onClaimBattlePassTier(tier.level, 'premium')}
                        className="!px-2 !py-0.5 text-[10px]"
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

        <div className="text-[11px] text-[#B8A6D9] text-center font-semibold">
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
            className="w-full max-w-sm panel-angular p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-[#34D399] font-display font-extrabold text-sm">
              <ShieldCheck className="w-5 h-5" />
              <span>{t(lang, 'inAppCheckoutTitle')}</span>
            </div>
            <div className="card-gold-glow p-3 space-y-1">
              <div className="font-display font-extrabold text-lg text-[#FFD23F]">
                {checkoutProduct.title}
              </div>
              <div className="text-xs text-[#E9D5FF]">{checkoutProduct.desc}</div>
              <div className="text-xs font-bold text-[#34D399]">
                +{checkoutProduct.vipPoints} VIP Loyalty Points
              </div>
            </div>
            <div className="flex items-center justify-between font-display font-extrabold text-xl">
              <span className="text-[#B8A6D9]">{t(lang, 'totalLabel')}:</span>
              <span className="text-[#FFD23F]">${checkoutProduct.priceUsd.toFixed(2)} USD</span>
            </div>
            <div className="flex gap-2">
              <TactileButton
                variant="gray"
                onClick={() => setCheckoutProduct(null)}
                className="flex-1 text-xs"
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
                className="flex-1 text-sm"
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
