// Spatial staging (owner direction, 3 Dec): the stage is seen from a high
// diagonal angle — a wall/backdrop on top and a FLOOR band below. Every
// character stands at its own (x, depth) point on the floor; depth 0 is
// the back of the floor (higher on screen), depth 1 the front (lower on
// screen). Draw order follows depth (painter's algorithm: back first, so a
// character in front occludes one behind). There is NO perspective scaling:
// every character keeps the same draw scale at any depth — only each
// character's own default size differs (boss bigger, pet smaller).
//
// Battle sides (owner direction): inspectors (enemies) enter from the LEFT
// and advance right; the player's staff hold the RIGHT side, facing left
// toward the inspectors. Formations spread members across distinct
// (x, depth) slots so nobody is fully hidden behind a teammate.

export type RoleKey = 'tank' | 'fighter' | 'assassin' | 'shooter' | 'mage' | 'support' | string;

/** Formation depth by combat role: front line low on screen (near camera). */
export function roleDepth(role: RoleKey | undefined): number {
  switch (role) {
    case 'tank':
      return 0.78;
    case 'fighter':
    case 'brawler':
      return 0.68;
    case 'assassin':
      return 0.6;
    case 'shooter':
    case 'marksman':
      return 0.42;
    case 'mage':
      return 0.38;
    case 'support':
      return 0.22;
    default:
      return 0.5;
  }
}

/** Role priority for formation slots: front-line roles take front slots. */
function rolePriority(role: RoleKey | undefined): number {
  switch (role) {
    case 'tank':
      return 0;
    case 'fighter':
    case 'brawler':
      return 1;
    case 'assassin':
      return 2;
    case 'shooter':
    case 'marksman':
      return 3;
    case 'mage':
      return 4;
    case 'support':
      return 5;
    default:
      return 3;
  }
}

/** Enemy entry lanes (depth), staggered so a queue stays partly visible. */
export const ENEMY_LANES = [0.12, 0.38, 0.62, 0.86];

/** Center-to-center distance at melee contact (large characters). */
export const CONTACT_GAP = 96;
/** Same-side separation targets: screen overlap stays under ~30%. */
export const SEP_MIN_DX = 118;
export const SEP_MIN_DDEPTH = 0.44;

export interface EnemySlot {
  x: number;
  depth: number;
  /** Staff uid this enemy is paired against (front layer only). */
  targetUid: string | null;
  front: boolean;
}

/**
 * Pick a depth lane for front-layer enemy `i`: stepped away from the
 * paired staff member's depth (pair reads as two bodies) AND from the
 * frontmost staff member's depth, so the inspector can slip past the
 * front defender on a different lane instead of being body-blocked
 * short of its target.
 */
function frontLane(i: number, staffDepth: number, frontStaffDepth: number): number {
  for (let k = 0; k < ENEMY_LANES.length; k++) {
    const cand = ENEMY_LANES[(i + k) % ENEMY_LANES.length];
    if (Math.abs(cand - frontStaffDepth) >= 0.34 && Math.abs(cand - staffDepth) >= 0.22) return cand;
  }
  let best = ENEMY_LANES[i % ENEMY_LANES.length];
  let bestScore = -1;
  for (const cand of ENEMY_LANES) {
    const score = Math.min(Math.abs(cand - frontStaffDepth), Math.abs(cand - staffDepth));
    if (score > bestScore) { bestScore = score; best = cand; }
  }
  return best;
}

/**
 * Combat slots for one room's inspectors. The front layer (up to `cap`)
 * pairs each inspector with a distinct staff member (frontmost staff
 * first): slot x sits CONTACT_GAP left of that staff member on a depth
 * lane stepped away from the staff depth. Inspectors beyond the staff
 * count stagger further back. Everyone else queues behind the front
 * layer on staggered lanes, heads visible, and steps up when a front
 * slot frees. `staff` is sorted frontmost-first (smallest x first),
 * `foes` frontmost-first (largest x first).
 */
