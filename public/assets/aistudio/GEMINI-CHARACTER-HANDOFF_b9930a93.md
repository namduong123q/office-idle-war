# GEMINI HANDOFF — Chapter 1 characters → real graphics + animation (updated 3/12/2026)

## Source of truth
- **Character asset pack (USE THIS): `gemini-pack/`** — 23 characters × 11 transparent PNGs
  (portrait + 10 poses), no frames/text/UI, feet on a common baseline. Full rules,
  roster, facing system, staging, and VFX conventions: `gemini-pack/README.md`.
  Contact sheets and profile cards are for the owner's eyes only — they are NOT readable
  input for Gemini; always work from the individual pack files.
- Skill/stat sheet (kits, effects, numbers): `to-mo-ta-chieu-nhan-vat.md`
  (goals/office-idle-war-for-google-play/files/to-mo-ta-chieu-nhan-vat-md/).
- Tutorial guide: secretary (8 expression poses: avatar, front, greeting, explaining,
  teaching, celebrating, warning, thinking) — stacked dialogue frames; script in
  `specs/tutorial-secretary.md`.
- Boss room background: boss-room-background (Boss seated imposing behind desk =
  background of final room; each country gets its own boss/background variant later).
- Style standard: `style-samples/CHUAN-PHONG-CACH.png` + real Dungeon Inc press-kit refs
  in `reference/dungeon-inc-real/` (learn the hand-drawn language only, never copy characters/rooms).
- Specs: `specs/style-locked.md`, `specs/dungeon-inc-real-style.md`, `specs/animation.md`,
  `specs/rooms-redesign.md`, `specs/adventure-mode.md` (Campaign), `specs/staff-system-full.md`.

## Roster rules (locked, 3/12/2026)
- Company = 13 staff + Boss background figure. Rarity by popularity: **R5 / E4 / L2 / H2**.
  - R: Gate Keeper "Ông Bảo vệ" (Gate, melee Support), Iron Gate (Security, Tank),
    Warm Heart (Reception, ranged Support), Team Spirit "Lửa Đội" (HR, Shooter),
    **Telesales (Sales, Assassin)**.
  - E: Stamp Master (Clerical, melee Fighter), Deal Closer (Sales, Assassin),
    Code Wizard (IT, Mage), Strategist (Meeting, Mage).
  - L: Ledger Witch (Accounting, Shooter), Viral Queen (Marketing, Assassin).
  - H: **Trưởng Vệ Sĩ / Chief Guard (Vice Director, FIGHTER)** and
    **Shadow Executive "Tay Phải Bóng Tối" (Director, Assassin)**.
- **Last Guard is DELETED** — do not build it. Trưởng Vệ Sĩ replaces the old R slot plan;
  the first Heroic is a Fighter, not a tank.
- **Shadow Executive is event-only** (season-1 limited Heroic): never in regular packs;
  obtainable via Event Pack + event milestones only. Cards always grant shards, never
  full characters.
- Boss is NOT playable: seated background figure in the Director room. The Director room
  falls when its defender (Shadow Executive) falls.
- Staff are identified ONLY by characteristic names (table in `gemini-pack/README.md`);
  no proper person names. Rooms hold 1–3 staff.
- Enemies have **NO rarity labels**. Minor enemies (Tax Officer, Sprinter, Senior
  Inspector, Stamp Officer, Drone Operator) have **basic attacks only**. Formidable
  enemies (Paper Shredder Golem, Undercover Auditor, Audit Robot) keep ONE signature
  move + a first-appearance **warning board** (danger + counter tip). Chief Tax Inspector
  is the BOSS with a full kit + BOSS warning board.
- Rarity presentation: frame colors R = torn blue, E = orange, L = metallic gold,
  H = red; rarity shown as a **shield badge with the R/E/L/H letter** — never the text
  "Hạng H". Pack opening is SF3-style: cards flip one by one, rarity escalating.

## What Gemini must build (graphics + animation ONLY — no logic/balance changes)
1. Per character, from `gemini-pack/<slug>/`: sprite set with animation states idle
   (subtle bob + blink), walk, attack wind-up → strike → recover, skill wind-up → cast
   → recover (show skill name), hit flinch (flash + knock), stunned (spiral eyes +
   circling stars/birds), defeated (death-1 → death-2 fade), victory celebrate.
   Pose mapping and per-state sources are in `gemini-pack/README.md`.
2. **Facing system (Chu, 01:55 3/12 — SUPERSEDES the old mirror-flip rule):** "lật gương"
   is only a name; the operation is a **180° rotation about the vertical axis (turn
   around)**. Handedness is preserved — the item stays in the same anatomical hand;
   badge/hair part/satchel/scar stay on the same anatomical side. **Never use
   `scaleX(-1)` mirror flips.** `arena-turned-180.png` in the pack is the verified
   turned pose; generate any extra turned frames by redrawing the turn.
   Staff block from the RIGHT side of the flat stage; inspectors enter from the LEFT;
   everyone on ONE plane, same baseline/size, no depth/perspective.
3. Skill/basic VFX exactly per the skill sheet and the conventions in
   `gemini-pack/README.md`: white crescent slash basics (signature-color slashes for
   non-Rare melee), Rare ranged water-drop splash, yellow damage numbers on enemies /
   red on staff, green plus-sign healing + green numbers, stun = spiral eyes + hunched
   head-clutch + circling stars/birds, shields as white HP-bar segment, crit = big
   orange numbers. Per-character effects are visible in each pack's
   `attack-end.png` / `skill-end.png`.
4. Rooms: flat theater-stage backdrops (one flat wall + upright prop cutouts), real
   offices not prison; Director room uses boss-room-background composition (Boss seated
   center-back, Shadow Executive in front right). Outdoor gate view (not a room, no
   bottom dock) with **Campaign (Chiến Dịch)** + Arena entries — the mode was renamed
   from Adventure/Phiêu Lưu to Campaign/Chiến Dịch everywhere.
5. Colors: each character keeps its pack outfit colors (distinct per character, strong
   outlines, pops on plum). Never all-purple.
6. UI language from CHUAN-PHONG-CACH.png: top bar banknote + diamond (same visual size)
   + blinking LIVE; slim bottom bar; dark plum/gold frames; stacked popup frames that
   overlay (never push content); fonts SVN-SchoolBackyard (display) + SVN-DeliveryNote
   (small text, doubled sizes) as live @font-face text. Verify in phone landscape.

## Verification (mandatory)
- Operate the Preview yourself **in phone landscape mode**: hire each staff, watch a
  full Campaign battle in at least 3 rooms, trigger each signature skill, capture
  mid-effect screenshots. Confirm: staff on right blocking, inspectors from left,
  turned Arena poses keep the item in the same anatomical hand, skill VFX visible
  (not just text), defeated poses show, no black screen on hire, every button works.
- Save demo screenshots to `demo-staff/` and report with evidence. Save every edited
  file in AI Studio (click Save per file, reload, verify persistence).
- Never claim visual verification you did not perform.
