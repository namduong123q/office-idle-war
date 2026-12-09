import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { HeroDef, HeroRole, Language, OwnedHero, Rarity, RoomRole } from '../types/game';
import { RARITY_LABELS, ROLE_LABELS, ROOM_ROLE_LABELS, getRarityName, getRoleName, getRoomRoleName, t } from '../utils/i18n';
import { assetUrl, heroAvatarPath, heroSpritePath } from '../canvas/artManifest';
import { getPortraitCrop, hasSpritePose, resolveSpriteSlug } from '../canvas/spriteManifest';
import { sfx } from '../utils/sound';
import { GoldDiamond, GoldRivet, PlaqueCorner } from '../ui/components/OfficePixelUI';
import { SheetButtonFace, useSheetButtonFaces } from '../ui/components/SheetButtons';

/* ============================================================
   Core icon set — CLEAN BOLD LINE standard (Chu, 3 Dec 2026),
   verified against reference/dungeon-inc-real/Gameplay.png and
   style-samples/CHUAN-PHONG-CACH.png: thick smooth black
   outline (2.4, round joins/caps), rounded smooth silhouettes,
   flat saturated colour, ONE soft cel-shade layer bottom-right,
   small soft highlight top-left. Reads at 24–32px.
   No wobbly ink, no spiky corners.
   ============================================================ */
const INK = '#12070F';
const GOLD = '#F6B93B';
const GOLD_D = '#C07F1D';
const GOLD_L = '#FFD873';
const CREAM = '#FFF4D6';
const STEEL = '#A8BDD1';
const STEEL_D = '#66798E';
const STEEL_L = '#DCE9F5';
const GREEN = '#57B25E';
const GREEN_D = '#33793F';
const RED = '#E5483F';
const RED_D = '#A82C24';
const PLUM = '#7A5296';
const PLUM_D = '#4E3268';
const BROWN = '#A8743A';
const BROWN_D = '#6E451F';
const BLUE = '#3FA9E0';
const BLUE_D = '#22709F';
const BLUE_L = '#B3E3FA';
const PAPER = '#F5E8C8';
const PAPER_D = '#DCC79C';
const PURPLE = '#A06BD8';
const PURPLE_D = '#6E449E';

