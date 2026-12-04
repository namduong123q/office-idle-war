// Skin pipeline for the 3D Arena characters (Phần 1B 3D).
//
// Reads the hero roster (src/data/heroes.ts appearance + role) and
// the UAL mannequin clip list (public/models/UAL1.glb), then emits
// src/canvas/arena3d/skins.json: one skin config per character —
// dominant-bone palette, face kind, bone-attached props, Dungeon
// proportions (head ×1.4, arms ×1.15) and the role attack clip.
// character3d.ts consumes skins.json at runtime; adding a character
// = one table row here + re-run `node scripts/skin-pipeline.mjs`.
//
// Sample pair (Chu's 4/12 split): gate_keeper wears the full
// prototype guard kit (cap, flashlight, keys, chest badge); the
// enemy sample wears the inspector kit (tie, clipboard). Every other
// hero gets palette + hair + desk-item prop from appearance data.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// --- roster from heroes.ts -------------------------------------------
const heroesSrc = readFileSync(join(ROOT, 'src/data/heroes.ts'), 'utf8');
const heroBlocks = [...heroesSrc.matchAll(/id: '([a-z_]+)',[\s\S]*?role: '([a-z]+)'[\s\S]*?appearance: \{([^}]*)\}/g)];
const heroes = heroBlocks.map((m) => {
  const app = m[3];
  const pick = (k) => (app.match(new RegExp(`${k}: '([^']*)'`)) || [])[1];
  return {
    id: m[1],
    role: m[2],
    hair: pick('hair') || '#2b2b2b',
    shirt: pick('shirt') || '#4a4a6a',
    glasses: /glasses: true/.test(app),
    hat: pick('hat'),
    deskItem: pick('deskItem'),
  };
});
if (heroes.length < 10) throw new Error(`roster parse failed: ${heroes.length} heroes`);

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

const DESK_PROP = {
  shield: 'shield',
  gauntlet: 'gauntlet',
  blade: 'blade',
  tea: 'cup',
  inkwell: 'pen',
  cactus: 'plant',
  phone: 'phone',
  stamp: 'stamp',
  abacus: 'abacus',
  crown: 'crown',
};

function skinFor(h) {
  const props = [];
  if (h.hat === 'cap') props.push('cap');
  else props.push('hair');
  const desk = DESK_PROP[h.deskItem];
  if (desk) props.push(desk);
  return {
    palette: {
      skin: '#f0bd8f',
      torso: h.shirt,
      sleeves: shade(h.shirt, 0.92),
      legs: shade(h.shirt, 0.45),
      shoes: '#17181c',
      hair: h.hair,
    },
    face: h.glasses ? 'glasses' : 'plain',
    props,
    attackClip: ROLE_CLIP[h.role] || 'Punch_Jab',
    headScale: 1.4,
    armScale: 1.15,
  };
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
};
for (const [id, o] of Object.entries(OVERRIDES)) skins[id] = o;

const out = {
  generatedBy: 'scripts/skin-pipeline.mjs',
  model: '/models/UAL1-low.glb',
  clips: { idle: 'Idle_Loop', walk: 'Walk_Loop', hit: 'Hit_Chest', stun: 'Hit_Head', death: 'Death01', win: 'Dance_Loop' },
  skins,
};
writeFileSync(join(ROOT, 'src/canvas/arena3d/skins.json'), JSON.stringify(out, null, 2));
console.log(`skins.json: ${Object.keys(skins).length} skins (${heroes.length} heroes + enemy sample), clips ok`);