export function enemyCombatSlots(
  staff: { uid: string; x: number; depth: number }[],
  foes: { uid: string }[],
  cap: number
): Map<string, EnemySlot> {
  const slots = new Map<string, EnemySlot>();
  if (staff.length === 0) return slots;
  const frontBackX = staff[0].x - CONTACT_GAP - Math.max(0, cap - staff.length) * 56;
  foes.forEach((u, i) => {
    if (i < cap) {
      const ti = Math.min(i, staff.length - 1);
      const tgt = staff[ti];
      const extra = Math.max(0, i - (staff.length - 1));
      slots.set(u.uid, {
        x: tgt.x - CONTACT_GAP - extra * 56,
        depth: frontLane(i, tgt.depth, staff[0].depth),
        targetUid: tgt.uid,
        front: true,
      });
    } else {
      // Queue: two staggered rows (back lane / front lane) so every
      // waiting inspector's head and shoulders stay visible. Column
      // spacing shrinks when the queue is long so nobody is pushed
      // off the left edge.
      const qi = i - cap;
      const row = qi % 2;
      const col = Math.floor(qi / 2);
      const queueCols = Math.max(1, Math.ceil((foes.length - cap) / 2));
      const step = Math.max(46, Math.min(88, (frontBackX - 70) / queueCols));
      slots.set(u.uid, {
        x: Math.max(64, frontBackX - (col + 1) * step - row * Math.min(44, step * 0.45)),
        depth: row === 0 ? 0.16 : 0.76,
        targetUid: null,
        front: false,
      });
    }
  });
  return slots;
}

export interface FormationSlot {
  x: number;
  depth: number;
}

// Formation slot templates: (steps back from the front rank, floor depth).
// Adjacent slots differ by a full step in x AND a clear depth step, so with
// large characters every member's head/shoulders stay visible — the front
// member occludes the one behind only partly, never completely.
const SLOT_TEMPLATES: { back: number; depth: number }[] = [
  { back: 0, depth: 0.74 }, // front rank (tank)
  { back: 1, depth: 0.5 }, // mid (shooter / mage)
  { back: 2, depth: 0.3 }, // back (support)
  { back: 1.6, depth: 0.82 }, // front-low (second front-liner)
  { back: 2.6, depth: 0.58 }, // mid-low
  { back: 3.2, depth: 0.4 }, // deep back
  { back: 3.4, depth: 0.74 }, // deep front-low
  { back: 4.2, depth: 0.52 }, // deepest mid
];

/**
 * Assign home positions for a team holding one side of the floor.
 * `frontX` is the x of the front rank; `backStepX` is the total x span of
 * two back-steps. Members are ordered by role priority (tank front,
 * support back) and placed on distinct (x, depth) slots.
 * dir: +1 team faces right (ranks step left); -1 team faces left.
 */
export function assignFormation(
  members: { role?: RoleKey }[],
  frontX: number,
  backStepX: number,
  dir: 1 | -1
): FormationSlot[] {
  const stepX = backStepX / 2;
  const order = members
    .map((m, i) => ({ i, prio: rolePriority(m.role) }))
    .sort((a, b) => a.prio - b.prio || a.i - b.i);
  const slots: FormationSlot[] = new Array(members.length);
  order.forEach(({ i }, rank) => {
    const t = SLOT_TEMPLATES[Math.min(rank, SLOT_TEMPLATES.length - 1)];
    const extra = Math.max(0, rank - (SLOT_TEMPLATES.length - 1));
    slots[i] = {
      x: frontX - dir * (t.back + extra) * stepX,
      depth: clampDepth(t.depth + extra * 0.04),
    };
  });
  return slots;
}

