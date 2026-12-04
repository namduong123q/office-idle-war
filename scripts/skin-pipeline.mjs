// Skin pipeline for the 3D Arena characters (Phần 1B 3D).
//
// Reads the hero roster (src/data/heroes.ts + heroesExtra.ts
// appearance/role/rarity) and the UAL mannequin clip list
// (public/models/UAL1.glb), then emits src/canvas/arena3d/skins.json:
// one skin config per character — dominant-bone palette, face kind,
// bone-attached props, proportions and the role attack clip.
// character3d.ts consumes skins.json at runtime; adding a character
// = one OVERRIDES row here + re-run `node scripts/skin-pipeline.mjs`.
//
// Đợt 2 (Chu 4/12 hard rule): every roster hero gets a skin — the
// tax-officer fallback (__enemy_sample) is for enemy units only.
// Heroes with canonical 2D art (gemini-pack) carry hand-measured
// OVERRIDES; the rest get a generator skin built from their roster
// identity (name/role/skill/appearance) until canonical art exists.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// --- roster from heroes.ts + heroesExtra.ts ---------------------------
const heroesSrc =
  readFileSync(join(ROOT, 'src/data/heroes.ts'), 'utf8') +
  '\n' +
  readFileSync(join(ROOT, 'src/data/heroesExtra.ts'), 'utf8');
// Split the roster into per-hero chunks (equipment ids share the
// file; a chunk is a hero only if it carries role + appearance).
const idHits = [...heroesSrc.matchAll(/id: '([a-z_0-9]+)'/g)];
const heroes = [];
for (let i = 0; i < idHits.length; i++) {
  const id = idHits[i][1];
  if (id.startsWith('eq_')) continue;
  const from = idHits[i].index;
  const to = i + 1 < idHits.length ? idHits[i + 1].index : heroesSrc.length;
  const chunk = heroesSrc.slice(from, Math.min(to, from + 2400));
  const role = (chunk.match(/role: '([a-z]+)'/) || [])[1];
  const appM = chunk.match(/appearance: \{([^}]*)\}/);
  if (!role || !appM) continue;
  const app = appM[1];
  const pick = (k) => (app.match(new RegExp(`${k}: '([^']*)'`)) || [])[1];
  heroes.push({
    id,
    role,
    rarity: (chunk.match(/rarity: '([a-z]+)'/) || [])[1] || 'rare',
    country: (chunk.match(/country: '([a-z]+)'/) || [])[1] || 'global',
    hair: pick('hair') || '#2b2b2b',
    shirt: pick('shirt') || '#4a4a6a',
    skinTone: pick('skin'),
    pants: pick('pants'),
    hairStyle: pick('hairStyle') || 'short',
    glasses: /glasses: true/.test(app),
    headphones: /headphones: true/.test(app),
    hat: pick('hat'),
    deskItem: pick('deskItem'),
  });
}
if (heroes.length < 96) throw new Error(`roster parse failed: ${heroes.length} heroes`);

// --- clip validation against the GLB ---------------------------------
const glb = readFileSync(join(ROOT, 'public/models/UAL1.glb'));
const jsonLen = glb.readUInt32LE(12);
const gltf = JSON.parse(glb.subarray(20, 20 + jsonLen).toString('utf8'));
const clips = new Set((gltf.animations || []).map((a) => a.name));
const ROLE_CLIP = {
  tank: 'Sword_Attack',
  brawler: 'Punch_Jab',
  assassin: 'Sword_Attack',
  marksman: 'Pistol_Shoot',
  mage: 'Spell_Simple_Shoot',
  support: 'Spell_Simple_Shoot',
};
const REQUIRED = ['Idle_Loop', 'Walk_Loop', 'Hit_Chest', 'Hit_Head', 'Death01', 'Dance_Loop', ...Object.values(ROLE_CLIP)];
for (const c of REQUIRED) if (!clips.has(c)) throw new Error(`UAL1.glb missing clip ${c}`);

