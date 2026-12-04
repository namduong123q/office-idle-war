import { Rarity } from '../types/game';
import { AVAILABLE_SPRITE_POSES } from './spriteIndex.generated';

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

/** Canonical 24 Global staff slugs (roster-24). */
export const ROSTER_24_STAFF_SLUGS: readonly string[] = [
  'gate-keeper',
  'iron-gate',
  'gate-latch',
  'warm-heart',
  'stamp-master',
  'visitor-badge',
  'ledger-witch',
  'little-safe',
  'pocket-calculator',
  'team-spirit',
  'swivel-chair',
  'first-aid-kit',
  'deal-closer',
  'telesales',
  'sale-sign',
  'code-wizard',
  'network-cable',
  'cooling-fan',
  'viral-queen',
  'billboard',
  'strategist',
  'truong-ve-si',
  'shadow-executive',
  'tea-cart',
];

/** All character folders currently present under /public/sprites/<slug>/*.webp. */
export const BUNDLED_SPRITE_SLUGS: readonly string[] = Object.keys(AVAILABLE_SPRITE_POSES).sort();

export const BUNDLED_SLUG_SET: ReadonlySet<string> = new Set(BUNDLED_SPRITE_SLUGS);

/** Maps internal Hero/Enemy/Pet IDs and hyphenated slugs to canonical sprite folder slugs. */
export const SPRITE_ID_TO_SLUG: Readonly<Record<string, string>> = {
  // Roster-24 Global Staff (canonical IDs + legacy aliases)
  'gate-keeper': 'gate-keeper',
  gate_keeper: 'gate-keeper',
  'iron-gate': 'iron-gate',
  iron_gate: 'iron-gate',
  'gate-latch': 'gate-latch',
  gate_latch: 'gate-latch',
  chot_cong: 'gate-latch',
  'warm-heart': 'warm-heart',
  warm_heart: 'warm-heart',
  'stamp-master': 'stamp-master',
  stamp_master: 'stamp-master',
  iron_stapler: 'stamp-master',
  'visitor-badge': 'visitor-badge',
  visitor_badge: 'visitor-badge',
  inkjet_lady: 'visitor-badge',
  'ledger-witch': 'ledger-witch',
  ledger_witch: 'ledger-witch',
  'little-safe': 'little-safe',
  little_safe: 'little-safe',
  timber_wall: 'little-safe',
  'pocket-calculator': 'pocket-calculator',
  pocket_calculator: 'pocket-calculator',
  'team-spirit': 'team-spirit',
  team_spirit: 'team-spirit',
  tea_lady: 'team-spirit',
  'swivel-chair': 'swivel-chair',
  swivel_chair: 'swivel-chair',
  'first-aid-kit': 'first-aid-kit',
  first_aid_kit: 'first-aid-kit',
  bright_mentor: 'first-aid-kit',
  'deal-closer': 'deal-closer',
  deal_closer: 'deal-closer',
  magma_fist: 'deal-closer',
  telesales: 'telesales',
  silent_blade: 'telesales',
  'sale-sign': 'sale-sign',
  sale_sign: 'sale-sign',
  coffee_storm: 'sale-sign',
  'code-wizard': 'code-wizard',
  code_wizard: 'code-wizard',
  pixel_oracle: 'code-wizard',
  'network-cable': 'network-cable',
  network_cable: 'network-cable',
  neon_scissors: 'network-cable',
  'cooling-fan': 'cooling-fan',
  cooling_fan: 'cooling-fan',
  'viral-queen': 'viral-queen',
  viral_queen: 'viral-queen',
  color_rain: 'viral-queen',
  billboard: 'billboard',
  violet_shot: 'billboard',
  strategist: 'strategist',
  cold_ruler: 'strategist',
  'truong-ve-si': 'truong-ve-si',
  truong_ve_si: 'truong-ve-si',
  chief_guard: 'truong-ve-si',
  steel_umbrella: 'truong-ve-si',
  'shadow-executive': 'shadow-executive',
  shadow_executive: 'shadow-executive',
  aegis_director: 'shadow-executive',
  'tea-cart': 'tea-cart',
  tea_cart: 'tea-cart',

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
  biscuit: 'office-cat',
};

