import React, { useState } from 'react';
import { ArenaDefenseLog, BattlePlacement, GameState, OwnedHero } from '../types/game';
import { HEROES } from '../data/heroes';
import { COUNTRY_BY_ID } from '../data/countries';
import { ARENA_CUP_LOSS, ARENA_CUP_WIN, formatMoney, getCompanyCombatPower, getHeroCombatStats } from '../utils/balance';
import { RankBadge } from './RankBadge';
import { t } from '../utils/i18n';
import { SkullCoinIcon, TactileButton, WoodModal } from './ChunkyUI';
import { VipAvatar } from './VipFrames';
import { BattleLaunchConfig } from './BattleScreen';
import { Bot, Shield, Swords } from 'lucide-react';

interface ArenaModalProps {
  state: GameState;
  onClose: () => void;
  onLaunchBattle: (config: BattleLaunchConfig) => void;
  onClaimDefenseRewards: () => void;
  onRevenge: (log: ArenaDefenseLog) => void;
}

const INTERNATIONAL_NAMES = [
  'Lucas_BR',
  'MinaSeoul99',
  'AlexV_NY',
  'KenjiDev',
  'HanoiBoss',
  'ChloeParis',
  'MaxMunich',
  'SoraTokyo',
  'IvanMoscow',
  'PriyaDelhi',
  'DiegoLima',
  'EmmaBerlin',
];

