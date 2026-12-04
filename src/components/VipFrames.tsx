import React from 'react';
import { getPortraitAssetPath } from '../canvas/spriteManifest';
import { CloseUpPortraitImg } from './ChunkyUI';

/**
 * VIP avatar frames 0..10. Frame 0 = no VIP frame (plain ring).
 * Each level is visually distinct at small size:
 *  1 bronze ring · 2 bronze + rivets · 3 silver ring · 4 silver + corner studs
 *  5 gold ring · 6 gold + wings · 7 platinum + gem studs · 8 diamond sparkle (animated)
 *  9 royal purple-gold + crown · 10 legendary rainbow-gold rotating glow + crown
 */

const RING: Record<number, { stroke: string; width: number }> = {
  0: { stroke: '#4C3575', width: 3 },
  1: { stroke: '#B87333', width: 5 },
  2: { stroke: '#C47F3D', width: 5 },
  3: { stroke: '#C7D2E0', width: 5 },
  4: { stroke: '#D7E3F2', width: 5 },
  5: { stroke: '#F2C14E', width: 6 },
  6: { stroke: '#F6C453', width: 6 },
  7: { stroke: '#E8EEF5', width: 6 },
  8: { stroke: '#A5F3FC', width: 6 },
  9: { stroke: '#A78BFA', width: 6 },
  10: { stroke: '#FFD23F', width: 6 },
};

function rivets(color: string, n = 8, r = 44, dot = 2.6) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return (
      <circle
        key={i}
        cx={50 + r * Math.cos(a)}
        cy={50 + r * Math.sin(a)}
        r={dot}
        fill={color}
        stroke="#09040F"
        strokeWidth={0.8}
      />
    );
  });
}

function studs(color: string) {
  return [45, 135, 225, 315].map((deg) => {
    const a = (deg * Math.PI) / 180;
    const cx = 50 + 44 * Math.cos(a);
    const cy = 50 + 44 * Math.sin(a);
    return (
      <rect
        key={deg}
        x={cx - 3.4}
        y={cy - 3.4}
        width={6.8}
        height={6.8}
        transform={`rotate(45 ${cx} ${cy})`}
        fill={color}
        stroke="#09040F"
        strokeWidth={0.8}
      />
    );
  });
}

function gemStuds() {
  const colors = ['#F472B6', '#38BDF8', '#34D399', '#FBBF24', '#A78BFA', '#FB7185'];
  return colors.map((c, i) => {
    const a = (i / colors.length) * Math.PI * 2 + Math.PI / 6;
    const cx = 50 + 44 * Math.cos(a);
    const cy = 50 + 44 * Math.sin(a);
    return (
      <path
        key={i}
        d={`M ${cx} ${cy - 3.6} L ${cx + 3} ${cy} L ${cx} ${cy + 3.6} L ${cx - 3} ${cy} Z`}
        fill={c}
        stroke="#09040F"
        strokeWidth={0.7}
      />
    );
  });
}

function wings(color: string) {
  const wing = (flip: boolean) => (
    <path
      d="M6 58 Q2 44 10 36 Q8 46 14 48 Q9 40 16 34 Q15 46 22 50 Q14 54 12 62 Z"
      fill={color}
      stroke="#09040F"
      strokeWidth={1.2}
      transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}
    />
  );
  return (
    <>
      {wing(false)}
      {wing(true)}
    </>
  );
}

function crown(fill: string, stroke = '#09040F') {
  return (
    <path
      d="M34 16 L40 6 L47 13 L50 4 L53 13 L60 6 L66 16 L64 22 L36 22 Z"
      fill={fill}
      stroke={stroke}
      strokeWidth={1.4}
      strokeLinejoin="round"
    />
  );
}

function sparkles() {
  const pts: [number, number, number][] = [
    [18, 20, 5],
    [82, 26, 4],
    [78, 78, 5],
    [22, 80, 4],
    [50, 10, 3.4],
  ];
  return pts.map(([cx, cy, s], i) => (
    <path
      key={i}
      className="vip-twinkle"
      style={{ animationDelay: `${i * 0.35}s` }}
      d={`M ${cx} ${cy - s} L ${cx + s * 0.28} ${cy - s * 0.28} L ${cx + s} ${cy} L ${cx + s * 0.28} ${cy + s * 0.28} L ${cx} ${cy + s} L ${cx - s * 0.28} ${cy + s * 0.28} L ${cx - s} ${cy} L ${cx - s * 0.28} ${cy - s * 0.28} Z`}
      fill="#FFFFFF"
      stroke="#38BDF8"
      strokeWidth={0.6}
    />
  ));
}