/** Signature slash / effect palette per character & rarity. */
export const CHARACTER_SIGNATURE_COLORS: Readonly<Record<string, string>> = {
  'gate-keeper': '#FFFFFF',
  'iron-gate': '#FFFFFF',
  'gate-latch': '#F97316',
  gate_latch: '#F97316',
  'warm-heart': '#EC4899',
  'stamp-master': '#A855F7',
  iron_stapler: '#A855F7',
  'visitor-badge': '#38BDF8',
  visitor_badge: '#38BDF8',
  'ledger-witch': '#34D399',
  'little-safe': '#94A3B8',
  little_safe: '#94A3B8',
  'pocket-calculator': '#FACC15',
  pocket_calculator: '#FACC15',
  'team-spirit': '#22C55E',
  'swivel-chair': '#A8A29E',
  swivel_chair: '#A8A29E',
  'first-aid-kit': '#EF4444',
  first_aid_kit: '#EF4444',
  'deal-closer': '#F59E0B',
  magma_fist: '#F59E0B',
  telesales: '#38BDF8',
  silent_blade: '#38BDF8',
  'sale-sign': '#FB923C',
  sale_sign: '#FB923C',
  'code-wizard': '#2DD4BF',
  'network-cable': '#1CCAD8',
  network_cable: '#1CCAD8',
  'cooling-fan': '#7DD3FC',
  cooling_fan: '#7DD3FC',
  'viral-queen': '#EC4899',
  billboard: '#F59E0B',
  strategist: '#F59E0B',
  'truong-ve-si': '#FFD23F',
  'shadow-executive': '#8B5CF6',
  aegis_director: '#8B5CF6',
  shadow_executive: '#8B5CF6',
  'tea-cart': '#34D399',
  tea_cart: '#34D399',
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
  coffee_storm: '#FB923C',
  cold_ruler: '#F59E0B',
  steel_umbrella: '#FFD23F',
  neon_scissors: '#1CCAD8',
  violet_shot: '#A855F7',
  bright_mentor: '#FFD23F',
};

const POSE_FALLBACK_ORDER: Readonly<Record<string, readonly string[]>> = {
  avatar: ['portrait'],
  portrait: ['avatar'],
  'full-body': ['office-facing-left', 'arena-turned-180'],
  'office-facing-left': ['full-body'],
  'arena-turned-180': ['full-body'],
  'attack-start': ['attack-end', 'office-facing-left', 'full-body'],
  'attack-end': ['attack-start', 'office-facing-left', 'full-body'],
  'skill-start': ['skill-end', 'office-facing-left', 'full-body'],
  'skill-end': ['skill-start', 'office-facing-left', 'full-body'],
  stunned: ['office-facing-left', 'full-body'],
  'death-1': ['death-2', 'stunned', 'office-facing-left', 'full-body'],
  'death-2': ['death-1', 'stunned', 'office-facing-left', 'full-body'],
};

export function canonicalSpriteSlug(id: string): string | null {
  if (!id) return null;
  return SPRITE_ID_TO_SLUG[id] ?? id.replace(/_/g, '-');
}

export function hasSpritePose(slug: string, pose: string): boolean {
  const poses = AVAILABLE_SPRITE_POSES[slug];
  return Boolean(poses && poses.includes(pose));
}

export function resolveSpritePose(slug: string, pose: string): string | null {
  const poses = AVAILABLE_SPRITE_POSES[slug];
  if (!poses || poses.length === 0) return null;
  if (poses.includes(pose)) return pose;
  const fallbacks = POSE_FALLBACK_ORDER[pose];
  if (fallbacks) {
    for (const candidate of fallbacks) {
      if (poses.includes(candidate)) return candidate;
    }
  }
  return null;
}

export function resolveSpriteSlug(id: string): string | null {
  const mapped = canonicalSpriteSlug(id);
  if (!mapped) return null;
  return BUNDLED_SLUG_SET.has(mapped) ? mapped : null;
}

export function getPortraitAssetPath(heroId: string): string | null {
  const slug = resolveSpriteSlug(heroId);
  if (!slug) return null;
  const pose = resolveSpritePose(slug, 'portrait');
  return pose ? `/sprites/${slug}/${pose}.webp` : null;
}

export function getPoseAssetPath(slug: string, pose: SpritePose | 'avatar'): string {
  return `/sprites/${slug}/${pose}.webp`;
}

export interface PortraitCropBox {
  /** Horizontal center of face/head in 546x640 reference coords. */
  cx: number;
  /** Top Y just above head/hat/crown in 546x640 reference coords. */
  topY: number;
  /** Square crop size in 546x640 reference coords. */
  boxSize: number;
}

const DEFAULT_PORTRAIT_CROP: PortraitCropBox = { cx: 273, topY: 72, boxSize: 225 };

/** Head-and-shoulders close-up framing calibrated per character. */
export const PORTRAIT_CROP_MAP: Readonly<Record<string, PortraitCropBox>> = {
  'gate-keeper': { cx: 287, topY: 70, boxSize: 225 },
  'iron-gate': { cx: 271, topY: 72, boxSize: 215 },
  'gate-latch': { cx: 294, topY: 72, boxSize: 182 },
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
  const slug = canonicalSpriteSlug(idOrSlug) ?? idOrSlug;
  return PORTRAIT_CROP_MAP[slug] ?? DEFAULT_PORTRAIT_CROP;
}

export function getSlashColor(id: string, rarity?: Rarity): string {
  const slug = canonicalSpriteSlug(id);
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
