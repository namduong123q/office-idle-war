import React, { useState } from 'react';
import { X } from 'lucide-react';
import { HeroDef, HeroRole, Language, RoomRole } from '../types/game';
import { RARITY_LABELS, ROLE_LABELS, ROOM_ROLE_LABELS, getRoleName, getRoomRoleName, t } from '../utils/i18n';
import { heroAvatarPath, heroSpritePath } from '../canvas/artManifest';
import { sfx } from '../utils/sound';

export const SkullCoinIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0`}>
    <polygon points="12,1 21,5 23,13 18,22 6,22 1,13 3,5" fill="#FFB703" stroke="#09040F" strokeWidth="2" />
    <circle cx="12" cy="12" r="7" fill="#FFD23F" stroke="#8F5300" strokeWidth="1.2" />
    <rect x="8.5" y="7.5" width="7" height="6" fill="#5E3500" />
    <rect x="10" y="9.5" width="1.5" height="2" fill="#FFD23F" />
    <rect x="12.5" y="9.5" width="1.5" height="2" fill="#FFD23F" />
    <rect x="10" y="13.5" width="4" height="2" fill="#5E3500" />
  </svg>
);

export const PinkGemIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0`}>
    <polygon points="12,2 21,8 19,19 12,22 5,19 3,8" fill="#E11D74" stroke="#09040F" strokeWidth="2" />
    <polygon points="12,4 18,8 12,13 6,8" fill="#FF6BA9" />
    <polygon points="12,13 18,8 17,18 12,20" fill="#9D174D" />
  </svg>
);

export const InsuranceIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0`}>
    <polygon points="12,2 21,6 19,16 12,22 5,16 3,6" fill="#1CCAD8" stroke="#09040F" strokeWidth="2" />
    <polygon points="12,5 17,8 15.5,14.5 12,18.5 8.5,14.5 7,8" fill="#A5F3FC" />
  </svg>
);

export const PotionXpIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0`}>
    <rect x="9" y="2" width="6" height="4" fill="#94A3B8" stroke="#09040F" strokeWidth="1.8" />
    <polygon points="8,6 16,6 20,14 17,22 7,22 4,14" fill="#9333EA" stroke="#09040F" strokeWidth="2" />
    <polygon points="7,14 17,14 15.5,20 8.5,20" fill="#C084FC" />
  </svg>
);

export const SpinWheelIcon: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 36 36" className={`${className} shrink-0 drop-shadow-[0_3px_0_#09040F]`}>
    <circle cx="18" cy="19" r="14.5" fill="#1A0D2E" stroke="#09040F" strokeWidth="2.4" />
    <path d="M18,19 L18,5.5 A13.5,13.5 0 0,1 29.7,12.2 Z" fill="#E53935" stroke="#09040F" strokeWidth="1.2" />
    <path d="M18,19 L29.7,12.2 A13.5,13.5 0 0,1 29.7,25.8 Z" fill="#FFB703" stroke="#09040F" strokeWidth="1.2" />
    <path d="M18,19 L29.7,25.8 A13.5,13.5 0 0,1 18,32.5 Z" fill="#34C759" stroke="#09040F" strokeWidth="1.2" />
    <path d="M18,19 L18,32.5 A13.5,13.5 0 0,1 6.3,25.8 Z" fill="#1CCAD8" stroke="#09040F" strokeWidth="1.2" />
    <path d="M18,19 L6.3,25.8 A13.5,13.5 0 0,1 6.3,12.2 Z" fill="#9333EA" stroke="#09040F" strokeWidth="1.2" />
    <path d="M18,19 L6.3,12.2 A13.5,13.5 0 0,1 18,5.5 Z" fill="#F472B6" stroke="#09040F" strokeWidth="1.2" />
    <circle cx="18" cy="19" r="4.5" fill="#FFD23F" stroke="#09040F" strokeWidth="2" />
    <polygon points="18,1 14,7 22,7" fill="#FFD23F" stroke="#09040F" strokeWidth="1.8" />
  </svg>
);