// --- palette helpers ---------------------------------------------------
function shade(hex, f) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
function mix(hexA, hexB, t) {
  const a = parseInt(hexA.replace('#', ''), 16);
  const b = parseInt(hexB.replace('#', ''), 16);
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return `#${((r << 16) | (g << 8) | bl).toString(16).padStart(6, '0')}`;
}
function hashId(id) {
  let h = 7;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return h;
}

const SKIN_TONE = {
  global: '#f0c9a0', vietnam: '#f2c79b', usa: '#eec39a', japan: '#f6d9b8',
  china: '#f2cfa5', korea: '#f7dcbc', brazil: '#d9a06b', russia: '#f8e3c8',
  india: '#c98a5a', south_africa: '#a06a42',
};
const DESK_PROP = {
  shield: 'shield', gauntlet: 'gauntlet', blade: 'blade', tea: 'cup',
  inkwell: 'pen', cactus: 'plant', phone: 'phone', stamp: 'stamp',
  abacus: 'abacus', crown: 'crown', printer: 'paperStack',
};
const ROLE_PROP = {
  tank: 'shield', brawler: 'gauntlet', assassin: 'blade',
  marksman: 'phone', mage: 'pen', support: 'cup',
};
// Role silhouettes (Dungeon satirical proportions, đợt-1 ranges):
// [headScale, headAspect, armScale, torsoScale, legScale, legWidth]
// headAspect = target rendered head width:height. Bone scale
// compounds down the spine chain (pelvis+3 spines), so headWidth
// is solved as aspect / (torsoScale^4 * 0.78) — the same effective
// math the đợt-1 hand-tuned values satisfy.
const ROLE_SHAPE = {
  tank: [2.05, 0.95, 1.25, 1.18, 0.84, 1.05],
  brawler: [2.2, 0.9, 1.18, 1.12, 0.94, 1.0],
  assassin: [2.0, 0.72, 0.95, 0.88, 1.08, 0.85],
  marksman: [2.1, 0.8, 1.0, 0.95, 1.05, 0.9],
  mage: [2.3, 0.85, 0.95, 0.95, 1.0, 0.9],
  support: [2.28, 0.88, 0.95, 1.02, 1.0, 0.92],
};
// Per-hero silhouette tweaks where the roster identity demands it.
const SHAPE_TWEAK = {
  sumo_manager: { torsoScale: 1.3, legScale: 0.78, armScale: 1.3, headScale: 1.95 },
  panda_bouncer: { torsoScale: 1.28, legScale: 0.82, headScale: 2.1 },
  kimchi_tank: { torsoScale: 1.26 },
  goalie_wall: { torsoScale: 1.26, armScale: 1.25 },
  baobab_guardian: { torsoScale: 1.28, legScale: 0.85 },
  snowdrift_wall: { torsoScale: 1.28, legScale: 0.85 },
  monsoon_wall: { torsoScale: 1.26 },
  tabletop_guard: { torsoScale: 1.25 },
  ghost_runner: { torsoScale: 0.82, legScale: 1.12 },
  metro_phantom: { torsoScale: 0.84, legScale: 1.1 },
  night_hawk: { torsoScale: 0.85, legScale: 1.1 },
  venture_titan: { torsoScale: 1.22 },
  shogun_desk: { torsoScale: 1.15 },
  monkey_exec: { armScale: 1.2, legScale: 0.95 },
};

