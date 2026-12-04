// Arena 3D renderer (Phần 1B — Chu's 4/12 2D/3D split).
//
// Three.js scene replacing the 2D arena canvas: raised hex board
// (blue player half / red enemy half, no boundary line), TFT-style
// angled camera, Quaternius UAL mannequins with hand-drawn faces
// (character3d.ts) fighting automatically. ALL game logic stays in
// ArenaSim — this file only draws sim state: cell movement, facing
// the target, role attack clips, hit/stun/death/win states, bench
// drop-ins, projectiles, damage numbers (HTML overlay), HP bars.
// Support buttons + chat stay DOM in ArenaScreen (unchanged).
//
// Chuẩn nét: MeshToonMaterial 3-band + inverted-hull ink outlines,
// bold clean smooth black lines. Damage numbers keep full size;
// secondary labels (names, HP numbers) render at 88% (Chu 4/12).

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Language, RelicId } from '../../types/game';
import { HERO_BY_ID } from '../../data/heroes';
import { BoardSize, HexCoord } from '../../data/arena';
import { ArenaEvent, ArenaSideSetup, ArenaSim, ArenaUnit } from '../../utils/arenaSim';
import { ArenaBattleHandle, computeLayout } from '../ArenaBattleCanvas';
import { ARENA_CLIPS, Character3D, buildCharacter3D, skinFor } from './character3d';
import { Expression } from './faces';

interface Props {
  lang: Language;
  board: BoardSize;
  player: ArenaSideSetup;
  enemy: ArenaSideSetup;
  relics?: Record<RelicId, number>;
  speedMult: 1 | 2;
  handleRef: React.MutableRefObject<ArenaBattleHandle>;
  onEvent: (ev: ArenaEvent) => void;
  onFinish: (winner: 'player' | 'enemy', sim: ArenaSim) => void;
  // Fired when the mannequin GLB cannot load in time: the parent swaps
  // in the 2D arena renderer so the board never sits empty.
  onLoadFail?: () => void;
}

const HEX_W = 1.0;
const HEX_D = 0.866; // pointy-top row spacing (1.5 * r, r = HEX_W / sqrt(3))
const HEX_R = HEX_W / Math.sqrt(3);
const CHAR_H = 1.28; // world height on a hex (TFT read)
const MAX_SKILL_PILLS = 4; // simultaneous skill-name pills (newest casts win)
const INK = 0x14060f;

function hexWorld(cell: HexCoord): { x: number; z: number } {
  return { x: cell.col * HEX_W + (cell.row % 2) * (HEX_W / 2), z: cell.row * HEX_D };
}

let glbPromise: Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] }> | null = null;
function loadMannequin(): Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] }> {
  if (!glbPromise) {
    // UAL1-low: decimated mannequin (scripts/decimate-ual.mjs) —
    // same rig/clips, 5,990 tris instead of 13,744.
    // Offline demo (file://) embeds the GLB as base64 on
    // window.__EMBEDDED_MODELS__ — fetch is blocked there.
    const embedded = (globalThis as unknown as { __EMBEDDED_MODELS__?: Record<string, string> }).__EMBEDDED_MODELS__?.['UAL1-low'];
    if (embedded) {
      const bin = atob(embedded);
      const buf = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      glbPromise = new GLTFLoader().parseAsync(buf.buffer, '').then((g) => ({ scene: g.scene, animations: g.animations }));
    } else {
      glbPromise = new GLTFLoader().loadAsync('/models/UAL1-low.glb').then((g) => ({ scene: g.scene, animations: g.animations }));
    }
    // A stalled model download must never leave an empty board: time
    // out, forget the cached promise so a later mount retries, and let
    // the caller fall back to the 2D arena renderer.
    glbPromise = Promise.race([
      glbPromise,
      new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('mannequin GLB load timeout')), 15000)),
    ]).catch((err) => {
      glbPromise = null;
      throw err;
    });
  }
  return glbPromise;
}

interface UnitView3D {
  char: Character3D;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  state: string;
  heading: number;
  wx: number;
  wz: number;
  spawnAt: number;
  prevHp: number;
  flashUntil: number;
  ring: THREE.Mesh;
  bubble: THREE.Mesh;
  barEl: HTMLDivElement;
  barFill: HTMLDivElement;
  manaFill: HTMLDivElement;
  nameEl: HTMLDivElement;
  pillEl: HTMLDivElement;
  stemEl: HTMLDivElement;
  pillSince: number;
  blinkAt: number;
  // Facing mechanism (Chu 4/12): heading is driven by battle state,
  // never fixed by side. vel = smoothed world velocity; knockUntil
  // marks knockback displacement; spin* drives real root rotation
  // during spin skills; castSeen detects cast starts.
  velX: number;
  velZ: number;
  prevCellKey: string;
  knockUntil: number;
  spinStart: number;
  spinDur: number;
  spinTurns: number;
  spinFrom: number;
  castSeen: number;
  snapNext: boolean;
}

