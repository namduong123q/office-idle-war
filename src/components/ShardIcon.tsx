import React from 'react';
import { Rarity } from '../types/game';
import { SHEET_STAFF } from '../data/combatStats';
import { HERO_BY_ID } from '../data/heroes';
import { HeroPixelPortrait } from './ChunkyUI';
import { heroAvatarPath } from '../canvas/artManifest';

// Shard icon: the character's own portrait on a puzzle-piece shard,
// framed in the rarity color (R blue, E orange, L metallic gold, H red).
// L/H get a soft glow like the profile cards. Universal shards use a
// neutral silver piece.

export const RARITY_COLORS: Record<Rarity, { main: string; dark: string; glow?: string }> = {
  rare: { main: '#38BDF8', dark: '#0369A1' },
  epic: { main: '#FB923C', dark: '#C2410C' },
  legendary: { main: '#FACC15', dark: '#A16207', glow: '0 0 8px rgba(250,204,21,0.75)' },
  heroic: { main: '#F87171', dark: '#B91C1C', glow: '0 0 10px rgba(248,113,113,0.85)' },
};

export function spritePortrait(heroId: string): string | null {
  // Avatar close-up crop — shards show the character's face, never full body.
  const avatar = heroAvatarPath(heroId);
  if (avatar) return avatar.replace(/^\//, '');
  const sheet = SHEET_STAFF[heroId];
  if (sheet) return `sprites/${sheet.sprite}/avatar.webp`;
  return null;
}

interface ShardIconProps {
  heroId?: string; // undefined = universal shard
  rarity?: Rarity;
  count?: number;
  size?: number;
  showCount?: boolean;
}

export const ShardIcon: React.FC<ShardIconProps> = ({ heroId, rarity = 'rare', count, size = 44, showCount = true }) => {
  const colors = heroId ? RARITY_COLORS[rarity] : { main: '#D1D5DB', dark: '#6B7280' };
  const portrait = heroId ? spritePortrait(heroId) : null;
  // Missing sprite file (art not landed yet) -> clean star fallback, never a broken image.
  const [imgFailed, setImgFailed] = React.useState(false);
  React.useEffect(() => { setImgFailed(false); }, [portrait]);
  const piece = Math.round(size * 0.86);
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      title={heroId ? undefined : 'Universal shard'}
    >
      {/* puzzle piece silhouette */}
      <svg width={piece} height={piece} viewBox="0 0 100 100" style={{ filter: colors.glow ? `drop-shadow(${colors.glow.split('px')[0]}px ${colors.main})` : undefined }}>
        <path
          d="M28 8 h16 a10 10 0 1 1 12 0 h16 v16 a10 10 0 1 0 0 12 v16 h-16 a10 10 0 1 1 -12 0 h-16 v-16 a10 10 0 1 0 0 -12 z"
          fill={colors.dark}
          stroke={colors.main}
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="absolute overflow-hidden rounded-full"
        style={{
          width: Math.round(size * 0.52),
          height: Math.round(size * 0.52),
          border: `2px solid ${colors.main}`,
          background: '#1E1033',
          boxShadow: colors.glow,
        }}
      >
        {portrait && !imgFailed ? (
          <img src={portrait} alt="" className="h-full w-full object-cover" draggable={false} onError={() => setImgFailed(true)} />
        ) : (
          <span className="flex h-full w-full items-center justify-center font-black" style={{ color: colors.main, fontSize: Math.round(size * 0.34) }}>
            ★
          </span>
        )}
      </span>
      {showCount && count !== undefined && (
        <span
          className="absolute -bottom-0.5 -right-0.5 rounded-full px-1 font-black leading-tight"
          style={{ background: '#0D0617', color: colors.main, border: `1.5px solid ${colors.main}`, fontSize: Math.max(10, Math.round(size * 0.26)) }}
        >
          {count}
        </span>
      )}
    </span>
  );
};