function skinFor(h) {
  const hash = hashId(h.id);
  const female = !['sumo_manager', 'matcha_monk'].includes(h.id) && ['ponytail', 'bun', 'bob'].includes(h.hairStyle);
  const rich = h.rarity === 'legendary' || h.rarity === 'heroic';
  const props = [];
  // Hair / headwear from appearance.
  if (h.hairStyle === 'hood') props.push('hoodPlain');
  else if (h.hairStyle === 'ponytail') props.push('ponytail');
  else if (h.hairStyle === 'bun') props.push('bunHair');
  else if (h.hairStyle === 'bob') props.push('bobHair');
  else if (h.hairStyle === 'spiky') props.push('spikyHair');
  else if (h.hairStyle === 'curly') props.push('curlyHair');
  else props.push('hair');
  if (h.hairStyle !== 'hood') props.push('ears');
  if (h.hat === 'cap') { props.splice(props.indexOf('hair'), props.includes('hair') ? 1 : 0); props.push('cap'); }
  else if (h.hat === 'crown') props.push('crown');
  else if (h.hat === 'visor') props.push('visor');
  else if (h.hat === 'headband') props.push('headband');
  else if (h.hat === 'beret') props.push('beret');
  if (h.headphones) props.push('headphonesHead');
  if (h.rarity === 'heroic' && !h.hat) props.push('crown');
  // Outfit details.
  if (female) {
    props.push(rich ? 'skirtPencil' : 'skirtPleat');
    if (rich) props.push('earrings');
    if (h.role === 'support' || h.role === 'mage') props.push('socks');
  }
  if (h.role === 'tank' || h.role === 'brawler') props.push('pouches');
  if (rich) props.push('goldButton');
  if (h.role === 'mage' && rich) props.push('lapels');
  // Hand prop: desk item first, role fallback; rarity upgrades.
  let hand = DESK_PROP[h.deskItem] || ROLE_PROP[h.role] || 'pen';
  if (h.role === 'assassin' && rich && hand === 'blade') hand = 'dagger';
  if (h.role === 'mage' && rich && hand === 'pen') hand = 'bookC';
  if (h.role === 'support' && h.rarity === 'epic' && hand === 'cup') hand = 'bell';
  if (h.role === 'marksman' && rich && hand === 'phone') hand = 'badgeStack';
  props.push(hand);
  // Face by identity.
  let face;
  if (h.glasses) face = 'smart';
  else if (female) face = 'smile';
  else if (h.role === 'assassin') face = 'sly';
  else if (h.role === 'tank' || h.role === 'brawler') face = hash % 2 ? 'grin' : 'plain';
  else face = hash % 2 ? 'plain' : 'grin';
  const skinTone = h.skinTone || SKIN_TONE[h.country] || SKIN_TONE.global;
  const [hs, aspect, arm, torso, leg, legW] = ROLE_SHAPE[h.role] || ROLE_SHAPE.support;
  const hw = Math.min(1.6, Math.max(0.35, aspect / (Math.pow(torso, 4) * 0.78)));
  const jitter = ((hash % 5) - 2) * 0.03;
  const skin = {
    palette: {
      skin: skinTone,
      torso: h.shirt,
      sleeves: shade(h.shirt, 0.92),
      legs: female ? skinTone : h.pants || mix(shade(h.shirt, 0.4), '#2a2a33', 0.45),
      shoes: hash % 3 ? '#23232a' : '#4a3423',
      hair: h.hair,
      cap: shade(h.shirt, 0.75),
      skirt: mix(h.shirt, '#ffffff', 0.18),
      inner: mix(h.shirt, '#fff8e6', 0.45),
      trim: '#e8b03e',
      accent: rich ? '#e8b03e' : shade(h.shirt, 1.35),
    },
    face,
    props,
    attackClip: ROLE_CLIP[h.role] || 'Punch_Jab',
    headScale: +(hs + jitter).toFixed(2),
    headWidth: +hw.toFixed(2),
    armScale: arm,
    torsoScale: torso,
    legScale: leg,
    legWidth: legW,
  };
  if ((h.role === 'brawler' || h.role === 'tank') && hash % 2) skin.shortSleeves = true;
  const tweak = SHAPE_TWEAK[h.id];
  if (tweak) Object.assign(skin, tweak);
  return skin;
}

