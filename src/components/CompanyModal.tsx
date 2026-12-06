import React, { useMemo, useState } from 'react';
import { CountryId, GameState, RelicId } from '../types/game';
import { COUNTRIES, COUNTRY_BY_ID } from '../data/countries';
import { RELICS } from '../data/shop';
import {
  formatExactMoney,
  formatMoney,
  getBranchIncomePerSec,
  getCountryUnlockProgressForBranches,
  leaderboardBots,
  mondayWeekKey,
  playerRank,
  previewSale,
  relicUpgradeCost,
} from '../utils/balance';
import { getCountryName, t } from '../utils/i18n';
import { sfx } from '../utils/sound';
import { GameIcon, StatChip, TactileButton, WoodModal } from './ChunkyUI';
import { RichText } from './RichText';
import { VipAvatar } from './VipFrames';

interface CompanyModalProps {
  state: GameState;
  onClose: () => void;
  onSwitchCompany: (country: CountryId) => void;
  onSellCompany: (country: CountryId) => void;
  onBuyRelic: (relicId: RelicId) => void;
  onClaimMail: (mailId: string) => void;
  onViewLeaderboard: () => void;
}

type Tab = 'companies' | 'leaderboard' | 'relics' | 'mail';

// Relic id -> text-pack key suffix (relic_<suffix>_name/_desc).
const RELIC_PACK_KEYS: Record<string, string> = {
  golden_charter: 'income',
  iron_contract: 'hp',
  audit_bounty: 'atk',
  turbo_clock: 'crit',
  midnight_vault: 'offline',
  guild_discount: 'shard',
};