/**
 * Home positions for staff inside one 460px room (owner QC 08/12):
 * width-aware spread. The old fixed-step formation (frontX 348, +80px
 * per rank) put the second member at x=428, and the room-frame clamp
 * then dragged wide sprites (e.g. #10, half-width 69) back to x=387 —
 * only ~39px from the front member, so half the body hid behind them.
 * Here adjacent centres sit halfWidthA + halfWidthB + gap apart, the
 * group is right-aligned inside the frame (staff hold the right side,
 * front rank leftmost toward the door), and depths keep the template
 * stagger. If a crowded room cannot fit at full spacing, the gaps
 * compress (depth stagger still separates bodies) rather than anyone
 * painting over the frame. A lone member keeps the classic post.
 */
export function assignRoomFormation(
  members: { role?: RoleKey; halfWidth: number }[],
  roomW: number
): FormationSlot[] {
  const slots: FormationSlot[] = new Array(members.length);
  if (members.length === 0) return slots;
  const order = members
    .map((m, i) => ({ i, prio: rolePriority(m.role) }))
    .sort((a, b) => a.prio - b.prio || a.i - b.i);
  const depthOf = (rank: number) => {
    const t = SLOT_TEMPLATES[Math.min(rank, SLOT_TEMPLATES.length - 1)];
    const extra = Math.max(0, rank - (SLOT_TEMPLATES.length - 1));
    return clampDepth(t.depth + extra * 0.04);
  };
  if (members.length === 1) {
    const { i } = order[0];
    slots[i] = { x: Math.min(348, roomW - 8 - members[i].halfWidth), depth: depthOf(0) };
    return slots;
  }
  const GAP = 14;
  const MARGIN = 8;
  const halves = order.map(({ i }) => members[i].halfWidth);
  let spacings = halves.slice(1).map((h, k) => halves[k] + h + GAP);
  const totalWidth = () =>
    halves[0] + spacings.reduce((a, b) => a + b, 0) + halves[halves.length - 1];
  const avail = roomW - MARGIN * 2;
  if (totalWidth() > avail) {
    const fixed = halves[0] + halves[halves.length - 1];
    const sum = spacings.reduce((a, b) => a + b, 0);
    const scale = Math.max(0.3, (avail - fixed) / sum);
    spacings = spacings.map((s) => s * scale);
  }
  let cursor = roomW - MARGIN - totalWidth() + halves[0];
  order.forEach(({ i }, rank) => {
    if (rank > 0) cursor += spacings[rank - 1];
    slots[i] = {
      x: Math.max(halves[rank] + 4, Math.min(roomW - halves[rank] - 4, cursor)),
      depth: depthOf(rank),
    };
  });
  return slots;
}

export function clampDepth(d: number): number {
  return Math.max(0.06, Math.min(0.94, d));
}

/** Screen y of the feet for a depth on a floor band. */
export function floorY(depth: number, backY: number, span: number): number {
  return backY + clampDepth(depth) * span;
}

/**
 * Separation steering: keep two same-side units from occupying the same
 * screen spot. Returns an x push for `b` (the rear unit) and a depth
 * target nudged toward the nearest free lane. Distances are sized for
 * large characters: centers stay ~104px apart in x or a clear depth
 * step apart, so nobody stacks into a single blob.
 */
export function separation(
  a: { x: number; depth: number },
  b: { x: number; depth: number },
  minDx = SEP_MIN_DX,
  minDDepth = SEP_MIN_DDEPTH
): { pushX: number; depthTarget: number | null } {
  const dx = b.x - a.x;
  const dd = Math.abs(b.depth - a.depth);
  if (Math.abs(dx) >= minDx || dd >= minDDepth) return { pushX: 0, depthTarget: null };
  const pushX = (minDx - Math.abs(dx)) * (dx >= 0 ? 1 : -1);
  // Nudge depth away from a's depth toward the closest lane edge.
  const depthTarget = clampDepth(b.depth + (b.depth >= a.depth ? minDDepth : -minDDepth));
  return { pushX, depthTarget };
}

/** Ease a depth toward a target at a bounded rate (per second). */
export function approachDepth(cur: number, target: number, ratePerSec: number, dt: number): number {
  const diff = target - cur;
  const step = ratePerSec * dt;
  if (Math.abs(diff) <= step) return target;
  return cur + Math.sign(diff) * step;
}