const skins = {};
for (const h of heroes) skins[h.id] = skinFor(h);
// Canonical overrides (Chu 4/12 hard rule): each entry is hand-matched
// against the character's canonical 2D art — palette sampled from the
// art, props/face/proportions per the art, head scale solved from the
// art's head:total ratio (UAL head 0.24 of 1.8 → s = f·1.56/(0.24(1−f))).
// Non-overridden heroes keep the generated base until their own
// canonical pass + side-by-side gate (specs/arena-3d.md).
const OVERRIDES = {
  // gemini-pack/gate-keeper/{portrait,full-body}.png — elderly guard:
  // navy peaked cap + gold plate, slate uniform, 2 chest pockets,
  // name card, epaulettes, belt pouches, baton R, coffee cup L,
  // white side hair, big ears, stubble. Head 0.259 of total → 2.25.
  gate_keeper: {
    palette: { skin: '#f5dfb9', torso: '#46608a', sleeves: '#46608a', legs: '#4f637c', shoes: '#2f2f38', hair: '#e8e2d4', cap: '#34455c' },
    face: 'guard',
    props: ['cap', 'ears', 'sideHair', 'baton', 'cupL', 'nameCard', 'pockets', 'epaulettes', 'pouches'],
    attackClip: 'Sword_Attack',
    headScale: 2.25,
    armScale: 1.0,
  },
  // gemini-pack/tax-officer/{portrait,full-body}.png — tax officer:
  // purple peaked cap + gold shield, grey-green suit, white shirt,
  // red tie, TAX OFF 008 badge, brown clipboard L, pen R, heavy
  // black glasses, messy grey side hair, big ears. Head 0.253 → 2.2.
  __enemy_sample: {
    palette: { skin: '#fbf79d', torso: '#75837c', sleeves: '#75837c', legs: '#697571', shoes: '#26262b', hair: '#4a4a4a', cap: '#7563a0' },
    face: 'inspector',
    props: ['cap', 'ears', 'sideHair', 'shirtV', 'lapels', 'tie', 'idBadge', 'clipboard', 'pen'],
    attackClip: 'Punch_Jab',
    headScale: 2.2,
    armScale: 1.0,
  },
  // ---- Đợt 1 (Chu 4/12): six canonical skins measured from
  // gemini-pack/<slug>/full-body.png. Head scale solved from the
  // art's head:total ratio on the UAL rig (head 0.309 of 1.829,
  // head bone origin ~1.55): s = f*1.549/(0.309-0.28f); headWidth
  // from the art's head-width:total ratio; torso/leg scales from
  // the art's stockiness. Palette sampled from the art (dominant
  // flat fills, corrected off ink/shadow pixels by eye).
  // iron-gate (Cổng Thép): riveted teal helmet + side flaps, scowl,
  // teal short-sleeve shirt, bare thick forearms, giant grey door
  // shield (4-pane window, gold knob), hip pouches, dark boots.
  iron_gate: {
    palette: { skin: '#f6d9a1', torso: '#54857c', sleeves: '#54857c', legs: '#23423e', shoes: '#1d2b2a', hair: '#6f9a94', cap: '#6f9a94' },
    face: 'angry',
    props: ['helmet', 'ears', 'doorShield', 'pouches', 'sleevePatch', 'boots'],
    attackClip: 'Sword_Attack',
    headScale: 2.46,
    headWidth: 1.75,
    armScale: 1.25,
    torsoScale: 1.3,
    legScale: 0.78,
    shortSleeves: true,
  },
  // warm-heart (Ấm Lòng): blonde bun + maroon band, closed-eye
  // smile, pink nose/cheeks, maroon cardigan over beige top, ID
  // badge, maroon knee skirt, gold hand bell.
  warm_heart: {
    palette: { skin: '#f9e7c9', torso: '#9c4453', sleeves: '#9c4453', legs: '#f9e7c9', shoes: '#2b2b2e', hair: '#f1d784', cap: '#7c2d3e', inner: '#c9b18a', skirt: '#9c4453' },
    face: 'grandma',
    props: ['bunHair', 'ears', 'cardiganInner', 'idBadgePlain', 'skirtKnee', 'bell'],
    attackClip: 'Spell_Simple_Shoot',
    headScale: 2.3,
    headWidth: 1.6,
    armScale: 1.05,
    torsoScale: 1.18,
    legScale: 0.85,
  },
  // team-spirit (Lửa Đội, hero tea_lady): brown top bun, freckles,
  // gold hoops, coral blazer + top, HR badge, cream pleated skirt,
  // white socks, green pom-pom.
  tea_lady: {
    palette: { skin: '#fadfb6', torso: '#f2736b', sleeves: '#f2736b', legs: '#fadfb6', shoes: '#7a4a3a', hair: '#7a4a2e', cap: '#a05a8a', inner: '#ef6a5e', skirt: '#f9e4be' },
    face: 'cheer',
    props: ['bunHair', 'ears', 'earrings', 'lapels', 'blazerTop', 'hrBadge', 'pockets', 'skirtPleat', 'socks', 'pompom'],
    attackClip: 'Spell_Simple_Shoot',
    headScale: 1.95,
    headWidth: 1.6,
    armScale: 0.95,
    torsoScale: 1.0,
    legScale: 1.0,
    legWidth: 0.9,
  },
  // stamp-master (Thần Dấu, hero iron_stapler): huge round glasses,
  // messy tuft, yellow short-sleeve shirt, ink-splattered green
  // apron with pocket pens, giant APPROVED stamp dripping purple ink.
  iron_stapler: {
    palette: { skin: '#f9dfb9', torso: '#eec44f', sleeves: '#eec44f', legs: '#86664f', shoes: '#4f3c2d', hair: '#2e2438' },
    face: 'nerd',
    props: ['messyHair', 'ears', 'apron', 'stampApproved'],
    attackClip: 'Sword_Attack',
    headScale: 2.35,
    headWidth: 1.65,
    armScale: 1.1,
    torsoScale: 1.22,
    legScale: 0.85,
    shortSleeves: true,
  },
  // deal-closer (Thánh Chốt Đơn, hero magma_fist): slicked hair,
  // sly smirk, navy suit, gold tie + button, gold gloves, black
  // briefcase with gold clasp.
  magma_fist: {
    palette: { skin: '#f3e2c2', torso: '#2b3a5f', sleeves: '#2b3a5f', legs: '#2b3a5f', shoes: '#17181c', hair: '#2a1e1a', gloves: '#d9a83e' },
    face: 'sly',
    props: ['slickHair', 'ears', 'lapels', 'shirtV', 'goldTie', 'goldButton', 'briefcase'],
    attackClip: 'Sword_Attack',
    headScale: 1.85,
    headWidth: 1.15,
    armScale: 1.0,
    torsoScale: 0.95,
    legScale: 1.05,
    legWidth: 0.85,
  },
  // ledger-witch (Bà Chúa Sổ Sách): long pointed nose, half-moon
  // glasses, dark ponytail with pencils stuck in, pointed ears +
  // pearls, green coat-dress with gold trim/buttons/belt, black
  // ledger book with gold corners, gold coin.
  ledger_witch: {
    palette: { skin: '#f8dfb3', torso: '#1f7a55', sleeves: '#1f7a55', legs: '#f8dfb3', shoes: '#17181c', hair: '#241f2e', trim: '#d9a83e', skirt: '#1f7a55' },
    face: 'witch',
    props: ['ponytail', 'pencilHair', 'noseCone', 'pearlEar', 'witchTrim', 'coatSkirt', 'ledgerBook', 'coin', 'boots'],
    attackClip: 'Spell_Simple_Shoot',
    headScale: 2.15,
    headWidth: 1.1,
    armScale: 0.95,
    torsoScale: 0.92,
    legScale: 1.05,
    legWidth: 0.85,
  },

  // ---- Đợt 2 (Chu 4/12): canonical skins measured from
  // gemini-pack/<slug>/full-body.png (head ratio + palette sampled
  // by scripts in phone-test; head scale via đợt-1 formula
  // s = f*1.549/(0.309-0.28f)).
  // strategist (Quân Sư, hero cold_ruler): slicked brown hair, rect
  // glasses, calm thin smile, olive blazer + cream shirt, black/
  // cream checker scarf, brown trousers, golden chess knight.
  cold_ruler: {
    palette: { skin: '#f6ddba', torso: '#8a7d55', sleeves: '#8a7d55', legs: '#7a5f47', shoes: '#4a3423', hair: '#5c4838', inner: '#f3e6c8' },
    face: 'calm',
    props: ['sweptHair', 'ears', 'lapels', 'shirtV', 'pockets', 'checkerScarf', 'chessKnight'],
    attackClip: 'Spell_Simple_Shoot',
    headScale: 2.29, headWidth: 1.2, armScale: 1.0, torsoScale: 0.95, legScale: 1.05, legWidth: 0.9,
  },
  // viral-queen (Nữ Hoàng Viral, hero color_rain): wavy brown hair,
  // gold crown with pink gem + notification bells, hoop earrings,
  // magenta blazer + pencil skirt, VIRAL badge, bolt pin/necklace,
  // phone, pink heels.
  color_rain: {
    palette: { skin: '#f7d7ae', torso: '#c14b84', sleeves: '#c14b84', legs: '#f7d7ae', shoes: '#b03a72', hair: '#8a5a3b', inner: '#8e2f63', skirt: '#c14b84' },
    face: 'glam',
    props: ['wavyHair', 'crownBells', 'earrings', 'lapels', 'blazerV', 'viralBadge', 'boltPin', 'goldButton', 'pockets', 'skirtPencil', 'heels', 'phoneBig'],
    attackClip: 'Spell_Simple_Shoot',
    headScale: 2.11, headWidth: 1.45, armScale: 0.95, torsoScale: 0.92, legScale: 1.06, legWidth: 0.85,
  },
  // telesales (Nhân Viên Gọi Điện, hero silent_blade): messy hair,
  // toothy grin + stubble, call headset, teal shirt rolled sleeves,
  // lanyard ID, khaki cargo pants, desk handset with coiled cord.
  silent_blade: {
    palette: { skin: '#f9cdaf', torso: '#2f8f96', sleeves: '#2f8f96', legs: '#c8aa84', shoes: '#3a2e26', hair: '#3a2c24' },
    face: 'grin',
    props: ['messyHair', 'headset', 'lanyardBadge', 'handset', 'cargoPocket'],
    attackClip: 'Punch_Jab',
    headScale: 2.45, headWidth: 1.0, armScale: 1.05, torsoScale: 1.05, legScale: 0.95,
    shortSleeves: true,
  },
  // truong-ve-si (Trưởng Vệ Sĩ, hero steel_umbrella): huge bald
  // bodyguard, shades on forehead, earpiece, navy suit + blue
  // shirt + purple tie, gold buttons, stanchion pole + red rope.
  steel_umbrella: {
    palette: { skin: '#e3b98c', torso: '#33406e', sleeves: '#33406e', legs: '#23252f', shoes: '#14141a', hair: '#2a2019', inner: '#46589e', accent: '#7a4fd0' },
    face: 'stern',
    props: ['ears', 'shadesUp', 'earpiece', 'lapels', 'blazerTop', 'tieC', 'goldButtons2', 'pockets', 'stanchion'],
    attackClip: 'Sword_Attack',
    headScale: 1.85, headWidth: 0.55, armScale: 1.22, torsoScale: 1.22, legScale: 0.9, legWidth: 1.1,
  },
  // shadow-executive (Tay Phải Bóng Tối, hero aegis_director):
  // slicked black hair, dark shades, half-shadow smirk, purple
  // scarf, long black overcoat over grey vest, dagger.
  aegis_director: {
    palette: { skin: '#f7e2c1', torso: '#232028', sleeves: '#232028', legs: '#1a181b', shoes: '#0f0f12', hair: '#171318', inner: '#4a4550', accent: '#8e44ad', gloves: '#232028' },
    face: 'shadow',
    props: ['sweptHair', 'ears', 'lapels', 'vestPanel', 'scarfWrap', 'longCoat', 'dagger'],
    attackClip: 'Sword_Attack',
    headScale: 2.0, headWidth: 1.18, armScale: 0.95, torsoScale: 0.92, legScale: 1.1, legWidth: 0.85,
  },
  // code-wizard (Phù Thủy Code, hero pixel_oracle): curly hair +
  // stubble, huge round glasses, teal code-glyph hood + long coat,
  // headphones at neck, glowing laptop.
  pixel_oracle: {
    palette: { skin: '#f3e2c8', torso: '#1f8a8f', sleeves: '#1f8a8f', legs: '#202625', shoes: '#17181c', hair: '#2c2625', inner: '#5e9a94', accent: '#4fe3e0' },
    face: 'coder',
    props: ['fringeCurls', 'ears', 'hoodCode', 'codeCoat', 'headphonesNeck', 'laptop'],
    attackClip: 'Spell_Simple_Shoot',
    headScale: 2.17, headWidth: 1.1, armScale: 1.0, torsoScale: 1.05, legScale: 0.95,
  },
  // ---- Đợt 2 staff themes: Global heroes without canonical 2D
  // art — identity from roster name/role/skill/appearance.
  chot_cong: {
    // Canonical: public/sprites/chot-cong/full-body.webp (upstream b26c379).
    palette: { skin: '#f2c9a4', torso: '#5f748d', sleeves: '#5f748d', legs: '#2e3d5c', shoes: '#14161c', hair: '#3b281e', cap: '#54687f' },
    face: 'sly',
    props: ['cap', 'ears', 'epaulettes', 'pockets', 'chestBadge', 'pouches', 'barrierBaton'],
    attackClip: 'Sword_Attack',
    headScale: 2.1, headWidth: 1.05, armScale: 1.05, torsoScale: 1.0, legScale: 1.0, legWidth: 0.95,
    shortSleeves: true,
  },
  gate_latch: {
    palette: { skin: '#f0c9a0', torso: '#0f766e', sleeves: '#0f766e', legs: '#334155', shoes: '#23232a', hair: '#334155', cap: '#0b5a53' },
    face: 'grin',
    props: ['cap', 'ears', 'epaulettes', 'gauntlet', 'keys', 'pouches'],
    attackClip: 'Punch_Jab',
    headScale: 2.2, headWidth: 0.56, armScale: 1.2, torsoScale: 1.2, legScale: 0.9,
    shortSleeves: true,
  },
  visitor_badge: {
    palette: { skin: '#f6d9b8', torso: '#38bdf8', sleeves: '#38bdf8', legs: '#f6d9b8', shoes: '#f8fafc', hair: '#92400e', skirt: '#2563eb' },
    face: 'smile',
    props: ['ponytail', 'ears', 'lanyardBadge', 'badgeStack', 'skirtPleat', 'socks'],
    attackClip: 'Pistol_Shoot',
    headScale: 2.3, headWidth: 1.3, armScale: 0.95, torsoScale: 0.95, legScale: 1.0, legWidth: 0.9,
  },
  little_safe: {
    palette: { skin: '#eec39a', torso: '#334155', sleeves: '#334155', legs: '#1e293b', shoes: '#17181c', hair: '#475569' },
    face: 'grin',
    props: ['hair', 'ears', 'safeDoor', 'pouches', 'goldButton'],
    attackClip: 'Sword_Attack',
    headScale: 2.15, headWidth: 0.66, armScale: 1.2, torsoScale: 1.18, legScale: 0.8,
  },
  pocket_calculator: {
    palette: { skin: '#f6d9b8', torso: '#facc15', sleeves: '#facc15', legs: '#f6d9b8', shoes: '#7a4a2e', hair: '#0f766e', skirt: '#b45309' },
    face: 'smart',
    props: ['bobHair', 'ears', 'calculator', 'pen', 'skirtPencil'],
    attackClip: 'Spell_Simple_Shoot',
    headScale: 2.3, headWidth: 1.13, armScale: 0.95, torsoScale: 1.0, legScale: 1.0, legWidth: 0.9,
  },
  swivel_chair: {
    palette: { skin: '#eec39a', torso: '#78716c', sleeves: '#78716c', legs: '#44403c', shoes: '#23232a', hair: '#78350f' },
    face: 'grin',
    props: ['hair', 'ears', 'chairBack', 'shield', 'pouches'],
    attackClip: 'Sword_Attack',
    headScale: 2.2, headWidth: 0.7, armScale: 1.15, torsoScale: 1.15, legScale: 0.88,
  },
  first_aid_kit: {
    palette: { skin: '#f9e2c4', torso: '#f8fafc', sleeves: '#f8fafc', legs: '#f9e2c4', shoes: '#d94f43', hair: '#991b1b', skirt: '#f1f5f9' },
    face: 'smile',
    props: ['bobHair', 'ears', 'crossBadge', 'medkit', 'skirtPleat', 'socks'],
    attackClip: 'Spell_Simple_Shoot',
    headScale: 2.3, headWidth: 1.13, armScale: 0.95, torsoScale: 1.0, legScale: 1.0, legWidth: 0.9,
  },
  sale_sign: {
    palette: { skin: '#f0c9a0', torso: '#fde68a', sleeves: '#fde68a', legs: '#b91c1c', shoes: '#7a2e1e', hair: '#b91c1c' },
    face: 'grin',
    props: ['spikyHair', 'ears', 'saleSign', 'pouches'],
    attackClip: 'Sword_Attack',
    headScale: 2.2, headWidth: 0.7, armScale: 1.15, torsoScale: 1.14, legScale: 0.9,
    shortSleeves: true,
  },
  network_cable: {
    palette: { skin: '#eec39a', torso: '#2563eb', sleeves: '#2563eb', legs: '#1e3a5f', shoes: '#23232a', hair: '#eab308' },
    face: 'grin',
    props: ['curlyHair', 'ears', 'cableCoil', 'gauntlet'],
    attackClip: 'Punch_Jab',
    headScale: 2.25, headWidth: 0.95, armScale: 1.1, torsoScale: 1.05, legScale: 0.95,
    shortSleeves: true,
  },
  cooling_fan: {
    palette: { skin: '#f9e2c4', torso: '#e0f2fe', sleeves: '#e0f2fe', legs: '#f9e2c4', shoes: '#38bdf8', hair: '#0ea5e9', skirt: '#bae6fd' },
    face: 'smile',
    props: ['bobHair', 'ears', 'deskFan', 'skirtPleat', 'socks'],
    attackClip: 'Spell_Simple_Shoot',
    headScale: 2.3, headWidth: 1.13, armScale: 0.95, torsoScale: 1.0, legScale: 1.0, legWidth: 0.9,
  },
  billboard: {
    palette: { skin: '#f0c9a0', torso: '#fde68a', sleeves: '#fde68a', legs: '#92400e', shoes: '#4a2c14', hair: '#f97316' },
    face: 'grin',
    props: ['spikyHair', 'ears', 'billboardPanel', 'shield', 'pouches'],
    attackClip: 'Sword_Attack',
    headScale: 2.1, headWidth: 0.58, armScale: 1.25, torsoScale: 1.22, legScale: 0.85,
  },
  tea_cart: {
    palette: { skin: '#f6d9b8', torso: '#a7f3d0', sleeves: '#a7f3d0', legs: '#f6d9b8', shoes: '#7a4a2e', hair: '#92400e', skirt: '#6ee7b7', accent: '#d94f43' },
    face: 'smile',
    props: ['bunHair', 'ears', 'apronPlain', 'teaTray', 'skirtPleat'],
    attackClip: 'Spell_Simple_Shoot',
    headScale: 2.3, headWidth: 0.92, armScale: 0.95, torsoScale: 1.05, legScale: 1.0, legWidth: 0.9,
  },
};
for (const [id, o] of Object.entries(OVERRIDES)) skins[id] = o;

// Coverage gate (đợt 2): every roster hero must own a skin so no
// Arena unit ever falls back to the tax-officer sample.
const missing = heroes.filter((h) => !skins[h.id]).map((h) => h.id);
if (missing.length) throw new Error(`heroes without skins: ${missing.join(', ')}`);

const out = {
  generatedBy: 'scripts/skin-pipeline.mjs',
  model: '/models/UAL1-low.glb',
  clips: { idle: 'Idle_Loop', walk: 'Walk_Loop', hit: 'Hit_Chest', stun: 'Hit_Head', death: 'Death01', win: 'Dance_Loop' },
  skins,
};
writeFileSync(join(ROOT, 'src/canvas/arena3d/skins.json'), JSON.stringify(out, null, 2));
console.log(`skins.json: ${Object.keys(skins).length} skins (${heroes.length} heroes + enemy sample), clips ok, coverage 100%`);