export const GlobeCampaignIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 64 64" className={`${className} shrink-0 drop-shadow-[0_5px_0_#09040F]`}>
    {/* Outer gilded compass ring */}
    <circle cx="32" cy="32" r="29" fill="#2A1644" stroke="#09040F" strokeWidth="3.5" />
    <circle cx="32" cy="32" r="25" fill="#0EA5E9" stroke="#FFD23F" strokeWidth="2.5" />
    {/* Deep ocean shadow */}
    <path d="M32,7 A25,25 0 0,0 32,57 A20,25 0 0,1 32,7 Z" fill="#0369A1" opacity="0.55" />
    {/* Stylized pixel continents */}
    <path d="M15,22 L25,18 L29,25 L23,31 L27,39 L20,46 L14,35 Z" fill="#34C759" stroke="#09040F" strokeWidth="1.8" />
    <path d="M35,14 L49,17 L53,26 L44,31 L39,27 L34,20 Z" fill="#4ADE80" stroke="#09040F" strokeWidth="1.8" />
    <path d="M37,33 L49,35 L52,44 L43,51 L35,45 Z" fill="#22C55E" stroke="#09040F" strokeWidth="1.8" />
    {/* Longitude/latitude lines */}
    <ellipse cx="32" cy="32" rx="12" ry="25" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.4" />
    <line x1="7" y1="32" x2="57" y2="32" stroke="rgba(255,255,255,0.28)" strokeWidth="1.4" />
    {/* Specular highlight */}
    <ellipse cx="22" cy="18" rx="6" ry="3.2" transform="rotate(-28 22 18)" fill="rgba(255,255,255,0.45)" />
    {/* Gold compass spikes */}
    <polygon points="32,0 35,6 29,6" fill="#FFD23F" stroke="#09040F" strokeWidth="1.5" />
    <polygon points="64,32 58,35 58,29" fill="#FFD23F" stroke="#09040F" strokeWidth="1.5" />
  </svg>
);

export const ArenaCrestIcon: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 36 36" className={`${className} shrink-0`}>
    <polygon points="18,3 31,8 28,24 18,33 8,24 5,8" fill="#1E293B" stroke="#09040F" strokeWidth="2.4" />
    <polygon points="18,6 27,10 25,22 18,29 11,22 9,10" fill="#0E7490" />
    <line x1="9" y1="27" x2="27" y2="9" stroke="#FFD23F" strokeWidth="3.2" strokeLinecap="square" />
    <line x1="27" y1="27" x2="9" y2="9" stroke="#E2E8F0" strokeWidth="3.2" strokeLinecap="square" />
    <circle cx="18" cy="18" r="3" fill="#E53935" stroke="#09040F" strokeWidth="1.5" />
  </svg>
);

export const ShopChestIcon: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 36 36" className={`${className} shrink-0`}>
    <rect x="4" y="12" width="28" height="19" fill="#9D174D" stroke="#09040F" strokeWidth="2.4" />
    <polygon points="3,12 7,5 29,5 33,12" fill="#EC4899" stroke="#09040F" strokeWidth="2.4" />
    <rect x="14" y="12" width="8" height="19" fill="#FFB703" stroke="#09040F" strokeWidth="1.8" />
    <rect x="15" y="15" width="6" height="6" fill="#FFD23F" stroke="#09040F" strokeWidth="1.5" />
  </svg>
);

