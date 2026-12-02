# GEMINI CHARACTER ASSET PACK — Office Idle War, Chapter 1 (Global Office)

Clean, text-free character artwork for building real in-game graphics + animation.
**Status: prepared for owner review. Do not use until the owner approves the send.**

## Pack contents

One folder per character (23 characters). Every folder contains exactly 11 WebP files,
all on a **1024×1200 transparent canvas**, character fully in frame with margin,
feet anchored on a common baseline (y = 1160), standing figure height normalized to ~1000 px:

| File | Meaning |
|---|---|
| `portrait.webp` | Front-facing full-body portrait (profile-card / roster art) |
| `full-body.webp` | Front-facing full body (idle reference) |
| `office-facing-left.webp` | Side view facing LEFT — the standard office/battle stance for staff |
| `arena-turned-180.webp` | The same character TURNED 180° (see Facing rule below) |
| `attack-start.webp` | Basic-attack wind-up |
| `attack-end.webp` | Basic-attack strike moment (with its basic-attack effect) |
| `skill-start.webp` | Signature-skill wind-up |
| `skill-end.webp` | Signature-skill release moment (with its skill effect) |
| `stunned.webp` | Stunned pose (spiral eyes, clutching head) |
| `death-1.webp` | Knocked-down / collapsing pose |
| `death-2.webp` | Defeated pose (lying, faded) |

There are **no frames, captions, text, or UI** in these files. All artwork is the approved
hand-drawn style: wobbly hand-inked outlines, flat matte color + one cel-shadow layer,
exaggerated satirical proportions, expressive ugly-cute faces. Each character keeps its own
outfit colors — never recolor everyone purple. Only the Boss goblin (background figure, not
in this pack) and the Audit Robot are non-human; the Office Cat is a pet.

## Roster

### Staff (13) — identified by characteristic names only, no person names

| Folder | Name (VI) | Name (EN) | Rarity | Role | Room |
|---|---|---|---|---|---|
| `gate-keeper` | Ông Bảo vệ | Gate Keeper | R | Support (melee) | Company Gate |
| `iron-gate` | Cổng Thép | Iron Gate | R | Tank | Security |
| `warm-heart` | Ấm Lòng | Warm Heart | R | Support (ranged) | Reception |
| `team-spirit` | Lửa Đội | Team Spirit | R | Shooter | HR |
| `telesales` | Nhân Viên Gọi Điện | Telesales | R | Assassin | Sales |
| `stamp-master` | Thần Dấu | Stamp Master | E | Fighter (melee) | Clerical |
| `deal-closer` | Thánh Chốt Đơn | Deal Closer | E | Assassin | Sales |
| `code-wizard` | Phù Thủy Code | Code Wizard | E | Mage | IT |
| `strategist` | Quân Sư | Strategist | E | Mage | Meeting |
| `ledger-witch` | Bà Chúa Sổ Sách | Ledger Witch | L | Shooter | Accounting |
| `viral-queen` | Nữ Hoàng Viral | Viral Queen | L | Assassin | Marketing |
| `truong-ve-si` | Trưởng Vệ Sĩ | Chief Guard | H | Fighter | Vice Director |
| `shadow-executive` | Tay Phải Bóng Tối | Shadow Executive | H (event-only) | Assassin | Director |

Rarity counts: R5 / E4 / L2 / H2. **Shadow Executive is the season-1 limited Heroic —
event-only, never in regular packs.** The Boss is a non-playable background figure seated
behind the desk in the Director room (separate background art, not in this pack);
the Director room falls when its defender (Shadow Executive) falls.
There is **no Last Guard** — that character was deleted and replaced by Trưởng Vệ Sĩ (H Fighter).

Rarity presentation (UI): frame colors — Rare = torn blue, Epic = orange,
Legendary = metallic gold, Heroic = red. Rarity is shown as a **shield badge with the
letter R/E/L/H on the shield** — never as the text "Hạng H" / "Rank H".

### Enemies (9) — tax-inspection team, NO rarity labels

Individual enemies are weaker than staff; they win by numbers (waves of 5–10 vs 1–3 staff per room).

| Folder | Name (VI) | Name (EN) | Kit |
|---|---|---|---|
| `tax-officer` | Nhân Viên Thuế | Tax Officer | Basic attack only |
| `sprinter` | Chạy Nhanh | Sprinter | Basic attack only (fast) |
| `senior-inspector` | Thanh Tra Cấp Cao | Senior Inspector | Basic attack only (applies slow) |
| `stamp-officer` | Viên Đóng Dấu | Stamp Officer | Basic attack only (ranged ink) |
| `drone-operator` | Điều Khiển Drone | Drone Operator | Basic attack only (ranged, drone fires) |
| `shredder-golem` | Golem Máy Hủy Giấy | Paper Shredder Golem | **Formidable** — 1 signature move + warning board |
| `undercover-auditor` | Kiểm Toán Ngầm | Undercover Auditor | **Formidable** — 1 signature move + warning board |
| `audit-robot` | Robot Kiểm Toán | Audit Robot | **Formidable** — 1 signature move + warning board |
| `chief-inspector` | Trưởng Đoàn Thanh Tra | Chief Tax Inspector | **BOSS** — full kit + BOSS warning board |

