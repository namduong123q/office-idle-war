import {
  CountryId,
  DeskStyle,
  HeroAppearance,
  HeroRole,
  Rarity,
  RoomId,
  RoomRole,
} from '../types/game';

/**
 * Extra heroes filling the roster gaps: the gate signature hero plus the
 * Russia, India and South Africa lineups (8 heroes each, mirroring the
 * Rare tank/brawler/marksman/support + Epic mage/assassin + Legendary +
 * Heroic structure of the other countries in heroes.ts).
 *
 * This module only defines data. heroes.ts is responsible for merging
 * EXTRA_HEROES into its RAW_HEROES list before building HEROES.
 */
export interface ExtraHeroSpec {
  nameVi?: string;
  id: string;
  name: string;
  country: CountryId;
  role: HeroRole;
  roomRole: RoomRole;
  rarity: Rarity;
  specialtyRoom: RoomId;
  specialtyDesk: DeskStyle;
  unlockLevel: number;
  baseCost: number;
  skillName: string;
  skillNameVi: string;
  econPassive?: string;
  econPassiveVi?: string;
  combatPassive?: string;
  combatPassiveVi?: string;
  appearance: Partial<HeroAppearance>;
  rangeTiles?: number;
  moveTiles?: number;
  manaCap?: number;
}

// WIPED 07/12/2026 (owner order): every extra hero definition removed —
// roster is rebuilt from scratch later. Keep this array empty until then.
export const EXTRA_HEROES: ExtraHeroSpec[] = [];