const I: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = 'w-6 h-6', children }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0`} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    {children}
  </svg>
);

export type GameIconName =
  | 'coin' | 'banknote' | 'gem' | 'trophy' | 'shard' | 'lock' | 'chest' | 'star'
  | 'heart' | 'shield' | 'sword' | 'mana' | 'gear' | 'mail' | 'cart' | 'key'
  | 'coffee' | 'stamp' | 'briefcase' | 'megaphone' | 'calculator' | 'chart' | 'idCard'
  | 'robot' | 'paw' | 'phone' | 'bell' | 'crown' | 'wheel' | 'globe' | 'arena' | 'chat'
  | 'power' | 'matk' | 'armor' | 'mr' | 'crit' | 'speed' | 'cdr' | 'levelUp' | 'income'
  | 'stun' | 'slow' | 'poison' | 'burn' | 'main' | 'reserve' | 'ticket' | 'xp'
  | 'range' | 'move';

const ICONS: Record<GameIconName, React.ReactNode> = {
  coin: (
    <>
      <circle cx="12" cy="12" r="9.8" fill={GOLD} stroke={INK} strokeWidth="2.4" />
      <path d="M12 2.2 A9.8 9.8 0 0 1 12 21.8 A8 9.8 0 0 0 12 2.2 Z" fill={GOLD_D} opacity="0.5" />
      <circle cx="12" cy="12" r="6.6" fill="none" stroke={GOLD_D} strokeWidth="1.6" />
      <text x="12" y="16.2" textAnchor="middle" fontSize="10.5" fontWeight="900" fill={INK}>$</text>
      <ellipse cx="7.6" cy="6.4" rx="2.4" ry="1.3" transform="rotate(-28 7.6 6.4)" fill={CREAM} opacity="0.8" />
    </>
  ),
  banknote: (
    <>
      <rect x="2" y="6" width="20" height="12" rx="2.6" fill={GREEN} stroke={INK} strokeWidth="2.4" />
      <path d="M16 6.4 L19.4 6.4 Q21.6 6.4 21.6 8.6 L21.6 15.4 Q21.6 17.6 19.4 17.6 L16 17.6 Q17.8 12 16 6.4 Z" fill={GREEN_D} opacity="0.55" />
      <rect x="4.6" y="8.6" width="14.8" height="6.8" rx="1.6" fill="none" stroke={PAPER} strokeWidth="1.3" />
      <circle cx="12" cy="12" r="3.1" fill={GOLD} stroke={INK} strokeWidth="1.6" />
      <text x="12" y="14.2" textAnchor="middle" fontSize="6.5" fontWeight="900" fill={INK}>$</text>
      <circle cx="5.8" cy="9.8" r="0.9" fill={PAPER} />
      <circle cx="18.2" cy="14.2" r="0.9" fill={PAPER} />
      <ellipse cx="6.5" cy="8.3" rx="2" ry="0.9" transform="rotate(-20 6.5 8.3)" fill={CREAM} opacity="0.55" />
    </>
  ),
  gem: (
    <>
      <path d="M7.2 3.6 L16.8 3.6 Q17.6 3.6 18.1 4.3 L21.3 9 Q21.7 9.7 21.2 10.4 L12.8 20.6 Q12 21.5 11.2 20.6 L2.8 10.4 Q2.3 9.7 2.7 9 L5.9 4.3 Q6.4 3.6 7.2 3.6 Z" fill={BLUE} stroke={INK} strokeWidth="2.4" />
      <path d="M3.4 9.4 L20.6 9.4 L17.4 4.8 Q17 4.2 16.3 4.2 L7.7 4.2 Q7 4.2 6.6 4.8 Z" fill={BLUE_L} stroke={INK} strokeWidth="1.4" />
      <path d="M12 20.2 L15.6 9.4 L20.4 9.4 L12.6 19.6 Q12.3 20 12 20.2 Z" fill={BLUE_D} opacity="0.8" />
      <path d="M8.4 9.4 L12 19.8 M7.7 4.4 L8.4 9.4 M16.3 4.4 L15.6 9.4" fill="none" stroke={INK} strokeWidth="1.3" />
      <path d="M7.8 5.4 L8.4 6.8 L9.8 7.4 L8.4 8 L7.8 9.4 L7.2 8 L5.8 7.4 L7.2 6.8 Z" fill={CREAM} opacity="0.9" />
    </>
  ),
  trophy: (
    <>
      <path d="M6.2 5.2 C3.4 5.6 3.2 9.4 6.4 10.6 M17.8 5.2 C20.6 5.6 20.8 9.4 17.6 10.6" fill="none" stroke={INK} strokeWidth="2" />
      <path d="M5.6 3.4 L18.4 3.4 C18.4 8.2 17 12.4 12 12.4 C7 12.4 5.6 8.2 5.6 3.4 Z" fill={GOLD} stroke={INK} strokeWidth="2.4" />
      <path d="M14.5 3.8 L18 3.8 C18 8 16.8 11.6 13.4 12.2 C15 9.6 15.2 6.6 14.5 3.8 Z" fill={GOLD_D} opacity="0.5" />
      <rect x="10.7" y="12.4" width="2.6" height="3" rx="1" fill={GOLD_D} stroke={INK} strokeWidth="1.6" />
      <rect x="6.8" y="15.8" width="10.4" height="4.6" rx="1.8" fill={PLUM_D} stroke={INK} strokeWidth="2.2" />
      <path d="M12 5.2 L12.8 6.9 L14.7 7.1 L13.3 8.3 L13.7 10.1 L12 9.2 L10.3 10.1 L10.7 8.3 L9.3 7.1 L11.2 6.9 Z" fill={INK} />
      <ellipse cx="8.4" cy="5.6" rx="1.8" ry="1" transform="rotate(-25 8.4 5.6)" fill={CREAM} opacity="0.7" />
    </>
  ),
  shard: (
    <>
      <path d="M12 1.8 C13.6 5.4 16.8 9.6 17.6 14.4 C18.2 18.6 15.6 21.8 12 21.8 C8.4 21.8 5.8 18.6 6.4 14.4 C7.2 9.6 10.4 5.4 12 1.8 Z" fill="#4FB8A8" stroke={INK} strokeWidth="2.4" />
      <path d="M12 2.2 C13.6 5.6 16.6 9.8 17.4 14.4 C18 18.4 15.6 21.4 12.2 21.6 C14.2 16 14 8.6 12 2.2 Z" fill="#2E7D72" opacity="0.55" />
      <path d="M12 4.6 L15.8 12.4 L12 20.4 L8.2 12.4 Z" fill="#7FD8C8" opacity="0.55" />
      <path d="M12 4.6 L12 20.4 M8.2 12.4 L15.8 12.4" fill="none" stroke={INK} strokeWidth="1.2" opacity="0.55" />
      <ellipse cx="9" cy="7" rx="1.6" ry="2.4" transform="rotate(-18 9 7)" fill={CREAM} opacity="0.75" />
    </>
  ),
  lock: (
    <>
      <path d="M7.5 11.5 L7.5 8 C7.5 5 9.4 3.2 12 3.2 C14.6 3.2 16.5 5 16.5 8 L16.5 11.5" fill="none" stroke={STEEL_D} strokeWidth="2.8" />
      <rect x="4.2" y="10.8" width="15.6" height="10.4" rx="2.8" fill={PLUM} stroke={INK} strokeWidth="2.4" />
      <path d="M4.6 17.4 Q12 19.4 19.4 17.4 L19.4 18.4 Q19.4 20.8 17 20.8 L7 20.8 Q4.6 20.8 4.6 18.4 Z" fill={PLUM_D} opacity="0.7" />
      <circle cx="12" cy="15.2" r="2" fill={INK} />
      <rect x="11.1" y="15.8" width="1.8" height="3" rx="0.9" fill={INK} />
      <circle cx="6.8" cy="13.4" r="1" fill={GOLD} stroke={INK} strokeWidth="0.9" />
      <circle cx="17.2" cy="13.4" r="1" fill={GOLD} stroke={INK} strokeWidth="0.9" />
      <ellipse cx="7.6" cy="12.8" rx="1.8" ry="1" transform="rotate(-25 7.6 12.8)" fill={CREAM} opacity="0.6" />
    </>
  ),
  chest: (
    <>
      <path d="M3.4 10.4 C3.4 6.4 7.2 4.2 12 4.2 C16.8 4.2 20.6 6.4 20.6 10.4 Z" fill={BROWN} stroke={INK} strokeWidth="2.4" />
      <path d="M3.4 10.4 L20.6 10.4 L20.6 18.4 Q20.6 20.6 18.4 20.6 L5.6 20.6 Q3.4 20.6 3.4 18.4 Z" fill={BROWN_D} stroke={INK} strokeWidth="2.4" />
      <path d="M16.4 5.2 C18.6 6.2 20.2 8 20.2 10.4 L16.4 10.4 Q17.4 7.8 16.4 5.2 Z" fill={INK} opacity="0.2" />
      <rect x="10.4" y="4.6" width="3.2" height="16" rx="1.2" fill={GOLD} stroke={INK} strokeWidth="1.7" />
      <rect x="9.9" y="10.2" width="4.2" height="4.4" rx="1.2" fill={GOLD_L} stroke={INK} strokeWidth="1.7" />
      <circle cx="12" cy="12.4" r="1" fill={INK} />
      <ellipse cx="6.6" cy="7" rx="1.8" ry="1" transform="rotate(-25 6.6 7)" fill={CREAM} opacity="0.55" />
    </>
  ),
  star: (
    <>
      <path d="M12 2.4 C12.5 2.4 12.9 2.7 13.1 3.2 L14.9 7.6 C15.1 8 15.5 8.3 16 8.4 L20.7 8.9 C21.9 9 22.3 10.5 21.4 11.3 L17.9 14.3 C17.5 14.6 17.3 15.1 17.4 15.6 L18.5 20.2 C18.7 21.3 17.5 22 16.5 21.4 L12.6 18.9 C12.2 18.6 11.8 18.6 11.4 18.9 L7.5 21.4 C6.5 22 5.3 21.3 5.5 20.2 L6.6 15.6 C6.7 15.1 6.5 14.6 6.1 14.3 L2.6 11.3 C1.7 10.5 2.1 9 3.3 8.9 L8 8.4 C8.5 8.3 8.9 8 9.1 7.6 L10.9 3.2 C11.1 2.7 11.5 2.4 12 2.4 Z" fill={GOLD} stroke={INK} strokeWidth="2.4" />
      <path d="M12 3 L14.9 7.6 C15.1 8 15.5 8.3 16 8.4 L20.7 8.9 C21.9 9 22.3 10.5 21.4 11.3 L17.9 14.3 C17.5 14.6 17.3 15.1 17.4 15.6 L18.5 20.2 C18.7 21.3 17.5 22 16.5 21.4 L12.6 18.9 C12.4 18.8 12.2 18.7 12 18.7 Z" fill={GOLD_D} opacity="0.5" />
      <ellipse cx="9.4" cy="6.6" rx="1.6" ry="1" transform="rotate(-30 9.4 6.6)" fill={CREAM} opacity="0.8" />
    </>
  ),
  heart: (
    <>
      <path d="M12 20.8 C7 16.6 3.4 13.2 3.4 9.3 C3.4 6.2 5.7 4 8.5 4 C10.1 4 11.4 4.9 12 6.2 C12.6 4.9 13.9 4 15.5 4 C18.3 4 20.6 6.2 20.6 9.3 C20.6 13.2 17 16.6 12 20.8 Z" fill={RED} stroke={INK} strokeWidth="2.4" />
      <path d="M12 20.4 C16.4 16.4 20.2 13.2 20.2 9.4 C20.2 6.4 18.1 4.4 15.6 4.4 C14.2 4.4 13 5.2 12.4 6.4 C14.6 9.4 14.2 15 12 20.4 Z" fill={RED_D} opacity="0.5" />
      <ellipse cx="7.4" cy="7.4" rx="2" ry="1.2" transform="rotate(-30 7.4 7.4)" fill={CREAM} opacity="0.75" />
    </>
  ),
  shield: (
    <>
      <path d="M12 2.4 C14.8 3.8 17.6 4.6 20.2 4.8 C20.4 9.8 19.4 14.6 16.8 18.2 C15.3 20.2 13.7 21.3 12 21.8 C10.3 21.3 8.7 20.2 7.2 18.2 C4.6 14.6 3.6 9.8 3.8 4.8 C6.4 4.6 9.2 3.8 12 2.4 Z" fill={STEEL} stroke={INK} strokeWidth="2.4" />
      <path d="M12 2.8 C14.8 4.1 17.4 4.9 19.8 5.1 C20 9.8 19.1 14.3 16.6 17.8 C15.2 19.7 13.7 20.8 12.2 21.3 C14.4 15.4 14.2 8.6 12 2.8 Z" fill={STEEL_D} opacity="0.55" />
      <path d="M12 5.4 C14 6.4 15.9 7 17.6 7.1 C17.7 10.8 16.9 14.2 15.1 16.7 C14.1 18.1 13.1 18.9 12 19.3 C10.9 18.9 9.9 18.1 8.9 16.7 C7.1 14.2 6.3 10.8 6.4 7.1 C8.1 7 10 6.4 12 5.4 Z" fill="none" stroke={INK} strokeWidth="1.4" opacity="0.75" />
      <path d="M12 5.4 L12 19.3" stroke={INK} strokeWidth="1.3" opacity="0.6" />
      <ellipse cx="7.6" cy="6.8" rx="1.7" ry="1" transform="rotate(-28 7.6 6.8)" fill={CREAM} opacity="0.7" />
    </>
  ),
  sword: (
    <>
      <path d="M20.6 2.6 C21.2 3.2 21.2 4 20.8 4.6 L11.4 14 L8.8 11.4 L18.2 2 C19 1.6 20 1.9 20.6 2.6 Z" fill={STEEL_L} stroke={INK} strokeWidth="2.2" />
      <path d="M20.6 2.6 C21.2 3.2 21.2 4 20.8 4.6 L11.4 14 L10.4 13 L19.8 3.6 Z" fill={STEEL_D} opacity="0.5" />
      <path d="M19.4 4.8 L11.8 12.4" stroke={STEEL_D} strokeWidth="1.4" />
      <rect x="5.2" y="11.6" width="8.4" height="2.6" rx="1.3" transform="rotate(45 9.4 12.9)" fill={GOLD} stroke={INK} strokeWidth="1.9" />
      <rect x="3.8" y="14.7" width="6.4" height="2.6" rx="1.3" transform="rotate(-45 7 16)" fill={BROWN_D} stroke={INK} strokeWidth="1.8" />
      <circle cx="3.9" cy="19.1" r="1.9" fill={GOLD} stroke={INK} strokeWidth="1.8" />
      <ellipse cx="17.8" cy="5" rx="1.4" ry="0.7" transform="rotate(-45 17.8 5)" fill={CREAM} opacity="0.8" />
    </>
  ),
  mana: (
    <>
      <rect x="9.6" y="2" width="4.8" height="3.4" rx="1.2" fill={BROWN} stroke={INK} strokeWidth="1.9" />
      <path d="M9.8 5.4 L14.2 5.4 C14.2 7.6 15 8.8 16.6 10.6 C18.8 13 19.8 15 19.8 17 C19.8 20 16.4 21.8 12 21.8 C7.6 21.8 4.2 20 4.2 17 C4.2 15 5.2 13 7.4 10.6 C9 8.8 9.8 7.6 9.8 5.4 Z" fill={PURPLE} stroke={INK} strokeWidth="2.4" />
      <path d="M5.6 15.2 C8 13.8 10 15.4 12 15.2 C14 15 16 13.8 18.4 15.2 C18.9 16 19.2 16.6 19.2 17.2 C19.2 19.6 16 21.2 12 21.2 C8 21.2 4.8 19.6 4.8 17.2 C4.8 16.6 5.1 16 5.6 15.2 Z" fill={PURPLE_D} opacity="0.85" />
      <circle cx="9.8" cy="18" r="1.2" fill={CREAM} opacity="0.8" />
      <circle cx="13.8" cy="19" r="0.8" fill={CREAM} opacity="0.6" />
      <ellipse cx="8.6" cy="11.4" rx="1.5" ry="2.2" transform="rotate(-20 8.6 11.4)" fill={CREAM} opacity="0.7" />
    </>
  ),
  gear: (
    <>
      <path d="M12 2.6 C12.7 2.6 13.3 3.1 13.4 3.8 L13.7 5.4 C15 5.8 16.1 6.5 17 7.4 L18.5 6.9 C19.2 6.6 20.1 7 20.4 7.7 C20.7 8.4 20.4 9.2 19.8 9.6 L18.4 10.3 C18.7 11.6 18.7 12.9 18.4 14.2 L19.8 14.9 C20.4 15.3 20.7 16.1 20.4 16.8 C20.1 17.5 19.2 17.9 18.5 17.6 L17 17.1 C16.1 18 15 18.7 13.7 19.1 L13.4 20.7 C13.3 21.4 12.7 21.9 12 21.9 C11.3 21.9 10.7 21.4 10.6 20.7 L10.3 19.1 C9 18.7 7.9 18 7 17.1 L5.5 17.6 C4.8 17.9 3.9 17.5 3.6 16.8 C3.3 16.1 3.6 15.3 4.2 14.9 L5.6 14.2 C5.3 12.9 5.3 11.6 5.6 10.3 L4.2 9.6 C3.6 9.2 3.3 8.4 3.6 7.7 C3.9 7 4.8 6.6 5.5 6.9 L7 7.4 C7.9 6.5 9 5.8 10.3 5.4 L10.6 3.8 C10.7 3.1 11.3 2.6 12 2.6 Z" fill={STEEL} stroke={INK} strokeWidth="2.4" />
      <path d="M13.4 3.8 L13.7 5.4 C15 5.8 16.1 6.5 17 7.4 L18.5 6.9 C19.2 6.6 20.1 7 20.4 7.7 C20.7 8.4 20.4 9.2 19.8 9.6 L18.4 10.3 C18.7 11.6 18.7 12.9 18.4 14.2 L19.8 14.9 C20.4 15.3 20.7 16.1 20.4 16.8 C20.1 17.5 19.2 17.9 18.5 17.6 L17 17.1 C16.1 18 15 18.7 13.7 19.1 L13.4 20.7 C13.3 21.3 12.8 21.8 12.2 21.9 C15.5 17 15.5 7.5 13.4 3.8 Z" fill={STEEL_D} opacity="0.5" />
      <circle cx="12" cy="12" r="3.4" fill={PLUM_D} stroke={INK} strokeWidth="2" />
      <circle cx="12" cy="12" r="1.3" fill={GOLD} />
      <ellipse cx="8.2" cy="6" rx="1.5" ry="0.9" transform="rotate(-28 8.2 6)" fill={CREAM} opacity="0.65" />
    </>
  ),
  mail: (
    <>
      <rect x="2.6" y="5.4" width="18.8" height="13.2" rx="2.6" fill={PAPER} stroke={INK} strokeWidth="2.4" />
      <path d="M16.4 5.8 L18.8 5.8 Q21 5.8 21 8 L21 16 Q21 18.2 18.8 18.2 L16.4 18.2 Q18.2 12 16.4 5.8 Z" fill={PAPER_D} opacity="0.6" />
      <path d="M3.6 7.2 L12 13.4 L20.4 7.2" fill="none" stroke={INK} strokeWidth="2" />
      <rect x="16.6" y="7.4" width="3.2" height="3.6" rx="0.9" fill={RED} stroke={INK} strokeWidth="1.3" />
      <ellipse cx="6.4" cy="8.2" rx="1.7" ry="0.9" transform="rotate(-24 6.4 8.2)" fill={CREAM} opacity="0.8" />
    </>
  ),
  cart: (
    <>
      <path d="M7.6 8.2 L20.8 8.2 C21.6 8.2 22.1 8.9 21.9 9.6 L20.5 15.4 C20.3 16.2 19.6 16.7 18.8 16.7 L10 16.7 C9.2 16.7 8.5 16.2 8.3 15.4 Z" fill={STEEL} stroke={INK} strokeWidth="2.3" />
      <path d="M16.6 8.6 L20.4 8.6 L19.2 16.3 L16.8 16.3 Q17.8 12.4 16.6 8.6 Z" fill={STEEL_D} opacity="0.55" />
      <path d="M2.4 4.2 L5.2 4.2 C6 4.2 6.6 4.7 6.8 5.5 L8.2 12" fill="none" stroke={INK} strokeWidth="2.4" />
      <path d="M11.6 8.6 L12.2 16.3 M15.8 8.6 L16 16.3 M8.6 12.4 L20.6 12.4" fill="none" stroke={INK} strokeWidth="1.3" opacity="0.7" />
      <circle cx="10.4" cy="20.2" r="1.9" fill={INK} />
      <circle cx="17.6" cy="20.2" r="1.9" fill={INK} />
      <circle cx="10.4" cy="20.2" r="0.6" fill={PAPER} />
      <circle cx="17.6" cy="20.2" r="0.6" fill={PAPER} />
      <ellipse cx="10" cy="10" rx="1.5" ry="0.8" transform="rotate(-24 10 10)" fill={CREAM} opacity="0.6" />
    </>
  ),
  key: (
    <>
      <path d="M12.2 12.2 L20 20" stroke={INK} strokeWidth="5.2" />
      <path d="M16.8 16.8 L19.6 14.6 M19.4 19.4 L21.4 17.2" stroke={INK} strokeWidth="4.4" />
      <path d="M12.2 12.2 L20 20" stroke={GOLD} strokeWidth="3.2" />
      <path d="M16.8 16.8 L19.6 14.6 M19.4 19.4 L21.4 17.2" stroke={GOLD} strokeWidth="2.6" />
      <circle cx="8.6" cy="8.6" r="5" fill={GOLD} stroke={INK} strokeWidth="2.4" />
      <path d="M8.6 3.8 A4.8 4.8 0 0 1 8.6 13.4 A3.8 4.8 0 0 0 8.6 3.8 Z" fill={GOLD_D} opacity="0.5" />
      <circle cx="8.6" cy="8.6" r="2" fill={PLUM_D} stroke={INK} strokeWidth="1.4" />
      <ellipse cx="6.6" cy="6.2" rx="1.5" ry="0.9" transform="rotate(-28 6.6 6.2)" fill={CREAM} opacity="0.75" />
    </>
  ),
  coffee: (
    <>
      <path d="M8.8 6.2 C8.2 5 9.4 4.2 8.8 2.8 M12.8 6.2 C12.2 5 13.4 4.2 12.8 2.8" fill="none" stroke={STEEL_L} strokeWidth="1.9" />
      <path d="M16.8 11 C19.4 11 20.8 12.6 20.6 14.4 C20.4 16.2 18.9 17.2 16.6 17.2" fill="none" stroke={INK} strokeWidth="2.3" />
      <path d="M5.2 8.6 L16.8 8.6 L16.2 18.6 Q16.1 20.6 14.1 20.6 L7.9 20.6 Q5.9 20.6 5.8 18.6 Z" fill={PAPER} stroke={INK} strokeWidth="2.4" />
      <path d="M13.6 9 L16.4 9 L15.9 18.6 Q15.8 20.2 14.3 20.2 L13.4 20.2 Q14.4 14.6 13.6 9 Z" fill={PAPER_D} opacity="0.65" />
      <path d="M5.6 10.4 Q11 8.8 16.4 10.4 L16.3 12.6 Q11 11.2 5.7 12.6 Z" fill={BROWN_D} />
      <ellipse cx="7.8" cy="14.6" rx="1.4" ry="2" transform="rotate(-16 7.8 14.6)" fill={CREAM} opacity="0.7" />
    </>
  ),
  stamp: (
    <>
      <circle cx="12" cy="4.6" r="2.4" fill={BROWN} stroke={INK} strokeWidth="2" />
      <path d="M10.8 6.4 L13.2 6.4 C13.6 7.8 14.2 8.8 15 9.6 L9 9.6 C9.8 8.8 10.4 7.8 10.8 6.4 Z" fill={BROWN} stroke={INK} strokeWidth="2" />
      <rect x="4.6" y="10.2" width="14.8" height="3.8" rx="1.6" fill={STEEL_D} stroke={INK} strokeWidth="2.2" />
      <rect x="4.6" y="14.6" width="14.8" height="4.2" rx="1.6" fill={RED} stroke={INK} strokeWidth="2.2" />
      <text x="12" y="17.9" textAnchor="middle" fontSize="4.6" fontWeight="900" fill={CREAM}>OK</text>
      <rect x="3.4" y="20.2" width="17.2" height="1.8" rx="0.9" fill={INK} />
      <ellipse cx="7.2" cy="12" rx="1.5" ry="0.7" transform="rotate(-20 7.2 12)" fill={CREAM} opacity="0.6" />
    </>
  ),
  briefcase: (
    <>
      <path d="M9 7.4 L9 5.6 C9 4.4 9.9 3.6 11 3.6 L13 3.6 C14.1 3.6 15 4.4 15 5.6 L15 7.4" fill="none" stroke={INK} strokeWidth="2.4" />
      <rect x="3" y="7.4" width="18" height="12.8" rx="2.8" fill={BROWN} stroke={INK} strokeWidth="2.4" />
      <path d="M16.2 7.8 L18.4 7.8 Q20.6 7.8 20.6 10 L20.6 17.6 Q20.6 19.8 18.4 19.8 L16.2 19.8 Q18 13.8 16.2 7.8 Z" fill={BROWN_D} opacity="0.6" />
      <path d="M3.4 12.6 L20.6 12.6" stroke={INK} strokeWidth="1.7" opacity="0.8" />
      <rect x="10.1" y="11.2" width="3.8" height="3.4" rx="1.1" fill={GOLD} stroke={INK} strokeWidth="1.8" />
      <ellipse cx="6.4" cy="9.8" rx="1.8" ry="0.9" transform="rotate(-24 6.4 9.8)" fill={CREAM} opacity="0.55" />
    </>
  ),
  megaphone: (
    <>
      <ellipse cx="19.4" cy="11.8" rx="1.6" ry="5.4" fill={PAPER} stroke={INK} strokeWidth="2" />
      <path d="M4.6 10.2 L16.8 4.8 C17.6 4.4 18.4 5 18.4 5.9 L18.4 17.7 C18.4 18.6 17.6 19.2 16.8 18.8 L4.6 13.4 C4 13.1 3.6 12.6 3.6 11.8 C3.6 11 4 10.5 4.6 10.2 Z" fill={RED} stroke={INK} strokeWidth="2.4" />
      <path d="M13.6 6.4 L16.8 4.9 C17.6 4.5 18.4 5.1 18.4 6 L18.4 17.6 C18.4 18.5 17.6 19.1 16.8 18.7 L13.6 17.2 C15 13.6 15 10 13.6 6.4 Z" fill={RED_D} opacity="0.55" />
      <path d="M6.4 13.8 L9.6 14.6 L9.2 20 Q9.1 21 8.1 21 L6.8 21 Q5.9 21 6 20 Z" fill={STEEL_D} stroke={INK} strokeWidth="2" />
      <path d="M21.2 7.4 C22 8.8 22.4 10.2 22.4 11.8 C22.4 13.4 22 14.8 21.2 16.2" fill="none" stroke={GOLD} strokeWidth="2" />
      <ellipse cx="7.6" cy="10.4" rx="1.6" ry="0.9" transform="rotate(-28 7.6 10.4)" fill={CREAM} opacity="0.65" />
    </>
  ),
  calculator: (
    <>
      <rect x="5.2" y="2.8" width="13.6" height="18.4" rx="3" fill={PLUM} stroke={INK} strokeWidth="2.4" />
      <path d="M15.4 3.2 L16 3.2 Q18.4 3.2 18.4 5.6 L18.4 18.4 Q18.4 20.8 16 20.8 L15.4 20.8 Q16.8 12 15.4 3.2 Z" fill={PLUM_D} opacity="0.65" />
      <rect x="7.6" y="5.4" width="8.8" height="3.8" rx="1.4" fill="#B7DFA8" stroke={INK} strokeWidth="1.6" />
      <rect x="7.6" y="11.2" width="2.5" height="2.5" rx="1.1" fill={PAPER} stroke={INK} strokeWidth="1.2" />
      <rect x="10.75" y="11.2" width="2.5" height="2.5" rx="1.1" fill={PAPER} stroke={INK} strokeWidth="1.2" />
      <rect x="13.9" y="11.2" width="2.5" height="2.5" rx="1.1" fill={GOLD} stroke={INK} strokeWidth="1.2" />
      <rect x="7.6" y="15.2" width="2.5" height="2.5" rx="1.1" fill={PAPER} stroke={INK} strokeWidth="1.2" />
      <rect x="10.75" y="15.2" width="2.5" height="2.5" rx="1.1" fill={PAPER} stroke={INK} strokeWidth="1.2" />
      <rect x="13.9" y="15.2" width="2.5" height="2.5" rx="1.1" fill={RED} stroke={INK} strokeWidth="1.2" />
      <ellipse cx="7.8" cy="4.6" rx="1.5" ry="0.8" transform="rotate(-24 7.8 4.6)" fill={CREAM} opacity="0.55" />
    </>
  ),
  chart: (
    <>
      <path d="M4.4 3.4 L4.4 19.6 Q4.4 20.6 5.4 20.6 L20.6 20.6" fill="none" stroke={INK} strokeWidth="2.6" />
      <rect x="7.4" y="13.4" width="3" height="6.4" rx="1.2" fill={STEEL} stroke={INK} strokeWidth="1.7" />
      <rect x="11.6" y="10.4" width="3" height="9.4" rx="1.2" fill={GREEN} stroke={INK} strokeWidth="1.7" />
      <rect x="15.8" y="6.8" width="3" height="13" rx="1.2" fill={GOLD} stroke={INK} strokeWidth="1.7" />
      <path d="M7.2 11.4 L12.2 8.6 L16.8 4.6" fill="none" stroke={RED} strokeWidth="2.2" />
      <path d="M19.6 3 L19.2 7.6 C19.1 8.4 18.2 8.7 17.7 8.1 L15.4 5.4 C14.9 4.8 15.3 3.9 16 3.8 Z" fill={RED} stroke={INK} strokeWidth="1.4" />
      <ellipse cx="9" cy="14.6" rx="1" ry="1.6" fill={CREAM} opacity="0.5" />
    </>
  ),
  idCard: (
    <>
      <rect x="9.6" y="2.4" width="4.8" height="2.8" rx="1.2" fill={GOLD} stroke={INK} strokeWidth="1.6" />
      <rect x="3" y="5.2" width="18" height="13.6" rx="2.8" fill={PAPER} stroke={INK} strokeWidth="2.4" />
      <path d="M16.2 5.6 L18.2 5.6 Q20.6 5.6 20.6 8 L20.6 16 Q20.6 18.4 18.2 18.4 L16.2 18.4 Q18 12 16.2 5.6 Z" fill={PAPER_D} opacity="0.6" />
      <rect x="5.4" y="8" width="5.4" height="6.6" rx="1.4" fill={BLUE} stroke={INK} strokeWidth="1.6" />
      <circle cx="8.1" cy="10.6" r="1.5" fill={PAPER} />
      <path d="M6 14.2 C6.6 12.8 9.6 12.8 10.2 14.2 Z" fill={PAPER} />
      <rect x="12.6" y="8.4" width="5.8" height="1.7" rx="0.85" fill={INK} />
      <rect x="12.6" y="11.3" width="4.4" height="1.5" rx="0.75" fill={STEEL_D} />
      <rect x="12.6" y="14" width="5.2" height="1.5" rx="0.75" fill={STEEL_D} />
      <ellipse cx="5.8" cy="7" rx="1.6" ry="0.8" transform="rotate(-24 5.8 7)" fill={CREAM} opacity="0.8" />
    </>
  ),
  robot: (
    <>
      <path d="M12 6 L12 3.4" stroke={INK} strokeWidth="2" />
      <circle cx="12" cy="2.4" r="1.6" fill={RED} stroke={INK} strokeWidth="1.5" />
      <rect x="2.8" y="10" width="2.4" height="4.6" rx="1.1" fill={GOLD_D} stroke={INK} strokeWidth="1.6" />
      <rect x="18.8" y="10" width="2.4" height="4.6" rx="1.1" fill={GOLD_D} stroke={INK} strokeWidth="1.6" />
      <rect x="5" y="6" width="14" height="11.6" rx="3.4" fill={STEEL} stroke={INK} strokeWidth="2.4" />
      <path d="M15.8 6.4 L16.2 6.4 Q18.6 6.4 18.6 8.8 L18.6 14.8 Q18.6 17.2 16.2 17.2 L15.8 17.2 Q17 11.8 15.8 6.4 Z" fill={STEEL_D} opacity="0.55" />
      <rect x="7.6" y="9.6" width="2.8" height="2.2" rx="1.1" fill={INK} />
      <rect x="13.6" y="9.6" width="2.8" height="2.2" rx="1.1" fill={INK} />
      <circle cx="9" cy="10.7" r="0.55" fill="#7DF9FF" />
      <circle cx="15" cy="10.7" r="0.55" fill="#7DF9FF" />
      <rect x="8.4" y="13.8" width="7.2" height="2" rx="1" fill={INK} />
      <path d="M10.2 13.9 L10.2 15.7 M12 13.9 L12 15.7 M13.8 13.9 L13.8 15.7" stroke={STEEL_L} strokeWidth="1" />
      <path d="M8.2 18.6 L15.8 18.6 L17 21.4 Q17.2 22.2 16.3 22.2 L7.7 22.2 Q6.8 22.2 7 21.4 Z" fill={PLUM_D} stroke={INK} strokeWidth="2" />
      <ellipse cx="7.8" cy="8.2" rx="1.6" ry="0.9" transform="rotate(-24 7.8 8.2)" fill={CREAM} opacity="0.65" />
    </>
  ),
  paw: (
    <>
      <ellipse cx="5.2" cy="8.2" rx="1.9" ry="2.5" transform="rotate(-18 5.2 8.2)" fill={BROWN} stroke={INK} strokeWidth="2" />
      <ellipse cx="9.4" cy="5.6" rx="2" ry="2.7" transform="rotate(-6 9.4 5.6)" fill={BROWN} stroke={INK} strokeWidth="2" />
      <ellipse cx="14.6" cy="5.6" rx="2" ry="2.7" transform="rotate(6 14.6 5.6)" fill={BROWN} stroke={INK} strokeWidth="2" />
      <ellipse cx="18.8" cy="8.2" rx="1.9" ry="2.5" transform="rotate(18 18.8 8.2)" fill={BROWN} stroke={INK} strokeWidth="2" />
      <path d="M12 10.8 C15.4 10.8 18.2 13.6 18.2 16.8 C18.2 19.6 15.6 21.4 12 21.4 C8.4 21.4 5.8 19.6 5.8 16.8 C5.8 13.6 8.6 10.8 12 10.8 Z" fill={BROWN} stroke={INK} strokeWidth="2.4" />
      <path d="M14.8 11.4 C16.8 12.6 17.9 14.4 17.9 16.8 C17.9 19.3 15.6 21 12.4 21.1 C15 18.2 15.6 14.6 14.8 11.4 Z" fill={BROWN_D} opacity="0.55" />
      <ellipse cx="9.6" cy="14" rx="1.6" ry="1" transform="rotate(-24 9.6 14)" fill={CREAM} opacity="0.6" />
    </>
  ),
  phone: (
    <>
      <rect x="6.8" y="2.2" width="10.4" height="19.6" rx="3.2" fill={INK} stroke={INK} strokeWidth="2" />
      <rect x="8.4" y="4.2" width="7.2" height="14.6" rx="1.8" fill={BLUE} stroke={INK} strokeWidth="1.3" />
      <path d="M13.4 4.6 L14.2 4.6 Q15.2 4.6 15.2 5.6 L15.2 17.4 Q15.2 18.4 14.2 18.4 L13.4 18.4 Q14.4 11.5 13.4 4.6 Z" fill={BLUE_D} opacity="0.6" />
      <rect x="10.6" y="5.2" width="2.8" height="1.2" rx="0.6" fill={INK} />
      <ellipse cx="10.4" cy="9.6" rx="1.4" ry="2" transform="rotate(-24 10.4 9.6)" fill={CREAM} opacity="0.75" />
      <rect x="10.2" y="20" width="3.6" height="1.2" rx="0.6" fill={STEEL_L} />
    </>
  ),
  bell: (
    <>
      <circle cx="12" cy="3.2" r="1.7" fill={GOLD_D} stroke={INK} strokeWidth="1.7" />
      <path d="M12 4.8 C15.4 4.8 17.2 7.6 17.4 11.2 C17.5 13.4 18.2 15.4 19.4 16.8 C19.9 17.4 19.5 18.4 18.7 18.4 L5.3 18.4 C4.5 18.4 4.1 17.4 4.6 16.8 C5.8 15.4 6.5 13.4 6.6 11.2 C6.8 7.6 8.6 4.8 12 4.8 Z" fill={GOLD} stroke={INK} strokeWidth="2.4" />
      <path d="M14.6 5.6 C16.2 6.8 17.2 8.8 17.3 11.2 C17.4 13.4 18.1 15.3 19.2 16.7 C19.6 17.3 19.3 18 18.6 18 L13.8 18 C15.4 14 15.6 9.6 14.6 5.6 Z" fill={GOLD_D} opacity="0.5" />
      <circle cx="12" cy="20.4" r="1.8" fill={INK} />
      <ellipse cx="9.2" cy="8.4" rx="1.6" ry="2.2" transform="rotate(-18 9.2 8.4)" fill={CREAM} opacity="0.7" />
    </>
  ),
  crown: (
    <>
      <path d="M4 18.6 L4.8 8.2 C4.9 7.2 6 6.7 6.8 7.3 L9.6 9.6 L11.2 5.2 C11.5 4.3 12.5 4.3 12.8 5.2 L14.4 9.6 L17.2 7.3 C18 6.7 19.1 7.2 19.2 8.2 L20 18.6 Z" fill={GOLD} stroke={INK} strokeWidth="2.4" />
      <path d="M12.8 5.4 L14.4 9.6 L17.2 7.3 C18 6.7 19.1 7.2 19.2 8.2 L19.9 18.2 L12.6 18.2 C13.6 13.8 13.6 9.4 12.8 5.4 Z" fill={GOLD_D} opacity="0.5" />
      <rect x="3.8" y="18.2" width="16.4" height="2.8" rx="1.3" fill={GOLD_D} stroke={INK} strokeWidth="1.9" />
      <circle cx="12" cy="14.4" r="1.7" fill={RED} stroke={INK} strokeWidth="1.3" />
      <circle cx="7.2" cy="15.4" r="1.2" fill={BLUE} stroke={INK} strokeWidth="1.1" />
      <circle cx="16.8" cy="15.4" r="1.2" fill={GREEN} stroke={INK} strokeWidth="1.1" />
      <circle cx="5.4" cy="7.4" r="1.1" fill={GOLD_L} stroke={INK} strokeWidth="1.1" />
      <circle cx="12" cy="4.4" r="1.1" fill={GOLD_L} stroke={INK} strokeWidth="1.1" />
      <circle cx="18.6" cy="7.4" r="1.1" fill={GOLD_L} stroke={INK} strokeWidth="1.1" />
      <ellipse cx="7.4" cy="11" rx="1.4" ry="1.8" transform="rotate(-20 7.4 11)" fill={CREAM} opacity="0.65" />
    </>
  ),
  wheel: (
    <>
      <circle cx="12" cy="13" r="8.8" fill={PLUM_D} stroke={INK} strokeWidth="2.4" />
      <path d="M12 13 L12 4.6 A8.4 8.4 0 0 1 19.3 8.8 Z" fill={RED} stroke={INK} strokeWidth="1.3" />
      <path d="M12 13 L19.3 8.8 A8.4 8.4 0 0 1 19.3 17.2 Z" fill={GOLD} stroke={INK} strokeWidth="1.3" />
      <path d="M12 13 L19.3 17.2 A8.4 8.4 0 0 1 12 21.4 Z" fill={GREEN} stroke={INK} strokeWidth="1.3" />
      <path d="M12 13 L12 21.4 A8.4 8.4 0 0 1 4.7 17.2 Z" fill={BLUE} stroke={INK} strokeWidth="1.3" />
      <path d="M12 13 L4.7 17.2 A8.4 8.4 0 0 1 4.7 8.8 Z" fill={PURPLE} stroke={INK} strokeWidth="1.3" />
      <path d="M12 13 L4.7 8.8 A8.4 8.4 0 0 1 12 4.6 Z" fill={PAPER} stroke={INK} strokeWidth="1.3" />
      <circle cx="12" cy="13" r="2.7" fill={GOLD} stroke={INK} strokeWidth="1.8" />
      <circle cx="12" cy="13" r="1" fill={INK} />
      <path d="M12 1.4 C12.5 1.4 12.9 1.7 13.1 2.2 L14.2 4.6 C14.5 5.3 14 6 13.2 6 L10.8 6 C10 6 9.5 5.3 9.8 4.6 L10.9 2.2 C11.1 1.7 11.5 1.4 12 1.4 Z" fill={GOLD} stroke={INK} strokeWidth="1.7" />
      <ellipse cx="8.8" cy="8.6" rx="1.6" ry="1" transform="rotate(-28 8.8 8.6)" fill={CREAM} opacity="0.5" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9.7" fill={BLUE} stroke={INK} strokeWidth="2.4" />
      <path d="M12 2.3 A9.7 9.7 0 0 1 12 21.7 A7.8 9.7 0 0 0 12 2.3 Z" fill={BLUE_D} opacity="0.5" />
      <path d="M5.2 8.2 C6.4 6.6 9 6.2 10.2 7.4 C11.2 8.4 10.8 10 9.8 11 C10.6 12.2 10.6 14 9.6 15.4 C8.6 16.8 6.8 16.6 5.8 15.2 C4.8 13.8 5 11.8 5.4 10.2 C4.8 9.4 4.8 8.8 5.2 8.2 Z" fill={GREEN} stroke={INK} strokeWidth="1.5" />
      <path d="M13.2 5.6 C15.4 5 18 5.8 19 7.6 C19.8 9.2 18.8 10.8 17.2 11.2 C15.8 11.6 14 11 13.4 9.6 C12.8 8.2 12.6 6.4 13.2 5.6 Z" fill={GREEN} stroke={INK} strokeWidth="1.5" />
      <path d="M14.2 13.8 C16 13.2 18.2 13.8 18.8 15.4 C19.4 17 18.2 18.8 16.4 19.2 C14.8 19.6 13.4 18.4 13.2 16.8 C13 15.4 13.4 14.2 14.2 13.8 Z" fill={GREEN_D} stroke={INK} strokeWidth="1.5" />
      <ellipse cx="12" cy="12" rx="4.6" ry="9.7" fill="none" stroke={INK} strokeWidth="1.1" opacity="0.5" />
      <path d="M2.6 12 L21.4 12" stroke={INK} strokeWidth="1.1" opacity="0.5" />
      <ellipse cx="7.8" cy="6.4" rx="2" ry="1.1" transform="rotate(-28 7.8 6.4)" fill={CREAM} opacity="0.7" />
    </>
  ),
  arena: (
    <>
      <path d="M12 2.4 C14.8 3.8 17.6 4.6 20.2 4.8 C20.4 9.8 19.4 14.6 16.8 18.2 C15.3 20.2 13.7 21.3 12 21.8 C10.3 21.3 8.7 20.2 7.2 18.2 C4.6 14.6 3.6 9.8 3.8 4.8 C6.4 4.6 9.2 3.8 12 2.4 Z" fill={PLUM_D} stroke={INK} strokeWidth="2.4" />
      <path d="M12 2.8 C14.8 4.1 17.4 4.9 19.8 5.1 C20 9.8 19.1 14.3 16.6 17.8 C15.2 19.7 13.7 20.8 12.2 21.3 C14.4 15.4 14.2 8.6 12 2.8 Z" fill={INK} opacity="0.3" />
      <path d="M7.4 16.6 L16.6 7.4" stroke={GOLD} strokeWidth="2.7" />
      <path d="M16.6 16.6 L7.4 7.4" stroke={STEEL_L} strokeWidth="2.7" />
      <path d="M17.8 5.4 L19.2 6.8 L17.4 7.6 C16.9 7.8 16.4 7.3 16.6 6.8 Z" fill={GOLD} stroke={INK} strokeWidth="1.2" />
      <path d="M6.2 5.4 L4.8 6.8 L6.6 7.6 C7.1 7.8 7.6 7.3 7.4 6.8 Z" fill={STEEL_L} stroke={INK} strokeWidth="1.2" />
      <circle cx="12" cy="12" r="2.1" fill={RED} stroke={INK} strokeWidth="1.5" />
    </>
  ),
  chat: (
    <>
      <path d="M6.4 3.8 L17.6 3.8 Q20.8 3.8 20.8 7 L20.8 12.6 Q20.8 15.8 17.6 15.8 L11.6 15.8 L7.4 19.8 C6.8 20.4 5.8 20 5.8 19.2 L5.8 15.8 L6.4 15.8 Q3.2 15.8 3.2 12.6 L3.2 7 Q3.2 3.8 6.4 3.8 Z" fill={PAPER} stroke={INK} strokeWidth="2.4" />
      <path d="M16.2 4.2 L17.6 4.2 Q20.4 4.2 20.4 7 L20.4 12.6 Q20.4 15.4 17.6 15.4 L16.2 15.4 Q17.6 9.8 16.2 4.2 Z" fill={PAPER_D} opacity="0.6" />
      <circle cx="8" cy="9.8" r="1.5" fill={INK} />
      <circle cx="12" cy="9.8" r="1.5" fill={INK} />
      <circle cx="16" cy="9.8" r="1.5" fill={INK} />
      <ellipse cx="6.6" cy="6.4" rx="1.7" ry="0.9" transform="rotate(-24 6.6 6.4)" fill={CREAM} opacity="0.85" />
    </>
  ),
  power: (
    <>
      <path d="M12 2.4 C14.8 3.8 17.6 4.6 20.2 4.8 C20.4 9.8 19.4 14.6 16.8 18.2 C15.3 20.2 13.7 21.3 12 21.8 C10.3 21.3 8.7 20.2 7.2 18.2 C4.6 14.6 3.6 9.8 3.8 4.8 C6.4 4.6 9.2 3.8 12 2.4 Z" fill={STEEL_D} stroke={INK} strokeWidth="2.4" />
      <path d="M12 2.8 C14.8 4.1 17.4 4.9 19.8 5.1 C20 9.8 19.1 14.3 16.6 17.8 C15.2 19.7 13.7 20.8 12.2 21.3 C14.4 15.4 14.2 8.6 12 2.8 Z" fill={STEEL} opacity="0.45" />
      <path d="M6.8 17.2 L17.2 6.8" stroke={GOLD_L} strokeWidth="2.7" />
      <path d="M17.2 17.2 L6.8 6.8" stroke={STEEL_L} strokeWidth="2.7" />
      <path d="M18.2 4.8 L19.6 6.2 L17.8 7 C17.3 7.2 16.8 6.7 17 6.2 Z" fill={GOLD_L} stroke={INK} strokeWidth="1.2" />
      <path d="M5.8 4.8 L4.4 6.2 L6.2 7 C6.7 7.2 7.2 6.7 7 6.2 Z" fill={STEEL_L} stroke={INK} strokeWidth="1.2" />
      <circle cx="12" cy="12" r="2" fill={RED} stroke={INK} strokeWidth="1.5" />
    </>
  ),
  matk: (
    <>
      <path d="M5.4 18.6 L13.4 10.6" stroke={INK} strokeWidth="4.6" />
      <path d="M5.4 18.6 L13.4 10.6" stroke={BROWN} strokeWidth="2.8" />
      <path d="M16.4 2.2 C16.9 2.2 17.3 2.5 17.5 3 L18.4 5.8 L21.2 6.7 C21.7 6.9 22 7.3 22 7.8 C22 8.3 21.7 8.7 21.2 8.9 L18.4 9.8 L17.5 12.6 C17.3 13.1 16.9 13.4 16.4 13.4 C15.9 13.4 15.5 13.1 15.3 12.6 L14.4 9.8 L11.6 8.9 C11.1 8.7 10.8 8.3 10.8 7.8 C10.8 7.3 11.1 6.9 11.6 6.7 L14.4 5.8 L15.3 3 C15.5 2.5 15.9 2.2 16.4 2.2 Z" fill={PURPLE} stroke={INK} strokeWidth="2" />
      <path d="M16.4 2.6 L17.5 3 L18.4 5.8 L21.2 6.7 C21.7 6.9 22 7.3 22 7.8 C22 8.3 21.7 8.7 21.2 8.9 L18.4 9.8 L17.5 12.6 C17.3 13.1 16.9 13.4 16.4 13.4 Z" fill={PURPLE_D} opacity="0.6" />
      <circle cx="6.4" cy="6.2" r="1.3" fill={GOLD_L} />
      <circle cx="3.6" cy="10.4" r="1" fill={GOLD_L} />
      <circle cx="9.6" cy="3.4" r="0.9" fill={GOLD_L} />
      <ellipse cx="15.2" cy="5.2" rx="1.2" ry="0.7" transform="rotate(-28 15.2 5.2)" fill={CREAM} opacity="0.8" />
    </>
  ),
  armor: (
    <>
      <path d="M8.2 3.2 L15.8 3.2 C17.6 3.2 19 4.4 19.4 6.2 L18.6 11.4 C19.2 14.4 19.4 17.4 19.2 20.2 C19.2 21 18.6 21.6 17.8 21.6 L6.2 21.6 C5.4 21.6 4.8 21 4.8 20.2 C4.6 17.4 4.8 14.4 5.4 11.4 L4.6 6.2 C5 4.4 6.4 3.2 8.2 3.2 Z" fill={STEEL} stroke={INK} strokeWidth="2.4" />
      <path d="M12 3.6 L15.8 3.6 C17.4 3.6 18.6 4.6 19 6.2 L18.2 11.4 C18.8 14.4 19 17.2 18.8 20 L12 20.4 C14.2 14.8 14.2 8.8 12 3.6 Z" fill={STEEL_D} opacity="0.55" />
      <path d="M8.8 7.6 L15.2 7.6 C15.8 7.6 16.2 8.2 16 8.8 L15.4 12.2 C15.2 12.8 14.6 13.2 14 13.2 L10 13.2 C9.4 13.2 8.8 12.8 8.6 12.2 L8 8.8 C7.8 8.2 8.2 7.6 8.8 7.6 Z" fill={STEEL_L} opacity="0.8" />
      <path d="M5.4 16.6 L18.6 16.6" stroke={INK} strokeWidth="1.6" opacity="0.8" />
      <path d="M12 13.6 L12 20.8" stroke={INK} strokeWidth="1.3" opacity="0.45" />
      <path d="M9.4 3.4 C10.4 5 13.6 5 14.6 3.4" fill="none" stroke={INK} strokeWidth="1.5" opacity="0.7" />
      <ellipse cx="7.4" cy="5.6" rx="1.4" ry="0.8" transform="rotate(-24 7.4 5.6)" fill={CREAM} opacity="0.7" />
    </>
  ),
  mr: (
    <>
      <path d="M12 2.4 C14.8 3.8 17.6 4.6 20.2 4.8 C20.4 9.8 19.4 14.6 16.8 18.2 C15.3 20.2 13.7 21.3 12 21.8 C10.3 21.3 8.7 20.2 7.2 18.2 C4.6 14.6 3.6 9.8 3.8 4.8 C6.4 4.6 9.2 3.8 12 2.4 Z" fill={PURPLE} stroke={INK} strokeWidth="2.4" />
      <path d="M12 2.8 C14.8 4.1 17.4 4.9 19.8 5.1 C20 9.8 19.1 14.3 16.6 17.8 C15.2 19.7 13.7 20.8 12.2 21.3 C14.4 15.4 14.2 8.6 12 2.8 Z" fill={PURPLE_D} opacity="0.6" />
      <path d="M12 6.2 L13 8.7 L15.7 9 L13.7 10.7 L14.3 13.3 L12 11.9 L9.7 13.3 L10.3 10.7 L8.3 9 L11 8.7 Z" fill={GOLD_L} stroke={INK} strokeWidth="1.4" />
      <ellipse cx="7.6" cy="6.8" rx="1.6" ry="0.9" transform="rotate(-28 7.6 6.8)" fill={CREAM} opacity="0.7" />
    </>
  ),
  crit: (
    <>
      <path d="M12 1.8 C12.6 1.8 13.1 2.2 13.3 2.8 L14.6 6.4 L18 4.6 C18.6 4.3 19.3 4.6 19.6 5.2 C19.9 5.8 19.6 6.5 19.1 6.9 L16.2 9.4 L19.9 10.6 C20.5 10.8 20.9 11.4 20.9 12 C20.9 12.6 20.5 13.2 19.9 13.4 L16.2 14.6 L19.1 17.1 C19.6 17.5 19.9 18.2 19.6 18.8 C19.3 19.4 18.6 19.7 18 19.4 L14.6 17.6 L13.3 21.2 C13.1 21.8 12.6 22.2 12 22.2 C11.4 22.2 10.9 21.8 10.7 21.2 L9.4 17.6 L6 19.4 C5.4 19.7 4.7 19.4 4.4 18.8 C4.1 18.2 4.4 17.5 4.9 17.1 L7.8 14.6 L4.1 13.4 C3.5 13.2 3.1 12.6 3.1 12 C3.1 11.4 3.5 10.8 4.1 10.6 L7.8 9.4 L4.9 6.9 C4.4 6.5 4.1 5.8 4.4 5.2 C4.7 4.6 5.4 4.3 6 4.6 L9.4 6.4 L10.7 2.8 C10.9 2.2 11.4 1.8 12 1.8 Z" fill="#F08A2E" stroke={INK} strokeWidth="2.3" />
      <path d="M12 2.2 L13.3 2.8 L14.6 6.4 L18 4.6 C18.6 4.3 19.3 4.6 19.6 5.2 C19.9 5.8 19.6 6.5 19.1 6.9 L16.2 9.4 L19.9 10.6 C20.5 10.8 20.9 11.4 20.9 12 L12 12 Z" fill="#C05E1A" opacity="0.55" />
      <circle cx="12" cy="12" r="2.6" fill={GOLD_L} stroke={INK} strokeWidth="1.5" />
    </>
  ),
  speed: (
    <>
      <path d="M2.2 8.2 L7.4 8.2 M1.6 12 L5.8 12" stroke={GOLD} strokeWidth="2.4" />
      <path d="M5.2 17.6 C9.6 16.8 13.8 13.6 16.8 9.2 C18.2 7.2 19.8 5.8 21.6 5.4 C22.2 5.3 22.6 6 22.2 6.6 C20.8 8.8 18.8 10.4 16.4 11.2 C18.2 11.2 19.8 11.8 21 12.8 C21.6 13.3 21.4 14.2 20.6 14.4 C16.4 15.4 12.4 17.4 8.6 19.2 C7.2 19.9 5.8 19.8 4.8 19.2 C4.2 18.8 4.4 18 5.2 17.6 Z" fill={STEEL_L} stroke={INK} strokeWidth="2.3" />
      <path d="M16.8 9.2 C18.2 7.2 19.8 5.8 21.6 5.4 C22.2 5.3 22.6 6 22.2 6.6 C20.8 8.8 18.8 10.4 16.4 11.2 C18.2 11.2 19.8 11.8 21 12.8 C21.6 13.3 21.4 14.2 20.6 14.4 C18 15 15.4 16 12.8 17.2 C14.8 14.2 16.2 11.4 16.8 9.2 Z" fill={STEEL_D} opacity="0.45" />
      <path d="M8.6 16.8 C11.8 15 14.6 12.4 16.8 9.6 M11.8 17.4 C14.2 15.8 16.4 13.8 18 11.6" fill="none" stroke={STEEL_D} strokeWidth="1.4" opacity="0.8" />
      <ellipse cx="11" cy="12.4" rx="1.8" ry="0.9" transform="rotate(-32 11 12.4)" fill={CREAM} opacity="0.7" />
    </>
  ),
  cdr: (
    <>
      <circle cx="12" cy="12" r="9.7" fill={PAPER} stroke={INK} strokeWidth="2.4" />
      <path d="M12 2.3 A9.7 9.7 0 0 1 12 21.7 A7.8 9.7 0 0 0 12 2.3 Z" fill={PAPER_D} opacity="0.55" />
      <circle cx="12" cy="5.2" r="0.9" fill={INK} />
      <circle cx="18.8" cy="12" r="0.9" fill={INK} />
      <circle cx="12" cy="18.8" r="0.9" fill={INK} />
      <circle cx="5.2" cy="12" r="0.9" fill={INK} />
      <path d="M12 12 L12 6.8" stroke={INK} strokeWidth="2.5" />
      <path d="M12 12 L15.8 14.2" stroke={RED} strokeWidth="2.5" />
      <circle cx="12" cy="12" r="1.6" fill={INK} />
      <ellipse cx="7.8" cy="6.6" rx="1.9" ry="1" transform="rotate(-28 7.8 6.6)" fill={CREAM} opacity="0.8" />
    </>
  ),
  levelUp: (
    <>
      <path d="M12 2.4 C12.7 2.4 13.3 2.7 13.8 3.2 L19.6 6.4 C20.2 6.7 20.6 7.3 20.6 8 L20.6 16 C20.6 16.7 20.2 17.3 19.6 17.6 L13.8 20.8 C13.3 21.3 12.7 21.6 12 21.6 C11.3 21.6 10.7 21.3 10.2 20.8 L4.4 17.6 C3.8 17.3 3.4 16.7 3.4 16 L3.4 8 C3.4 7.3 3.8 6.7 4.4 6.4 L10.2 3.2 C10.7 2.7 11.3 2.4 12 2.4 Z" fill={GOLD} stroke={INK} strokeWidth="2.4" />
      <path d="M12 2.8 L13.8 3.6 L19.6 6.8 C20.2 7.1 20.6 7.7 20.6 8.4 L20.6 15.6 C20.6 16.3 20.2 16.9 19.6 17.2 L13.8 20.4 C13.3 20.9 12.7 21.2 12 21.2 C14.2 15.4 14.2 8.6 12 2.8 Z" fill={GOLD_D} opacity="0.5" />
      <path d="M7.2 13.8 L12 9.2 L16.8 13.8" fill="none" stroke={INK} strokeWidth="2.8" />
      <path d="M7.2 17.6 L12 13 L16.8 17.6" fill="none" stroke={INK} strokeWidth="2.8" opacity="0.5" />
      <ellipse cx="8" cy="6.4" rx="1.6" ry="0.9" transform="rotate(-28 8 6.4)" fill={CREAM} opacity="0.7" />
    </>
  ),
  income: (
    <>
      <circle cx="9.4" cy="9.4" r="6.8" fill={GOLD} stroke={INK} strokeWidth="2.3" />
      <path d="M9.4 2.6 A6.8 6.8 0 0 1 9.4 16.2 A5.4 6.8 0 0 0 9.4 2.6 Z" fill={GOLD_D} opacity="0.5" />
      <text x="9.4" y="12.6" textAnchor="middle" fontSize="7.5" fontWeight="900" fill={INK}>$</text>
      <path d="M11.4 20.8 C14 18.4 16.6 16.8 19.6 15.8" fill="none" stroke={GREEN} strokeWidth="2.8" />
      <path d="M20.8 12.4 C21.4 12.4 21.8 12.9 21.7 13.5 L21.2 17.6 C21.1 18.3 20.3 18.7 19.7 18.3 L16.4 16.2 C15.8 15.8 16 14.9 16.7 14.7 Z" fill={GREEN} stroke={INK} strokeWidth="1.4" />
      <ellipse cx="6.8" cy="5.8" rx="1.5" ry="0.8" transform="rotate(-28 6.8 5.8)" fill={CREAM} opacity="0.75" />
    </>
  ),
  stun: (
    <>
      <path d="M6 3.2 L7 6.1 L10.1 6.3 L7.7 8.3 L8.5 11.3 L6 9.6 L3.5 11.3 L4.3 8.3 L1.9 6.3 L5 6.1 Z" fill={GOLD_L} stroke={INK} strokeWidth="1.6" />
      <path d="M17.8 2.2 L18.6 4.7 L21.2 4.9 L19.2 6.5 L19.8 9 L17.8 7.6 L15.8 9 L16.4 6.5 L14.4 4.9 L17 4.7 Z" fill={GOLD} stroke={INK} strokeWidth="1.6" />
      <path d="M11.8 9.6 L12.8 12.4 L15.7 12.6 L13.4 14.4 L14.2 17.2 L11.8 15.6 L9.4 17.2 L10.2 14.4 L7.9 12.6 L10.8 12.4 Z" fill={GOLD_L} stroke={INK} strokeWidth="1.6" />
      <path d="M4.8 20.6 C7.6 18.4 10.4 21.2 13.2 20 C15.4 19 17.4 19.8 19.4 18.8" fill="none" stroke={STEEL_L} strokeWidth="2.4" />
    </>
  ),
  slow: (
    <>
      <g stroke={INK} strokeWidth="4.4">
        <path d="M12 2.4 L12 21.6 M3.7 7.2 L20.3 16.8 M20.3 7.2 L3.7 16.8" fill="none" />
      </g>
      <g stroke={BLUE_L} strokeWidth="2.4">
        <path d="M12 2.4 L12 21.6 M3.7 7.2 L20.3 16.8 M20.3 7.2 L3.7 16.8" fill="none" />
        <path d="M9.2 4.8 L12 7.6 L14.8 4.8 M9.2 19.2 L12 16.4 L14.8 19.2" fill="none" strokeWidth="2.2" />
      </g>
      <circle cx="12" cy="12" r="2.1" fill={BLUE} stroke={INK} strokeWidth="1.4" />
    </>
  ),
  poison: (
    <>
      <path d="M12 1.9 C12.5 1.9 13 2.2 13.3 2.7 C15.6 6.6 18.8 10.8 18.8 14.6 C18.8 18.6 15.8 21.7 12 21.7 C8.2 21.7 5.2 18.6 5.2 14.6 C5.2 10.8 8.4 6.6 10.7 2.7 C11 2.2 11.5 1.9 12 1.9 Z" fill="#7FB069" stroke={INK} strokeWidth="2.4" />
      <path d="M12.4 2.4 C14.6 6.2 18.4 10.6 18.4 14.6 C18.4 18.4 15.6 21.3 12.2 21.3 C14.8 15.4 14.6 8.6 12.4 2.4 Z" fill="#4E7A3E" opacity="0.6" />
      <circle cx="9.6" cy="14.8" r="1.5" fill={INK} />
      <circle cx="14.4" cy="14.8" r="1.5" fill={INK} />
      <path d="M9.8 18.2 L14.2 18.2 M11 18.2 L11 19.4 M13 18.2 L13 19.4" stroke={INK} strokeWidth="1.4" />
      <ellipse cx="9" cy="9.6" rx="1.5" ry="2.4" transform="rotate(-16 9 9.6)" fill={CREAM} opacity="0.75" />
    </>
  ),
  burn: (
    <>
      <path d="M12 1.7 C12.7 1.7 13.3 2.2 13.5 2.9 C14.2 5.4 16 7.4 17.6 9.2 C19.2 11 20.2 12.8 20.2 14.8 C20.2 18.6 16.6 21.7 12 21.7 C7.4 21.7 3.8 18.6 3.8 14.8 C3.8 12.6 5 10.6 6.6 8.8 C7.2 10 8 10.8 9 11.4 C8.8 8.2 10 4.4 11.4 2.4 C11.6 2 11.8 1.7 12 1.7 Z" fill="#F07B2E" stroke={INK} strokeWidth="2.4" />
      <path d="M13.5 3 C14.2 5.4 16 7.4 17.6 9.2 C19.2 11 20.2 12.8 20.2 14.8 C20.2 18.6 16.6 21.7 12.2 21.7 C15.4 16.4 15.8 9.4 13.5 3 Z" fill="#B84E14" opacity="0.55" />
      <path d="M12 10.4 C13.4 12.2 14.8 13.8 14.8 15.8 C14.8 18.2 13.6 19.8 12 19.8 C10.4 19.8 9.2 18.2 9.2 15.8 C9.2 13.8 10.6 12.2 12 10.4 Z" fill={GOLD_L} />
      <ellipse cx="8.2" cy="12.6" rx="1.3" ry="2" transform="rotate(-16 8.2 12.6)" fill={CREAM} opacity="0.6" />
    </>
  ),
  main: (
    <>
      <rect x="4.6" y="2.6" width="2.6" height="18.8" rx="1.3" fill={BROWN_D} stroke={INK} strokeWidth="1.6" />
      <path d="M7.2 3.4 L19.4 4.6 C20.2 4.7 20.5 5.7 19.9 6.3 L16.8 9.2 L19.9 12.1 C20.5 12.7 20.2 13.7 19.4 13.8 L7.2 12.6 Z" fill={RED} stroke={INK} strokeWidth="2.2" />
      <path d="M13.4 4 L19.4 4.6 C20.2 4.7 20.5 5.7 19.9 6.3 L16.8 9.2 L19.9 12.1 C20.5 12.7 20.2 13.7 19.4 13.8 L13.4 13.2 C14.6 10.2 14.6 7 13.4 4 Z" fill={RED_D} opacity="0.55" />
      <path d="M11 6.2 L11.7 7.8 L13.4 8 L12.1 9.1 L12.5 10.7 L11 9.8 L9.5 10.7 L9.9 9.1 L8.6 8 L10.3 7.8 Z" fill={GOLD_L} />
      <ellipse cx="8.8" cy="5.6" rx="1.3" ry="0.7" transform="rotate(-24 8.8 5.6)" fill={CREAM} opacity="0.65" />
    </>
  ),
  reserve: (
    <>
      <path d="M4.6 8.6 C7.4 5.6 11.4 4.2 15.6 4.6" fill="none" stroke={INK} strokeWidth="5.2" />
      <path d="M4.6 8.6 C7.4 5.6 11.4 4.2 15.6 4.6" fill="none" stroke={STEEL} strokeWidth="3.2" />
      <path d="M19.4 2.6 C20 2.6 20.4 3.1 20.3 3.7 L19.6 7.4 C19.5 8.1 18.7 8.4 18.1 8 L15.2 5.8 C14.6 5.4 14.8 4.5 15.5 4.4 Z" fill={STEEL_L} stroke={INK} strokeWidth="1.5" />
      <path d="M19.4 15.4 C16.6 18.4 12.6 19.8 8.4 19.4" fill="none" stroke={INK} strokeWidth="5.2" />
      <path d="M19.4 15.4 C16.6 18.4 12.6 19.8 8.4 19.4" fill="none" stroke={GOLD} strokeWidth="3.2" />
      <path d="M4.6 21.4 C4 21.4 3.6 20.9 3.7 20.3 L4.4 16.6 C4.5 15.9 5.3 15.6 5.9 16 L8.8 18.2 C9.4 18.6 9.2 19.5 8.5 19.6 Z" fill={GOLD_L} stroke={INK} strokeWidth="1.5" />
    </>
  ),
  ticket: (
    <>
      <path d="M5.4 6.4 L18.6 6.4 Q21 6.4 21 8.8 L21 10.2 Q19.6 10.6 19.6 12 Q19.6 13.4 21 13.8 L21 15.2 Q21 17.6 18.6 17.6 L5.4 17.6 Q3 17.6 3 15.2 L3 13.8 Q4.4 13.4 4.4 12 Q4.4 10.6 3 10.2 L3 8.8 Q3 6.4 5.4 6.4 Z" fill={PAPER} stroke={INK} strokeWidth="2.4" />
      <path d="M15.6 6.8 L18.6 6.8 Q20.6 6.8 20.6 8.8 L20.6 10.2 Q19.2 10.6 19.2 12 Q19.2 13.4 20.6 13.8 L20.6 15.2 Q20.6 17.2 18.6 17.2 L15.6 17.2 Q16.8 12 15.6 6.8 Z" fill={PAPER_D} opacity="0.6" />
      <path d="M15.6 7.6 L15.6 16.4" stroke={INK} strokeWidth="1.5" strokeDasharray="2.2 2" />
      <path d="M9.2 9 L10 11 L12.1 11.2 L10.5 12.5 L11 14.6 L9.2 13.5 L7.4 14.6 L7.9 12.5 L6.3 11.2 L8.4 11 Z" fill={GOLD} stroke={INK} strokeWidth="1.3" />
      <ellipse cx="6.4" cy="8.6" rx="1.6" ry="0.8" transform="rotate(-24 6.4 8.6)" fill={CREAM} opacity="0.8" />
    </>
  ),
  xp: (
    <>
      <rect x="9.4" y="1.8" width="5.2" height="2.8" rx="1.2" fill={BROWN} stroke={INK} strokeWidth="1.6" />
      <path d="M9.8 4.6 L14.2 4.6 L14.2 7.2 C16.8 9 18.4 11.6 18.4 14.8 C18.4 18.6 15.6 21.4 12 21.4 C8.4 21.4 5.6 18.6 5.6 14.8 C5.6 11.6 7.2 9 9.8 7.2 Z" fill={BLUE} stroke={INK} strokeWidth="2.4" />
      <path d="M12.2 7.6 C14.8 9.4 18 11.8 18 14.8 C18 18.4 15.4 21 12.2 21 C14.8 16.6 14.8 11.8 12.2 7.6 Z" fill={BLUE_D} opacity="0.55" />
      <path d="M12 11 L13 13.2 L15.3 13.5 L13.6 15 L14.1 17.3 L12 16 L9.9 17.3 L10.4 15 L8.7 13.5 L11 13.2 Z" fill={GOLD_L} stroke={INK} strokeWidth="1.3" />
      <ellipse cx="8.8" cy="11.6" rx="1.4" ry="2" transform="rotate(-18 8.8 11.6)" fill={CREAM} opacity="0.7" />
    </>
  ),
  range: (
    <>
      <circle cx="12" cy="12" r="7.6" fill="none" stroke={INK} strokeWidth="4.4" />
      <path d="M12 1.8 L12 6.4 M12 17.6 L12 22.2 M1.8 12 L6.4 12 M17.6 12 L22.2 12" stroke={INK} strokeWidth="4.4" />
      <circle cx="12" cy="12" r="7.6" fill="none" stroke={RED} strokeWidth="2.6" />
      <path d="M12 1.8 L12 6.4 M12 17.6 L12 22.2 M1.8 12 L6.4 12 M17.6 12 L22.2 12" stroke={RED} strokeWidth="2.6" />
      <circle cx="12" cy="12" r="2.2" fill={GOLD_L} stroke={INK} strokeWidth="1.5" />
    </>
  ),
  move: (
    <>
      <path d="M7.2 2.8 L12.4 2.8 Q13.4 2.8 13.4 3.8 L13.4 11.4 C13.4 13 14.2 14.2 15.8 15 L19.4 16.8 Q20.6 17.4 20.6 18.8 L20.6 19.6 Q20.6 20.6 19.6 20.6 L6.2 20.6 Q5.2 20.6 5.2 19.6 L5.2 15.4 Q5.2 14.4 6.2 13.6 L6.8 13.1 Q7.2 12.8 7.2 12.2 Z" fill={BROWN} stroke={INK} strokeWidth="2.4" />
      <path d="M13.4 11.4 C13.4 13 14.2 14.2 15.8 15 L19.4 16.8 Q20.6 17.4 20.6 18.8 L20.6 19.6 Q20.6 20.6 19.6 20.6 L14.6 20.6 Q15.6 16 13.4 11.4 Z" fill={BROWN_D} opacity="0.6" />
      <rect x="4.4" y="20.4" width="17.2" height="1.9" rx="0.95" fill={INK} />
      <path d="M8.6 6.4 L11.8 6.4 M8.6 9.4 L11.8 9.4" stroke={CREAM} strokeWidth="1.8" />
      <ellipse cx="8.4" cy="15.6" rx="1.3" ry="1.8" transform="rotate(-14 8.4 15.6)" fill={CREAM} opacity="0.55" />
    </>
  ),
};

// Currency icons use Bố's pixel sheet art (07/12/2026): SKULL COIN for
// money ('coin' + 'banknote') and PINK GEM for gems — cut from the UI
// sheet into transparent PNGs under public/ui/. Every money/gem display
// in the game renders through GameIcon, so swapping here updates the
// HUD, shop prices and every panel at once. Display size still comes
// from the caller's className, exactly as with the SVG icons.
const CURRENCY_ART: Partial<Record<GameIconName, string>> = {
  coin: '/ui/icon_coin.webp',
  banknote: '/ui/icon_coin.webp',
  gem: '/ui/icon_gem.webp',
};

export const GameIcon: React.FC<{ name: GameIconName; className?: string }> = ({ name, className = 'w-6 h-6' }) => {
  const art = CURRENCY_ART[name];
  if (art) {
    return (
      <img
        src={art}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={`${className} shrink-0 object-contain [image-rendering:pixelated]`}
      />
    );
  }
  return <I className={className}>{ICONS[name]}</I>;
};

/* Icon + number chip: replaces "label: value" text across the UI.
   The label survives only as tooltip/aria text. */
export const StatChip: React.FC<{
  icon: GameIconName;
  value: React.ReactNode;
  label?: string;
  color?: string;
  iconClass?: string;
  textClass?: string;
  className?: string;
}> = ({ icon, value, label, color = '#FFF4D6', iconClass = 'w-4 h-4', textClass = 'text-[13px]', className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 tabular-nums font-extrabold ${className}`}
    style={{ color }}
    title={label}
    aria-label={label}
  >
    <GameIcon name={icon} className={iconClass} />
    <span className={textClass}>{value}</span>
  </span>
);

