import React, { useState } from 'react';
import { X } from 'lucide-react';
import { HeroDef, HeroRole, Language, RoomRole } from '../types/game';
import { RARITY_LABELS, ROLE_LABELS, ROOM_ROLE_LABELS, getRoleName, getRoomRoleName, t } from '../utils/i18n';
import { heroAvatarPath, heroSpritePath } from '../canvas/artManifest';
import { sfx } from '../utils/sound';

/* ============================================================
   Core icon set — adult satire formula: silhouette reads at 24px,
   solid mass, rough ink outline #12070F (2.4), flat dull colour,
   one cel-shade layer bottom-right, small highlight top-left,
   angular corners, almost no rounding.
   ============================================================ */
const INK = '#12070F';
const GOLD = '#E8B03E';
const GOLD_D = '#96681E';
const GOLD_L = '#F5CE6B';
const CREAM = '#FFF4D6';
const STEEL = '#7E93A8';
const STEEL_D = '#4E6175';
const STEEL_L = '#B9C9D6';
const GREEN = '#6FA05A';
const GREEN_D = '#4E7A3E';
const RED = '#B3402E';
const RED_D = '#7E2A1E';
const PLUM = '#5A3A5E';
const PLUM_D = '#422845';
const BROWN = '#8A5A33';
const BROWN_D = '#5E3B1E';
const BLUE = '#5B8DB8';
const BLUE_D = '#3A6488';
const BLUE_L = '#A9CBE4';
const PAPER = '#E9DCC0';
const PAPER_D = '#C9B88F';
const PURPLE = '#7A5A8C';
const PURPLE_D = '#543D66';

