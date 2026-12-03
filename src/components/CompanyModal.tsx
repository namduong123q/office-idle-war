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
  const [confirmSell, setConfirmSell] = useState<CountryId | null>(null);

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
      .slice(0, 15);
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
      className={`relative px-3 py-2 rounded-lg border-2 border-[#4C3575] text-[22px] sm:text-[24px] font-display font-extrabold leading-tight text-center break-words cursor-pointer active:translate-y-0.5 ${
        tab === id ? 'bg-[#FFD23F] text-[#241533]' : 'bg-[#2A1B4A] text-[#F4ECFF]'
      }`}
    >
      {label}
      {badge ? (
        <span className="absolute -top-2 -right-2 min-w-[36px] h-[36px] px-1 rounded-full bg-[#E53935] border-2 border-[#09040F] text-white text-[20px] leading-none font-extrabold flex items-center justify-center">
          {badge}
        </span>
      ) : null}
    </button>
  );

  return (
    <WoodModal title={t(lang, 'companyTitle')} onClose={onClose} maxWidth="max-w-3xl" lang={lang}>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-[28px] font-display font-extrabold">
          <StatChip icon="star" value={state.prestige.toLocaleString()} label={t(lang, 'prestigeStars')} color="#FFD23F" iconClass="w-7 h-7" textClass="text-[28px] font-display" />
          <StatChip icon="shield" value={state.insuranceCash.toLocaleString()} label={t(lang, 'insuranceCashLabel')} color="#7DD3FC" iconClass="w-7 h-7" textClass="text-[28px] font-display" />
          {state.titleId === 'weekly_tycoon' && (
            <span className="inline-flex items-center gap-1.5 text-[#FFD23F]"><GameIcon name="crown" className="w-7 h-7" />{t(lang, 'weeklyTycoonTitle')}</span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 pb-1">
          {tabBtn('companies', <span className="inline-flex items-center gap-1.5"><GameIcon name="briefcase" className="w-5 h-5" />{t(lang, 'tabCompanies')}</span>)}
          {tabBtn('leaderboard', <span className="inline-flex items-center gap-1.5"><GameIcon name="trophy" className="w-5 h-5" />{t(lang, 'tabLeaderboard')}</span>)}
          {tabBtn('relics', <span className="inline-flex items-center gap-1.5"><GameIcon name="matk" className="w-5 h-5" />{t(lang, 'tabRelics')}</span>)}
          {tabBtn('mail', <span className="inline-flex items-center gap-1.5"><GameIcon name="mail" className="w-5 h-5" />{t(lang, 'tabMail')}</span>, unclaimedMail)}
        </div>

        {tab === 'companies' && (
          <div className="space-y-2">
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
                <div key={c.id} className="card-plum p-3 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 flex-wrap">
                    <div className="font-display font-extrabold text-[28px] sm:text-[32px] text-[#FFD23F] leading-tight break-words min-w-0">
                      {c.flag} {getCountryName(lang, c)}
                      {isActive && <span className="ml-2 text-[20px] bg-[#34C759] text-[#09040F] px-2 py-1 rounded leading-tight">{t(lang, 'activeCompany')}</span>}
                      {b.sold && <span className="ml-2 text-[20px] bg-[#E53935] text-white px-2 py-1 rounded leading-tight">{t(lang, 'soldCompany')}</span>}
                      {!b.unlocked && (
                        <span className="ml-2 inline-flex items-center gap-1 bg-[#3B2A5A] px-2 py-1 rounded leading-tight">
                          <GameIcon name="lock" className="w-5 h-5" />
                          <span className="text-[20px] text-[#B8A6D9] tabular-nums">{getCountryUnlockProgressForBranches(state.branches, c.id).clearedStage}/30</span>
                        </span>
                      )}
                    </div>
                    {b.unlocked && !b.sold && (
                      <div className="text-[22px] font-bold text-[#B8A6D9] tabular-nums">
                        {formatMoney(cashHere)} · {formatMoney(rate)}/s · {t(lang, 'campaignCleared')} {b.highestStageCleared}/30
                        {(b.inheritedSpeedPerRoom ?? 0) > 0 && (
                          <span className="text-[#34D399]"> · {t(lang, 'sell_speed_split').replace('{amount}', formatMoney(b.inheritedSpeedPerRoom))}</span>
                        )}
                      </div>
                    )}
                  </div>
                  {b.unlocked && !b.sold && (
                    <div className="flex flex-wrap gap-1.5">
                      {!isActive && (
                        <TactileButton variant="blue" onClick={() => onSwitchCompany(c.id)} className="!px-2.5 !py-1 text-[22px]">
                          {t(lang, 'switchCompany')}
                        </TactileButton>
                      )}
                      {preview.sellable && activeCompanies.length >= 2 && (
                        confirmSell === c.id ? (
                          <>
                            <div className="w-full rounded-lg bg-[#2A0A0A] border border-red-900 p-2">
                              <div className="font-display font-extrabold text-[24px] text-red-300">{t(lang, 'sell_confirm_title')}</div>
                              <p className="text-[22px] text-[#F4ECFF] font-semibold">
                                {t(lang, 'sell_confirm_body')
                                  .replace('{stars}', preview.prestige.toLocaleString())
                                  .replace('{insurance}', preview.insurance.toLocaleString())}
                              </p>
                            </div>
                            <TactileButton
                              variant="red"
                              onClick={() => {
                                setConfirmSell(null);
                                onSellCompany(c.id);
                              }}
                              className="!px-2.5 !py-1 text-[22px]"
                            >
                              {t(lang, 'confirmSell')}
                            </TactileButton>
                            <TactileButton variant="gray" onClick={() => setConfirmSell(null)} className="!px-2.5 !py-1 text-[22px]">
                              {t(lang, 'cancelLabel')}
                            </TactileButton>
                          </>
                        ) : (
                          <TactileButton variant="gold" onClick={() => setConfirmSell(c.id)} className="!px-2.5 !py-1 text-[22px]">
                            {t(lang, 'sellCompany')}
                          </TactileButton>
                        )
                      )}
                    </div>
                  )}
                  {b.unlocked && !b.sold && preview.sellable && (
                    <div className="text-[22px] text-[#B8A6D9] font-semibold">
                      <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        <span>{t(lang, 'sellPreview')}:</span>
                        <StatChip icon="star" value={`+${preview.prestige.toLocaleString()}`} label={t(lang, 'prestigeStars')} color="#FFD23F" iconClass="w-5 h-5" textClass="text-[22px]" />
                        <StatChip icon="shield" value={`+${preview.insurance.toLocaleString()}`} label={t(lang, 'insuranceCashLabel')} color="#7DD3FC" iconClass="w-5 h-5" textClass="text-[22px]" />
                        <StatChip icon="income" value={`+${formatMoney(preview.speedPerRoomEach)}/s`} label={t(lang, 'speedSplitLabel')} color="#34D399" iconClass="w-5 h-5" textClass="text-[22px]" />
                      </span>
                    </div>
                  )}
                  {b.unlocked && !b.sold && !preview.sellable && (
                    <div className="text-[22px] text-[#8B7BB8] font-semibold">{t(lang, 'sellLockedHint')}</div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'leaderboard' && (
          <div className="space-y-2">
            <div className="flex gap-1.5">
              <button
                onClick={() => setBoard('weekly')}
                className={`px-2.5 py-1 rounded-lg border-2 border-[#4C3575] text-[22px] font-display font-extrabold cursor-pointer ${board === 'weekly' ? 'bg-[#FFD23F] text-[#241533]' : 'bg-[#2A1B4A] text-[#F4ECFF]'}`}
              >
                {t(lang, 'weeklyBoard')}
              </button>
              <button
                onClick={() => setBoard('alltime')}
                className={`px-2.5 py-1 rounded-lg border-2 border-[#4C3575] text-[22px] font-display font-extrabold cursor-pointer ${board === 'alltime' ? 'bg-[#FFD23F] text-[#241533]' : 'bg-[#2A1B4A] text-[#F4ECFF]'}`}
              >
                {t(lang, 'allTimeBoard')}
              </button>
            </div>
            <div className="text-[24px] font-bold text-[#FFD23F] flex flex-wrap items-center gap-2">
              <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={state.vipFrameId} size={36} />
              <span className="inline-flex items-center gap-2">
                {t(lang, 'yourRank')}: #{rank}
                <StatChip icon="star" value={playerScore.toLocaleString()} label={t(lang, 'prestigeStars')} color="#FFD23F" iconClass="w-5 h-5" textClass="text-[22px]" />
              </span>
            </div>
            <div className="space-y-1">
              {boardRows.map((row, i) => (
                <div
                  key={row.name + i}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 border-2 border-[#09040F] text-[24px] font-bold ${
                    row.isPlayer ? 'bg-[#FFD23F] text-[#241533]' : 'bg-[#1B1030] text-[#F4ECFF]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="shrink-0">#{i + 1}</span>
                    {row.isPlayer && <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={state.vipFrameId} size={36} />}
                    <span className="truncate">
                      {row.name}
                      {row.isPlayer && state.profileFrame === 'gold' ? ' 🥇' : row.isPlayer && state.profileFrame === 'silver' ? ' 🥈' : ''}
                    </span>
                  </span>
                  <StatChip icon="star" value={row.prestige.toLocaleString()} label="Prestige" color="#FFD23F" iconClass="w-5 h-5" textClass="text-[20px]" className="shrink-0" />
                </div>
              ))}
            </div>
            <p className="text-[22px] text-[#B8A6D9] font-semibold">{t(lang, 'weeklyRewardHint')}</p>
            <p className="text-[22px] text-[#8B7BB8] font-semibold">{t(lang, 'prestige_desc')}</p>
          </div>
        )}

        {tab === 'relics' && (
          <div className="space-y-2">
            <p className="text-[22px] text-[#B8A6D9] font-semibold">{t(lang, 'relicShopHint')}</p>
            {RELICS.map((r) => {
              const lv = state.relics[r.id] ?? 0;
              const maxed = lv >= r.maxLevel;
              const cost = relicUpgradeCost(r, lv);
              const afford = state.insuranceCash >= cost;
              const packKey = RELIC_PACK_KEYS[r.id];
              return (
                <div key={r.id} className="card-plum p-3 flex flex-wrap items-center justify-between gap-2 flex-wrap">
                  <div className="min-w-0">
                    <div className="font-display font-extrabold text-[28px] text-[#FFD23F]">
                      {packKey ? t(lang, `relic_${packKey}_name`) : vi ? r.nameVi ?? r.name : r.name}
                      <span className="ml-2 text-[20px] text-[#B8A6D9]">{t(lang, r.tier === 'common' ? 'tierCommon' : r.tier === 'rare' ? 'tierRare' : 'tierLegendary')} · {t(lang, 'level')} {lv}/{r.maxLevel}</span>
                    </div>
                    <div className="text-[22px] text-[#B8A6D9] font-semibold">
                      {packKey ? <RichText text={t(lang, `relic_${packKey}_desc`)} /> : vi ? r.descVi ?? r.desc : r.desc}
                    </div>
                  </div>
                  <TactileButton
                    variant={maxed ? 'gray' : afford ? 'green' : 'gray'}
                    disabled={maxed || !afford}
                    onClick={() => onBuyRelic(r.id)}
                    className="!px-3 !py-1.5 text-[22px] shrink-0"
                  >
                    {maxed ? t(lang, 'maxedLabel') : (
                      <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="shield" className="w-5 h-5" />{cost.toLocaleString()}</span>
                    )}
                  </TactileButton>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'mail' && (
          <div className="space-y-2">
            <div className="font-display font-extrabold text-[26px] text-[#FFD23F]">{t(lang, 'mail_title')}</div>
            {state.mail.length === 0 && (
              <p className="text-[28px] text-[#B8A6D9] font-semibold">{t(lang, 'mail_empty')}</p>
            )}
            {[...state.mail].reverse().map((m) => (
              <div key={m.id} className="card-plum p-3 space-y-1">
                <div className="font-display font-extrabold text-[28px] text-[#FFD23F]">{vi ? m.titleVi : m.titleEn}</div>
                <p className="text-[24px] text-[#F4ECFF] font-semibold">{vi ? m.bodyVi : m.bodyEn}</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[22px] font-bold text-[#7DD3FC] tabular-nums">
                    <span className="inline-flex items-center gap-1 tabular-nums"><GameIcon name="gem" className="w-5 h-5" />+{m.gems.toLocaleString()}</span>
                    {m.frame === 'gold' ? ' · 🥇' : m.frame === 'silver' ? ' · 🥈' : ''}
                    {m.titleId === 'weekly_tycoon' ? ` · 👑 ${t(lang, 'weeklyTycoonTitle')}` : ''}
                  </span>
                  {m.claimed ? (
                    <span className="text-[22px] font-extrabold text-[#34D399]">{t(lang, 'claimedLabel')}</span>
                  ) : (
                    <TactileButton variant="green" onClick={() => onClaimMail(m.id)} className="!px-3 !py-1 text-[22px]">
                      {t(lang, 'mail_claim')}
                    </TactileButton>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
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
  // Preview as if the new branch were already open: it counts as a
  // remaining company receiving its share of the speed-split.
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
      <div className="space-y-3">
        <p className="text-[28px] font-semibold text-[#F4ECFF]">
          {t(lang, 'branchChoiceDesc')} {newDef?.flag} {newDef ? getCountryName(lang, newDef) : newCountry}
        </p>
        <div className="card-plum p-3 space-y-1 text-[24px] font-semibold text-[#B8A6D9]">
          <div className="font-display font-extrabold text-[#FFD23F] text-[28px]">
            {oldDef?.flag} {oldDef ? getCountryName(lang, oldDef) : oldCountry} · {t(lang, 'companyScale')}: {preview.scale}
          </div>
          <div><StatChip icon="star" value={`+${preview.prestige.toLocaleString()}`} label={t(lang, 'prestigeStars')} color="#FFD23F" iconClass="w-6 h-6" textClass="text-[24px]" /></div>
          <div><StatChip icon="shield" value={`+${preview.insurance.toLocaleString()}`} label={t(lang, 'insuranceCashLabel')} color="#7DD3FC" iconClass="w-6 h-6" textClass="text-[24px]" /></div>
          <div>
            {t(lang, 'sell_speed_split').replace('{amount}', formatExactMoney(preview.speedPerRoomEach, lang))}
          </div>
          <div>{t(lang, 'shardRefundNote')}</div>
          <p className="text-[20px] text-[#8B7BB8]">{t(lang, 'prestige_desc')}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="space-y-1">
            <TactileButton variant="gold" onClick={onSellAndOpen} className="w-full !py-2.5 text-[28px]">
              {t(lang, 'sellAndOpen')}
            </TactileButton>
            <p className="text-[20px] text-[#B8A6D9] font-semibold">{t(lang, 'branch_sell_desc')}</p>
            <p className="text-[20px] text-[#FB7185] font-semibold">👩‍💼 {t(lang, 'sec_branch_warn')}</p>
          </div>
          <div className="space-y-1">
            <TactileButton variant="blue" onClick={onKeepAndOpen} className="w-full !py-2.5 text-[28px]">
              {t(lang, 'keepAndOpen')}
            </TactileButton>
            <p className="text-[20px] text-[#B8A6D9] font-semibold">{t(lang, 'branch_keep_desc')}</p>
          </div>
        </div>
        <TactileButton variant="gray" onClick={onCancel} className="w-full !py-2 text-[24px]">
          {t(lang, 'branch_sell_later')}
        </TactileButton>
        <p className="text-[22px] text-[#8B7BB8] font-semibold">{t(lang, 'keepNote')}</p>
      </div>
    </WoodModal>
  );
};