export const CompanyModal: React.FC<CompanyModalProps> = ({
  state,
  onClose,
  onSwitchCompany,
  onSellCompany,
  onBuyRelic,
  onClaimMail,
  onViewLeaderboard,
}) => {
  const lang = state.language;
  const vi = lang === 'vi';
  const [tab, setTab] = useState<Tab>('companies');
  const [board, setBoard] = useState<'weekly' | 'alltime'>('weekly');
  const [sellModalCountry, setSellModalCountry] = useState<CountryId | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);

  const activeCompanies = COUNTRIES.filter((c) => state.branches[c.id]?.unlocked && !state.branches[c.id]?.sold);
  const unclaimedMail = state.mail.filter((m) => !m.claimed).length;

  const weekKey = mondayWeekKey(Date.now());
  const weeklyBots = useMemo(() => leaderboardBots(weekKey, false), [weekKey]);
  const allBots = useMemo(() => leaderboardBots('alltime', true), []);
  const bots = board === 'weekly' ? weeklyBots : allBots;
  const playerScore = board === 'weekly' ? state.prestigeWeekly : state.prestige;
  const rank = playerRank(playerScore, bots);
  const boardRows = useMemo(() => {
    const rows = [...bots, { name: state.account.managerName || 'Boss', prestige: playerScore, isPlayer: true }]
      .sort((a, b) => b.prestige - a.prestige)
      .slice(0, 12);
    return rows;
  }, [bots, playerScore, state.account.managerName]);

  const tabBtn = (id: Tab, label: React.ReactNode, badge?: number) => (
    <button
      key={id}
      onClick={() => {
        sfx.click();
        setTab(id);
        if (id === 'leaderboard') onViewLeaderboard();
      }}
      className={`relative px-2.5 py-1 rounded-lg border-2 border-[#4C3575] text-[13px] font-display font-bold leading-tight text-center cursor-pointer active:translate-y-0.5 ${
        tab === id ? 'bg-[#3A2560] text-[#FFD23F] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_2px_0_#09040F]' : 'bg-[#2A1B4A] text-[#F4ECFF]'
      }`}
    >
      {label}
      {badge ? (
        <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E53935] border border-[#09040F] text-white text-[10px] leading-none font-extrabold flex items-center justify-center">
          {badge}
        </span>
      ) : null}
    </button>
  );

  const sellCountryDef = sellModalCountry ? COUNTRY_BY_ID[sellModalCountry] : null;
  const sellPreview = sellModalCountry ? previewSale(state, sellModalCountry) : null;

  return (
    <WoodModal title={t(lang, 'companyTitle')} onClose={onClose} maxWidth="max-w-3xl" lang={lang}>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {tabBtn('companies', <span className="inline-flex items-center gap-1"><GameIcon name="briefcase" className="w-3.5 h-3.5" />{t(lang, 'tabCompanies')}</span>)}
            {tabBtn('leaderboard', <span className="inline-flex items-center gap-1"><GameIcon name="trophy" className="w-3.5 h-3.5" />{t(lang, 'tabLeaderboard')}</span>)}
            {tabBtn('relics', <span className="inline-flex items-center gap-1"><GameIcon name="matk" className="w-3.5 h-3.5" />{t(lang, 'tabRelics')}</span>)}
            {tabBtn('mail', <span className="inline-flex items-center gap-1"><GameIcon name="mail" className="w-3.5 h-3.5" />{t(lang, 'tabMail')}</span>, unclaimedMail)}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[13px] font-display font-bold">
            <StatChip icon="star" value={state.prestige.toLocaleString()} label={t(lang, 'prestigeStars')} color="#FFD23F" iconClass="w-4 h-4" textClass="text-[13px] font-display" />
            <StatChip icon="shield" value={state.insuranceCash.toLocaleString()} label={t(lang, 'insuranceCashLabel')} color="#7DD3FC" iconClass="w-4 h-4" textClass="text-[13px] font-display" />
            {state.titleId === 'weekly_tycoon' && (
              <span className="inline-flex items-center gap-1 text-[12px] text-[#FFD23F]"><GameIcon name="crown" className="w-4 h-4" />{t(lang, 'weeklyTycoonTitle')}</span>
            )}
          </div>
        </div>

        {tab === 'companies' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {COUNTRIES.map((c) => {
              const b = state.branches[c.id];
              if (!b) return null;
              const isActive = state.activeCountry === c.id && !b.sold;
              const preview = previewSale(state, c.id);
              const rate = b.unlocked && !b.sold
                ? getBranchIncomePerSec(state, {
                    country: c.id,
                    rooms: isActive ? state.rooms : b.rooms,
                    inheritedSpeedPerRoom: b.inheritedSpeedPerRoom ?? 0,
                  })
                : 0;
              const cashHere = isActive ? state.cash : b.cash;
              return (
                <div key={c.id} className="card-plum p-2.5 flex flex-col justify-between gap-1.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1.5 flex-wrap">
                      <div className="font-display font-bold text-[15px] text-[#FFD23F] leading-tight break-words min-w-0">
                        {c.flag} {getCountryName(lang, c)}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {isActive && <span className="text-[11px] font-bold bg-[#34C759] text-[#09040F] px-1.5 py-0.5 rounded leading-tight">{t(lang, 'activeCompany')}</span>}
                        {b.sold && <span className="text-[11px] font-bold bg-[#E53935] text-white px-1.5 py-0.5 rounded leading-tight">{t(lang, 'soldCompany')}</span>}
                        {!b.unlocked && (
                          <span className="inline-flex items-center gap-1 bg-[#3B2A5A] px-1.5 py-0.5 rounded text-[11px] text-[#B8A6D9] tabular-nums">
                            <GameIcon name="lock" className="w-3.5 h-3.5" />
                            {getCountryUnlockProgressForBranches(state.branches, c.id).clearedStage}/30
                          </span>
                        )}
                      </div>
                    </div>
                    {b.unlocked && !b.sold && (
                      <div className="text-[12px] font-semibold text-[#B8A6D9] tabular-nums leading-snug">
                        {formatMoney(cashHere)} · {formatMoney(rate)}/s · {t(lang, 'campaignCleared')} {b.highestStageCleared}/30
                        {(b.inheritedSpeedPerRoom ?? 0) > 0 && (
                          <span className="text-[#34D399]"> · {t(lang, 'sell_speed_split').replace('{amount}', formatMoney(b.inheritedSpeedPerRoom))}</span>
                        )}
                      </div>
                    )}
                    {b.unlocked && !b.sold && !preview.sellable && (
                      <div className="text-[11px] text-[#8B7BB8] leading-snug">{t(lang, 'sellLockedHint')}</div>
                    )}
                  </div>
                  {b.unlocked && !b.sold && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {!isActive && (
                        <TactileButton variant="blue" onClick={() => onSwitchCompany(c.id)} className="!px-2.5 !py-1 !min-h-[30px] text-[12px]">
                          {t(lang, 'switchCompany')}
                        </TactileButton>
                      )}
                      {preview.sellable && activeCompanies.length >= 2 && (
                        <TactileButton variant="gold" onClick={() => setSellModalCountry(c.id)} className="!px-2.5 !py-1 !min-h-[30px] text-[12px]">
                          {t(lang, 'sellCompany')}
                        </TactileButton>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'leaderboard' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setBoard('weekly')}
                  className={`px-2.5 py-1 rounded-lg border-2 border-[#4C3575] text-[12px] font-display font-bold cursor-pointer ${board === 'weekly' ? 'bg-[#3A2560] text-[#FFD23F] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_2px_0_#09040F]' : 'bg-[#2A1B4A] text-[#F4ECFF]'}`}
                >
                  {t(lang, 'weeklyBoard')}
                </button>
                <button
                  onClick={() => setBoard('alltime')}
                  className={`px-2.5 py-1 rounded-lg border-2 border-[#4C3575] text-[12px] font-display font-bold cursor-pointer ${board === 'alltime' ? 'bg-[#3A2560] text-[#FFD23F] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_2px_0_#09040F]' : 'bg-[#2A1B4A] text-[#F4ECFF]'}`}
                >
                  {t(lang, 'allTimeBoard')}
                </button>
              </div>
              <div className="flex items-center gap-2 text-[12px] font-bold text-[#FFD23F]">
                <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={state.vipFrameId} size={26} />
                <span>{t(lang, 'yourRank')}: #{rank}</span>
                <StatChip icon="star" value={playerScore.toLocaleString()} label={t(lang, 'prestigeStars')} color="#FFD23F" iconClass="w-3.5 h-3.5" textClass="text-[12px]" />
                <TactileButton variant="gray" onClick={() => setShowRulesModal(true)} className="!px-2 !py-0.5 !min-h-[28px] text-[11px]">
                  {vi ? 'Thể lệ' : 'Rules'}
                </TactileButton>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              {boardRows.map((row, i) => (
                <div
                  key={row.name + i}
                  className={`flex items-center justify-between gap-2 px-2 py-1 border border-[#09040F] text-[12px] font-bold ${
                    row.isPlayer ? 'bg-[#FFD23F] text-[#241533]' : 'bg-[#1B1030] text-[#F4ECFF]'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span className="shrink-0 w-6">#{i + 1}</span>
                    {row.isPlayer && <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={state.vipFrameId} size={22} />}
                    <span className="truncate">
                      {row.name}
                      {row.isPlayer && state.profileFrame === 'gold' ? ' 🥇' : row.isPlayer && state.profileFrame === 'silver' ? ' 🥈' : ''}
                    </span>
                  </span>
                  <StatChip icon="star" value={row.prestige.toLocaleString()} label="Prestige" color="#FFD23F" iconClass="w-3.5 h-3.5" textClass="text-[11px]" className="shrink-0" />
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'relics' && (
          <div className="space-y-1.5">
            <p className="text-[12px] text-[#B8A6D9] font-semibold">{t(lang, 'relicShopHint')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {RELICS.map((r) => {
                const lv = state.relics[r.id] ?? 0;
                const maxed = lv >= r.maxLevel;
                const cost = relicUpgradeCost(r, lv);
                const afford = state.insuranceCash >= cost;
                const packKey = RELIC_PACK_KEYS[r.id];
                return (
                  <div key={r.id} className="card-plum p-2 flex items-center justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-display font-bold text-[14px] text-[#FFD23F] leading-tight">
                        {packKey ? t(lang, `relic_${packKey}_name`) : vi ? r.nameVi ?? r.name : r.name}
                        <span className="ml-1.5 text-[11px] font-semibold text-[#B8A6D9]">
                          {t(lang, r.tier === 'common' ? 'tierCommon' : r.tier === 'rare' ? 'tierRare' : 'tierLegendary')} · Lv.{lv}/{r.maxLevel}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#B8A6D9] leading-snug">
                        {packKey ? <RichText text={t(lang, `relic_${packKey}_desc`)} /> : vi ? r.descVi ?? r.desc : r.desc}
                      </div>
                    </div>
                    <TactileButton
                      variant={maxed ? 'gray' : afford ? 'green' : 'gray'}
                      disabled={maxed || !afford}
                      onClick={() => onBuyRelic(r.id)}
                      className="!px-2.5 !py-1 !min-h-[30px] text-[12px] shrink-0"
                    >
                      {maxed ? t(lang, 'maxedLabel') : (
                        <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="shield" className="w-3.5 h-3.5" />{cost.toLocaleString()}</span>
                      )}
                    </TactileButton>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'mail' && (
          <div className="space-y-1.5">
            {state.mail.length === 0 && (
              <p className="text-[13px] text-[#B8A6D9] font-semibold py-4 text-center">{t(lang, 'mail_empty')}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[...state.mail].reverse().map((m) => (
                <div key={m.id} className="card-plum p-2.5 space-y-1">
                  <div className="font-display font-bold text-[14px] text-[#FFD23F]">{vi ? m.titleVi : m.titleEn}</div>
                  <p className="text-[12px] text-[#F4ECFF] leading-snug">{vi ? m.bodyVi : m.bodyEn}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <span className="text-[12px] font-bold text-[#7DD3FC] tabular-nums">
                      <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="gem" className="w-3.5 h-3.5" />+{m.gems.toLocaleString()}</span>
                      {m.frame === 'gold' ? ' · 🥇' : m.frame === 'silver' ? ' · 🥈' : ''}
                      {m.titleId === 'weekly_tycoon' ? ` · 👑 ${t(lang, 'weeklyTycoonTitle')}` : ''}
                    </span>
                    {m.claimed ? (
                      <span className="text-[12px] font-bold text-[#34D399]">{t(lang, 'claimedLabel')}</span>
                    ) : (
                      <TactileButton variant="green" onClick={() => onClaimMail(m.id)} className="!px-2.5 !py-1 !min-h-[28px] text-[12px]">
                        {t(lang, 'mail_claim')}
                      </TactileButton>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {sellModalCountry && sellCountryDef && sellPreview && (
        <WoodModal
          title={`${t(lang, 'sellCompany')} — ${sellCountryDef.flag} ${getCountryName(lang, sellCountryDef)}`}
          onClose={() => setSellModalCountry(null)}
          maxWidth="max-w-md"
          lang={lang}
        >
          <div className="space-y-2.5">
            <div className="card-plum p-2.5 space-y-1.5 text-[12px] text-[#B8A6D9]">
              <div className="font-display font-bold text-[13px] text-[#FFD23F]">{t(lang, 'sellPreview')}</div>
              <div className="flex flex-wrap items-center gap-3">
                <StatChip icon="star" value={`+${sellPreview.prestige.toLocaleString()}`} label={t(lang, 'prestigeStars')} color="#FFD23F" iconClass="w-4 h-4" textClass="text-[12px]" />
                <StatChip icon="shield" value={`+${sellPreview.insurance.toLocaleString()}`} label={t(lang, 'insuranceCashLabel')} color="#7DD3FC" iconClass="w-4 h-4" textClass="text-[12px]" />
                <StatChip icon="income" value={`+${formatMoney(sellPreview.speedPerRoomEach)}/s`} label={t(lang, 'speedSplitLabel')} color="#34D399" iconClass="w-4 h-4" textClass="text-[12px]" />
              </div>
            </div>
            <div className="rounded-lg bg-[#2A0A0A] border border-red-900 p-2.5 space-y-1">
              <div className="font-display font-bold text-[14px] text-red-300">{t(lang, 'sell_confirm_title')}</div>
              <p className="text-[12px] text-[#F4ECFF] leading-snug">
                {t(lang, 'sell_confirm_body')
                  .replace('{stars}', sellPreview.prestige.toLocaleString())
                  .replace('{insurance}', sellPreview.insurance.toLocaleString())}
              </p>
            </div>
            <div className="flex gap-2">
              <TactileButton
                variant="red"
                onClick={() => {
                  const target = sellModalCountry;
                  setSellModalCountry(null);
                  onSellCompany(target);
                }}
                className="flex-1 text-[13px]"
              >
                {t(lang, 'confirmSell')}
              </TactileButton>
              <TactileButton variant="gray" onClick={() => setSellModalCountry(null)} className="flex-1 text-[13px]">
                {t(lang, 'cancelLabel')}
              </TactileButton>
            </div>
          </div>
        </WoodModal>
      )}

      {showRulesModal && (
        <WoodModal title={vi ? 'Thể lệ & Giải thưởng' : 'Rules & Rewards'} onClose={() => setShowRulesModal(false)} maxWidth="max-w-md" lang={lang}>
          <div className="space-y-2 text-[12px] leading-snug">
            <p className="text-[#E9D5FF]">{t(lang, 'weeklyRewardHint')}</p>
            <p className="text-[#B8A6D9]">{t(lang, 'prestige_desc')}</p>
          </div>
        </WoodModal>
      )}
    </WoodModal>
  );
};

interface BranchChoiceModalProps {
  state: GameState;
  newCountry: CountryId;
  oldCountry: CountryId;
  onSellAndOpen: () => void;
  onKeepAndOpen: () => void;
  onCancel: () => void;
}

// Sell-or-Keep decision shown when opening a new branch.
export const BranchChoiceModal: React.FC<BranchChoiceModalProps> = ({
  state,
  newCountry,
  oldCountry,
  onSellAndOpen,
  onKeepAndOpen,
  onCancel,
}) => {
  const lang = state.language;
  const hypothetical: GameState = {
    ...state,
    branches: {
      ...state.branches,
      [newCountry]: { ...state.branches[newCountry], unlocked: true, sold: false },
    },
  };
  const preview = previewSale(hypothetical, oldCountry);
  const newDef = COUNTRY_BY_ID[newCountry];
  const oldDef = COUNTRY_BY_ID[oldCountry];
  return (
    <WoodModal title={t(lang, 'branch_open')} onClose={onCancel} maxWidth="max-w-lg" lang={lang}>
      <div className="space-y-2">
        <p className="text-[13px] font-semibold text-[#F4ECFF]">
          {t(lang, 'branchChoiceDesc')} {newDef?.flag} {newDef ? getCountryName(lang, newDef) : newCountry}
        </p>
        <div className="card-plum p-2.5 space-y-1 text-[12px] text-[#B8A6D9]">
          <div className="font-display font-bold text-[#FFD23F] text-[14px]">
            {oldDef?.flag} {oldDef ? getCountryName(lang, oldDef) : oldCountry} · {t(lang, 'companyScale')}: {preview.scale}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <StatChip icon="star" value={`+${preview.prestige.toLocaleString()}`} label={t(lang, 'prestigeStars')} color="#FFD23F" iconClass="w-4 h-4" textClass="text-[12px]" />
            <StatChip icon="shield" value={`+${preview.insurance.toLocaleString()}`} label={t(lang, 'insuranceCashLabel')} color="#7DD3FC" iconClass="w-4 h-4" textClass="text-[12px]" />
          </div>
          <div>{t(lang, 'sell_speed_split').replace('{amount}', formatExactMoney(preview.speedPerRoomEach, lang))}</div>
          <div>{t(lang, 'shardRefundNote')}</div>
          <p className="text-[11px] text-[#8B7BB8]">{t(lang, 'prestige_desc')}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="space-y-1">
            <TactileButton variant="gold" onClick={onSellAndOpen} className="w-full !py-1.5 text-[14px]">
              {t(lang, 'sellAndOpen')}
            </TactileButton>
            <p className="text-[11px] text-[#B8A6D9] leading-snug">{t(lang, 'branch_sell_desc')}</p>
            <p className="text-[11px] text-[#FB7185] leading-snug">👩‍💼 {t(lang, 'sec_branch_warn')}</p>
          </div>
          <div className="space-y-1">
            <TactileButton variant="blue" onClick={onKeepAndOpen} className="w-full !py-1.5 text-[14px]">
              {t(lang, 'keepAndOpen')}
            </TactileButton>
            <p className="text-[11px] text-[#B8A6D9] leading-snug">{t(lang, 'branch_keep_desc')}</p>
          </div>
        </div>
        <TactileButton variant="gray" onClick={onCancel} className="w-full !py-1.5 text-[13px]">
          {t(lang, 'branch_sell_later')}
        </TactileButton>
        <p className="text-[11px] text-[#8B7BB8]">{t(lang, 'keepNote')}</p>
      </div>
    </WoodModal>
  );
};
