# Mannequin 2D — Office Idle War (rooms + Campaign)

Scope (Chu, 4 Dec 2026): the 2D mannequin characters serve the office
rooms and Campaign — one main office-facing view, characters facing each
other. Arena moves to 3D (Three.js, separate team); this document and
the `palette` / `props` / `identity` fields in every rig.json are the
identity reference the 3D team reproduces on the 3D mannequin base.

Style standard: bold, clean, smooth black outlines; flat colour + one
soft cel shadow; anti-aliased alpha edges (1–2px feather, redrawn bold
rim) so outlines stay smooth at 3x zoom. Anchors:
`reference/dungeon-inc-real/Gameplay.png`, `style-samples/CHUAN-PHONG-CACH.png`.

## Assets

`public/mannequin/<slug>/<facing>/` — 8 facings kept (front, front-right,
right, back-right, back, back-left, left, front-left); office-facing
front/left/right are the quality focus.

- `parts/*.png` — complete body segments (head, torso, pelvis,
  upperArm/forearm/hand L+R, thigh/shin/foot L+R, props, coat skirt for
  code-wizard). Each segment extends 25–35% past its joints with round
  joint disks painted into both neighbours and occluded areas pre-drawn
  (inner elbow, armpit, behind knee, under hems), so 90° bends and
  raised arms stay closed with no holes or cut edges.
- `parts/head-<expression>.png` — expression swaps: neutral, determined,
  strained, pain, stunned, exhausted, happy, blink, yawn, fallen
  (back facings carry no face variants; the base head is the back of
  the head).
- `rig.json` (v3) — bones (17), per-part weighted deformation mesh
  (grid rows clustered at joints, ≤4 bones/vertex, weights sum to 1),
  sockets (`face`, `headTop`, `chest`, `handR`, `handL`, `prop`,
  plus `handNear`/`handFar` on side sets), joint disks, `palette`,
  `props`, `identity`.

## Identity (for the 3D team)

Identity law (Chu, 4 Dec 2026): this 2D set is the identity standard
for the 3D Arena build. The 3D team checks every character against
the standard 2D art (gemini-pack + v3 cards) and redoes anything that
drifts — same identity, same outfit, same props, same proportions;
the only allowed difference is 2D vs 3D. The 2D set itself follows
the same law: no additions, no reinterpretation. Each rig.json
carries `palette` (exact hex), `props` (colours + hand/grip attach),
`features` (face/hair/headwear/outfit) and `proportions` (measured
from the standard art) so the 3D build can match 100%.

### gate-keeper — elderly security guard
Navy uniform with chest pockets and belt pouches, peaked cap with gold
badge, grey hair, weary heavy-lidded face. Props: black police baton
(right hand, fist around the grip end, shaft forward-down at rest),
white coffee cup with steam (left hand, resting on the open palm).
Palette: outline `#0b080b`, skin `#f4dbb8`, hair `#666f7e`,
primary/secondary `#55667b` (navy uniform), accent `#c9a227` (badge).
Proportions: head:body 1:2.85 (head height 0.350, head width 0.272,
shoulders 0.189, torso 0.288, legs 0.297, arms 0.255 of height).
Face: long narrow, heavy-lidded half-closed eyes with dark under-eye
bags, thick grey brows, long pointed nose, downturned mouth, grey
stubble, large protruding ears. Hair: short grey at sides/back, bald
under the navy peaked cap with gold badge and dark band. (2026-12-04:
head textures repainted with deeper under-eye bags and light
forehead/nasolabial wrinkles for a slightly older, wearier read per
the standard art; rig and all other parts unchanged.)

### code-wizard — young programmer
Teal hooded long coat with glowing code glyphs over a mint hoodie,
round glasses, curly dark hair, black headphones around the neck, grey
messenger bag on a diagonal strap. Props: grey laptop with glowing teal
code screen (left hand, base on the palm, screen upright facing the
character); the free right hand casts.
Palette: outline `#06090b`, skin `#e5daca`, hair `#362e28`,
primary `#269398` (teal coat), secondary `#424240` (trousers),
accent `#74eae2` (glyph glow).
Proportions: head:body 1:3.52 (head height 0.284, head width 0.284,
shoulders 0.208, torso 0.332, legs 0.356, arms 0.358 of height).
Face: round youthful, large round black glasses, wide eyes, small
nose, slight closed smile, light stubble. Hair: curly dark, medium
length under the raised teal hood (hood rests on shoulders from
behind); black over-ear headphones around the neck.
(2026-12-04 rebuild: the first CW rig was measured off the dir8
T-poses and collapsed — front upper-arm 21 vs 73 units, knees at the
coat hem, a 189-wide head mesh, the laptop floating at head height.
CW was rebuilt parametrically from the standard 2D art (hood + curly
hair, round glasses, open teal long coat with separated panels over
dark trousers, diagonal messenger strap, headphones on the chest,
laptop tray-carried in the left hand with the screen upright facing
the character, glowing lid back from behind). All eight facings share
characterHeight 500 so facing swaps never pop; the left elbow rests
bent so idle holds the laptop level at the hip.)

## Renderer — `src/canvas/pixi/mannequin/`

`MannequinCharacter` (PixiJS v8 Mesh + CPU linear-blend skinning):

