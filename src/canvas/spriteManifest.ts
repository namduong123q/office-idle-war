import { Rarity } from '../types/game';

export type SpritePose =
  | 'portrait'
  | 'full-body'
  | 'office-facing-left'
  | 'arena-turned-180'
  | 'attack-start'
  | 'attack-end'
  | 'skill-start'
  | 'skill-end'
  | 'stunned'
  | 'death-1'
  | 'death-2';

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'attack'
  | 'skill'
  | 'hit'
  | 'stunned'
  | 'defeated'
  | 'celebrate';

export const ALL_POSES: readonly SpritePose[] = [
  'portrait',
  'full-body',
  'office-facing-left',
  'arena-turned-180',
  'attack-start',
  'attack-end',
  'skill-start',
  'skill-end',
  'stunned',
  'death-1',
  'death-2',
];

/**
 * All 23 character packs deployed under /public/sprites/<slug>/<pose>.webp:
 * 13 Staff + 9 Enemies + 1 Pet.
 */
export const BUNDLED_SPRITE_SLUGS: readonly string[] = [
  // 13 Staff
  'gate-keeper',
  'iron-gate',
  'warm-heart',
  'team-spirit',
  'telesales',
  'stamp-master',
  'deal-closer',
  'code-wizard',
  'strategist',
  'ledger-witch',
  'viral-queen',
  'truong-ve-si',
  'shadow-executive',
  'chot-cong',
  // 9 Enemies
  'tax-officer',
  'sprinter',
  'senior-inspector',
  'stamp-officer',
  'drone-operator',
  'shredder-golem',
  'undercover-auditor',
  'audit-robot',
  'chief-inspector',
  // 1 Pet
  'office-cat',
];

export const BUNDLED_SLUG_SET: ReadonlySet<string> = new Set(BUNDLED_SPRITE_SLUGS);

/** Maps internal Hero/Enemy/Pet IDs and hyphenated slugs to sprite folder slugs. */
export const SPRITE_ID_TO_SLUG: Readonly<Record<string, string>> = {
  // Staff (direct slugs + Chapter 1 Global Office hero IDs)
  'gate-keeper': 'gate-keeper',
  gate_keeper: 'gate-keeper',
  'iron-gate': 'iron-gate',
  iron_gate: 'iron-gate',
  'warm-heart': 'warm-heart',
  warm_heart: 'warm-heart',
  'team-spirit': 'team-spirit',
  team_spirit: 'team-spirit',
  tea_lady: 'team-spirit',
  telesales: 'telesales',
  magma_fist: 'telesales',
  'stamp-master': 'stamp-master',
  stamp_master: 'stamp-master',
  inkjet_lady: 'stamp-master',
  'deal-closer': 'deal-closer',
  deal_closer: 'deal-closer',
  silent_blade: 'deal-closer',
  'code-wizard': 'code-wizard',
  code_wizard: 'code-wizard',
  pixel_oracle: 'code-wizard',
  strategist: 'strategist',
  cold_ruler: 'strategist',
  'ledger-witch': 'ledger-witch',
  ledger_witch: 'ledger-witch',
  'viral-queen': 'viral-queen',
  viral_queen: 'viral-queen',
  color_rain: 'viral-queen',
  'truong-ve-si': 'truong-ve-si',
  truong_ve_si: 'truong-ve-si',
  chief_guard: 'truong-ve-si',
  steel_umbrella: 'truong-ve-si',
  'shadow-executive': 'shadow-executive',
  shadow_executive: 'shadow-executive',
  aegis_director: 'shadow-executive',
  'chot-cong': 'chot-cong',
  chot_cong: 'chot-cong',

  // Enemies
  'tax-officer': 'tax-officer',
  tax_officer: 'tax-officer',
  sprinter: 'sprinter',
  tax_sprinter: 'sprinter',
  'senior-inspector': 'senior-inspector',
  senior_inspector: 'senior-inspector',
  'stamp-officer': 'stamp-officer',
  stamp_officer: 'stamp-officer',
  'drone-operator': 'drone-operator',
  drone_operator: 'drone-operator',
  audit_drone: 'drone-operator',
  'shredder-golem': 'shredder-golem',
  shredder_golem: 'shredder-golem',
  demolition_auditor: 'shredder-golem',
  'undercover-auditor': 'undercover-auditor',
  undercover_auditor: 'undercover-auditor',
  'audit-robot': 'audit-robot',
  audit_robot: 'audit-robot',
  'chief-inspector': 'chief-inspector',
  chief_inspector: 'chief-inspector',

  // Pet
  'office-cat': 'office-cat',
  office_cat: 'office-cat',
};

