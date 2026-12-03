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
};
for (const [id, o] of Object.entries(OVERRIDES)) skins[id] = o;

const out = {
  generatedBy: 'scripts/skin-pipeline.mjs',
  model: '/models/UAL1.glb',
  clips: { idle: 'Idle_Loop', walk: 'Walk_Loop', hit: 'Hit_Chest', stun: 'Hit_Head', death: 'Death01', win: 'Dance_Loop' },
  skins,
};
writeFileSync(join(ROOT, 'src/canvas/arena3d/skins.json'), JSON.stringify(out, null, 2));
console.log(`skins.json: ${Object.keys(skins).length} skins (${heroes.length} heroes + enemy sample), clips ok`);