```ts
const c = new MannequinCharacter('gate-keeper', { baseUrl: '/mannequin', heightPx: 226 });
stage.addChild(c.container);          // origin = foot point
await c.load();
c.setState({ clip: 'walk', walkPhase, speed, hpRatio, expression });
c.setFacing(deg);                     // 0=E, 90=S (toward viewer), 180=W, 270=N
c.playClip('attackMelee');            // one-shot on the internal clock
c.update(dtMs);
c.getSocketWorld('prop');             // stage coords for VFX anchoring
c.setDepthLane(0..1);                 // contact-shadow scale/alpha per depth lane
```

- FK clips (shared studio library): idle (breathing + seeded blink/yawn),
  walk (gait tied to `walkPhase` = distance travelled), attackMelee,
  attackMagic, skill, hit (additive via `hitPhase`), stun, death
  (falls away from `hitDir`, limbs loosen), celebrate.
- Two-bone IK: leg foot-planting during walk; striking-arm reach on
  attack/skill contact frames.
- Expressions swap automatically: pain exactly on the hit frame,
  determined through the strike, strained while charging, stunned,
  happy on celebrate, exhausted below 30% HP, blink/yawn at rest.
  `state.expression` overrides.
- Secondary motion: spring sway for coat skirt, props and head lag.
- 8-direction selection: 22.5° buckets, sin squash down to 0.78 at
  bucket edges, 6° crossfade between neighbouring sets.
- Depth layering for rooms/battles: sort characters by `container.y`
  (the foot point); the built-in soft contact shadow (layered ellipse)
  scales/darkens with `setDepthLane(t)` (0 = far lane, 1 = near),
  widens as the character falls and tightens on the celebrate hop.
  Disable with `{ shadow: false }` or `setShadowVisible(false)`.

### Stage seam — `MannequinCharacterView`

`createCharacterView()` (in `src/canvas/pixi/CharacterView.ts`) returns
`MannequinCharacterView`, which implements the stage's `CharacterView`
interface (`container` + `setState` + `update` + `destroy`). Actors
whose sprite folder has a mannequin set (gate-keeper, code-wizard)
render as mannequins; all other actors delegate to
`SpriteCharacterView` unchanged. Clip choice derives from the same
pose name the sprite path uses (`selectPose`): death → `death`,
stunned → `stun`, skill/casting → `skill`, attack → `attackMelee`
(gate-keeper) / `attackMagic` (code-wizard), moving → `walk`, else
`idle`. Facing: office-facing art faces left (180°), flip/arena art
faces right (0°). Gait phase accumulates from container travel;
`hitFlash` drives the hit reaction; lamp warmth + haze ride the mesh
tint with the same blend as the sprite view; the skill pill is drawn
by the view, bars and contact shadow stay with the stage (mannequin
shadow off in this seam).

## Graphics principle — drawn/rendered overlay (Chu, 4 Dec 2026)

Characters use **drawn/rendered graphics over the skeleton** — never
ready-made images pasted on (see `specs/arena-3d.md`). The mannequin
overlay follows it: every part texture is drawn artwork generated by
`mannequin-build/redraw_parts.py` from the rig's measured segment
profiles (widths measured from the standard art, smoothed into drawn
shapes). Clothing is a deforming graphic layer with real volume:

- cel shading in 2–3 bands from form/cylinder normals (light from the
  upper left, soft terminator), directional falloff on coat panels;
- fabric fold creases at the inner side of elbows/knees/hips/waist;
- garment details drawn as shapes: chest pockets, name tag,
  epaulettes, belt + pouches, peaked cap + gold badge, hood + curly
  fringe, round glasses, headphones, messenger strap + bag, glowing
  code glyphs (`{ } ; =`), baton, coffee cup with steam, laptop with
  glowing code screen;
- **joints are covered by rendered clothing volume** — sleeves run
  over elbows, trouser legs over knees, collars over the neck joint,
  shirt hems/belts over hips. Joint disks sit under continuous
  garment shading; no joint ball ever shows.
- faces are drawn per expression (neutral / determined / strained /
  pain / stunned / exhausted / happy / blink / yawn / fallen) from
  the identity features in `rig.json`.
- line standard unchanged: bold, clean, smooth black outline, flat
  colour + soft cel shadow, anti-aliased alpha edges.

Verification (redrawn overlay): joint crops at 0°/45°/90°/135° for
elbow/knee/shoulder/hip at 3× zoom (`mannequin-build/qa_joints.py`)
show clothing covering every joint with readable cel bands; demo
stills + walk/attack GIFs at real game size confirm the drawn style
in motion.

## Build pipeline

`mannequin-build/build_mannequin.py` measures segments from dir8
T-pose art (`rig-sources/<slug>/dir8/tpose-<facing>.png`), builds
meshes/rigs and writes QA bend-test renders (elbow 90°, knee 90°,
arm raised, rest) to `mannequin-build/qa/`.
`mannequin-build/redraw_parts.py` then regenerates every part PNG
(and head expression variants) as drawn overlay graphics per the
principle above, keeping skeleton, rig.json and animation untouched.
`mannequin-build/add_palette.py` stamps `palette`/`props`/`identity`
into the rig.json files.