export const ResourceChip: React.FC<{
  icon: GameIconName;
  value: React.ReactNode;
  label?: string;
  color?: string;
  className?: string;
}> = ({ icon, value, label, color = '#FFD23F', className = '' }) => (
  <span
    className={`inline-flex items-center gap-1.5 tabular-nums font-display font-extrabold text-stroke-sm ${className}`}
    style={{ color }}
    title={label}
    aria-label={label}
  >
    <GameIcon name={icon} className="w-6 h-6 sm:w-7 sm:h-7" />
    <span className="text-[18px] sm:text-[21px] leading-none">{value}</span>
  </span>
);

/* Legacy icon components kept under their original names (new art). */
export const SkullCoinIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => <GameIcon name="coin" className={className} />;
export const PinkGemIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => <GameIcon name="gem" className={className} />;
export const InsuranceIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => <GameIcon name="shield" className={className} />;
export const PotionXpIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => <GameIcon name="mana" className={className} />;
export const SpinWheelIcon: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => <GameIcon name="wheel" className={className} />;
export const GlobeCampaignIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => <GameIcon name="globe" className={className} />;
export const ArenaCrestIcon: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => <GameIcon name="arena" className={className} />;
export const ShopChestIcon: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => <GameIcon name="chest" className={className} />;
export const HeroDeckIcon: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => <GameIcon name="idCard" className={className} />;
export const BanknoteIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => <GameIcon name="banknote" className={className} />;
export const DiamondIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => <GameIcon name="gem" className={className} />;