export const HeroDeckIcon: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 36 36" className={`${className} shrink-0`}>
    <rect x="3" y="3" width="30" height="30" fill="#4C1D95" stroke="#09040F" strokeWidth="2.5" />
    <polygon points="8,33 11,22 25,22 28,33" fill="#FFB703" stroke="#09040F" strokeWidth="1.8" />
    <rect x="11" y="9" width="14" height="13" fill="#EEB48C" stroke="#09040F" strokeWidth="1.8" />
    <polygon points="9,12 11,5 18,4 25,5 27,12 23,10 13,10" fill="#1CCAD8" stroke="#09040F" strokeWidth="1.6" />
    <rect x="13" y="14" width="3" height="3" fill="#09040F" />
    <rect x="20" y="14" width="3" height="3" fill="#09040F" />
    <polygon points="12,5 15,1 18,4 21,1 24,5" fill="#FFD23F" stroke="#09040F" strokeWidth="1.4" />
  </svg>
);

export const BanknoteIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 36 36" className={`${className} shrink-0 drop-shadow-[0_2px_0_#09040F]`}>
    <rect x="2" y="9" width="32" height="18" rx="2" fill="#2E7D32" stroke="#09040F" strokeWidth="2.2" />
    <rect x="5.5" y="12.5" width="25" height="11" fill="none" stroke="#A5D6A7" strokeWidth="1.4" />
    <circle cx="18" cy="18" r="4.6" fill="#FFD23F" stroke="#09040F" strokeWidth="1.6" />
    <text x="18" y="21.2" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#09040F">$</text>
    <circle cx="7.5" cy="14.5" r="1.3" fill="#A5D6A7" />
    <circle cx="28.5" cy="21.5" r="1.3" fill="#A5D6A7" />
  </svg>
);

export const DiamondIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 36 36" className={`${className} shrink-0 drop-shadow-[0_2px_0_#09040F]`}>
    <polygon points="18,32 5,14 11,5 25,5 31,14" fill="#38BDF8" stroke="#09040F" strokeWidth="2.2" />
    <polygon points="5,14 31,14 25,5 11,5" fill="#BAE6FD" stroke="#09040F" strokeWidth="1.6" />
    <polygon points="18,32 12,14 24,14" fill="#0EA5E9" stroke="#09040F" strokeWidth="1.4" />
    <line x1="11" y1="5" x2="12" y2="14" stroke="#09040F" strokeWidth="1.2" />
    <line x1="25" y1="5" x2="24" y2="14" stroke="#09040F" strokeWidth="1.2" />
    <polygon points="13,8 16,8 14.5,11" fill="#FFFFFF" opacity="0.85" />
  </svg>
);

export class ErrorBoundary extends React.Component<{ children: React.ReactNode; fallback?: React.ReactNode }, { hasError: boolean }> {
  constructor(props: any) { super(props); this.state = { hasError: false }; }
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(err: any) { console.error('UI panel error:', err); }
  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#07030D]/80 p-4">
          <div className="bg-[#241338] border-[3px] border-[#09040F] px-5 py-4 text-center max-w-xs">
            <div className="font-display font-extrabold text-[#FFD23F] text-xl">⚠</div>
            <button onClick={() => this.setState({ hasError: false })} className="mt-2 px-4 py-1.5 bg-[#FFB703] text-[#09040F] font-display font-extrabold text-[28px] border-2 border-[#09040F] cursor-pointer">OK</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const SegmentedBar: React.FC<{
  percent: number;
  segments?: number;
  fillClass?: string;
  heightClass?: string;
}> = ({
  percent,
  segments = 5,
  fillClass = 'bg-gradient-to-r from-[#FF7A00] to-[#FFD23F]',
  heightClass = 'h-2.5',
}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className={`flex items-center gap-0.5 w-full ${heightClass} bg-[#0C0514] border border-[#09040F] p-0.5`}>
      {Array.from({ length: segments }).map((_, idx) => {
        const segMin = (idx / segments) * 100;
        const segMax = ((idx + 1) / segments) * 100;
        const segFill =
          clamped >= segMax
            ? 100
            : clamped <= segMin
            ? 0
            : ((clamped - segMin) / (segMax - segMin)) * 100;
        return (
          <div key={idx} className="flex-1 h-full bg-[#241338] overflow-hidden">
            <div style={{ width: `${segFill}%` }} className={`h-full ${fillClass}`} />
          </div>
        );
      })}
    </div>
  );
};

