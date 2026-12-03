import React, { useState } from 'react';
import { Language } from '../types/game';
import { ArenaRankDef, getArenaRank, rankIconPath } from '../utils/balance';
import { GameIcon } from './ChunkyUI';

/**
 * Arena rank badge: shield-emblem icon slot (/rank-icons/rank-XX.png, placeholder
 * artwork until final icons are approved) on an escalating material backdrop
 * (bronze → silver → gold → platinum → diamond → royal → legendary glow).
 */

const MATERIAL_CLASS: Record<string, string> = {
  bronze: 'rank-mat-bronze',
  silver: 'rank-mat-silver',
  gold: 'rank-mat-gold',
  platinum: 'rank-mat-platinum',
  diamond: 'rank-mat-diamond',
  royal: 'rank-mat-royal',
  legendary: 'rank-mat-legendary',
};

export const RankIcon: React.FC<{ rank: ArenaRankDef; size?: number; className?: string }> = ({
  rank,
  size = 40,
  className = '',
}) => {
  const [imgOk, setImgOk] = useState(true);
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center border-2 border-[#09040F] shadow-[0_2px_0_#09040F] ${MATERIAL_CLASS[rank.material] ?? 'rank-mat-bronze'} ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: '28% 28% 46% 46% / 24% 24% 40% 40%',
      }}
      title={`${rank.nameVi} / ${rank.nameEn}`}
    >
      {imgOk ? (
        <img
          src={rankIconPath(rank.index)}
          alt={rank.nameEn}
          className="w-[86%] h-[86%] object-contain pointer-events-none"
          draggable={false}
          onError={() => setImgOk(false)}
        />
      ) : (
        <span className="leading-none" style={{ fontSize: size * 0.52 }}>
          {rank.icon}
        </span>
      )}
    </span>
  );
};

interface RankBadgeProps {
  cups: number;
  lang: Language;
  size?: number;
  showCups?: boolean;
  className?: string;
}

/** Rank icon + office title + cups, used across Arena / results / leaderboard / profile. */
export const RankBadge: React.FC<RankBadgeProps> = ({ cups, lang, size = 40, showCups = true, className = '' }) => {
  const rank = getArenaRank(cups);
  return (
    <span className={`inline-flex items-center gap-1.5 min-w-0 ${className}`}>
      <RankIcon rank={rank} size={size} />
      <span className="min-w-0 leading-tight">
        <span className="block font-display font-extrabold text-[#FFD23F] text-stroke-sm truncate" style={{ fontSize: Math.max(16, size * 0.52) }}>
          {lang === 'vi' ? rank.nameVi : rank.nameEn}
        </span>
        {showCups && (
          <span className="block font-bold text-[#E9D5FF] tabular-nums" style={{ fontSize: Math.max(13, size * 0.42) }}>
            <span className="inline-flex items-center gap-1">
              <GameIcon name="trophy" className="w-4 h-4" />
              {cups.toLocaleString()}
            </span>
          </span>
        )}
      </span>
    </span>
  );
};