Minor enemies (first five) have **basic attacks only — no passives, no skills**;
their `skill-start/skill-end` poses show an empowered basic attack.
Formidable enemies keep exactly **one signature move ("Đặc kỹ")**:
- Paper Shredder Golem — paper tornado that pulls staff in, ticking damage.
- Undercover Auditor — disguised for the first 3 s (cannot be targeted), first hit ×2 damage.
- Audit Robot — command antenna aura: nearby inspectors +15% attack speed, +10% damage;
  when the robot falls, nearby inspectors are stunned 0.5 s.
- Chief Tax Inspector (BOSS) — full kit: "Uy quyền" phases (every 20% HP lost: +10% damage,
  summons 2 Tax Officers; below 30% HP hammer burns) + AUDIT hammer slam (big AoE, 0.8 s stun, fire crater).

**Warning boards (mandatory):** the first time a formidable enemy or the boss appears,
show a warning board naming the danger and a counter tip. Minor enemies get no board.

### Pet

| Folder | Name (VI) | Name (EN) | Role |
|---|---|---|---|
| `office-cat` | Mèo Văn Phòng | Office Cat | Pet / support (coin collector) |

## Facing rule — 180° TURN, never a mirror flip (CRITICAL)

"Lật gương" (mirror) is only a name. The correct operation is: **rotate the character
180° about the vertical axis — the character turns around.**

- Handedness is PRESERVED: a character facing left holding a baton in the RIGHT hand
  still holds it in the RIGHT hand after turning to face right.
- A pixel mirror (`scaleX(-1)`) swaps hands and is **wrong**. Never mirror-flip sprites.
- Every character is constructed symmetrically for this: the same anatomical hand holds
  the item; badge, hair part, satchel, scar stay on the same anatomical side
  (baton, bell, pom-poms, stamp, phone, keyboard/laptop, chess piece, coins,
  heart-star, drone controller, hammer — all of them).
- In this pack, `arena-turned-180.webp` is a separately drawn turned pose with
  handedness verified. In-game: staff use `office-facing-left` in office battles and
  the turned pose in Arena; inspectors enter facing right and turn to face left in Arena.
  Generate any additional turned frames by redrawing the turn, never by flipping pixels.

## Flat-stage staging (CRITICAL)

Rooms have **no 3D space, perspective, or depth**. One flat backdrop wall + flat prop
cutouts. Everyone stands at the very front on **one plane**, same baseline, same size.
Inspectors enter from the LEFT and advance RIGHT; staff stand on the RIGHT blocking.
Inspectors pass right only after defeating the room's staff. Ranged projectiles fly
horizontally. The Company Gate is an outdoor space (not a room, no bottom dock);
it presents the Campaign (Chiến Dịch) and Arena entries.

## Combat VFX conventions (from the approved skill sheet)

- **Basic attacks:** white crescent-moon slash arc is the common melee effect.
  Non-Rare melee basics show the slash in the character's signature color
  (e.g. Trưởng Vệ Sĩ gold, Shadow Executive violet, Stamp Master purple).
- **Ranged Rare basics:** water-drop splash that bursts on contact
  (Telesales' thrown phone, Stamp Officer's ink drops).
- **Damage numbers:** yellow on enemies; red when a player character is hit (e.g. −500).
  Critical hits: big orange numbers (crit = 150% damage).
- **Healing:** many green plus signs around the chest + green heal numbers (e.g. +400).
- **Stun:** spiral eyes; casting is interrupted; a stunned basic-attacker hunches over
  clutching their head; a ring of stars and little birds circles above the head.
- **Shields:** white segment on the red HP bar; a healed portion flashes green, then turns red.
- **Mana:** auto-cast at full mana cap, then mana resets to 0; cast bar above the head.
- **Stacks:** hits build stacks (max 5, shown as dots); at 5 the next hit is empowered ×2.
- **Targeting:** assassins are targeted LAST — only after the rest of the room has fallen.
- Per-character basic/skill effects are visible in `attack-end.webp` / `skill-end.webp`
  and specified in the skill sheet (`to-mo-ta-chieu-nhan-vat.md`); match them exactly.

## Animation states to build from this pack

Per character, derive these states from the matching poses (keep the character's own
outfit colors, outline weight, and proportions in every frame):

1. `idle` — office stance with subtle bob + blink (from `office-facing-left`; front idle from `full-body`).
2. `walk` — limb swing cycle from the office stance.
3. `attack` — wind-up (`attack-start`) → strike (`attack-end` + its effect) → recover.
4. `skill` — wind-up (`skill-start`) → cast (`skill-end` + its effect) → recover; show the skill name.
5. `hit` — flinch: white flash + small knockback.
6. `stunned` — `stunned` pose with circling stars/birds loop.
7. `defeated` — `death-1` collapse → `death-2` faded, then fade out.
8. `celebrate` — victory hop/cheer from `full-body`.
9. Arena variants of every state use the TURNED pose set (180° turn rule above).

HP bar + mana bar (+ stack dots) show only during battle; in the calm office base,
characters show no role labels above their heads.

## Verification (mandatory before reporting done)

- Operate the live Preview in **phone landscape** mode (correct aspect ratio).
- Hire staff, watch a full Campaign battle in at least 3 rooms, trigger every signature
  skill, capture mid-effect screenshots. Confirm: staff block from the right, inspectors
  enter from the left, turned Arena poses keep the item in the same anatomical hand,
  skill VFX visible (not just text), defeated poses show, no black screen on hire.
- Never claim visual verification you did not perform.