export const WoodModal: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
  lang?: Language;
}> = ({ title, onClose, children, maxWidth = 'max-w-3xl', lang = 'en' }) => {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#07030D]/80 backdrop-blur-[2px] p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className={`relative w-full ${maxWidth} max-h-[94dvh] flex flex-col panel-angular overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-4 bg-gradient-to-r from-[#3A1E5B] via-[#4C2673] to-[#32194F] border-b-[3px] border-[#09040F]">
          <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#FFD23F] text-stroke-dark break-words leading-tight min-w-0">
            {title}
          </h2>
          <button
            onClick={() => {
              sfx.click();
              onClose();
            }}
            className="w-11 h-11 bg-[#D92B2B] border-[2.5px] border-[#09040F] shadow-[0_3px_0_#09040F] flex items-center justify-center text-white hover:brightness-115 btn-3d cursor-pointer shrink-0"
            aria-label={t(lang, 'closeBtn')}
          >
            <X className="w-5 h-5 stroke-[3.5]" />
          </button>
        </div>
        <div className="p-3 sm:p-4 pb-6 overflow-y-auto parchment-scroll flex-1 min-h-0 text-[#F4ECFF]">
          {children}
        </div>
      </div>
    </div>
  );
};

export const TactileButton: React.FC<{
  onClick?: () => void;
  disabled?: boolean;
  variant?: 'green' | 'gold' | 'red' | 'blue' | 'gray';
  className?: string;
  children: React.ReactNode;
}> = ({ onClick, disabled, variant = 'green', className = '', children }) => {
  const styles: Record<string, string> = {
    green: 'bg-gradient-to-b from-[#34C759] to-[#1E8E3E] border-[#09040F] shadow-[0_4px_0_#09040F,inset_0_1px_0_#7BF1A8] text-white text-stroke-sm',
    gold: 'bg-gradient-to-b from-[#FFB703] to-[#D97706] border-[#09040F] shadow-[0_4px_0_#09040F,inset_0_1px_0_#FFE680] text-white text-stroke-sm',
    red: 'bg-gradient-to-b from-[#E53935] to-[#A61B1B] border-[#09040F] shadow-[0_4px_0_#09040F,inset_0_1px_0_#FF8A80] text-white text-stroke-sm',
    blue: 'bg-gradient-to-b from-[#5E3A8E] to-[#3B2161] border-[#09040F] shadow-[0_4px_0_#09040F,inset_0_1px_0_#9B72CF] text-[#FFE89E] text-stroke-sm',
    gray: 'bg-gradient-to-b from-[#4B5368] to-[#313646] border-[#09040F] shadow-[0_4px_0_#09040F] text-[#CBD5E1]',
  };
  const activeStyle = disabled ? styles.gray : styles[variant];

  return (
    <button
      onClick={() => {
        if (!disabled && onClick) {
          sfx.click();
          onClick();
        }
      }}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-11 border-[2.5px] font-display font-extrabold leading-tight text-center whitespace-normal break-words max-w-full btn-3d cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed ${activeStyle} ${className}`}
    >
      {children}
    </button>
  );
};

export const RARITY_CARD_CLASS: Record<string, string> = {
  rare: 'rarity-card-rare',
  epic: 'rarity-card-epic',
  legendary: 'rarity-card-legendary',
  heroic: 'rarity-card-heroic',
};
export const rarityCardClass = (rarity: string): string => RARITY_CARD_CLASS[rarity] ?? 'card-plum';
const RARITY_PORTRAIT_GLOW: Record<string, string> = {
  rare: '0 0 6px rgba(56,189,248,0.45)',
  epic: '0 0 10px rgba(249,115,22,0.6)',
  legendary: '0 0 12px rgba(255,210,63,0.75), 0 0 26px rgba(255,183,3,0.35)',
  heroic: '0 0 14px rgba(239,68,68,0.85), 0 0 32px rgba(239,68,68,0.4)',
};

export const RARITY_SHIELD_LETTER: Record<string, string> = {
  rare: 'R',
  epic: 'E',
  legendary: 'L',
  heroic: 'H',
};

/** Rarity shield badge (R/E/L/H on a shield — never "Hạng H" text). */
export const RarityShield: React.FC<{ rarity: string; size?: number }> = ({ rarity, size = 22 }) => {
  const rar = RARITY_LABELS[rarity] ?? RARITY_LABELS.rare;
  return (
    <span
      style={{
        width: size,
        height: size,
        background: `linear-gradient(180deg, ${rar.border} 0%, ${rar.bg} 100%)`,
        clipPath: 'polygon(50% 0%, 100% 12%, 100% 55%, 50% 100%, 0% 55%, 0% 12%)',
      }}
      className="inline-flex items-center justify-center font-display font-extrabold text-white text-stroke-sm shrink-0"
      aria-label={rar.en}
    >
      <span style={{ fontSize: size * 0.58, lineHeight: 1 }}>{RARITY_SHIELD_LETTER[rarity] ?? 'R'}</span>
    </span>
  );
};

export const HeroPixelPortrait: React.FC<{
  hero: HeroDef;
  size?: number;
  locked?: boolean;
  isNew?: boolean;
  goldGlow?: boolean;
}> = ({ hero, size = 56, locked = false, isNew = false, goldGlow = false }) => {
  const a = hero.appearance;
  const rar = RARITY_LABELS[hero.rarity];
  const isHighTier = goldGlow || hero.rarity === 'legendary' || hero.rarity === 'heroic';
  void isHighTier;
  // Avatar = close-up face crop (avatar.webp). Never the full-body art:
  // full-body is only for the room stage and battles. Fallback chain:
  // avatar.webp → portrait.webp (top-cropped) → procedural SVG.
  const avatar = heroAvatarPath(hero.id);
  const portrait = heroSpritePath(hero.id, 'portrait');
  const [imgStage, setImgStage] = useState<0 | 1 | 2>(avatar ? 0 : portrait ? 1 : 2);
  const sprite = imgStage === 0 ? avatar : imgStage === 1 ? portrait : null;

  return (
    <div
      style={{
        width: size,
        height: size,
        borderColor: locked ? `${rar.border}66` : rar.border,
        background: locked
          ? '#160D24'
          : `linear-gradient(180deg, ${rar.border}55 0%, #190C2B 100%)`,
        boxShadow: locked ? undefined : RARITY_PORTRAIT_GLOW[hero.rarity],
      }}
      className={`relative border-[2.5px] flex items-center justify-center overflow-visible shrink-0 ${!locked && hero.rarity === 'heroic' ? 'rarity-portrait-heroic' : ''}`}
    >
      {sprite ? (
        <img
          src={sprite}
          alt=""
          draggable={false}
          onError={() => setImgStage((s) => (s === 0 ? 1 : 2))}
          className={`w-full h-full object-cover ${imgStage === 1 ? 'object-top' : ''} ${locked ? 'brightness-[0.15] contrast-200' : ''}`}
        />
      ) : (
      <svg
        viewBox="0 0 24 24"
        className={`w-full h-full pixelated ${locked ? 'brightness-[0.15] contrast-200' : ''}`}
      >
        <polygon
          points="4,24 6,15 18,15 20,24"
          fill={a.shirt}
          stroke="#09040F"
          strokeWidth="1.4"
        />
        <polygon
          points="6,6 18,6 17,16 7,16"
          fill={a.skin}
          stroke="#09040F"
          strokeWidth="1.4"
        />
        <polygon points="5,8 6,3 12,2 18,3 19,8 17,6 7,6" fill={a.hair} stroke="#09040F" strokeWidth="1.1" />
        {a.hairStyle === 'spiky' && (
          <polygon points="7,3 9,0 12,3 15,0 17,3" fill={a.hair} stroke="#09040F" strokeWidth="1" />
        )}
        {a.hairStyle === 'ponytail' && (
          <polygon points="17,6 22,8 20,15 17,12" fill={a.hair} stroke="#09040F" strokeWidth="1" />
        )}
        {a.hairStyle === 'bun' && (
          <rect x="9" y="0.5" width="6" height="3.5" fill={a.hair} stroke="#09040F" strokeWidth="1" />
        )}
        <rect x="8" y="9" width="3" height="3" fill="#FFFDF7" stroke="#09040F" strokeWidth="0.8" />
        <rect x="13" y="9" width="3" height="3" fill="#FFFDF7" stroke="#09040F" strokeWidth="0.8" />
        <rect x="9.5" y="10" width="1.5" height="1.8" fill="#09040F" />
        <rect x="13.5" y="10" width="1.5" height="1.8" fill="#09040F" />
        <line x1="7.5" y1="8" x2="11" y2="9" stroke="#09040F" strokeWidth="1.2" />
        <line x1="16.5" y1="8" x2="13" y2="9" stroke="#09040F" strokeWidth="1.2" />
        <polygon points="9,13.5 15,13 13,14.8 10,14.8" fill="#FFFFFF" stroke="#09040F" strokeWidth="0.6" />
        {a.glasses && (
          <rect x="7.5" y="8.8" width="9" height="3.4" fill="rgba(57, 194, 215, 0.35)" stroke="#09040F" strokeWidth="0.8" />
        )}
        {a.headphones && (
          <>
            <rect x="4" y="7" width="2.5" height="6" fill="#FF9F1C" stroke="#09040F" strokeWidth="0.8" />
            <rect x="17.5" y="7" width="2.5" height="6" fill="#FF9F1C" stroke="#09040F" strokeWidth="0.8" />
          </>
        )}
        {a.hat === 'crown' && (
          <polygon points="7,3 9,0 12,2.5 15,0 17,3" fill="#FFD23F" stroke="#09040F" strokeWidth="0.9" />
        )}
      </svg>
      )}
      <span className="absolute -bottom-1.5 -left-1.5 pointer-events-none">
        <RarityShield rarity={hero.rarity} size={Math.max(16, Math.round(size * 0.34))} />
      </span>
      {isNew && !locked && (
        <span className="absolute -top-3 -right-3 px-1.5 py-0.5 text-[18px] font-display font-extrabold tag-new leading-tight pointer-events-none">
          NEW!
        </span>
      )}
    </div>
  );
};

export const RoleTag: React.FC<{ role: string; lang: Language }> = ({ role, lang }) => {
  const safeRole = (role in ROLE_LABELS ? role : 'brawler') as HeroRole;
  const info = ROLE_LABELS[safeRole];
  return (
    <span
      style={{ color: info.color }}
      className="font-display font-extrabold text-[24px] uppercase tracking-normal leading-tight break-words text-stroke-sm"
    >
      {getRoleName(lang, safeRole)}
    </span>
  );
};

export const RoomRoleTag: React.FC<{ roomRole: string; lang: Language }> = ({ roomRole, lang }) => {
  const safeRoomRole = (roomRole in ROOM_ROLE_LABELS ? roomRole : 'fighter') as RoomRole;
  const info = ROOM_ROLE_LABELS[safeRoomRole];
  return (
    <span
      style={{ borderColor: info.color, color: info.color }}
      className="inline-flex items-center justify-center px-2 py-1 text-[20px] leading-tight text-center break-words border bg-[#12081F] font-display font-extrabold uppercase tracking-normal"
    >
      {getRoomRoleName(lang, safeRoomRole)}
    </span>
  );
};