/** Signature slash / effect palette per character & rarity. */
export const CHARACTER_SIGNATURE_COLORS: Readonly<Record<string, string>> = {
  'gate-keeper': '#FFFFFF',
  'iron-gate': '#FFFFFF',
  'warm-heart': '#EC4899',
  'team-spirit': '#22C55E',
  telesales: '#38BDF8',
  'stamp-master': '#A855F7',
  'deal-closer': '#F59E0B',
  'code-wizard': '#2DD4BF',
  strategist: '#F59E0B',
  'ledger-witch': '#34D399',
  'viral-queen': '#EC4899',
  'truong-ve-si': '#FFD23F',
  'shadow-executive': '#8B5CF6',
  aegis_director: '#8B5CF6',
  shadow_executive: '#8B5CF6',
  'chot-cong': '#F97316',
  chot_cong: '#F97316',
  'tax-officer': '#FFFFFF',
  sprinter: '#F59E0B',
  'senior-inspector': '#60A5FA',
  'stamp-officer': '#EF4444',
  'drone-operator': '#38BDF8',
  'shredder-golem': '#D97706',
  'undercover-auditor': '#A855F7',
  'audit-robot': '#FF7A00',
  'chief-inspector': '#EF4444',
  'office-cat': '#FFD23F',
  coffee_storm: '#FF7A00',
  cold_ruler: '#F59E0B',
  steel_umbrella: '#FFD23F',
  neon_scissors: '#1CCAD8',
  violet_shot: '#A855F7',
  bright_mentor: '#FFD23F',
};

export function resolveSpriteSlug(id: string): string | null {
  if (!id) return null;
  const mapped = SPRITE_ID_TO_SLUG[id] ?? id.replace(/_/g, '-');
  return BUNDLED_SLUG_SET.has(mapped) ? mapped : null;
}

export function getPortraitAssetPath(heroId: string): string | null {
  const slug = resolveSpriteSlug(heroId);
  return slug ? `/sprites/${slug}/portrait.webp` : null;
}

export function getPoseAssetPath(slug: string, pose: SpritePose): string {
  return `/sprites/${slug}/${pose}.webp`;
}

export interface PortraitCropBox {
  /** Horizontal center of face/head in 546x640 sprite coords. */
  cx: number;
  /** Top Y just above head/hat/crown in 546x640 sprite coords. */
  topY: number;
  /** Square crop size in 546x640 sprite coords. */
  boxSize: number;
}

const DEFAULT_PORTRAIT_CROP: PortraitCropBox = { cx: 273, topY: 72, boxSize: 225 };

/** Head-and-shoulders close-up framing calibrated per character on 546x640 portrait.webp. */
export const PORTRAIT_CROP_MAP: Readonly<Record<string, PortraitCropBox>> = {
  'gate-keeper': { cx: 287, topY: 70, boxSize: 225 },
  'iron-gate': { cx: 271, topY: 72, boxSize: 215 },
  'warm-heart': { cx: 295, topY: 74, boxSize: 230 },
  'team-spirit': { cx: 336, topY: 75, boxSize: 235 },
  telesales: { cx: 266, topY: 72, boxSize: 220 },
  'stamp-master': { cx: 330, topY: 112, boxSize: 220 },
  'deal-closer': { cx: 273, topY: 72, boxSize: 215 },
  'code-wizard': { cx: 274, topY: 72, boxSize: 215 },
  strategist: { cx: 273, topY: 72, boxSize: 220 },
  'ledger-witch': { cx: 262, topY: 74, boxSize: 225 },
  'viral-queen': { cx: 260, topY: 114, boxSize: 230 },
  'truong-ve-si': { cx: 273, topY: 72, boxSize: 205 },
  'shadow-executive': { cx: 286, topY: 72, boxSize: 210 },
  'chot-cong': { cx: 294, topY: 72, boxSize: 182 },
  'tax-officer': { cx: 244, topY: 72, boxSize: 225 },
  sprinter: { cx: 272, topY: 72, boxSize: 215 },
  'senior-inspector': { cx: 300, topY: 72, boxSize: 215 },
  'stamp-officer': { cx: 270, topY: 72, boxSize: 220 },
  'drone-operator': { cx: 271, topY: 72, boxSize: 215 },
  'shredder-golem': { cx: 273, topY: 120, boxSize: 255 },
  'undercover-auditor': { cx: 272, topY: 72, boxSize: 225 },
  'audit-robot': { cx: 308, topY: 74, boxSize: 265 },
  'chief-inspector': { cx: 292, topY: 74, boxSize: 230 },
  'office-cat': { cx: 258, topY: 72, boxSize: 295 },
};

export function getPortraitCrop(idOrSlug: string): PortraitCropBox {
  const slug = resolveSpriteSlug(idOrSlug) ?? idOrSlug;
  return PORTRAIT_CROP_MAP[slug] ?? DEFAULT_PORTRAIT_CROP;
}

export function getSlashColor(id: string, rarity?: Rarity): string {
  const slug = resolveSpriteSlug(id);
  if (rarity === 'rare') {
    return '#FFFFFF';
  }
  if (slug && CHARACTER_SIGNATURE_COLORS[slug]) {
    return CHARACTER_SIGNATURE_COLORS[slug];
  }
  if (CHARACTER_SIGNATURE_COLORS[id]) {
    return CHARACTER_SIGNATURE_COLORS[id];
  }
  if (rarity === 'epic') return '#F97316';
  if (rarity === 'legendary') return '#FFD23F';
  if (rarity === 'heroic') return '#A855F7';
  return '#FFFFFF';
}