export class ErrorBoundary extends React.Component<{ children: React.ReactNode; fallback?: React.ReactNode }, { hasError: boolean; dismissed: boolean }> {
  constructor(props: any) { super(props); this.state = { hasError: false, dismissed: false }; }
  static getDerivedStateFromError() { return { hasError: true, dismissed: false }; }
  componentDidCatch(err: any) { console.error('UI panel error:', err); }
  render() {
    if (this.state.hasError) {
      // OK must actually dismiss (Bố 07/12/2026): the old OK only reset
      // hasError, so the same crashing child re-rendered, threw again and
      // the ⚠/OK box came straight back — a dead-end dialog. Now OK hides
      // the broken subtree (renders nothing) until this boundary unmounts,
      // which the parent controls by closing the panel.
      if (this.state.dismissed) return null;
      return this.props.fallback ?? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#07030D]/80 p-4">
          <div className="panel-angular px-5 py-4 text-center max-w-xs">
            <div className="font-display font-extrabold text-[#FFD23F] text-xl">⚠</div>
            <button onClick={() => this.setState({ dismissed: true })} className="mt-2 px-4 py-1.5 bg-[#FFB703] text-[#09040F] font-display font-extrabold text-[28px] border-2 border-[#09040F] rounded-[10px] cursor-pointer">OK</button>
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
    <div className={`flex items-center gap-[3px] w-full ${heightClass} bg-[#0C0514] border-2 border-[#09040F] rounded-full p-[3px] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]`}>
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
          <div key={idx} className="flex-1 h-full bg-[#241338] rounded-full overflow-hidden">
            <div style={{ width: `${segFill}%` }} className={`h-full rounded-full ${fillClass}`} />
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
  /* One-line plaque title: the font shrinks with title length so a
     long title stays on a single line inside the plaque instead of
     wrapping and stretching it (Bố 06/12/2026). Sizes follow the
     approved OfficePixelPanel plaque scale (text-sm at most). */
  const titleSizeClass =
    title.length <= 16 ? 'text-sm' : title.length <= 26 ? 'text-[13px]' : title.length <= 38 ? 'text-xs' : 'text-[11px]';
  /* Panel size cap (Bố 09/12/2026: bảng quá to, không thấy X): the old
     Tailwind max-w-4xl/6xl panels filled 98-99% of the 915x412 frame and
     pushed the close button off-screen. Every tier is now capped well
     inside the frame; long content scrolls inside .wood-modal-body. */
  const widthCapPx: Record<string, number> = {
    'max-w-sm': 340, 'max-w-md': 400, 'max-w-lg': 460, 'max-w-xl': 520,
    'max-w-2xl': 580, 'max-w-3xl': 660, 'max-w-4xl': 720, 'max-w-6xl': 760,
  };
  const capPx = widthCapPx[maxWidth] ?? 660;
  return (
    <div
      className="wood-modal-wrap fixed inset-0 z-[60] flex items-center justify-center bg-[#07030D]/80 backdrop-blur-[2px] px-4 pb-3 pt-6"
      onClick={onClose}
    >
      <div
        className="wood-modal-panel relative w-full flex flex-col panel-angular"
        style={{ maxWidth: `min(${capPx}px, calc(100vw - 32px))`, maxHeight: 'min(88dvh, 372px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Title plaque = the approved OfficePixelPanel plaque (Bố
            duyệt 06/12/2026): polished wood, double gold rail, corner
            brackets, rivets and diamonds — the exact same ornament
            components as the RANK BADGES panel, centred over the
            panel's top edge, half in / half out. Frame = .panel-angular
            (coded pixel frame, same build as OfficePixelPanel). */}
        <div className="wood-nameplate">
          <PlaqueCorner position="top-left" />
          <PlaqueCorner position="top-right" />
          <PlaqueCorner position="bottom-left" />
          <PlaqueCorner position="bottom-right" />
          <GoldDiamond className="absolute left-1/2 -translate-x-1/2 -top-[5px] z-10" size={8} />
          <GoldRivet className="absolute left-[6px] top-1/2 -translate-y-1/2" />
          <GoldRivet className="absolute right-[6px] top-1/2 -translate-y-1/2" />
          <GoldDiamond className="mr-2 shrink-0" />
          <GoldRivet className="mr-2.5 shrink-0" />
          <h2 className={`wood-modal-title font-display font-extrabold ${titleSizeClass} text-[#FFE9B0] text-stroke-dark text-center whitespace-nowrap leading-tight`}>
            {title}
          </h2>
          <GoldRivet className="ml-2.5 shrink-0" />
          <GoldDiamond className="ml-2 shrink-0" />
        </div>
        <button
          onClick={() => {
            sfx.click();
            onClose();
          }}
          className="wood-modal-close absolute z-40 w-10 h-10 flex items-center justify-center text-white btn-3d cursor-pointer shrink-0"
          aria-label={t(lang, 'closeBtn')}
        >
          <X className="w-6 h-6 stroke-[5]" />
        </button>
        <div className="wood-modal-body p-2.5 sm:p-3.5 pt-6 sm:pt-7 pb-4 overflow-y-auto parchment-scroll flex-1 min-h-0 text-[#F4ECFF]">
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
    green: 'bg-[linear-gradient(180deg,#4CAF37_0%,#3F9E2C_55%,#2F7D20_100%)] border-[#C7CEDA] shadow-[0_3px_0_#09040F,0_0_0_1px_#09040F,inset_0_2px_0_rgba(255,255,255,0.5),inset_0_0_0_1px_rgba(255,255,255,0.35),inset_0_-5px_0_rgba(0,0,0,0.25)] text-white text-stroke-sm',
    gold: 'bg-[linear-gradient(180deg,#FFD34D_0%,#F6B93B_55%,#E8A91C_100%)] border-[#FFF0B3] shadow-[0_3px_0_#09040F,0_0_0_1px_#09040F,inset_0_2px_0_rgba(255,255,255,0.55),inset_0_0_0_1px_rgba(255,255,255,0.4),inset_0_-5px_0_rgba(120,60,0,0.28)] text-white text-stroke-sm',
    red: 'bg-[linear-gradient(180deg,#D93A30_0%,#C62F2F_55%,#9E1F1F_100%)] border-[#C7CEDA] shadow-[0_3px_0_#09040F,0_0_0_1px_#09040F,inset_0_2px_0_rgba(255,255,255,0.5),inset_0_0_0_1px_rgba(255,255,255,0.35),inset_0_-5px_0_rgba(0,0,0,0.25)] text-white text-stroke-sm',
    blue: 'bg-[#5E3A8E] border-[#09040F] shadow-[0_3px_0_#09040F,inset_0_2px_0_rgba(255,255,255,0.3),inset_0_-5px_0_rgba(0,0,0,0.25)] text-[#FFE89E] text-stroke-sm',
    gray: 'bg-[linear-gradient(180deg,#565E70_0%,#454E63_100%)] border-[#9AA3B2] shadow-[0_3px_0_#09040F,0_0_0_1px_#09040F,inset_0_2px_0_rgba(255,255,255,0.25),inset_0_-5px_0_rgba(0,0,0,0.25)] text-[#E2E8F0]',
  };
  // Mặt nút xanh/đỏ = ảnh thật cắt từ sheet UI (SheetButtons, cùng phép
  // dán như cúp RankTrophy11). Khi ảnh đã tách xong: ảnh phủ trọn nút,
  // nhãn của game render đè lên trên; CSS gradient chỉ còn là dự phòng
  // trong lúc chờ tách nền. Trong WoodModal, class .sheet-face-on (xem
  // index.css) tắt bản CSS dựng lại mặt nút để ảnh thật hiện nguyên vẹn.
  const faces = useSheetButtonFaces();
  const sheetVariant = !disabled && (variant === 'green' || variant === 'red') ? variant : null;
  const sheetFace = sheetVariant && faces ? faces[sheetVariant] : null;
  const activeStyle = disabled
    ? styles.gray
    : sheetFace
    ? 'border-transparent shadow-[0_3px_0_rgba(9,4,15,0.55)] text-white text-stroke-sm'
    : styles[variant];

  return (
    <button
      onClick={() => {
        if (!disabled && onClick) {
          sfx.click();
          onClick();
        }
      }}
      disabled={disabled}
      data-variant={disabled ? 'gray' : variant}
      className={`tactile-btn inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[36px] border-[2px] rounded-[9px] font-display font-extrabold text-[14px] leading-tight text-center whitespace-normal break-words max-w-full btn-3d cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed ${sheetFace ? 'sheet-face-on relative' : ''} ${activeStyle} ${className}`}
    >
      {sheetFace ? (
        <>
          <SheetButtonFace variant={sheetVariant!} />
          <span className="relative z-[1] inline-flex items-center justify-center gap-1.5">{children}</span>
        </>
      ) : (
        children
      )}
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

/** Rarity shield badge (R/E/L/H on a smooth curved shield — never "Hạng H" text). */
export const RarityShield: React.FC<{ rarity: string; size?: number }> = ({ rarity, size = 22 }) => {
  const rar = RARITY_LABELS[rarity] ?? RARITY_LABELS.rare;
  const gid = React.useId().replace(/:/g, '');
  return (
    <span
      style={{ width: size, height: size }}
      className="relative inline-flex items-center justify-center shrink-0"
      aria-label={rar.en}
    >
      <svg viewBox="0 0 24 24" className="absolute inset-0 w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={rar.border} />
            <stop offset="100%" stopColor={rar.bg} />
          </linearGradient>
        </defs>
        <path d="M12 1.6 C14.9 3.1 17.8 3.9 20.6 4.1 C20.8 9.6 19.7 14.9 17 18.6 C15.4 20.7 13.8 21.9 12 22.4 C10.2 21.9 8.6 20.7 7 18.6 C4.3 14.9 3.2 9.6 3.4 4.1 C6.2 3.9 9.1 3.1 12 1.6 Z" fill={`url(#${gid})`} stroke="#09040F" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M12 4.6 C13.9 5.6 15.8 6.1 17.4 6.2 C17.5 10.2 16.7 13.8 14.9 16.4 C14 17.7 13.1 18.5 12 18.9 C10.9 18.5 10 17.7 9.1 16.4 C7.3 13.8 6.5 10.2 6.6 6.2 C8.2 6.1 10.1 5.6 12 4.6 Z" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.1" />
      </svg>
      <span style={{ fontSize: size * 0.52, lineHeight: 1 }} className="relative font-display font-extrabold text-white text-stroke-sm">
        {RARITY_SHIELD_LETTER[rarity] ?? 'R'}
      </span>
    </span>
  );
};

export const CloseUpPortraitImg: React.FC<{
  src: string;
  slugOrId: string;
  alt?: string;
  className?: string;
  locked?: boolean;
  onError?: () => void;
}> = ({ src, slugOrId, alt = '', className = '', locked = false, onError }) => {
  const slug = resolveSpriteSlug(slugOrId);
  const avatarSrc = slug && hasSpritePose(slug, 'avatar') ? assetUrl(`/sprites/${slug}/avatar.webp`) : null;
  const [useFallback, setUseFallback] = useState(!avatarSrc);
  useEffect(() => {
    setUseFallback(!avatarSrc);
  }, [avatarSrc, slugOrId]);
  const crop = getPortraitCrop(slugOrId);

  if (!useFallback && avatarSrc) {
    return (
      <img
        src={avatarSrc}
        alt={alt}
        draggable={false}
        onError={() => setUseFallback(true)}
        className={`w-full h-full object-cover ${locked ? 'grayscale-[65%] brightness-75 opacity-80' : ''} ${className}`}
      />
    );
  }

  const pctW = (546 / crop.boxSize) * 100;
  const pctH = (640 / crop.boxSize) * 100;
  const leftPct = (0.5 - crop.cx / crop.boxSize) * 100;
  const topPct = (-crop.topY / crop.boxSize) * 100;

  return (
    <span className={`relative block w-full h-full overflow-hidden ${className}`}>
      <img
        src={src}
        alt={alt}
        draggable={false}
        onError={onError}
        style={{
          position: 'absolute',
          width: `${pctW}%`,
          height: `${pctH}%`,
          left: `${leftPct}%`,
          top: `${topPct}%`,
          maxWidth: 'none',
        }}
        className={locked ? 'grayscale-[65%] brightness-75 opacity-80' : ''}
      />
    </span>
  );
};

export const HeroPixelPortrait: React.FC<{
  hero: HeroDef;
  size?: number;
  locked?: boolean;
  isNew?: boolean;
  goldGlow?: boolean;
  showRole?: boolean;
}> = ({ hero, size = 56, locked = false, isNew = false, goldGlow = false, showRole = false }) => {
  // Avatar = close-up face crop (avatar.webp). Never the full-body art:
  // full-body is only for the room stage and battles. Fallback chain:
  // avatar.webp → portrait.webp (top-cropped) → procedural SVG.
  const avatar = hero?.id ? heroAvatarPath(hero.id) : null;
  const portrait = hero?.id ? heroSpritePath(hero.id, 'portrait') : null;
  const [imgStage, setImgStage] = useState<0 | 1 | 2>(avatar ? 0 : portrait ? 1 : 2);
  useEffect(() => {
    setImgStage(avatar ? 0 : portrait ? 1 : 2);
  }, [hero?.id, avatar, portrait]);

  // Defensive: stale saves / data gaps must never black-screen the UI.
  if (!hero || !hero.appearance) {
    return (
      <div
        style={{ width: size, height: size }}
        className="relative border-[2px] border-[#09040F] rounded-[10px] bg-[#160D24] flex items-center justify-center shrink-0"
      >
        <span className="font-display font-extrabold text-[#8B7BB8]" style={{ fontSize: size * 0.4 }}>?</span>
      </div>
    );
  }
  const a = hero.appearance;
  const rar = RARITY_LABELS[hero.rarity];
  const isHighTier = goldGlow || hero.rarity === 'legendary' || hero.rarity === 'heroic';
  void isHighTier;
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
      className={`relative border-[2px] sm:border-[2.5px] rounded-[10px] flex items-center justify-center shrink-0 ${!locked && hero.rarity === 'heroic' ? 'rarity-portrait-heroic' : ''}`}
    >
      {sprite ? (
        <img
          src={sprite}
          alt=""
          draggable={false}
          onError={() => setImgStage((s) => (s === 0 && portrait ? 1 : 2))}
          className={`w-full h-full object-cover rounded-[7px] ${imgStage === 1 ? 'object-top' : ''} ${locked ? 'grayscale-[65%] brightness-75 opacity-80' : ''}`}
        />
      ) : (
      <svg
        viewBox="0 0 24 24" strokeLinejoin="round" strokeLinecap="round"
        className={`w-full h-full pixelated rounded-[7px] ${locked ? 'grayscale-[65%] brightness-75 opacity-80' : ''}`}
      >
        <path
          d="M4 24 L5.6 16.4 Q5.8 15 7.2 15 L16.8 15 Q18.2 15 18.4 16.4 L20 24 Z"
          fill={a.shirt}
          stroke="#09040F"
          strokeWidth="1.4"
        />
        <path
          d="M6 7 Q6 5.6 7.4 5.6 L16.6 5.6 Q18 5.6 18 7 L17.4 14.6 Q17.2 16.2 15.6 16.2 L8.4 16.2 Q6.8 16.2 6.6 14.6 Z"
          fill={a.skin}
          stroke="#09040F"
          strokeWidth="1.4"
        />
        <path d="M5 8.4 C5.4 4.6 8 2.4 12 2.4 C16 2.4 18.6 4.6 19 8.4 L17.2 6.4 Q12 5.2 6.8 6.4 Z" fill={a.hair} stroke="#09040F" strokeWidth="1.1" />
        {a.hairStyle === 'spiky' && (
          <path d="M6.8 3.6 C7.4 1.6 8.4 0.4 9.4 0.2 C10 1.4 11 2.4 12 2.8 C13 2.4 14 1.4 14.6 0.2 C15.6 0.4 16.6 1.6 17.2 3.6 Q12 2.6 6.8 3.6 Z" fill={a.hair} stroke="#09040F" strokeWidth="1" />
        )}
        {a.hairStyle === 'ponytail' && (
          <path d="M17 5.6 C19.6 6.4 21.4 8.6 21.2 11.4 C21 13.6 19.8 15 17.6 15.2 C16.8 12 16.8 8.8 17 5.6 Z" fill={a.hair} stroke="#09040F" strokeWidth="1" />
        )}
        {a.hairStyle === 'bun' && (
          <rect x="9" y="0.5" width="6" height="3.5" rx="1.7" fill={a.hair} stroke="#09040F" strokeWidth="1" />
        )}
        <rect x="8" y="9" width="3" height="3" rx="0.8" fill="#FFFDF7" stroke="#09040F" strokeWidth="0.8" />
        <rect x="13" y="9" width="3" height="3" rx="0.8" fill="#FFFDF7" stroke="#09040F" strokeWidth="0.8" />
        <rect x="9.5" y="10" width="1.5" height="1.8" rx="0.5" fill="#09040F" />
        <rect x="13.5" y="10" width="1.5" height="1.8" rx="0.5" fill="#09040F" />
        <line x1="7.5" y1="8" x2="11" y2="9" stroke="#09040F" strokeWidth="1.2" />
        <line x1="16.5" y1="8" x2="13" y2="9" stroke="#09040F" strokeWidth="1.2" />
        <rect x="9.4" y="13.2" width="5.2" height="1.8" rx="0.9" fill="#FFFFFF" stroke="#09040F" strokeWidth="0.6" />
        {a.glasses && (
          <rect x="7.5" y="8.8" width="9" height="3.4" rx="1.2" fill="rgba(57, 194, 215, 0.35)" stroke="#09040F" strokeWidth="0.8" />
        )}
        {a.headphones && (
          <>
            <rect x="4" y="7" width="2.5" height="6" rx="1.1" fill="#FF9F1C" stroke="#09040F" strokeWidth="0.8" />
            <rect x="17.5" y="7" width="2.5" height="6" rx="1.1" fill="#FF9F1C" stroke="#09040F" strokeWidth="0.8" />
          </>
        )}
        {a.hat === 'crown' && (
          <path d="M7 3.2 L8.2 0.8 C8.4 0.3 9 0.2 9.4 0.6 L12 2.6 L14.6 0.6 C15 0.2 15.6 0.3 15.8 0.8 L17 3.2 Q12 2.4 7 3.2 Z" fill="#FFD23F" stroke="#09040F" strokeWidth="0.9" />
        )}
      </svg>
      )}
      {showRole && hero.role && size >= 22 ? (
        <span
          className="absolute top-0.5 right-0.5 pointer-events-none z-10"
          title={`${getRoleName('vi', hero.role)}: ${getRoleAdvice(hero.role, 'vi')}`}
        >
          <RoleBadge role={hero.role} size={Math.max(13, Math.min(18, Math.round(size * 0.36)))} />
        </span>
      ) : (
        <span className="absolute bottom-0.5 left-0.5 pointer-events-none z-10">
          <RarityShield rarity={hero.rarity} size={Math.max(12, Math.round(size * 0.32))} />
        </span>
      )}
      {isNew && !locked && (
        <span className="absolute top-0.5 left-0.5 px-1 py-0 text-[8px] font-display font-extrabold tag-new leading-tight pointer-events-none z-20 rounded-[3px]">
          NEW!
        </span>
      )}
    </div>
  );
};

export const ROLE_ICONS: Record<HeroRole, React.ReactNode> = {
  tank: (
    <>
      <path
        d="M12 2 C16.5 3.4 19.5 4.3 21 5 C21 11.5 19.5 17 12 22 C4.5 17 3 11.5 3 5 C4.5 4.3 7.5 3.4 12 2 Z"
        fill="#38BDF8"
        stroke="#09040F"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M12 5 L12 19 M6.5 10.5 L17.5 10.5"
        fill="none"
        stroke="#09040F"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <ellipse cx="8.5" cy="7" rx="1.8" ry="1" transform="rotate(-25 8.5 7)" fill="#FFF4D6" opacity="0.8" />
    </>
  ),
  marksman: (
    <>
      <circle cx="12" cy="12" r="8.2" fill="#FFD23F" stroke="#09040F" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="4.8" fill="#3A2A10" stroke="#09040F" strokeWidth="1.6" />
      <path
        d="M12 2.2 L12 7 M12 17 L12 21.8 M2.2 12 L7 12 M17 12 L21.8 12"
        fill="none"
        stroke="#09040F"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="2" fill="#FFD23F" stroke="#09040F" strokeWidth="1.2" />
    </>
  ),
  mage: (
    <>
      <path
        d="M5 19 L13 11"
        stroke="#09040F"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path
        d="M5 19 L13 11"
        stroke="#F5D0FE"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M17 2.5 L18.3 6.8 L22 8 L18.3 9.2 L17 13.5 L15.7 9.2 L12 8 L15.7 6.8 Z"
        fill="#C084FC"
        stroke="#09040F"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="17" cy="8" r="1.8" fill="#FFF" />
      <circle cx="8" cy="8" r="1.2" fill="#C084FC" />
      <circle cx="12" cy="4" r="0.9" fill="#F5D0FE" />
    </>
  ),
  brawler: (
    <>
      <path
        d="M4 20 L7 17 M6.5 17.5 L18.5 5.5 L20.5 3.5 L18.5 3.5 L6.5 15.5"
        fill="#FF6B4A"
        stroke="#09040F"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M20 20 L17 17 M17.5 17.5 L5.5 5.5 L3.5 3.5 L5.5 3.5 L17.5 15.5"
        fill="#FFA07A"
        stroke="#09040F"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.5" fill="#FFE5D9" stroke="#09040F" strokeWidth="1.4" />
    </>
  ),
  assassin: (
    <>
      <path
        d="M6 19 L9 16 L10 11 L17 4 L19 6 L12 13 L7 14 Z"
        fill="#FB7185"
        stroke="#09040F"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M18 19 L15 16 L14 11 L7 4 L5 6 L12 13 L17 14 Z"
        fill="#FDA4AF"
        stroke="#09040F"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="15" r="1.5" fill="#FFF" />
    </>
  ),
  support: (
    <>
      <rect x="9.5" y="3" width="5" height="18" rx="2" fill="#34D399" stroke="#09040F" strokeWidth="2" />
      <rect x="3" y="9.5" width="18" height="5" rx="2" fill="#34D399" stroke="#09040F" strokeWidth="2" />
      <circle cx="12" cy="12" r="2.6" fill="#FFF4D6" stroke="#09040F" strokeWidth="1.2" />
      <ellipse cx="8" cy="7" rx="1.5" ry="0.8" transform="rotate(-25 8 7)" fill="#FFF" opacity="0.8" />
    </>
  ),
};

export function getRoleAdvice(role: HeroRole, lang: Language = 'vi'): string {
  switch (role) {
    case 'tank':
      return lang === 'vi' ? 'Hàng đầu (Đỡ đòn)' : 'Front row (Tank)';
    case 'brawler':
      return lang === 'vi' ? 'Hàng đầu / giữa (Cận chiến)' : 'Front/Mid (Brawler)';
    case 'marksman':
      return lang === 'vi' ? 'Hàng sau (Xạ thủ)' : 'Back row (Shooter)';
    case 'mage':
      return lang === 'vi' ? 'Hàng sau (Pháp sư)' : 'Back row (Mage)';
    case 'assassin':
      return lang === 'vi' ? 'Cánh (Sát thủ)' : 'Flank (Assassin)';
    case 'support':
      return lang === 'vi' ? 'Hàng sau (Trợ thủ)' : 'Back row (Support)';
    default:
      return '';
  }
}

export const RoleIcon: React.FC<{ role: string; size?: number; className?: string }> = ({
  role,
  size = 18,
  className = '',
}) => {
  const safeRole = (role in ROLE_ICONS ? role : 'brawler') as HeroRole;
  return (
    <svg
      viewBox="0 0 24 24"
      style={{ width: size, height: size }}
      className={`shrink-0 inline-block align-middle ${className}`}
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {ROLE_ICONS[safeRole]}
    </svg>
  );
};

export const RoleBadge: React.FC<{
  role: string;
  size?: number;
  showLabel?: boolean;
  lang?: Language;
  className?: string;
}> = ({ role, size = 18, showLabel = false, lang = 'vi', className = '' }) => {
  const safeRole = (role in ROLE_LABELS ? role : 'brawler') as HeroRole;
  const info = ROLE_LABELS[safeRole] ?? ROLE_LABELS.brawler;
  return (
    <span
      className={`inline-flex items-center gap-1 shrink-0 ${className}`}
      title={`${getRoleName(lang, safeRole)} · ${getRoleAdvice(safeRole, lang)}`}
    >
      <span
        style={{
          width: size,
          height: size,
          backgroundColor: '#160B24',
          borderColor: info.color,
          boxShadow: `0 0 3px ${info.color}66`,
        }}
        className="relative inline-flex items-center justify-center rounded-full border-[1.5px] overflow-hidden shrink-0"
      >
        <RoleIcon role={safeRole} size={Math.round(size * 0.72)} />
      </span>
      {showLabel && (
        <span
          style={{ color: info.color }}
          className="font-display font-extrabold text-[10px] sm:text-[11px] leading-none whitespace-nowrap"
        >
          {getRoleName(lang, safeRole)}
        </span>
      )}
    </span>
  );
};

export const RoleTag: React.FC<{ role: string; lang: Language; showIcon?: boolean; size?: number }> = ({
  role,
  lang,
  showIcon = true,
  size = 16,
}) => {
  const safeRole = (role in ROLE_LABELS ? role : 'brawler') as HeroRole;
  const info = ROLE_LABELS[safeRole];
  return (
    <span
      style={{ color: info.color }}
      className="inline-flex items-center gap-1 font-display font-extrabold text-[12px] sm:text-[13px] tracking-normal leading-tight break-words text-stroke-sm"
      title={getRoleAdvice(safeRole, lang)}
    >
      {showIcon && <RoleIcon role={safeRole} size={size} />}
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
      className="inline-flex items-center justify-center px-2 py-0.5 text-[11px] leading-tight text-center break-words border rounded-full bg-[#12081F] font-display font-extrabold tracking-normal"
    >
      {getRoomRoleName(lang, safeRoomRole)}
    </span>
  );
};

export const HeroFilterToolbar: React.FC<{
  rarity: 'all' | Rarity;
  role: 'all' | HeroRole;
  onRarityChange: (r: 'all' | Rarity) => void;
  onRoleChange: (r: 'all' | HeroRole) => void;
  lang?: Language;
  compact?: boolean;
  className?: string;
  countText?: string;
}> = ({
  rarity,
  role,
  onRarityChange,
  onRoleChange,
  lang = 'vi',
  compact = false,
  className = '',
  countText,
}) => {
  const rarities: ('all' | Rarity)[] = ['all', 'heroic', 'legendary', 'epic', 'rare'];
  const roles: ('all' | HeroRole)[] = ['all', 'tank', 'marksman', 'mage', 'brawler', 'assassin', 'support'];
  const hasFilter = rarity !== 'all' || role !== 'all';

  return (
    <div className={`flex flex-col gap-1 p-1 sm:p-1.5 bg-[#170C26] border border-[#09040F] rounded-[8px] ${className}`}>
      {/* Rarity Filter Strip */}
      <div className="flex items-center justify-between gap-1 flex-wrap">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
          <span className="text-[10px] font-bold text-[#FFD23F] shrink-0 mr-0.5">
            {lang === 'vi' ? 'Hạng:' : 'Rarity:'}
          </span>
          {rarities.map((r) => {
            const active = rarity === r;
            const info = r !== 'all' ? RARITY_LABELS[r] : null;
            return (
              <button
                key={r}
                type="button"
                onClick={() => {
                  sfx.click();
                  onRarityChange(active && r !== 'all' ? 'all' : r);
                }}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] border font-display font-extrabold text-[10px] leading-tight cursor-pointer transition shrink-0 ${
                  active
                    ? 'border-[#09040F] bg-[#4A2C77] text-[#FFD23F] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_2px_0_#09040F]'
                    : 'border-[#09040F] bg-[#24133A] text-[#B8A6D9] hover:text-white'
                }`}
                title={r === 'all' ? t(lang, 'allRaritiesLabel') : getRarityName(lang, r)}
              >
                {r === 'all' ? (
                  <span>{t(lang, 'allLabel')}</span>
                ) : (
                  <>
                    <span
                      style={{ backgroundColor: info?.border }}
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                    />
                    <span>{getRarityName(lang, r)}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>

        {hasFilter && (
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onRarityChange('all');
              onRoleChange('all');
            }}
            className="text-[10px] font-bold text-[#F87171] hover:underline px-1 py-0.5 shrink-0 cursor-pointer"
          >
            ✕ {t(lang, 'clearFiltersLabel')}
          </button>
        )}
      </div>

      {/* Role Filter Strip */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
        <span className="text-[10px] font-bold text-[#38BDF8] shrink-0 mr-0.5">
          {lang === 'vi' ? 'Vai trò:' : 'Role:'}
        </span>
        {roles.map((ro) => {
          const active = role === ro;
          return (
            <button
              key={ro}
              type="button"
              onClick={() => {
                sfx.click();
                onRoleChange(active && ro !== 'all' ? 'all' : ro);
              }}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] border font-display font-extrabold text-[10px] leading-tight cursor-pointer transition shrink-0 ${
                active
                  ? 'border-[#38BDF8] bg-[#0E2C44] text-[#7DD3FC] shadow-[0_0_6px_#38BDF888]'
                  : 'border-[#09040F] bg-[#24133A] text-[#B8A6D9] hover:text-white'
              }`}
              title={ro === 'all' ? t(lang, 'allRolesLabel') : `${getRoleName(lang, ro)}: ${getRoleAdvice(ro, lang)}`}
            >
              {ro === 'all' ? (
                <span>{t(lang, 'allLabel')}</span>
              ) : (
                <>
                  <RoleIcon role={ro} size={11} />
                  <span>{getRoleName(lang, ro)}</span>
                </>
              )}
            </button>
          );
        })}
        {countText && (
          <span className="ml-auto text-[10px] font-bold text-[#A7F3D0] shrink-0 tabular-nums">
            {countText}
          </span>
        )}
      </div>
    </div>
  );
};

export function sortHeroesStable(
  heroes: HeroDef[],
  ownedHeroes: Record<string, OwnedHero> = {},
  options?: {
    prioritizeRoomId?: string;
    prioritizeTeamIds?: string[];
    statPowerGetter?: (h: HeroDef) => number;
  }
): HeroDef[] {
  const RARITY_WEIGHT: Record<string, number> = {
    heroic: 4,
    legendary: 3,
    epic: 2,
    rare: 1,
  };

  return [...heroes].sort((a, b) => {
    const ownedA = ownedHeroes[a.id];
    const ownedB = ownedHeroes[b.id];

    // 1. Room priority (specialty hero and currently assigned hero first)
    if (options?.prioritizeRoomId) {
      const isSpecA = a.specialtyRoom === options.prioritizeRoomId ? 1 : 0;
      const isSpecB = b.specialtyRoom === options.prioritizeRoomId ? 1 : 0;
      if (isSpecA !== isSpecB) return isSpecB - isSpecA;

      const inRoomA = ownedA?.assignedRoomId === options.prioritizeRoomId ? 1 : 0;
      const inRoomB = ownedB?.assignedRoomId === options.prioritizeRoomId ? 1 : 0;
      if (inRoomA !== inRoomB) return inRoomB - inRoomA;
    }

    // 2. Team priority (if in arena lineup)
    if (options?.prioritizeTeamIds) {
      const inTeamA = options.prioritizeTeamIds.includes(a.id) ? 1 : 0;
      const inTeamB = options.prioritizeTeamIds.includes(b.id) ? 1 : 0;
      if (inTeamA !== inTeamB) return inTeamB - inTeamA;
    }

    // 3. Owned before unowned
    const isOwnedA = ownedA ? 1 : 0;
    const isOwnedB = ownedB ? 1 : 0;
    if (isOwnedA !== isOwnedB) return isOwnedB - isOwnedA;

    // 4. Rarity descending (Heroic > Legendary > Epic > Rare)
    const rwA = RARITY_WEIGHT[a.rarity] ?? 0;
    const rwB = RARITY_WEIGHT[b.rarity] ?? 0;
    if (rwA !== rwB) return rwB - rwA;

    // 5. Level descending
    const lvlA = ownedA?.level ?? 0;
    const lvlB = ownedB?.level ?? 0;
    if (lvlA !== lvlB) return lvlB - lvlA;

    // 6. Stars descending
    const starA = ownedA?.stars ?? 0;
    const starB = ownedB?.stars ?? 0;
    if (starA !== starB) return starB - starA;

    // 7. Power descending (if custom power getter provided)
    if (options?.statPowerGetter) {
      const pA = options.statPowerGetter(a);
      const pB = options.statPowerGetter(b);
      if (pA !== pB) return pB - pA;
    }

    // 8. Unlock level ascending (earlier unlocks first for unowned)
    if (!ownedA && !ownedB && a.unlockLevel !== b.unlockLevel) {
      return a.unlockLevel - b.unlockLevel;
    }

    // 9. Stable fallback: alphabetical by ID
    return a.id.localeCompare(b.id);
  });
}
