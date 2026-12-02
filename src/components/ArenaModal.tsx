import React, { useState } from 'react';
import { ArenaDefenseLog, CountryId, GameState } from '../types/game';
import { HEROES } from '../data/heroes';
import { formatMoney, getArenaRank, getCompanyCombatPower } from '../utils/balance';
import { t } from '../utils/i18n';
import { SkullCoinIcon, TactileButton, WoodModal } from './ChunkyUI';
import { BattleLaunchConfig } from './BattleScreen';
import { Bot, Shield, Trophy } from 'lucide-react';

interface ArenaModalProps {
  state: GameState;
  onClose: () => void;
  onLaunchBattle: (config: BattleLaunchConfig) => void;
  onClaimDefenseRewards: () => void;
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
];

export const ArenaModal: React.FC<ArenaModalProps> = ({
  state,
  onClose,
  onLaunchBattle,
  onClaimDefenseRewards,
}) => {
  const [matching, setMatching] = useState(false);
  const lang = state.language;
  const cups = state.arenaCups;
  const playerLevel = state.playerLevel;
  const rank = getArenaRank(cups);
  const myPower = getCompanyCombatPower(state);
  const minFair = Math.round(myPower * 0.85);
  const maxFair = Math.round(myPower * 1.15);

  const pendingDefenseCash = state.arenaDefenseLogs
    .filter((l) => l.wonDefense && l.cashReward > 0)
    .reduce((acc, l) => acc + l.cashReward, 0);

  const startRankedMatch = () => {
    setMatching(true);
    setTimeout(() => {
      setMatching(false);
      const name = INTERNATIONAL_NAMES[Math.floor(Math.random() * INTERNATIONAL_NAMES.length)];
      const oppPool = HEROES.slice(0, 16);
      const oppTeam = [0, 1, 2, 3].map((i) => ({
        heroId: oppPool[(Math.floor(Math.random() * oppPool.length) + i) % oppPool.length].id,
        gx: 2,
        gy: -1 + i,
      }));
      // Match opponent power strictly within ±15% of player's team power
      const fairRatio = 0.85 + Math.random() * 0.3;
      const oppPower = Math.round(myPower * fairRatio);
      const scaledEnemyLv = Math.max(1, Math.min(20, Math.round((playerLevel * fairRatio))));
      const stealAmount = Math.round(450 + playerLevel * 140 + oppPower * 0.25);

      onLaunchBattle({
        mode: 'arena',
        country: state.activeCountry,
        title: `Ranked Arena vs ${name} (${oppPower}P)`,
        slotsAvailable: Math.min(8, 4 + Math.floor(playerLevel / 5)),
        waves: [],
        enemyLevel: scaledEnemyLv,
        rewardGold: 150 + Math.round(oppPower * 0.1),
        rewardXp: 70,
        arenaOpponentName: `${name} · ${oppPower} Power`,
        arenaOpponentTeam: oppTeam,
        arenaStealAmount: stealAmount,
        arenaCupDelta: 28,
      });
    }, 1800);
  };

  const startBotBattle = () => {
    const botLv = Math.max(1, Math.min(25, playerLevel));
    onLaunchBattle({
      mode: 'bot',
      country: state.activeCountry as CountryId,
      title: `Bot Training · Lv.${botLv}`,
      slotsAvailable: Math.min(8, 4 + Math.floor(playerLevel / 5)),
      waves: [
        { enemies: [{ type: 'tax_officer', count: 3 }, { type: 'tax_sprinter', count: 2 }], delaySec: 2 },
        { enemies: [{ type: 'senior_inspector', count: 2 }, { type: 'audit_drone', count: 2 }], delaySec: 7 },
        { enemies: [{ type: 'audit_robot', count: 1 }, { type: 'team_leader', count: 2 }], delaySec: 7 },
      ],
      enemyLevel: Math.min(18, botLv),
      rewardGold: 95 + botLv * 25,
      rewardXp: 110 + botLv * 25,
    });
  };

  return (
    <WoodModal title={t(lang, 'arenaTitle')} onClose={onClose} maxWidth="max-w-2xl">
      <div className="space-y-4">
        <div className="card-gold-glow p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 bg-gradient-to-b from-[#FFB703] to-[#C26D00] border-[2.5px] border-[#09040F] shadow-[0_4px_0_#09040F] flex items-center justify-center text-white shrink-0">
              <Trophy className="w-8 h-8" />
            </div>
            <div>
              <div className="font-display font-extrabold text-2xl text-[#FFD23F] text-stroke-dark">
                {rank} {lang === 'vi' ? 'HẠNG' : 'DIVISION'}
              </div>
              <div className="text-[24px] font-bold text-[#E9D5FF] tabular-nums">
                {cups} {lang === 'vi' ? 'CÚP' : 'CUPS'} · {lang === 'vi' ? 'LỰC CHIẾN' : 'YOUR POWER'}: {myPower}P · {lang === 'vi' ? 'ĐỐI THỦ CÂN SỨC' : 'FAIR MATCH'}: {minFair}–{maxFair}P (±15%)
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="card-plum p-4 flex flex-col justify-between gap-3">
            <div>
              <h4 className="font-display font-extrabold text-lg text-[#FFD23F] text-stroke-sm">
                {lang === 'vi' ? 'Đột Kích Xếp Hạng (Cân Bằng Lực Chiến)' : 'Ranked Raid (Power Matched)'}
              </h4>
              <p className="text-[24px] text-[#B8A6D9] mt-1">
                {lang === 'vi'
                  ? 'Đối thủ được khóa trong khoảng ±15% lực chiến của bạn để trận đấu công bằng.'
                  : 'Opponents are locked within ±15% of your combat power for fair tactical raids.'}
              </p>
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
              <p className="text-[24px] text-[#B8A6D9] mt-1">
                {lang === 'vi'
                  ? 'Luyện tập bố trí đội hình và cày kinh nghiệm cùng tiền thưởng an toàn.'
                  : 'Practice placements and grind guaranteed XP & bounty cash waves.'}
              </p>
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
              {lang === 'vi'
                ? 'NHẬT KÝ PHÒNG THỦ (ĐẨY LÙI ĐỘT KÍCH ĐỂ NHẬN CÚP & VÀNG)'
                : 'OFFICE DEFENSE LOGS (REPEL RAIDERS FOR CUPS & CASH)'}
            </div>
            {pendingDefenseCash > 0 && (
              <TactileButton variant="green" onClick={onClaimDefenseRewards} className="!px-3 !py-1 text-[24px]">
                {lang === 'vi' ? 'NHẬN' : 'CLAIM'} +{formatMoney(pendingDefenseCash)}
              </TactileButton>
            )}
          </div>
          {state.arenaDefenseLogs.length === 0 ? (
            <div className="text-[24px] text-[#94A3B8]">
              {lang === 'vi'
                ? 'Cổng An Ninh & các phòng tự động phòng thủ khi có kẻ đột kích khi bạn ngoại tuyến.'
                : 'Your Security Gate & rooms auto-defend when offline raiders attack.'}
            </div>
          ) : (
            <div className="space-y-1.5 max-h-60 overflow-y-auto parchment-scroll">
              {state.arenaDefenseLogs.map((log: ArenaDefenseLog) => (
                <div
                  key={log.id}
                  className="bg-[#12081F] border border-[#09040F] px-2.5 py-1.5 flex items-center justify-between text-[24px]"
                >
                  <span>
                    <strong className={log.wonDefense ? 'text-[#34D399]' : 'text-[#FB7185]'}>
                      {log.wonDefense
                        ? lang === 'vi'
                          ? 'PHÒNG THỦ THÀNH CÔNG'
                          : 'DEFENDED'
                        : lang === 'vi'
                        ? 'BỊ ĐỘT PHÁ'
                        : 'BREACHED'}
                    </strong>{' '}
                    vs {log.attackerName} ({log.attackerPower}P)
                  </span>
                  <span className="font-display font-extrabold text-[#FFD23F]">
                    {log.cupsDelta >= 0 ? `+${log.cupsDelta}` : log.cupsDelta} {lang === 'vi' ? 'CÚP' : 'CUPS'}
                    {log.cashReward > 0 ? ` · +${formatMoney(log.cashReward)}` : ''}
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