export const ArenaModal: React.FC<ArenaModalProps> = ({
  state,
  onClose,
  onLaunchBattle,
  onClaimDefenseRewards,
  onRevenge,
}) => {
  const [matching, setMatching] = useState(false);
  const lang = state.language;
  const cups = state.arenaCups;
  const playerLevel = state.playerLevel;
  const myPower = getCompanyCombatPower(state);
  const minFair = Math.round(myPower * 0.85);
  const maxFair = Math.round(myPower * 1.15);
  const ctf = COUNTRY_BY_ID[state.activeCountry]?.costMultiplier ?? 1;

  const pendingDefenseCash = state.arenaDefenseLogs
    .filter((l) => l.wonDefense && !l.claimed && l.cashReward > 0)
    .reduce((acc, l) => acc + l.cashReward, 0);

  // Build a rival office team from the active country's heroes, scaled so its
  // total power lands inside the ±15% fair-match window.
  const buildOpponent = (targetPower: number): { team: BattlePlacement[]; level: number } => {
    const pool = HEROES.filter((h) => h.country === state.activeCountry);
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const teamSize = Math.min(5, Math.max(3, Math.floor(playerLevel / 4) + 3));
    const picked = shuffled.slice(0, teamSize);
    const synth = (heroId: string, level: number): OwnedHero => ({
      heroId,
      level,
      stars: 1,
      shards: 0,
      assignedRoomId: null,
      equipment: {},
    });
    const powerAt = (level: number) =>
      picked.reduce((s, h) => s + getHeroCombatStats(h, synth(h.id, level), state.relics).power, 0);
    // Search the level whose raw power is closest to the target; BattleCanvas
    // applies the final fine scale.
    let bestLevel = Math.max(1, playerLevel);
    let bestDiff = Infinity;
    for (let lv = 1; lv <= 20; lv++) {
      const diff = Math.abs(powerAt(lv) - targetPower);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestLevel = lv;
      }
    }
    return {
      team: picked.map((h, i) => ({ heroId: h.id, slot: i })),
      level: bestLevel,
    };
  };

  const startRankedMatch = () => {
    setMatching(true);
    // Disguised-bot search takes 3–8 seconds, like a real queue.
    const waitMs = 3000 + Math.random() * 5000;
    setTimeout(() => {
      setMatching(false);
      const name = INTERNATIONAL_NAMES[Math.floor(Math.random() * INTERNATIONAL_NAMES.length)];
      const fairRatio = 0.85 + Math.random() * 0.3;
      const oppPower = Math.round(myPower * fairRatio);
      const { team, level } = buildOpponent(oppPower);
      // Winner steals 10% of the loser's accumulating cash; the rival's
      // stored cash is simulated from their power and country tier.
      const rivalStored = Math.round(oppPower * 25 * ctf);
      const stealAmount = Math.round(rivalStored * 0.1);

      onLaunchBattle({
        mode: 'arena',
        country: state.activeCountry,
        title: `${t(lang, 'rankedArena')} vs ${name} (${oppPower}P)`,
        slotsAvailable: Math.min(8, 4 + Math.floor(playerLevel / 5)),
        waves: [],
        enemyLevel: level,
        rewardGold: 0,
        rewardXp: 0,
        arenaOpponentName: `${name} · ${oppPower}P`,
        arenaOpponentTeam: team,
        arenaOpponentPower: oppPower,
        arenaStealAmount: stealAmount,
        arenaCupDelta: ARENA_CUP_WIN,
      });
    }, waitMs);
  };

  const startBotBattle = () => {
    const botPower = Math.round(myPower * 0.9);
    const { team, level } = buildOpponent(botPower);
    onLaunchBattle({
      mode: 'bot',
      country: state.activeCountry,
      title: `${t(lang, 'botBattle')} · ${botPower}P`,
      slotsAvailable: Math.min(8, 4 + Math.floor(playerLevel / 5)),
      waves: [],
      enemyLevel: level,
      rewardGold: 95 + playerLevel * 25,
      rewardXp: 110 + playerLevel * 25,
      arenaOpponentName: `Training Bot · ${botPower}P`,
      arenaOpponentTeam: team,
      arenaOpponentPower: botPower,
    });
  };

  return (
    <WoodModal title={t(lang, 'arenaTitle')} onClose={onClose} maxWidth="max-w-2xl" lang={lang}>
      <div className="space-y-4">
        <div className="card-gold-glow p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <VipAvatar avatar={state.account.avatarId} image={state.account.avatarImage} frameLevel={state.vipFrameId} size={64} />
            <div>
              <RankBadge cups={cups} lang={lang} size={44} showCups={false} />
              <div className="text-[24px] font-bold text-[#E9D5FF] tabular-nums">
                {cups} {t(lang, 'cupsWord')} · {t(lang, 'powerWord')}: {myPower}P · {t(lang, 'fairMatch')}: {minFair}–{maxFair}P (±15%)
              </div>
              <div className="text-[20px] font-bold text-[#B8A6D9]">
                {t(lang, 'arenaRulesLine')} (+{ARENA_CUP_WIN}/−{ARENA_CUP_LOSS} {t(lang, 'cupsWord')})
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="card-plum p-4 flex flex-col justify-between gap-3">
            <div>
              <h4 className="font-display font-extrabold text-lg text-[#FFD23F] text-stroke-sm">
                {t(lang, 'rankedArena')}
              </h4>
              <p className="text-[24px] text-[#B8A6D9] mt-1">{t(lang, 'rankedArenaDesc')}</p>
            </div>
            <TactileButton variant="gold" disabled={matching} onClick={startRankedMatch} className="w-full">
              {matching ? t(lang, 'matching') : t(lang, 'findMatch')}
            </TactileButton>
          </div>

          <div className="card-plum p-4 flex flex-col justify-between gap-3">
            <div>
              <h4 className="font-display font-extrabold text-lg text-[#1CCAD8] text-stroke-sm flex items-center gap-1.5">
                <Bot className="w-5 h-5 text-[#1CCAD8]" />
                {t(lang, 'botBattle')}
              </h4>
              <p className="text-[24px] text-[#B8A6D9] mt-1">{t(lang, 'botBattleDesc')}</p>
            </div>
            <TactileButton variant="blue" onClick={startBotBattle} className="w-full">
              <span className="flex items-center justify-center gap-1.5">
                <SkullCoinIcon className="w-4 h-4" />
                {t(lang, 'botBattle')} ({formatMoney(95 + playerLevel * 25)})
              </span>
            </TactileButton>
          </div>
        </div>

        {/* Defense Logs & Rewards */}
        <div className="card-plum p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-display font-extrabold text-[28px] text-[#34D399] flex items-center gap-1.5">
              <Shield className="w-4 h-4" />
              {t(lang, 'defenseLogsTitle')}
            </div>
            {pendingDefenseCash > 0 && (
              <TactileButton variant="green" onClick={onClaimDefenseRewards} className="!px-3 !py-1 text-[24px]">
                {t(lang, 'claim')} +{formatMoney(pendingDefenseCash)}
              </TactileButton>
            )}
          </div>
          {state.arenaDefenseLogs.length === 0 ? (
            <div className="text-[24px] text-[#94A3B8]">{t(lang, 'defenseLogsEmpty')}</div>
          ) : (
            <div className="space-y-1.5 max-h-60 overflow-y-auto parchment-scroll">
              {state.arenaDefenseLogs.map((log: ArenaDefenseLog) => (
                <div
                  key={log.id}
                  className="bg-[#12081F] border border-[#09040F] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[24px]"
                >
                  <span>
                    <strong className={log.wonDefense ? 'text-[#34D399]' : 'text-[#FB7185]'}>
                      {log.wonDefense ? t(lang, 'defendedWord') : t(lang, 'breachedWord')}
                    </strong>{' '}
                    vs {log.attackerName} ({log.attackerPower}P)
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-display font-extrabold text-[#FFD23F]">
                      {log.cupsDelta >= 0 ? `+${log.cupsDelta}` : log.cupsDelta} {t(lang, 'cupsWord')}
                      {log.cashReward > 0 && !log.claimed ? ` · +${formatMoney(log.cashReward)}` : ''}
                      {log.stolenCash > 0 ? ` · −${formatMoney(log.stolenCash)}` : ''}
                    </span>
                    {!log.wonDefense && (
                      <TactileButton
                        variant="red"
                        onClick={() => onRevenge(log)}
                        className="!px-2 !py-0.5 text-[20px]"
                      >
                        <span className="flex items-center gap-1">
                          <Swords className="w-4 h-4" />
                          {t(lang, 'revenge')}
                          {state.vipLevel >= 7 ? '' : ' 💎10'}
                        </span>
                      </TactileButton>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </WoodModal>
  );
};