export const VipFrameSvg: React.FC<{ level: number; className?: string }> = ({ level, className }) => {
  const lv = Math.max(0, Math.min(10, level));
  const ring = RING[lv];
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="vipGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE9A3" />
          <stop offset="50%" stopColor="#F2C14E" />
          <stop offset="100%" stopColor="#B8860B" />
        </linearGradient>
        <linearGradient id="vipSilver" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F4F8FC" />
          <stop offset="50%" stopColor="#C7D2E0" />
          <stop offset="100%" stopColor="#7E8CA3" />
        </linearGradient>
        <linearGradient id="vipRoyal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C4B5FD" />
          <stop offset="55%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#F2C14E" />
        </linearGradient>
        <linearGradient id="vipRainbow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF6B6B" />
          <stop offset="25%" stopColor="#FFD23F" />
          <stop offset="50%" stopColor="#34D399" />
          <stop offset="75%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#A78BFA" />
        </linearGradient>
      </defs>

      {(lv === 6 || lv === 9 || lv === 10) && wings(lv === 6 ? '#F6C453' : lv === 9 ? '#7C3AED' : '#FFD23F')}

      {lv === 10 && (
        <g className="vip-spin-slow">
          <circle cx={50} cy={50} r={47} fill="none" stroke="url(#vipRainbow)" strokeWidth={3.4} strokeDasharray="10 6" opacity={0.95} />
        </g>
      )}
      {lv === 8 && (
        <circle cx={50} cy={50} r={47} fill="none" stroke="#E0FAFF" strokeWidth={2} opacity={0.8} className="vip-glow-pulse" />
      )}
      {lv === 9 && <circle cx={50} cy={50} r={47} fill="none" stroke="#F2C14E" strokeWidth={2} opacity={0.85} />}

      <circle
        cx={50}
        cy={50}
        r={44}
        fill="none"
        stroke={
          lv === 3 || lv === 4 || lv === 7
            ? 'url(#vipSilver)'
            : lv === 5 || lv === 6
            ? 'url(#vipGold)'
            : lv === 9
            ? 'url(#vipRoyal)'
            : lv === 10
            ? 'url(#vipGold)'
            : ring.stroke
        }
        strokeWidth={ring.width}
      />
      <circle cx={50} cy={50} r={44} fill="none" stroke="#09040F" strokeWidth={ring.width + 2.4} opacity={0.18} />

      {lv === 2 && rivets('#8C5A2B')}
      {lv === 4 && studs('#F4F8FC')}
      {lv === 7 && gemStuds()}
      {lv === 8 && sparkles()}
      {lv === 9 && crown('#F2C14E')}
      {lv === 10 && crown('#FFD23F')}
      {lv === 10 && sparkles()}
    </svg>
  );
};

interface VipAvatarProps {
  avatar: string;
  /** Uploaded photo (data URL). When set it replaces the emoji preset. */
  image?: string;
  frameLevel: number;
  size?: number;
  className?: string;
}

/** Player avatar (emoji preset, character portrait.webp preset, or uploaded photo) inside its VIP frame ring. */
export const VipAvatar: React.FC<VipAvatarProps> = ({ avatar, image, frameLevel, size = 44, className = '' }) => {
  const lv = Math.max(0, Math.min(10, frameLevel));
  const spriteKey = !image && avatar.startsWith('sprite:') ? avatar.slice(7) : null;
  const spriteUrl = spriteKey ? getPortraitAssetPath(spriteKey) : null;
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${lv === 10 ? 'vip-glow-pulse' : ''} ${className}`}
      style={{ width: size, height: size }}
      title={lv > 0 ? `VIP ${lv}` : undefined}
    >
      <span
        className="absolute rounded-full bg-[#2D1B46] border border-[#09040F] flex items-center justify-center leading-none overflow-hidden"
        style={{
          width: size * 0.74,
          height: size * 0.74,
          fontSize: size * 0.42,
        }}
      >
        {image ? (
          <img src={image} alt="" className="w-full h-full object-cover" draggable={false} />
        ) : spriteUrl && spriteKey ? (
          <CloseUpPortraitImg src={spriteUrl} slugOrId={spriteKey} alt={spriteKey} />
        ) : (
          avatar
        )}
      </span>
      <VipFrameSvg level={lv} className="absolute inset-0 w-full h-full pointer-events-none" />
      {lv > 0 && (
        <span
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 font-display font-extrabold text-white bg-[#7C3AED] border border-[#09040F] rounded-full px-1 leading-none"
          style={{ fontSize: Math.max(9, size * 0.24) }}
        >
          VIP{lv}
        </span>
      )}
    </span>
  );
};