function makeGradient(steps: number): THREE.DataTexture {
  const data = new Uint8Array(steps);
  for (let i = 0; i < steps; i++) data[i] = Math.round((255 * (i + 1)) / steps);
  const tex = new THREE.DataTexture(data, steps, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Warm the mannequin GLB cache before a battle starts (Arena home). */
export function preloadMannequin(): void {
  void loadMannequin().catch(() => { /* battle mount retries / falls back */ });
}

export const Arena3D: React.FC<Props> = ({ lang, board, player, enemy, relics, speedMult, handleRef, onEvent, onFinish, onLoadFail }) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({ speedMult, onEvent, onFinish, lang, onLoadFail });
  propsRef.current = { speedMult, onEvent, onFinish, lang, onLoadFail };

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const overlay = overlayRef.current;
    if (!wrap || !canvas || !overlay) return;
    let destroyed = false;

    const sim = new ArenaSim(board, player, enemy, relics);
    handleRef.current.sim = sim;
    let finishSent = false;

    // preserveDrawingBuffer: keeps the last frame readable for
    // screenshots/evidence capture (headless + share flows).
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x241533);
    const camera = new THREE.PerspectiveCamera(34, 2, 0.1, 100);

    const boardW = board.cols * HEX_W + HEX_W / 2;
    const boardD = (board.rows - 1) * HEX_D + HEX_R * 2;
    const center = { x: (boardW - HEX_W) / 2, z: ((board.rows - 1) * HEX_D) / 2 };

    // Closer TFT camera (Chu 4/12 presentation pass): a steeper
    // 57deg tilt compresses the board's screen depth, so the fit
    // distance drops ~25% and the hex board + characters fill the
    // wide stage instead of floating in the middle half. The look
    // target shifts slightly toward the back rows so back-row heads
    // keep their headroom while front-row feet stay in frame.
    let camDist = 0;
    const fitCamera = () => {
      const w = wrap.clientWidth || 800;
      const h = wrap.clientHeight || 218;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const tilt = THREE.MathUtils.degToRad(57);
      const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const vFit = (boardD * Math.cos(tilt) + CHAR_H * 1.12) / 2 / tanHalf;
      const hFit = (boardW / 2) * 1.04 / (tanHalf * camera.aspect);
      const dist = Math.max(vFit, hFit) * 1.02;
      camDist = dist;
      camera.position.set(center.x, Math.sin(tilt) * dist, center.z + 0.18 + Math.cos(tilt) * dist);
      camera.lookAt(center.x, 0.12, center.z + 0.18);
      camera.updateProjectionMatrix();
    };
    fitCamera();
    const ro = new ResizeObserver(fitCamera);
    ro.observe(wrap);

    // Lights: warm office key + amber lamp accent (father's palette).
    scene.add(new THREE.HemisphereLight(0xfff2d9, 0x3a2440, 0.95));
    const key = new THREE.DirectionalLight(0xffdf9e, 2.0);
    key.position.set(center.x + 3, 7, center.z + 4);
    scene.add(key);
    const lamp = new THREE.PointLight(0xffb84d, 16, 14, 1.7);
    lamp.position.set(center.x - 3.4, 2.4, center.z - 2.6);
    scene.add(lamp);

    // Backdrop: office floor + back wall with arena sign.
    const gradientMap = makeGradient(3);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(boardW + 7, boardD + 6),
      new THREE.MeshToonMaterial({ color: 0x3b2654, gradientMap })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(center.x, -0.09, center.z + 0.4);
    scene.add(floor);
    const wallCanvas = document.createElement('canvas');
    wallCanvas.width = 1024;
    wallCanvas.height = 256;
    const wx2 = wallCanvas.getContext('2d')!;
    wx2.fillStyle = '#2c1a33';
    wx2.fillRect(0, 0, 1024, 256);
    wx2.fillStyle = '#3a2340';
    wx2.fillRect(0, 0, 1024, 190);
    wx2.fillStyle = '#e8b03e';
    wx2.fillRect(0, 186, 1024, 6);
    wx2.font = 'bold 54px sans-serif';
    wx2.textAlign = 'center';
    wx2.fillStyle = '#251021';
    wx2.fillRect(312, 58, 400, 92);
    wx2.strokeStyle = '#e8b03e';
    wx2.lineWidth = 6;
    wx2.strokeRect(312, 58, 400, 92);
    wx2.fillStyle = '#e8b03e';
    wx2.fillText('ĐẤU TRƯỜNG', 512, 122);
    const wallTex = new THREE.CanvasTexture(wallCanvas);
    wallTex.colorSpace = THREE.SRGBColorSpace;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(boardW + 7, 2.6), new THREE.MeshToonMaterial({ map: wallTex, gradientMap }));
    wall.position.set(center.x, 1.15, center.z - boardD / 2 - 1.7);
    scene.add(wall);

    // Hex board: instanced raised tiles, blue/red halves, ink edges,
    // no boundary line between halves (tint only).
    const half = board.rows / 2;
    const tileGeo = new THREE.CylinderGeometry(HEX_R * 0.96, HEX_R * 0.96, 0.09, 6);
    const mkTiles = (rows: number[], color: number) => {
      const mat = new THREE.MeshToonMaterial({ color, gradientMap });
      const inst = new THREE.InstancedMesh(tileGeo, mat, rows.length * board.cols);
      const m4 = new THREE.Matrix4();
      let i = 0;
      for (const row of rows) {
        for (let col = 0; col < board.cols; col++) {
          const c = hexWorld({ col, row });
          m4.makeRotationY(Math.PI / 6);
          m4.setPosition(c.x, -0.045, c.z);
          inst.setMatrixAt(i++, m4);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      scene.add(inst);
      return inst;
    };
    const enemyRows = Array.from({ length: board.rows }, (_, r) => r).filter((r) => r < half);
    const playerRows = Array.from({ length: board.rows }, (_, r) => r).filter((r) => r >= half);
    mkTiles(enemyRows, 0x6e2a3a);
    mkTiles(playerRows, 0x2a4a7a);
    // Ink hex edges (one merged LineSegments).
    {
      const pts: number[] = [];
      for (let row = 0; row < board.rows; row++) {
        for (let col = 0; col < board.cols; col++) {
          const c = hexWorld({ col, row });
          for (let e = 0; e < 6; e++) {
            const a1 = (e / 6) * Math.PI * 2 + Math.PI / 6;
            const a2 = ((e + 1) / 6) * Math.PI * 2 + Math.PI / 6;
            pts.push(
              c.x + Math.cos(a1) * HEX_R * 0.96, 0.002, c.z + Math.sin(a1) * HEX_R * 0.96,
              c.x + Math.cos(a2) * HEX_R * 0.96, 0.002, c.z + Math.sin(a2) * HEX_R * 0.96
            );
          }
        }
      }
      const eg = new THREE.BufferGeometry();
      eg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      scene.add(new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.55 })));
    }

    // Seed sim render positions (floats/projectiles read px/py).
    const seedLayout = () => {
      const layout = computeLayout(board, wrap.clientWidth || 800, wrap.clientHeight || 218);
      for (const u of sim.units) {
        if (u.px === 0 && u.py === 0) {
          const c = { x: layout.ox + u.cell.col * layout.w + (u.cell.row % 2) * (layout.w / 2) + layout.w / 2, y: layout.oy + u.cell.row * layout.h * 0.75 + layout.h / 2 };
          u.px = c.x;
          u.py = c.y;
        }
      }
      return layout;
    };
    seedLayout();

    // ---- unit views ----
    const views = new Map<number, UnitView3D>();
    let mannequin: { scene: THREE.Object3D; animations: THREE.AnimationClip[] } | null = null;
    (globalThis as unknown as { __arenaDebug?: Record<string, unknown> }).__arenaDebug = { mannequinLoaded: false, loading: true };
    void loadMannequin().then((g) => {
      if (!destroyed) mannequin = g;
      (globalThis as unknown as { __arenaDebug?: Record<string, unknown> }).__arenaDebug = { mannequinLoaded: true, clips: g.animations.length };
    }).catch((err) => {
      console.error('[Arena3D] mannequin load failed', err);
      (globalThis as unknown as { __arenaDebug?: Record<string, unknown> }).__arenaDebug = { mannequinLoaded: false, error: String(err).slice(0, 300) };
      if (!destroyed) propsRef.current.onLoadFail?.();
    });

    const makeOverlayBits = (u: ArenaUnit) => {
      const barEl = document.createElement('div');
      barEl.style.cssText =
        'position:absolute;transform:translate(-50%,-100%);width:44px;pointer-events:none;text-align:center;';
      const nameEl = document.createElement('div');
      // Secondary text −12% (Chu 4/12): names/HP numbers at 88%.
      nameEl.style.cssText = 'font:700 8.8px sans-serif;color:#fff4d6;text-shadow:0 1px 2px #09040f,0 0 3px #09040f;line-height:1.1;white-space:nowrap;';
      const hero = HERO_BY_ID[u.heroId];
      nameEl.textContent = hero ? ((propsRef.current.lang === 'vi' ? hero.nameVi : hero.name) ?? hero.name ?? '') : (u.heroId ?? '');
      const track = document.createElement('div');
      track.style.cssText = 'height:5px;background:#09040f;border:1px solid #09040f;border-radius:2px;overflow:hidden;margin-top:1px;';
      const barFill = document.createElement('div');
      barFill.style.cssText = `height:100%;background:${u.side === 'player' ? '#34c759' : '#d92b2b'};width:100%;`;
      track.appendChild(barFill);
      const manaTrack = document.createElement('div');
      manaTrack.style.cssText = 'height:3px;background:#09040f;border-radius:2px;overflow:hidden;margin-top:1px;';
      const manaFill = document.createElement('div');
      manaFill.style.cssText = 'height:100%;background:#1ccad8;width:0%;';
      manaTrack.appendChild(manaFill);
      barEl.appendChild(nameEl);
      barEl.appendChild(track);
      barEl.appendChild(manaTrack);
      overlay.appendChild(barEl);
      const pillEl = document.createElement('div');
      pillEl.style.cssText =
        'position:absolute;transform:translate(-50%,-100%);padding:1px 7px;background:rgba(9,4,15,.88);border:2px solid #ffd23f;border-radius:9px;font:800 11px sans-serif;color:#ffd23f;white-space:nowrap;pointer-events:none;display:none;z-index:3;';
      overlay.appendChild(pillEl);
      // Stem linking a staggered pill back to its caster's head.
      const stemEl = document.createElement('div');
      stemEl.style.cssText =
        'position:absolute;width:2px;background:rgba(255,210,63,.75);pointer-events:none;display:none;transform:translateX(-50%);z-index:2;';
      overlay.appendChild(stemEl);
      return { barEl, barFill, manaFill, nameEl, pillEl, stemEl };
    };

    const getView = (u: ArenaUnit): UnitView3D | null => {
      let v = views.get(u.uid);
      if (v) return v;
      if (!mannequin) return null;
      const skin = skinFor(u.heroId, u.side);
      let char: Character3D;
      try {
        char = buildCharacter3D(mannequin.scene, skin);
      } catch (err) {
        console.error('[Arena3D] buildCharacter3D failed', u.heroId, err);
        (globalThis as unknown as { __arenaDebug?: Record<string, unknown> }).__arenaDebug = { mannequinLoaded: true, buildError: String(err).slice(0, 300), heroId: u.heroId };
        return null;
      }
      const scale = CHAR_H / 1.8;
      char.root.scale.setScalar(scale);
      const c = hexWorld(u.cell);
      char.root.position.set(c.x, 0, c.z);
      scene.add(char.root);
      const mixer = new THREE.AnimationMixer(char.root);
      const actions: Record<string, THREE.AnimationAction> = {};
      const clipNames = { ...ARENA_CLIPS, attack: skin.attackClip };
      for (const [k, name] of Object.entries(clipNames)) {
        const clip = THREE.AnimationClip.findByName(mannequin.animations, name);
        if (clip) actions[k] = mixer.clipAction(clip);
      }
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.3, 0.42, 24),
        new THREE.MeshBasicMaterial({ color: u.side === 'player' ? 0x4ade80 : 0xf87171, transparent: true, opacity: 0, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(c.x, 0.02, c.z);
      scene.add(ring);
      const bubble = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 12, 8),
        new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.16, depthWrite: false })
      );
      bubble.visible = false;
      scene.add(bubble);
      const bits = makeOverlayBits(u);
      v = {
        char,
        mixer,
        actions,
        state: '',
        heading: u.side === 'player' ? Math.PI : 0,
        wx: c.x,
        wz: c.z,
        spawnAt: sim.time,
        prevHp: u.hp,
        flashUntil: 0,
        ring,
        bubble,
        ...bits,
        blinkAt: sim.time + 2 + Math.random() * 2,
        velX: 0,
        velZ: 0,
        prevCellKey: `${u.cell.col},${u.cell.row}`,
        knockUntil: 0,
        spinStart: -1,
        spinDur: 0,
        spinTurns: 0,
        spinFrom: 0,
        castSeen: 0,
        snapNext: false,
        pillSince: -1,
      };
      views.set(u.uid, v);
      playClip(v, 'idle', 0);
      return v;
    };

    const playClip = (v: UnitView3D, name: string, fade = 0.12, loop = true, timeScale = 1) => {
      const a = v.actions[name];
      if (!a) return;
      for (const k in v.actions) if (v.actions[k] !== a) v.actions[k].fadeOut(fade);
      a.reset();
      a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      a.clampWhenFinished = !loop;
      a.timeScale = timeScale;
      a.fadeIn(fade);
      a.play();
    };

    // Projectiles pool (shared geometry; one material per slot for
    // per-projectile color).
    const projPool: THREE.Mesh[] = [];
    const projGeo = new THREE.SphereGeometry(0.07, 8, 6);
    const getProj = (i: number): THREE.Mesh => {
      let m = projPool[i];
      if (!m) {
        m = new THREE.Mesh(projGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
        scene.add(m);
        projPool[i] = m;
      }
      return m;
    };

    // Float overlay pool (damage numbers — main text, full size).
    interface FloatEl { el: HTMLDivElement; bornAt: number; wx: number; wz: number }
    const floatPool: FloatEl[] = [];
    const seenFloats = new Set<object>();

    const v3 = new THREE.Vector3();
    const project = (x: number, y: number, z: number): { x: number; y: number; behind: boolean } => {
      v3.set(x, y, z).project(camera);
      return {
        x: (v3.x * 0.5 + 0.5) * wrap.clientWidth,
        y: (-v3.y * 0.5 + 0.5) * wrap.clientHeight,
        behind: v3.z > 1,
      };
    };

    let raf = 0;
    let pillsShown = 0;
    let last = performance.now();
    let fpsAvg = 0;
    let simAcc = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const frameDt = (now - last) / 1000;
      last = now;
      fpsAvg = fpsAvg * 0.92 + (frameDt > 0 ? 1 / frameDt : 0) * 0.08;
      // Fixed-timestep sim: battle time tracks real time even when the
      // frame rate dips (a clamped per-frame dt would slow-mo the
      // whole 90s battle on low-end devices).
      const STEP = 1 / 30;
      simAcc += Math.min(0.5, frameDt) * propsRef.current.speedMult;
      let steps = 0;
      while (simAcc >= STEP && steps < 12) {
        sim.tick(STEP);
        simAcc -= STEP;
        steps++;
      }
      if (steps === 12) simAcc = 0;
      const dt = steps * STEP;
      const rawDt = Math.min(0.05, frameDt);
      for (const ev of sim.events.splice(0)) propsRef.current.onEvent(ev);
      if (sim.ended && sim.winner && !finishSent) {
        finishSent = true;
        propsRef.current.onFinish(sim.winner, sim);
      }
      const layout = seedLayout();
      const time = sim.time;

      // Maintain sim px/py (floats + projectiles read them).
      for (const u of sim.units) {
        const cur = { x: layout.ox + u.cell.col * layout.w + (u.cell.row % 2) * (layout.w / 2) + layout.w / 2, y: layout.oy + u.cell.row * layout.h * 0.75 + layout.h / 2 };
        let tx = cur.x;
        let ty = cur.y;
        if (u.path.length > 0) {
          const n = u.path[0];
          const nx = layout.ox + n.col * layout.w + (n.row % 2) * (layout.w / 2) + layout.w / 2;
          const ny = layout.oy + n.row * layout.h * 0.75 + layout.h / 2;
          tx = cur.x + (nx - cur.x) * Math.min(1, u.moveProgress);
          ty = cur.y + (ny - cur.y) * Math.min(1, u.moveProgress);
        }
        const k = Math.min(1, dt * 14);
        u.px += (tx - u.px) * k;
        u.py += (ty - u.py) * k;
      }

      // Units.
      const pillCands: { v: UnitView3D; x: number; y: number }[] = [];
      const byUid = new Map(sim.units.map((u) => [u.uid, u]));
      for (const u of sim.units) {
        const v = getView(u);
        if (!v) continue;
        // World target from cell + path interpolation.
        const cur = hexWorld(u.cell);
        let tx = cur.x;
        let tz = cur.z;
        if (u.path.length > 0) {
          const n = hexWorld(u.path[0]);
          tx = cur.x + (n.x - cur.x) * Math.min(1, u.moveProgress);
          tz = cur.z + (n.z - cur.z) * Math.min(1, u.moveProgress);
        }
        // Knockback/pull detection: sim teleports the cell (path
        // cleared) — a cell change with no path while alive means
        // displacement, not walking.
        const cellKey = `${u.cell.col},${u.cell.row}`;
        if (cellKey !== v.prevCellKey) {
          if (!u.dead && u.path.length === 0 && time - v.spawnAt > 0.6) v.knockUntil = time + 0.5;
          v.prevCellKey = cellKey;
        }
        if (v.snapNext) {
          v.wx = tx;
          v.wz = tz;
          v.snapNext = false;
        }
        const k = Math.min(1, rawDt * 12);
        const dx = tx - v.wx;
        const dz = tz - v.wz;
        const stepX = dx * k;
        const stepZ = dz * k;
        v.wx += stepX;
        v.wz += stepZ;
        if (rawDt > 0) {
          v.velX = v.velX * 0.6 + (stepX / rawDt) * 0.4;
          v.velZ = v.velZ * 0.6 + (stepZ / rawDt) * 0.4;
        }
        const moving = Math.hypot(dx, dz) > 0.02 && u.path.length > 0;
        // Bench drop-in.
        const age = time - v.spawnAt;
        const drop = u.fromBench && age < 0.4 ? (1 - age / 0.4) * 1.1 : 0;
        v.char.root.position.set(v.wx, drop, v.wz);
        const ringMat = v.ring.material as THREE.MeshBasicMaterial;
        if (u.fromBench && age < 0.7) {
          ringMat.color.setHex(u.side === 'player' ? 0x4ade80 : 0xf87171);
          ringMat.opacity = 0.75 * (1 - age / 0.7);
          const rs = 0.6 + (age / 0.7) * 0.9;
          v.ring.scale.set(rs, rs, 1);
          v.ring.position.set(v.wx, 0.02, v.wz);
        } else if (!u.dead && time < u.castUntil) {
          // Caster highlight: pulsing gold/rose ring under the unit
          // casting, paired with its skill-name pill overhead.
          ringMat.color.setHex(u.side === 'player' ? 0xffd23f : 0xfb7185);
          ringMat.opacity = 0.65 + Math.sin(time * 10 + u.uid) * 0.25;
          const rs = 1.12 + Math.sin(time * 10 + u.uid) * 0.08;
          v.ring.scale.set(rs, rs, 1);
          v.ring.position.set(v.wx, 0.02, v.wz);
        } else ringMat.opacity = 0;
        v.char.shadow.material && ((v.char.shadow.material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - drop * 0.4));
        v.char.shadow.scale.setScalar(1 - drop * 0.25);

        // ---- Facing mechanism (Chu 4/12) ----
        // Heading always follows the CURRENT action: spin skills
        // rotate the root for real; knockback keeps eyes on the
        // fight; walking faces the velocity (advance, flank,
        // retreat, return to center); fighting faces the target;
        // bench drop-ins turn toward the fight; idle faces the
        // nearest living enemy. No heading is fixed by side — the
        // opening stance (player backs to the viewer, enemy facing
        // them) emerges from spawn heading + nearest-enemy rule.
        // Turns are rate-limited so 180° reversals swing smoothly.
        const target = u.targetUid != null ? byUid.get(u.targetUid) : undefined;
        const posOf = (o: ArenaUnit) => {
          const ov = views.get(o.uid);
          return ov ? { x: ov.wx, z: ov.wz } : hexWorld(o.cell);
        };
        const foes = sim.units.filter((o) => o.side !== u.side && !o.dead);
        const nearestFoe = foes.length
          ? foes.reduce((a, b) => {
              const pa = posOf(a);
              const pb = posOf(b);
              return Math.hypot(pa.x - v.wx, pa.z - v.wz) < Math.hypot(pb.x - v.wx, pb.z - v.wz) ? a : b;
            })
          : undefined;
        const fightCenter = foes.length
          ? foes.reduce((acc, o) => { const p = posOf(o); return { x: acc.x + p.x / foes.length, z: acc.z + p.z / foes.length }; }, { x: 0, z: 0 })
          : center;
        // Spin-skill trigger on cast start (role-based: brawler /
        // assassin / mage casts whirl; others face the target).
        if (!u.dead && u.castUntil > v.castSeen && time < u.castUntil) {
          v.castSeen = u.castUntil;
          if (u.role === 'brawler' || u.role === 'assassin' || u.role === 'mage') {
            v.spinStart = time;
            v.spinDur = Math.max(0.3, u.castUntil - time);
            v.spinTurns = u.role === 'brawler' ? 2 : 1;
            v.spinFrom = v.heading;
          }
        }
        const spinning = v.spinStart >= 0 && time - v.spinStart < v.spinDur && !u.dead;
        if (spinning) {
          const pr = (time - v.spinStart) / v.spinDur;
          v.heading = v.spinFrom + pr * v.spinTurns * Math.PI * 2;
          v.char.root.rotation.y = v.heading;
        } else {
          let wantHeading = v.heading;
          if (time < v.knockUntil) {
            const look = target && !target.dead ? posOf(target) : fightCenter;
            wantHeading = Math.atan2(look.x - v.wx, look.z - v.wz);
          } else if (moving && Math.hypot(v.velX, v.velZ) > 0.15) {
            wantHeading = Math.atan2(v.velX, v.velZ);
          } else if (target && !target.dead) {
            const tp = posOf(target);
            wantHeading = Math.atan2(tp.x - v.wx, tp.z - v.wz);
          } else if (u.fromBench && time - v.spawnAt < 0.6) {
            wantHeading = Math.atan2(fightCenter.x - v.wx, fightCenter.z - v.wz);
          } else if (nearestFoe) {
            const tp = posOf(nearestFoe);
            wantHeading = Math.atan2(tp.x - v.wx, tp.z - v.wz);
          } else if (!sim.ended) {
            wantHeading = Math.atan2(center.x - v.wx, center.z - v.wz);
          }
          let dh = wantHeading - v.heading;
          while (dh > Math.PI) dh -= Math.PI * 2;
          while (dh < -Math.PI) dh += Math.PI * 2;
          const maxTurn = 7.5 * rawDt; // rad/s cap — smooth swings
          v.heading += Math.max(-maxTurn, Math.min(maxTurn, dh));
          v.char.root.rotation.y = v.heading;
        }

        // State machine from sim fields.
        const stunned = time < u.stunUntil || time < u.frozenUntil;
        const casting = time < u.castUntil;
        const attacking = time < u.attackAnimUntil;
        const hpDropped = u.hp < v.prevHp - 0.5;
        if (hpDropped) v.flashUntil = time + 0.22;
        v.prevHp = u.hp;
        let st = 'idle';
        if (u.dead) st = 'death';
        else if (sim.ended && sim.winner === u.side) st = 'win';
        else if (stunned) st = 'stun';
        else if (casting || attacking) st = 'attack';
        else if (time < v.flashUntil) st = 'hit';
        else if (moving) st = 'walk';
        if (st !== v.state) {
          v.state = st;
          if (st === 'idle') { playClip(v, 'idle'); v.char.setExpression('normal'); v.char.stars.visible = false; }
          if (st === 'walk') { playClip(v, 'walk'); v.char.setExpression('normal'); v.char.stars.visible = false; }
          if (st === 'attack') {
            const clip = v.actions.attack;
            const dur = clip ? clip.getClip().duration : 0.5;
            playClip(v, 'attack', 0.07, false, Math.max(0.7, dur / 0.5));
            v.char.setExpression('determined');
            v.char.stars.visible = false;
          }
          if (st === 'hit') { playClip(v, 'hit', 0.05, false); v.char.setExpression('pain'); v.char.stars.visible = false; }
          if (st === 'stun') { playClip(v, 'stun', 0.1, true); v.char.setExpression('stunned'); v.char.stars.visible = true; }
          if (st === 'death') { playClip(v, 'death', 0.1, false); v.char.setExpression('fallen'); v.char.stars.visible = false; }
          if (st === 'win') { playClip(v, 'win'); v.char.setExpression('win'); v.char.stars.visible = false; }
        }
        if (st === 'stun') {
          v.char.root.rotation.z = Math.sin(time * 3.2 + u.uid) * 0.06;
          // Stars are one merged mesh; spin it around the head.
          const spin = v.char.stars.children[0];
          if (spin) {
            spin.rotation.y = time * 3.4;
            spin.position.y = Math.sin(time * 5 + u.uid) * 0.02;
          }
        } else v.char.root.rotation.z = 0;
        // Blink when calm.
        if ((st === 'idle' || st === 'walk') && time > v.blinkAt) {
          v.char.setExpression('blink');
          v.blinkAt = time + 2.4 + Math.random() * 2;
          setTimeout(() => { if (v.state === 'idle' || v.state === 'walk') v.char.setExpression('normal'); }, 130);
        }
        // Frozen tint + hit flash via material color multiplier.
        const frozen = time < u.frozenUntil;
        v.char.root.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && (m.material as THREE.MeshToonMaterial).isMeshToonMaterial) {
            const mat = m.material as THREE.MeshToonMaterial;
            if (time < v.flashUntil) mat.emissive.setHex(0x662222);
            else if (casting && !u.dead) mat.emissive.setHex(0x3a2a05);
            else mat.emissive.setHex(0x000000);
            mat.color.setHex(frozen ? 0x9fd8ff : 0xffffff);
          }
        });
        // Shield bubble.
        v.bubble.visible = !u.dead && u.shield > 0 && time < u.shieldUntil;
        if (v.bubble.visible) v.bubble.position.set(v.wx, 0.55, v.wz);
        v.mixer.update(dt);
        v.char.applyProportions();

        // Overlay: bars + skill pill.
        const head = new THREE.Vector3();
        v.char.bones.Head?.getWorldPosition(head);
        const p = project(head.x, head.y + 0.34, head.z);
        v.barEl.style.display = p.behind || u.dead ? 'none' : 'block';
        v.barEl.style.left = `${p.x}px`;
        v.barEl.style.top = `${p.y}px`;
        v.barFill.style.width = `${Math.max(0, (u.hp / u.maxHp) * 100)}%`;
        v.manaFill.style.width = `${Math.min(100, u.mana)}%`;
        if (casting && !u.dead) {
          const hero = HERO_BY_ID[u.heroId];
          v.pillEl.textContent = hero ? (propsRef.current.lang === 'vi' ? hero.skillNameVi : hero.skillName).toUpperCase() : '';
          if (v.pillSince < 0) v.pillSince = time;
          // Placement runs after the unit loop (newest casts first,
          // capped, collision-resolved) — collect candidates here.
          pillCands.push({ v, x: p.x, y: p.y - 16 });
        } else {
          v.pillSince = -1;
          v.pillEl.style.display = 'none';
          v.stemEl.style.display = 'none';
        }
      }

      // Skill pills: newest casts first, at most MAX_SKILL_PILLS on
      // screen; each pill sits over its caster and is pushed up
      // (with a stem back to the caster) until it clears the pills
      // already placed, so simultaneous casts never overlap.
      pillCands.sort((a, b) => b.v.pillSince - a.v.pillSince);
      const placedPills: { x: number; y: number; w: number }[] = [];
      pillsShown = 0;
      for (const c of pillCands) {
        if (placedPills.length >= MAX_SKILL_PILLS) {
          c.v.pillEl.style.display = 'none';
          c.v.stemEl.style.display = 'none';
          continue;
        }
        const wEst = Math.max(64, (c.v.pillEl.textContent?.length ?? 6) * 6.8 + 18);
        let px = c.x;
        let py = c.y;
        for (let step = 0; step < 6; step++) {
          const hit = placedPills.find((q) => Math.abs(q.x - px) < (q.w + wEst) / 2 + 6 && Math.abs(q.y - py) < 19);
          if (!hit) break;
          py = hit.y - 19;
        }
        px = Math.max(wEst / 2 + 2, Math.min(wrap.clientWidth - wEst / 2 - 2, px));
        py = Math.max(16, py);
        placedPills.push({ x: px, y: py, w: wEst });
        pillsShown++;
        const age = time - c.v.pillSince;
        const pop = 1 + Math.sin(Math.min(1, Math.max(0, age) / 0.18) * Math.PI) * 0.22;
        c.v.pillEl.style.display = 'block';
        c.v.pillEl.style.left = `${px}px`;
        c.v.pillEl.style.top = `${py}px`;
        c.v.pillEl.style.transform = `translate(-50%,-100%) scale(${pop})`;
        const stemH = c.y + 2 - py;
        if (stemH > 6) {
          c.v.stemEl.style.display = 'block';
          c.v.stemEl.style.left = `${px}px`;
          c.v.stemEl.style.top = `${py}px`;
          c.v.stemEl.style.height = `${stemH}px`;
        } else c.v.stemEl.style.display = 'none';
      }

      // Projectiles.
      sim.projectiles.forEach((pr, i) => {
        const m = getProj(i);
        const from = byUid.get(pr.fromUid);
        const to = byUid.get(pr.toUid);
        const fv = from ? views.get(from.uid) : undefined;
        const tv = to ? views.get(to.uid) : undefined;
        if (!fv || !tv) {
          m.visible = false;
          return;
        }
        const t = Math.min(1, (time - pr.bornAt) / Math.max(0.05, pr.travelSec));
        m.visible = true;
        (m.material as THREE.MeshBasicMaterial).color.set(pr.color);
        m.position.set(
          fv.wx + (tv.wx - fv.wx) * t,
          0.62 + Math.sin(t * Math.PI) * 0.35,
          fv.wz + (tv.wz - fv.wz) * t
        );
      });
      for (let i = sim.projectiles.length; i < projPool.length; i++) projPool[i].visible = false;

      // Floats (HTML overlay).
      for (const f of sim.floats) {
        if (seenFloats.has(f)) continue;
        seenFloats.add(f);
        let fe = floatPool.find((x) => time - x.bornAt > 1.15);
        if (!fe) {
          const el = document.createElement('div');
          el.style.cssText = 'position:absolute;transform:translate(-50%,-50%);font-weight:900;pointer-events:none;text-shadow:0 2px 0 #09040f,0 0 4px #09040f;white-space:nowrap;';
          overlay.appendChild(el);
          fe = { el, bornAt: f.bornAt, wx: 0, wz: 0 };
          floatPool.push(fe);
        }
        fe.bornAt = f.bornAt;
        // Board px → world (inverse of hexCenter layout).
        const rowF = (f.y - layout.oy - layout.h / 2) / (layout.h * 0.75);
        const colF = (f.x - layout.ox - layout.w / 2) / layout.w - (Math.round(rowF) % 2) * 0.5;
        fe.wx = colF * HEX_W + (Math.round(rowF) % 2) * (HEX_W / 2);
        fe.wz = rowF * HEX_D;
        fe.el.textContent = f.text;
        fe.el.style.color = f.color;
        fe.el.style.fontSize = f.big ? '19px' : '15px';
        fe.el.style.display = 'block';
      }
      for (const fe of floatPool) {
        const age = time - fe.bornAt;
        if (age > 1.15) {
          fe.el.style.display = 'none';
          continue;
        }
        const pop = 1 + Math.sin(Math.min(1, age / 0.16) * Math.PI) * 0.18;
        const p = project(fe.wx, CHAR_H + 0.25 + age * 0.55, fe.wz);
        fe.el.style.left = `${p.x}px`;
        fe.el.style.top = `${p.y}px`;
        fe.el.style.transform = `translate(-50%,-50%) scale(${pop})`;
        fe.el.style.opacity = `${Math.max(0, 1 - age / 1.1)}`;
      }

      lamp.intensity = 15 + Math.sin(time * 7.3) * 0.8;
      renderer.render(scene, camera);
      (window as unknown as { __arena3d?: unknown }).__arena3d = {
        debug: {
          // Evidence capture: render one frame and return the canvas
          // pixels directly (headless screenshot surfaces can lag
          // behind slow SwiftShader frames).
          captureCanvas: () => {
            renderer.render(scene, camera);
            const rect = canvas.getBoundingClientRect();
            return { url: canvas.toDataURL('image/png'), rect: [rect.x, rect.y, rect.width, rect.height] };
          },
          units: () =>
            sim.units.map((u) => ({
              uid: u.uid, heroId: u.heroId, side: u.side, role: u.role,
              cell: { ...u.cell }, hp: Math.round(u.hp), dead: u.dead,
              targetUid: u.targetUid, fromBench: u.fromBench,
              heading: views.get(u.uid) ? Math.round(views.get(u.uid)!.heading * 100) / 100 : null,
            })),
          kill: (uid: number) => {
            const u = byUid.get(uid);
            if (u && !u.dead) (sim as unknown as { kill(t: ArenaUnit, s: ArenaUnit): void }).kill(u, u);
          },
          teleport: (uid: number, col: number, row: number, snap = true) => {
            const u = byUid.get(uid);
            if (!u) return;
            u.cell = { col, row };
            u.path = [];
            const v = views.get(uid);
            if (v) {
              v.prevCellKey = `${col},${row}`;
              if (snap) v.snapNext = true;
            }
          },
          knock: (uid: number, fromUid: number) => {
            const t = byUid.get(uid);
            const f = byUid.get(fromUid);
            if (t && f) (sim as unknown as { knockback(a: ArenaUnit, b: ArenaUnit): void }).knockback(f, t);
          },
          castNow: (uid: number) => {
            const u = byUid.get(uid);
            if (u) u.mana = 100;
          },
          endgame: () => {
            const pa = sim.units.find((u) => u.side === 'player' && u.role === 'assassin' && !u.dead)
              ?? sim.units.find((u) => u.side === 'player' && !u.dead);
            const ea = sim.units.find((u) => u.side === 'enemy' && u.role === 'assassin' && !u.dead)
              ?? sim.units.find((u) => u.side === 'enemy' && !u.dead);
            for (const u of sim.units) {
              if (u !== pa && u !== ea && !u.dead) (sim as unknown as { kill(t: ArenaUnit, s: ArenaUnit): void }).kill(u, u);
            }
            // Cross the assassins: each stands deep in the other's half.
            if (pa) { pa.cell = { col: 1, row: 0 }; pa.path = []; const v = views.get(pa.uid); if (v) { v.prevCellKey = '1,0'; v.snapNext = true; } }
            if (ea) { ea.cell = { col: board.cols - 2, row: board.rows - 1 }; ea.path = []; const v = views.get(ea.uid); if (v) { v.prevCellKey = `${board.cols - 2},${board.rows - 1}`; v.snapNext = true; } }
            return { player: pa?.uid, enemy: ea?.uid };
          },
        },
        stats: () => ({
          fps: Math.round(fpsAvg),
          camDist: Math.round(camDist * 100) / 100,
          pillsShown,
          calls: renderer.info.render.calls,
          tris: renderer.info.render.triangles,
          units: sim.units.length,
          time: Math.round(sim.time * 10) / 10,
          ready: Boolean(mannequin),
        }),
      };
      (window as unknown as { __pixiReady?: boolean }).__pixiReady = Boolean(mannequin);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      destroyed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.dispose();
      overlay.innerHTML = '';
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          const mat = m.material as THREE.Material | THREE.Material[];
          (Array.isArray(mat) ? mat : [mat]).forEach((x) => x.dispose());
        }
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, player, enemy]);

  return (
    <div ref={wrapRef} className="relative w-full h-full overflow-hidden">
      <canvas ref={canvasRef} className="block w-full h-full" style={{ touchAction: 'none' }} />
      <div ref={overlayRef} className="absolute inset-0 overflow-hidden pointer-events-none" />
    </div>
  );
};