const I: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = 'w-6 h-6', children }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0`} strokeLinejoin="miter" strokeLinecap="square" aria-hidden="true">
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
      <polygon points="12,1.5 17.5,3.5 21.5,8 22.5,13.5 19,19.5 13.5,22.5 7,21.5 2.5,17 1.5,11 4.5,5" fill={GOLD} stroke={INK} strokeWidth="2.4" />
      <polygon points="22.5,13.5 19,19.5 13.5,22.5 15,17 19,12" fill={GOLD_D} opacity="0.55" />
      <circle cx="12" cy="12" r="6.4" fill="none" stroke={GOLD_D} strokeWidth="1.6" />
      <text x="12" y="16.4" textAnchor="middle" fontSize="10.5" fontWeight="900" fill={INK}>$</text>
      <polyline points="16.5,4.5 15,8 17,10" fill="none" stroke={INK} strokeWidth="1.3" />
      <polygon points="5,5.5 8.5,3.8 7,6.5" fill={CREAM} opacity="0.7" />
    </>
  ),
  banknote: (
    <>
      <polygon points="2,7 22,5.5 22.5,16.5 2.5,18" fill={GREEN} stroke={INK} strokeWidth="2.4" />
      <polygon points="17,6 22,5.5 22.5,16.5 17.5,16.8" fill={GREEN_D} opacity="0.6" />
      <polygon points="4.5,9 19.5,8 19.8,14.2 4.8,15.2" fill="none" stroke={PAPER} strokeWidth="1.3" />
      <circle cx="12.2" cy="11.6" r="3.2" fill={GOLD} stroke={INK} strokeWidth="1.6" />
      <text x="12.2" y="14.4" textAnchor="middle" fontSize="6.5" fontWeight="900" fill={INK}>$</text>
      <polygon points="3.5,8 7,7.6 5,9.6" fill={CREAM} opacity="0.6" />
    </>
  ),
  gem: (
    <>
      <polygon points="7,3.5 17,3.5 21.5,9.5 12,21.5 2.5,9.5" fill={BLUE} stroke={INK} strokeWidth="2.4" />
      <polygon points="2.5,9.5 21.5,9.5 17,3.5 7,3.5" fill={BLUE_L} stroke={INK} strokeWidth="1.5" />
      <polygon points="12,21.5 15.5,9.5 21.5,9.5" fill={BLUE_D} opacity="0.75" />
      <line x1="7" y1="3.5" x2="8.5" y2="9.5" stroke={INK} strokeWidth="1.3" />
      <line x1="17" y1="3.5" x2="15.5" y2="9.5" stroke={INK} strokeWidth="1.3" />
      <line x1="8.5" y1="9.5" x2="12" y2="21.5" stroke={INK} strokeWidth="1.3" />
      <polygon points="8,5.5 11,5.5 9.5,8" fill={CREAM} opacity="0.85" />
    </>
  ),
  trophy: (
    <>
      <polygon points="6,3 18,3 17.5,10 15,13.5 9,13.5 6.5,10" fill={GOLD} stroke={INK} strokeWidth="2.4" />
      <polygon points="13.5,3 18,3 17.5,10 15,13.5 13,13.5" fill={GOLD_D} opacity="0.55" />
      <polygon points="6,5 3,5.5 4,10 6.6,11" fill="none" stroke={INK} strokeWidth="2" />
      <polygon points="18,5 21,5.5 20,10 17.4,11" fill="none" stroke={INK} strokeWidth="2" />
      <rect x="10.8" y="13.5" width="2.4" height="3" fill={GOLD_D} stroke={INK} strokeWidth="1.6" />
      <polygon points="7,20.5 17,20.5 16,16.5 8,16.5" fill={PLUM_D} stroke={INK} strokeWidth="2.2" />
      <polygon points="12,6 12.9,8 15,8.2 13.4,9.4 14,11.4 12,10.2 10,11.4 10.6,9.4 9,8.2 11.1,8" fill={INK} />
      <polygon points="7.5,4.5 10,4.5 8.5,7" fill={CREAM} opacity="0.65" />
    </>
  ),
  shard: (
    <>
      <polygon points="12,2 17,7 15.5,14 18,20 11,22 6,17 7.5,9 5.5,5" fill="#6FA8A0" stroke={INK} strokeWidth="2.4" />
      <polygon points="15.5,14 18,20 11,22 12.5,15" fill="#41766E" opacity="0.7" />
      <polyline points="12,2 11,9 13.5,12 11,22" fill="none" stroke={INK} strokeWidth="1.5" />
      <polygon points="7.5,6 10,4.5 8.8,8" fill={CREAM} opacity="0.7" />
    </>
  ),
  lock: (
    <>
      <path d="M7,11 L7,7.5 L9.5,4 L14.5,4 L17,7.5 L17,11" fill="none" stroke={STEEL_D} strokeWidth="2.8" />
      <polygon points="4.5,10.5 19.5,10.5 19,21 5,21" fill={PLUM} stroke={INK} strokeWidth="2.4" />
      <polygon points="15,10.5 19.5,10.5 19,21 15.5,21" fill={PLUM_D} opacity="0.8" />
      <circle cx="12" cy="15" r="2.2" fill={INK} />
      <rect x="11.1" y="16" width="1.8" height="3" fill={INK} />
      <circle cx="7" cy="13" r="1" fill={GOLD_D} />
      <circle cx="17" cy="19" r="1" fill={GOLD_D} />
      <polygon points="6,12 9,12 7,14.5" fill={CREAM} opacity="0.5" />
    </>
  ),
  chest: (
    <>
      <polygon points="3,10 5.5,5 18.5,5 21,10" fill={BROWN} stroke={INK} strokeWidth="2.4" />
      <polygon points="3,10 21,10 20.5,20.5 3.5,20.5" fill={BROWN_D} stroke={INK} strokeWidth="2.4" />
      <polygon points="15.5,5 18.5,5 21,10 15.5,10" fill={INK} opacity="0.22" />
      <rect x="10.3" y="5" width="3.4" height="15.5" fill={GOLD} stroke={INK} strokeWidth="1.7" />
      <rect x="9.8" y="10.5" width="4.4" height="4.6" fill={GOLD_L} stroke={INK} strokeWidth="1.7" />
      <circle cx="12" cy="13" r="1.1" fill={INK} />
      <polygon points="4.5,11.5 8,11.5 6,14" fill={CREAM} opacity="0.45" />
    </>
  ),
  star: (
    <>
      <polygon points="12,2.5 14.8,8.5 21.5,9.2 16.6,13.6 18,20.5 12,17 6,20.5 7.4,13.6 2.5,9.2 9.2,8.5" fill={GOLD} stroke={INK} strokeWidth="2.4" />
      <polygon points="12,2.5 14.8,8.5 21.5,9.2 16.6,13.6 18,20.5 12,17" fill={GOLD_D} opacity="0.5" />
      <polygon points="10,6 11.8,5 10.8,8.4" fill={CREAM} opacity="0.75" />
    </>
  ),
  heart: (
    <>
      <polygon points="12,21 4,13.5 3,7.5 6,4 10,4.5 12,7.5 14,4.5 18,4 21,7.5 20,13.5" fill={RED} stroke={INK} strokeWidth="2.4" />
      <polygon points="12,21 14,4.5 18,4 21,7.5 20,13.5" fill={RED_D} opacity="0.6" />
      <polygon points="5.5,7 8.5,5.8 7.5,9" fill={CREAM} opacity="0.65" />
    </>
  ),
  shield: (
    <>
      <polygon points="12,2.5 20,5 19.5,12 16.5,18 12,21.5 7.5,18 4.5,12 4,5" fill={STEEL} stroke={INK} strokeWidth="2.4" />
      <polygon points="12,2.5 20,5 19.5,12 16.5,18 12,21.5" fill={STEEL_D} opacity="0.65" />
      <polygon points="12,5.5 17,7.2 16.7,12 14.5,16.2 12,18.2 9.5,16.2 7.3,12 7,7.2" fill="none" stroke={INK} strokeWidth="1.5" />
      <line x1="12" y1="5.5" x2="12" y2="18.2" stroke={INK} strokeWidth="1.5" />
      <polygon points="6,6.5 9,5.8 7.8,9" fill={CREAM} opacity="0.7" />
    </>
  ),
  sword: (
    <>
      <polygon points="19.5,2.5 21.5,4.5 11,15 8.5,12.5" fill={STEEL_L} stroke={INK} strokeWidth="2.2" />
      <polygon points="19.5,2.5 21.5,4.5 11,15 13,11" fill={STEEL_D} opacity="0.55" />
      <line x1="19" y1="5" x2="11.5" y2="12.5" stroke={INK} strokeWidth="1.2" />
      <polygon points="6.5,11 13,17.5 11.3,19.2 4.8,12.7" fill={GOLD} stroke={INK} strokeWidth="2" />
      <polygon points="5.8,14.5 9.5,18.2 7,20.7 3.3,17" fill={BROWN_D} stroke={INK} strokeWidth="2" />
      <circle cx="4.2" cy="19.8" r="1.9" fill={GOLD} stroke={INK} strokeWidth="1.8" />
      <polygon points="17.5,4 19,3.2 17.8,5.8" fill={CREAM} opacity="0.8" />
    </>
  ),
  mana: (
    <>
      <rect x="9.5" y="2" width="5" height="3.5" fill={BROWN} stroke={INK} strokeWidth="2" />
      <polygon points="9,5.5 15,5.5 16,9 20,15.5 18,21.5 6,21.5 4,15.5 8,9" fill={PURPLE} stroke={INK} strokeWidth="2.4" />
      <polygon points="5.8,15 18.2,15 17,20 7,20" fill={PURPLE_D} opacity="0.85" />
      <polygon points="14,9 16,9 20,15.5 18,21.5 14.5,21.5" fill={INK} opacity="0.2" />
      <circle cx="10" cy="17.5" r="1.3" fill={CREAM} opacity="0.75" />
      <circle cx="14" cy="18.8" r="0.9" fill={CREAM} opacity="0.6" />
      <polygon points="8.5,10 11,9.5 9.5,12.5" fill={CREAM} opacity="0.65" />
    </>
  ),
  gear: (
    <>
      <polygon points="10,2.5 14,2.5 14.8,5.5 18.5,4.5 20,8 17.5,10 20.5,12.5 19.5,16.5 16.2,16.8 16,20.5 12.8,21.5 10.8,18.8 7.5,20.5 5,18 6.5,14.8 3.5,12.5 4.5,8.8 7.8,8.3 8.2,5" fill={STEEL} stroke={INK} strokeWidth="2.4" />
      <polygon points="14.8,5.5 18.5,4.5 20,8 17.5,10 20.5,12.5 19.5,16.5 16.2,16.8 15.5,12" fill={STEEL_D} opacity="0.6" />
      <circle cx="12" cy="12" r="3.4" fill={PLUM_D} stroke={INK} strokeWidth="2" />
      <circle cx="12" cy="12" r="1.3" fill={GOLD} />
      <polygon points="8.5,5.5 11,4.8 9.8,7.5" fill={CREAM} opacity="0.6" />
    </>
  ),
  mail: (
    <>
      <polygon points="3,6 21,5 21.5,18 3.5,19" fill={PAPER} stroke={INK} strokeWidth="2.4" />
      <polygon points="15,5.4 21,5 21.5,18 15.5,18.3" fill={PAPER_D} opacity="0.7" />
      <polyline points="3.5,6.5 12,13 20.5,5.8" fill="none" stroke={INK} strokeWidth="2" />
      <rect x="16.8" y="7" width="3" height="3.4" fill={RED} stroke={INK} strokeWidth="1.3" />
      <polygon points="4.5,8 7.5,7.8 5.8,10" fill={CREAM} opacity="0.8" />
    </>
  ),
  cart: (
    <>
      <polygon points="2.5,4 5.5,4.5 6.5,8 21,8 19.5,15.5 7.5,15.5 6,18 19,18" fill="none" stroke={INK} strokeWidth="2.4" />
      <polygon points="6.5,8 21,8 19.5,15.5 7.5,15.5" fill={STEEL} stroke={INK} strokeWidth="2" />
      <polygon points="15,8 21,8 19.5,15.5 15.5,15.5" fill={STEEL_D} opacity="0.65" />
      <line x1="10.5" y1="8.2" x2="11" y2="15.3" stroke={INK} strokeWidth="1.4" />
      <line x1="14.5" y1="8.2" x2="14.8" y2="15.3" stroke={INK} strokeWidth="1.4" />
      <line x1="7" y1="11.5" x2="20.2" y2="11.5" stroke={INK} strokeWidth="1.4" />
      <rect x="8" y="19" width="3" height="3" fill={INK} />
      <rect x="16" y="19" width="3" height="3" fill={INK} />
      <polygon points="7.5,9.5 10,9.5 8.6,11.5" fill={CREAM} opacity="0.6" />
    </>
  ),
  key: (
    <>
      <polygon points="8,4 13,4.5 15,8 13.5,12.5 9,14 5,12 3.8,7.5" fill={GOLD} stroke={INK} strokeWidth="2.4" />
      <polygon points="9.5,7.5 11.5,7.8 12,10 9.8,11" fill={PLUM_D} stroke={INK} strokeWidth="1.4" />
      <polygon points="12.5,11 20.5,18.5 18.5,20.5 11,13" fill={GOLD} stroke={INK} strokeWidth="2.2" />
      <polygon points="16.5,15.5 19.5,14.8 20.3,17.5 17.5,18.2" fill={GOLD_D} stroke={INK} strokeWidth="1.8" />
      <polygon points="14,13.5 16.5,12.8 17,15 14.8,15.5" fill={GOLD_D} stroke={INK} strokeWidth="1.8" />
      <polygon points="6,6 8.5,5.5 7.3,8" fill={CREAM} opacity="0.7" />
    </>
  ),
  coffee: (
    <>
      <polygon points="5,9 17,9 16,20.5 6,20.5" fill={PAPER} stroke={INK} strokeWidth="2.4" />
      <polygon points="13,9 17,9 16,20.5 13.5,20.5" fill={PAPER_D} opacity="0.75" />
      <polygon points="17,11 20.5,11.5 20,16 16.5,16" fill="none" stroke={INK} strokeWidth="2.2" />
      <polygon points="5.4,9.8 16.6,9.8 16.3,12.5 5.7,12.5" fill={BROWN_D} />
      <polyline points="8.5,6.5 10,4.5 8.8,2.5" fill="none" stroke={STEEL_L} strokeWidth="1.8" />
      <polyline points="12.5,6.5 14,4.5 12.8,2.5" fill="none" stroke={STEEL_L} strokeWidth="1.8" />
      <polygon points="6.5,14 9,14 7.8,16.5" fill={CREAM} opacity="0.8" />
    </>
  ),
  stamp: (
    <>
      <polygon points="10,2.5 14,2.5 13.5,7 15.5,9.5 8.5,9.5 10.5,7" fill={BROWN} stroke={INK} strokeWidth="2.2" />
      <polygon points="5,10.5 19,10.5 19.5,14.5 4.5,14.5" fill={STEEL_D} stroke={INK} strokeWidth="2.2" />
      <polygon points="4.5,15.5 19.5,15.5 19,19 5,19" fill={RED} stroke={INK} strokeWidth="2.2" />
      <text x="12" y="18.6" textAnchor="middle" fontSize="5" fontWeight="900" fill={CREAM}>OK</text>
      <rect x="3" y="20.5" width="18" height="1.8" fill={INK} />
      <polygon points="6.5,11.5 9,11.5 7.8,13.5" fill={CREAM} opacity="0.6" />
    </>
  ),
  briefcase: (
    <>
      <polygon points="9,7 9,4.5 15,4.5 15,7" fill="none" stroke={INK} strokeWidth="2.4" />
      <polygon points="3,7.5 21,7 21.5,19.5 3.5,20" fill={BROWN} stroke={INK} strokeWidth="2.4" />
      <polygon points="16,7.2 21,7 21.5,19.5 16.5,19.7" fill={BROWN_D} opacity="0.75" />
      <line x1="3.2" y1="12.5" x2="21.2" y2="12.2" stroke={INK} strokeWidth="1.8" />
      <rect x="10" y="11" width="4" height="3.4" fill={GOLD} stroke={INK} strokeWidth="1.8" />
      <polygon points="5,9 8,8.8 6.5,11" fill={CREAM} opacity="0.5" />
    </>
  ),
  megaphone: (
    <>
      <polygon points="4,10 17,4.5 17.5,18 4.5,14.5" fill={RED} stroke={INK} strokeWidth="2.4" />
      <polygon points="12,6.8 17,4.5 17.5,18 12.5,16.5" fill={RED_D} opacity="0.65" />
      <polygon points="17,4.5 20.5,6 20.8,16.5 17.5,18" fill={PAPER} stroke={INK} strokeWidth="2.2" />
      <polygon points="6,14.5 9.5,15.3 9,20.5 5.8,20" fill={STEEL_D} stroke={INK} strokeWidth="2" />
      <polyline points="19,2.5 21.5,4.5 19.5,6.5" fill="none" stroke={GOLD} strokeWidth="1.8" />
      <polygon points="6,10.5 9,9.3 7.8,12" fill={CREAM} opacity="0.6" />
    </>
  ),
  calculator: (
    <>
      <polygon points="5.5,3 18.5,3 19,21 5,21" fill={PLUM} stroke={INK} strokeWidth="2.4" />
      <polygon points="15,3 18.5,3 19,21 15.5,21" fill={PLUM_D} opacity="0.8" />
      <rect x="7.5" y="5.5" width="9" height="4" fill="#A8C69A" stroke={INK} strokeWidth="1.6" />
      <rect x="7.5" y="11.5" width="2.6" height="2.6" fill={PAPER} stroke={INK} strokeWidth="1.2" />
      <rect x="11" y="11.5" width="2.6" height="2.6" fill={PAPER} stroke={INK} strokeWidth="1.2" />
      <rect x="14.5" y="11.5" width="2.6" height="2.6" fill={GOLD} stroke={INK} strokeWidth="1.2" />
      <rect x="7.5" y="15.5" width="2.6" height="2.6" fill={PAPER} stroke={INK} strokeWidth="1.2" />
      <rect x="11" y="15.5" width="2.6" height="2.6" fill={PAPER} stroke={INK} strokeWidth="1.2" />
      <rect x="14.5" y="15.5" width="2.6" height="2.6" fill={RED} stroke={INK} strokeWidth="1.2" />
      <polygon points="7,4.2 9.5,4.2 8.2,6" fill={CREAM} opacity="0.5" />
    </>
  ),
  chart: (
    <>
      <polygon points="4,3.5 6,3.5 6,19 20,19 20,21.5 3.5,21.5" fill={INK} />
      <polygon points="8,13 10.5,13 10.5,18.5 8,18.5" fill={STEEL} stroke={INK} strokeWidth="1.6" />
      <polygon points="11.5,10 14,10 14,18.5 11.5,18.5" fill={GREEN} stroke={INK} strokeWidth="1.6" />
      <polygon points="15,6.5 17.5,6.5 17.5,18.5 15,18.5" fill={GOLD} stroke={INK} strokeWidth="1.6" />
      <polyline points="7.5,11 12,8.5 16.5,4.5" fill="none" stroke={RED} strokeWidth="2" />
      <polygon points="19.5,3 17,7.5 14.8,4.8" fill={RED} stroke={INK} strokeWidth="1.4" />
      <polygon points="8.5,14 10,14 9.2,15.8" fill={CREAM} opacity="0.6" />
    </>
  ),
  idCard: (
    <>
      <polygon points="3,5.5 21,4.5 21.5,18.5 3.5,19.5" fill={PAPER} stroke={INK} strokeWidth="2.4" />
      <polygon points="16,4.8 21,4.5 21.5,18.5 16.5,18.7" fill={PAPER_D} opacity="0.7" />
      <rect x="5.5" y="8" width="5.5" height="6.5" fill={BLUE} stroke={INK} strokeWidth="1.6" />
      <circle cx="8.2" cy="10.4" r="1.5" fill={PAPER} />
      <polygon points="6.2,14.5 8.2,12.6 10.2,14.5" fill={PAPER} />
      <rect x="12.8" y="8.4" width="6" height="1.7" fill={INK} />
      <rect x="12.8" y="11.4" width="4.6" height="1.5" fill={STEEL_D} />
      <rect x="12.8" y="14" width="5.4" height="1.5" fill={STEEL_D} />
      <rect x="9.5" y="2.5" width="5" height="2.6" fill={GOLD} stroke={INK} strokeWidth="1.6" />
      <polygon points="4.5,7 7,6.8 5.6,8.8" fill={CREAM} opacity="0.7" />
    </>
  ),
  robot: (
    <>
      <line x1="12" y1="2.5" x2="12" y2="6" stroke={INK} strokeWidth="2" />
      <circle cx="12" cy="2.2" r="1.6" fill={RED} stroke={INK} strokeWidth="1.5" />
      <polygon points="5,6.5 19,6 19.5,17 5.5,17.5" fill={STEEL} stroke={INK} strokeWidth="2.4" />
      <polygon points="15,6.2 19,6 19.5,17 15.5,17.2" fill={STEEL_D} opacity="0.65" />
      <rect x="3" y="10" width="2.2" height="4.5" fill={GOLD_D} stroke={INK} strokeWidth="1.6" />
      <rect x="19" y="10" width="2.2" height="4.5" fill={GOLD_D} stroke={INK} strokeWidth="1.6" />
      <rect x="7.5" y="9.5" width="3" height="2" fill={INK} />
      <rect x="13.5" y="9.5" width="3" height="2" fill={INK} />
      <rect x="8" y="14" width="8" height="1.8" fill={INK} />
      <line x1="10" y1="14" x2="10" y2="15.8" stroke={STEEL_L} strokeWidth="1" />
      <line x1="12" y1="14" x2="12" y2="15.8" stroke={STEEL_L} strokeWidth="1" />
      <line x1="14" y1="14" x2="14" y2="15.8" stroke={STEEL_L} strokeWidth="1" />
      <polygon points="7.5,18.5 16.5,18.5 15.5,21.5 8.5,21.5" fill={PLUM_D} stroke={INK} strokeWidth="2" />
      <polygon points="6.5,8 9,7.8 7.8,9.8" fill={CREAM} opacity="0.6" />
    </>
  ),
  paw: (
    <>
      <polygon points="12,11 16.5,12.5 18,17 15.5,20.5 8.5,20.5 6,17 7.5,12.5" fill={BROWN} stroke={INK} strokeWidth="2.4" />
      <polygon points="12,11 16.5,12.5 18,17 15.5,20.5 12.5,20.5" fill={BROWN_D} opacity="0.65" />
      <polygon points="4.5,6 7,5.5 7.8,9.5 5,10.5 3.8,8" fill={BROWN} stroke={INK} strokeWidth="2" />
      <polygon points="9,3.5 11.8,3.2 12.2,7.5 9.4,7.8 8.6,5.5" fill={BROWN} stroke={INK} strokeWidth="2" />
      <polygon points="14.5,3.5 17.2,4 16.8,8 14.2,7.5 13.8,5" fill={BROWN} stroke={INK} strokeWidth="2" />
      <polygon points="19,6.5 21.2,7.5 20,11 17.8,10 18,8" fill={BROWN} stroke={INK} strokeWidth="2" />
      <polygon points="8.5,13.5 11,13.2 9.8,15.5" fill={CREAM} opacity="0.5" />
    </>
  ),
  phone: (
    <>
      <polygon points="7,2.5 17,2.5 17.5,21.5 6.5,21.5" fill={INK} stroke={INK} strokeWidth="2" />
      <polygon points="8.3,4.5 15.7,4.5 16,18.5 8,18.5" fill={BLUE} stroke={INK} strokeWidth="1.4" />
      <polygon points="13,4.5 15.7,4.5 16,18.5 13.5,18.5" fill={BLUE_D} opacity="0.7" />
      <rect x="10.8" y="5.4" width="2.4" height="1.2" fill={INK} />
      <polygon points="9.5,9 12.5,8.8 11,11.5" fill={CREAM} opacity="0.75" />
      <rect x="10.2" y="19.6" width="3.6" height="1.3" fill={STEEL_L} />
    </>
  ),
  bell: (
    <>
      <circle cx="12" cy="3.4" r="1.8" fill={GOLD_D} stroke={INK} strokeWidth="1.7" />
      <polygon points="12,5 16.5,7 17.5,13 19.5,17.5 4.5,17.5 6.5,13 7.5,7" fill={GOLD} stroke={INK} strokeWidth="2.4" />
      <polygon points="12,5 16.5,7 17.5,13 19.5,17.5 12.5,17.5" fill={GOLD_D} opacity="0.55" />
      <rect x="4.5" y="17.5" width="15" height="2" fill={GOLD_D} stroke={INK} strokeWidth="1.8" />
      <circle cx="12" cy="21.3" r="1.7" fill={INK} />
      <polygon points="8.5,8 11,7 9.8,10" fill={CREAM} opacity="0.7" />
    </>
  ),
  crown: (
    <>
      <polygon points="3.5,18.5 4.5,7 9,11.5 12,5 15,11.5 19.5,7 20.5,18.5" fill={GOLD} stroke={INK} strokeWidth="2.4" />
      <polygon points="12,5 15,11.5 19.5,7 20.5,18.5 12.5,18.5" fill={GOLD_D} opacity="0.55" />
      <rect x="3.5" y="18.5" width="17" height="2.6" fill={GOLD_D} stroke={INK} strokeWidth="1.9" />
      <circle cx="12" cy="14.5" r="1.7" fill={RED} stroke={INK} strokeWidth="1.3" />
      <circle cx="7" cy="15.5" r="1.2" fill={BLUE} stroke={INK} strokeWidth="1.1" />
      <circle cx="17" cy="15.5" r="1.2" fill={GREEN} stroke={INK} strokeWidth="1.1" />
      <polygon points="6,9.5 8,8.5 7.2,11" fill={CREAM} opacity="0.7" />
    </>
  ),
  wheel: (
    <>
      <circle cx="12" cy="13" r="8.6" fill={PLUM_D} stroke={INK} strokeWidth="2.4" />
      <path d="M12,13 L12,4.6 A8.4,8.4 0 0,1 19.3,8.8 Z" fill={RED} stroke={INK} strokeWidth="1.3" />
      <path d="M12,13 L19.3,8.8 A8.4,8.4 0 0,1 19.3,17.2 Z" fill={GOLD} stroke={INK} strokeWidth="1.3" />
      <path d="M12,13 L19.3,17.2 A8.4,8.4 0 0,1 12,21.4 Z" fill={GREEN} stroke={INK} strokeWidth="1.3" />
      <path d="M12,13 L12,21.4 A8.4,8.4 0 0,1 4.7,17.2 Z" fill={BLUE} stroke={INK} strokeWidth="1.3" />
      <path d="M12,13 L4.7,17.2 A8.4,8.4 0 0,1 4.7,8.8 Z" fill={PURPLE} stroke={INK} strokeWidth="1.3" />
      <path d="M12,13 L4.7,8.8 A8.4,8.4 0 0,1 12,4.6 Z" fill={PAPER} stroke={INK} strokeWidth="1.3" />
      <circle cx="12" cy="13" r="2.6" fill={GOLD} stroke={INK} strokeWidth="1.8" />
      <polygon points="12,1.5 9.8,5 14.2,5" fill={GOLD} stroke={INK} strokeWidth="1.7" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9.6" fill={BLUE} stroke={INK} strokeWidth="2.4" />
      <path d="M12,2.4 A9.6,9.6 0 0,1 12,21.6 A7.5,9.6 0 0,0 12,2.4 Z" fill={BLUE_D} opacity="0.6" />
      <polygon points="5,8 9,6.5 10.5,9.5 8,11.5 9.5,15 6.5,16.5 4.5,12" fill={GREEN} stroke={INK} strokeWidth="1.5" />
      <polygon points="13,5.5 18,6.5 19.5,10 15.5,12 13,9.5" fill={GREEN} stroke={INK} strokeWidth="1.5" />
      <polygon points="14,13.5 18.5,14 19,17.5 15,19 13.5,16" fill={GREEN_D} stroke={INK} strokeWidth="1.5" />
      <ellipse cx="12" cy="12" rx="4.6" ry="9.6" fill="none" stroke={INK} strokeWidth="1.1" opacity="0.55" />
      <line x1="2.4" y1="12" x2="21.6" y2="12" stroke={INK} strokeWidth="1.1" opacity="0.55" />
      <polygon points="6.5,5.5 9.5,4.5 8,7.5" fill={CREAM} opacity="0.7" />
    </>
  ),
  arena: (
    <>
      <polygon points="12,2.5 20,5 19.5,12.5 16,18.5 12,21.5 8,18.5 4.5,12.5 4,5" fill={PLUM_D} stroke={INK} strokeWidth="2.4" />
      <polygon points="12,2.5 20,5 19.5,12.5 16,18.5 12,21.5" fill={INK} opacity="0.3" />
      <line x1="7" y1="17" x2="17" y2="7" stroke={GOLD} strokeWidth="2.6" />
      <line x1="17" y1="17" x2="7" y2="7" stroke={STEEL_L} strokeWidth="2.6" />
      <polygon points="17.5,5.5 19,7 17,8" fill={GOLD} stroke={INK} strokeWidth="1.2" />
      <polygon points="6.5,5.5 5,7 7,8" fill={STEEL_L} stroke={INK} strokeWidth="1.2" />
      <circle cx="12" cy="12" r="2.1" fill={RED} stroke={INK} strokeWidth="1.5" />
    </>
  ),
  chat: (
    <>
      <polygon points="3.5,4.5 20.5,4 21,15 12,15.5 7,20 7.3,15.2 3.8,15.2" fill={PAPER} stroke={INK} strokeWidth="2.4" />
      <polygon points="15,4.2 20.5,4 21,15 15.5,15.3" fill={PAPER_D} opacity="0.7" />
      <circle cx="8" cy="9.8" r="1.5" fill={INK} />
      <circle cx="12.2" cy="9.8" r="1.5" fill={INK} />
      <circle cx="16.4" cy="9.8" r="1.5" fill={INK} />
      <polygon points="5,6 8,5.8 6.5,8" fill={CREAM} opacity="0.8" />
    </>
  ),
  power: (
    <>
      <polygon points="12,3 20,5.5 19.5,12 16,19 12,21.5 8,19 4.5,12 4,5.5" fill={STEEL_D} stroke={INK} strokeWidth="2.4" />
      <polygon points="12,3 20,5.5 19.5,12 16,19 12,21.5 12,3" fill={STEEL} opacity="0.65" />
      <line x1="6.5" y1="6.5" x2="17" y2="17" stroke={GOLD_L} strokeWidth="2.6" />
      <line x1="17.5" y1="6.5" x2="7" y2="17" stroke={STEEL_L} strokeWidth="2.6" />
      <polygon points="17,5 19.5,5.5 18,8" fill={GOLD_L} stroke={INK} strokeWidth="1.2" />
      <polygon points="7,5 4.5,5.5 6,8" fill={STEEL_L} stroke={INK} strokeWidth="1.2" />
      <circle cx="12" cy="12" r="2" fill={RED} stroke={INK} strokeWidth="1.5" />
    </>
  ),
  matk: (
    <>
      <line x1="5" y1="19" x2="14" y2="10" stroke={BROWN} strokeWidth="3" />
      <polygon points="16.5,2 18.3,6.2 22.5,6.8 19.2,9.6 20.2,13.8 16.5,11.4 12.8,13.8 13.8,9.6 10.5,6.8 14.7,6.2" fill={PURPLE} stroke={INK} strokeWidth="2" />
      <polygon points="16.5,2 18.3,6.2 22.5,6.8 19.2,9.6 20.2,13.8 16.5,11.4" fill={PURPLE_D} opacity="0.7" />
      <polygon points="14.5,5 16,4.2 15.5,6.5" fill={CREAM} opacity="0.8" />
      <circle cx="6" cy="6" r="1.3" fill={GOLD_L} />
      <circle cx="3.5" cy="10" r="1" fill={GOLD_L} />
    </>
  ),
  armor: (
    <>
      <polygon points="8,3 16,3 20,6.5 18.5,12 19.5,20 12,21.5 4.5,20 5.5,12 4,6.5" fill={STEEL} stroke={INK} strokeWidth="2.4" />
      <polygon points="12,3 16,3 20,6.5 18.5,12 19.5,20 12,21.5" fill={STEEL_D} opacity="0.7" />
      <polygon points="8.5,8 15.5,8 14.8,13 9.2,13" fill={STEEL_L} opacity="0.75" />
      <line x1="6" y1="16.5" x2="18" y2="16.5" stroke={INK} strokeWidth="1.6" />
      <polygon points="6.5,5 9,4.5 7.5,7" fill={CREAM} opacity="0.7" />
    </>
  ),
  mr: (
    <>
      <polygon points="12,2.5 19.5,5 19,12 15.5,19 12,21.5 8.5,19 5,12 4.5,5" fill={PURPLE} stroke={INK} strokeWidth="2.4" />
      <polygon points="12,2.5 19.5,5 19,12 15.5,19 12,21.5" fill={PURPLE_D} opacity="0.75" />
      <polygon points="12,6.5 13.2,9.3 16.2,9.6 13.9,11.5 14.6,14.4 12,12.8 9.4,14.4 10.1,11.5 7.8,9.6 10.8,9.3" fill={GOLD_L} stroke={INK} strokeWidth="1.4" />
      <polygon points="7,5 9.5,4.6 8,7" fill={CREAM} opacity="0.7" />
    </>
  ),
  crit: (
    <>
      <polygon points="12,1.5 14.5,7 20.5,4.5 17,9.5 22.5,12 17,14.5 20.5,19.5 14.5,17 12,22.5 9.5,17 3.5,19.5 7,14.5 1.5,12 7,9.5 3.5,4.5 9.5,7" fill="#E07B2E" stroke={INK} strokeWidth="2.2" />
      <polygon points="12,1.5 14.5,7 20.5,4.5 17,9.5 22.5,12 12,12" fill="#B85A1E" opacity="0.65" />
      <circle cx="12" cy="12" r="2.6" fill={GOLD_L} stroke={INK} strokeWidth="1.5" />
    </>
  ),
  speed: (
    <>
      <polygon points="4,14 10,13 14,8 20,7 17,11.5 21,12 14,15 8,17.5 3.5,19" fill={STEEL_L} stroke={INK} strokeWidth="2.2" />
      <polygon points="14,8 20,7 17,11.5 21,12 14,15" fill={STEEL_D} opacity="0.6" />
      <line x1="3" y1="8" x2="9" y2="8" stroke={GOLD} strokeWidth="2.4" />
      <line x1="2" y1="11.5" x2="7" y2="11.5" stroke={GOLD} strokeWidth="2.4" />
    </>
  ),
  cdr: (
    <>
      <polygon points="12,2 19,4.5 21.5,11 19,19 12,22 5,19 2.5,11 5,4.5" fill={PAPER} stroke={INK} strokeWidth="2.4" />
      <polygon points="12,2 19,4.5 21.5,11 19,19 12,22" fill={PAPER_D} opacity="0.65" />
      <line x1="12" y1="12" x2="12" y2="6.5" stroke={INK} strokeWidth="2.4" />
      <line x1="12" y1="12" x2="16" y2="14" stroke={RED} strokeWidth="2.4" />
      <circle cx="12" cy="12" r="1.6" fill={INK} />
    </>
  ),
  levelUp: (
    <>
      <polygon points="12,2.5 21,7.5 21,16.5 12,21.5 3,16.5 3,7.5" fill={GOLD} stroke={INK} strokeWidth="2.4" />
      <polygon points="12,2.5 21,7.5 21,16.5 12,21.5" fill={GOLD_D} opacity="0.6" />
      <polyline points="7,14.5 12,9 17,14.5" fill="none" stroke={INK} strokeWidth="2.8" />
      <polyline points="7,18.5 12,13 17,18.5" fill="none" stroke={INK} strokeWidth="2.8" opacity="0.55" />
    </>
  ),
  income: (
    <>
      <polygon points="9,2 14,4 16.5,9 15,15 10,17.5 4.5,15 3,9 5.5,4" fill={GOLD} stroke={INK} strokeWidth="2.2" />
      <text x="9.6" y="13.2" textAnchor="middle" fontSize="8" fontWeight="900" fill={INK}>$</text>
      <polyline points="12,21 17,16 21,18" fill="none" stroke={GREEN} strokeWidth="2.8" />
      <polygon points="21,13.5 21.5,18.5 16.8,18" fill={GREEN} stroke={INK} strokeWidth="1.4" />
    </>
  ),
  stun: (
    <>
      <polygon points="5,4 6.3,7 9.5,7.2 7,9.2 7.8,12.3 5,10.6 2.2,12.3 3,9.2 0.8,7.2 3.8,7" fill={GOLD_L} stroke={INK} strokeWidth="1.5" />
      <polygon points="18.5,3 19.6,5.8 22.5,6 20.2,7.8 20.9,10.6 18.5,9.1 16.1,10.6 16.8,7.8 14.6,6 17.4,5.8" fill={GOLD} stroke={INK} strokeWidth="1.5" />
      <polygon points="11.5,9 12.8,12 16,12.2 13.5,14.2 14.3,17.3 11.5,15.6 8.7,17.3 9.5,14.2 7,12.2 10.2,12" fill={GOLD_L} stroke={INK} strokeWidth="1.5" />
      <path d="M6,20 Q9,17.5 12,20 Q15,22.5 18,20" fill="none" stroke={STEEL_D} strokeWidth="2" />
    </>
  ),
  slow: (
    <>
      <g stroke={BLUE_L} strokeWidth="2.6">
        <line x1="12" y1="2" x2="12" y2="22" />
        <line x1="3.5" y1="7" x2="20.5" y2="17" />
        <line x1="20.5" y1="7" x2="3.5" y2="17" />
      </g>
      <g stroke={INK} strokeWidth="1.1" fill="none">
        <polyline points="9,4.5 12,7.5 15,4.5" />
        <polyline points="9,19.5 12,16.5 15,19.5" />
      </g>
      <circle cx="12" cy="12" r="2" fill={BLUE} stroke={INK} strokeWidth="1.4" />
    </>
  ),
  poison: (
    <>
      <polygon points="12,2 17,9 18.5,15 15.5,20.5 8.5,20.5 5.5,15 7,9" fill="#7FA653" stroke={INK} strokeWidth="2.4" />
      <polygon points="12,2 17,9 18.5,15 15.5,20.5 12,20.5" fill="#55702F" opacity="0.7" />
      <circle cx="9.5" cy="14.5" r="1.6" fill={INK} />
      <circle cx="14.5" cy="14.5" r="1.6" fill={INK} />
      <line x1="9.5" y1="18" x2="14.5" y2="18" stroke={INK} strokeWidth="1.6" />
      <polygon points="8.5,7 10.5,5.5 9.5,9" fill={CREAM} opacity="0.75" />
    </>
  ),
  burn: (
    <>
      <polygon points="12,1.5 15.5,7 19,5 18.5,11 21,13 18,19 12,22.5 6,19 3.5,13 6,10 5,5.5 9,8" fill="#D96B2B" stroke={INK} strokeWidth="2.4" />
      <polygon points="12,1.5 15.5,7 19,5 18.5,11 21,13 18,19 12,22.5" fill="#A64A1A" opacity="0.6" />
      <polygon points="12,10 14.5,13.5 13.5,18 12,19.5 10,17.5 9.5,13.5" fill={GOLD_L} />
    </>
  ),
  main: (
    <>
      <rect x="5" y="3" width="2.6" height="18" fill={BROWN_D} stroke={INK} strokeWidth="1.6" />
      <polygon points="7.6,3.5 20,5.5 16.5,9 20,12.5 7.6,11" fill={RED} stroke={INK} strokeWidth="2.2" />
      <polygon points="13,4.5 20,5.5 16.5,9 20,12.5 13,11.5" fill={RED_D} opacity="0.65" />
      <polygon points="11,6 11.8,7.6 13.5,7.8 12.2,8.9 12.6,10.5 11,9.6 9.5,10.5 9.9,8.9 8.6,7.8 10.3,7.6" fill={GOLD_L} />
    </>
  ),
  reserve: (
    <>
      <polygon points="3,8 14,5.5 15.5,9.5 5,12" fill={STEEL} stroke={INK} strokeWidth="2.2" />
      <polygon points="21,16 10,18.5 8.5,14.5 19,12" fill={GOLD} stroke={INK} strokeWidth="2.2" />
      <polygon points="14,2.5 19,6 13.5,8.5" fill={STEEL_L} stroke={INK} strokeWidth="1.6" />
      <polygon points="10,21.5 5,18 10.5,15.5" fill={GOLD_L} stroke={INK} strokeWidth="1.6" />
    </>
  ),
  ticket: (
    <>
      <polygon points="2.5,7 21.5,5.5 21.5,10 19.5,12 21.5,14 21.5,18.5 2.5,20 2.5,15.5 4.5,13.5 2.5,11.5" fill={PAPER} stroke={INK} strokeWidth="2.4" />
      <polygon points="15,6 21.5,5.5 21.5,10 19.5,12 21.5,14 21.5,18.5 15,19" fill={PAPER_D} opacity="0.7" />
      <line x1="15" y1="6" x2="15" y2="19" stroke={INK} strokeWidth="1.5" strokeDasharray="2.4 2" />
      <polygon points="8.5,9 9.5,11 11.7,11.2 10,12.6 10.5,14.7 8.5,13.5 6.5,14.7 7,12.6 5.3,11.2 7.5,11" fill={GOLD} stroke={INK} strokeWidth="1.3" />
    </>
  ),
  xp: (
    <>
      <polygon points="9.5,3 14.5,3 14.5,7 18,11 17.5,19 12,21.5 6.5,19 6,11 9.5,7" fill={BLUE} stroke={INK} strokeWidth="2.4" />
      <polygon points="12,7 18,11 17.5,19 12,21.5" fill={BLUE_D} opacity="0.7" />
      <rect x="8.5" y="1.8" width="7" height="2.6" fill={BROWN} stroke={INK} strokeWidth="1.5" />
      <polygon points="12,11 13,13.2 15.3,13.5 13.6,15 14.1,17.3 12,16 9.9,17.3 10.4,15 8.7,13.5 11,13.2" fill={GOLD_L} stroke={INK} strokeWidth="1.3" />
    </>
  ),
  range: (
    <>
      <polygon points="12,2.5 20,5.5 21.5,12 18,20 12,21.5 6,20 2.5,12 4,5.5" fill="none" stroke={RED} strokeWidth="2.4" />
      <line x1="12" y1="1.5" x2="12" y2="7" stroke={RED} strokeWidth="2.4" />
      <line x1="12" y1="17" x2="12" y2="22.5" stroke={RED} strokeWidth="2.4" />
      <line x1="1.5" y1="12" x2="7" y2="12" stroke={RED} strokeWidth="2.4" />
      <line x1="17" y1="12" x2="22.5" y2="12" stroke={RED} strokeWidth="2.4" />
      <circle cx="12" cy="12" r="2.2" fill={GOLD_L} stroke={INK} strokeWidth="1.5" />
    </>
  ),
  move: (
    <>
      <polygon points="7,3 12,3 12.5,12 20,15.5 20.5,19.5 4,19.5 5,15 7.5,12" fill={BROWN} stroke={INK} strokeWidth="2.4" />
      <polygon points="12.5,12 20,15.5 20.5,19.5 13,19.5" fill={BROWN_D} opacity="0.7" />
      <polygon points="3.5,19.5 20.5,19.5 20.5,22 3.5,22" fill={INK} />
      <line x1="8" y1="7" x2="11.5" y2="7" stroke={CREAM} strokeWidth="1.8" />
      <line x1="8" y1="10" x2="11.8" y2="10" stroke={CREAM} strokeWidth="1.8" />
    </>
  ),
};

export const GameIcon: React.FC<{ name: GameIconName; className?: string }> = ({ name, className = 'w-6 h-6' }) => (
  <I className={className}>{ICONS[name]}</I>
);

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
}> = ({ icon, value, label, color = '#FFF4D6', iconClass = 'w-6 h-6', textClass = 'text-[18px]', className = '' }) => (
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
    <GameIcon name={icon} className="w-7 h-7 sm:w-8 sm:h-8" />
    <span className="text-[24px] sm:text-[28px] leading-none">{value}</span>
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
