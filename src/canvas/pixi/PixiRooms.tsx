// PixiJS rooms stage: WebGL replacement for the Canvas2D
// renderHorizontalRooms path. Same inputs (sim refs + GameState), same
// world geometry (ROOM_W/ROOM_H, camera, hitboxes), same painter's
// depth order (back floor first, front occludes). RoomsViewport keeps
// owning pointer handling, the camera targets and the income bar DOM;
// this component only renders the stage into its canvas.

import React, { useEffect, useRef } from 'react';
import { Application, BitmapText, Container, Graphics, Sprite, Text, TextStyle } from 'pixi.js';
import { GameState, RoomId } from '../../types/game';
import { ROOMS } from '../../data/rooms';
import { HERO_BY_ID } from '../../data/heroes';
import { ENEMY_BY_ID } from '../../data/enemies';
import {
  LiveEnemySim,
  LiveStaffSim,
  RoomFloatText,
  RoomFxRing,
  RoomHitbox,
  ROOM_FLOOR_BACK_Y,
  ROOM_FLOOR_SPAN,
  ROOM_H,
  ROOM_STRIDE,
  ROOM_W,
  StageProjectile,
  TrapSim,
  roomFloorY,
  roomStageScale,
} from '../roomsRenderer';
import {
  CHAR_EYE,
  ENEMY_SPRITE_FOLDER,
  HERO_SPRITE_FOLDER,
  PET_SPRITE_FOLDER,
  hasHeroFrameSet,
  heroFramePath,
  heroMotionFramePath,
  resolveAvailablePose,
  selectPose,
} from '../artManifest';
import { getPixiApp, releasePixiApp, resizePixiApp } from './PixiApp';
import { getTexture, loadAtlas, loadTextureLoose, atlasFrameCount } from './atlas';
import { FLOAT_FONT, bitmapFontsReady, ensureBitmapFonts } from './bitmapFont';
import { CharacterView, CharacterViewState } from './CharacterView';
import { createCharacterView } from './createCharacterView';
import { RoomArt, buildLockedRoomArt, buildRoomArt } from './roomArt';

export interface PixiRoomsProps {
  state: GameState;
  canvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  staffSimsRef: React.MutableRefObject<LiveStaffSim[]>;
  enemySimsRef: React.MutableRefObject<LiveEnemySim[]>;
  trapSimsRef: React.MutableRefObject<Record<string, TrapSim>>;
  floatsRef: React.MutableRefObject<RoomFloatText[]>;
  roomRatesRef?: React.MutableRefObject<number[]>;
  ringsRef: React.MutableRefObject<RoomFxRing[]>;
  projectilesRef: React.MutableRefObject<StageProjectile[]>;
  cameraXRef: React.MutableRefObject<number>;
  targetCamXRef: React.MutableRefObject<number>;
  dragRef: { current: { active: boolean } };
  hitboxesRef: React.MutableRefObject<RoomHitbox[]>;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
  className?: string;
}

const INK = 0x09040f;

function cssHex(css: string): number {
  const n = parseInt(css.replace('#', ''), 16);
  return Number.isNaN(n) ? 0xffffff : n;
}

interface RoomSlot {
  art: RoomArt;
  signature: string;
}

class PixiRoomsScene {
  private app: Application;
  private props: PixiRoomsProps;
  private getState: () => GameState;
  private world = new Container();
  private roomsLayer = new Container();
  /** Shared per-frame Graphics under actors: room dynamics + shadows. */
  private dynG = new Graphics();
  private actorsLayer = new Container();
  private lightsLayer = new Container();
  /** Shared per-frame Graphics over actors: FX rings, shots, bars. */
  private fxG = new Graphics();
  private floatsLayer = new Container();
  private rooms = new Map<number, RoomSlot>();
  private actors = new Map<string, CharacterView>();
  private roomLights = new Map<number, Sprite[]>();
  private floatPool: (BitmapText | Text)[] = [];
  private starPool: BitmapText[] = [];
  private frames = 0;
  /** Frames where a contact shadow was held back because the
   *  actor's body had not loaded yet (orphan-shadow guard). */
  private shadowsHeld = 0;
  /** Per-actor intro scheduling (room time): next intro start +
   *  end of the intro currently playing, if any. */
  private introTimers = new Map<string, { nextAt: number; until: number }>();
  /** Frame-set heroes: presentation start times for one-shot cycles
   *  (attack 10 frames / hurt 4 frames) keyed by actor. */
  private frameCycleTimers = new Map<string, { attackUntilSeen: number; attackStart: number; hitUntilSeen: number; hurtStart: number }>();
  /** Wave-clear celebrate: room time the last alert ended, or -1
   *  when no wave has ended yet. Staff play the celebrate strip
   *  once (~0.72s) after this moment. */
  private prevAlertActive = false;
  private celebrateStart = -1;
  destroyed = false;

  constructor(app: Application, props: PixiRoomsProps, getState: () => GameState) {
    this.app = app;
    this.props = props;
    this.getState = getState;
    this.actorsLayer.sortableChildren = true;
    this.world.addChild(
      this.roomsLayer,
      this.dynG,
      this.actorsLayer,
      this.lightsLayer,
      this.fxG,
      this.floatsLayer
    );
    app.stage.addChild(this.world);
    // Floating numbers: BitmapText batches all glyphs into one draw
    // call; plain Text is the fallback when the bitmap font is absent.
    for (let i = 0; i < 40; i++) {
      const text: BitmapText | Text = bitmapFontsReady()
        ? new BitmapText({ text: '', style: { fontFamily: FLOAT_FONT, fontSize: 18 } })
        : new Text({
            text: '',
            textureStyle: { scaleMode: 'linear' }, // text exception, see bitmapFont.ts
            style: new TextStyle({
              fontFamily: '"SVN-Retron2000", sans-serif',
              fontSize: 18,
              fontWeight: '800',
              fill: 0xffffff,
              stroke: { color: INK, width: 3.5 },
              align: 'center',
            }),
          });
      text.anchor.set(0.5, 0.5);
      text.visible = false;
      this.floatPool.push(text);
      this.floatsLayer.addChild(text);
    }
    if (bitmapFontsReady()) {
      for (let i = 0; i < 12; i++) {
        const star = new BitmapText({
          text: '★',
          style: { fontFamily: FLOAT_FONT, fontSize: 14 },
        });
        star.anchor.set(0.5, 0.5);
        star.tint = 0xffd23f;
        star.visible = false;
        this.starPool.push(star);
        this.floatsLayer.addChild(star);
      }
    }
  }

  private syncRoomLights(i: number, rx: number, points: { x: number; y: number }[], time: number): void {
    let sprites = this.roomLights.get(i);
    if (!sprites) {
      sprites = [];
      this.roomLights.set(i, sprites);
    }
    const tex = getTexture('vfx/light_01.png');
    while (sprites.length < points.length && tex) {
      const s = new Sprite(tex);
      s.anchor.set(0.5, 0.5);
      s.width = 230;
      s.height = 230;
      s.tint = 0xffb703;
      s.blendMode = 'add';
      sprites.push(s);
      this.lightsLayer.addChild(s);
    }
    const pulse = 0.3 + Math.sin(time * 2.2) * 0.05;
    sprites.forEach((s, idx) => {
      const p = points[idx];
      s.visible = !!p;
      if (p) {
        s.position.set(Math.round(rx + p.x), Math.round(p.y));
        s.alpha = pulse;
      }
    });
  }

  private ensureRoomArt(i: number, signature: string, build: () => RoomArt): RoomArt {
    const slot = this.rooms.get(i);
    if (slot && slot.signature === signature) return slot.art;
    if (slot) {
      this.roomsLayer.removeChild(slot.art.container);
      slot.art.destroy();
    }
    const art = build();
    art.container.position.set(i * ROOM_STRIDE + 18, 0);
    this.roomsLayer.addChild(art.container);
    this.rooms.set(i, { art, signature });
    return art;
  }

  private actorView(key: string): CharacterView {
    let view = this.actors.get(key);
    if (!view) {
      view = createCharacterView();
      this.actors.set(key, view);
      this.actorsLayer.addChild(view.container);
    }
    return view;
  }

  /** Floor depth 0 (back lane) .. 1 (front lane) from a feet y. */
  private depthOf(feetY: number): number {
    return Math.max(0, Math.min(1, (feetY - ROOM_FLOOR_BACK_Y) / ROOM_FLOOR_SPAN));
  }

  /** Soft contact shadow: darker + larger on front lanes, paler behind. */
  private drawContactShadow(x: number, feetY: number, baseRx: number): void {
    const d = this.depthOf(feetY);
    const alpha = 0.26 + 0.24 * d;
    const rx = baseRx * (0.82 + 0.3 * d);
    const ry = 5 + 3.5 * d;
    this.dynG.ellipse(x, feetY + 3, rx * 1.28, ry * 1.3).fill({ color: 0x05020a, alpha: alpha * 0.4 });
    this.dynG.ellipse(x, feetY + 3, rx, ry).fill({ color: 0x05020a, alpha });
  }

  /** Warm lamp light reaching a point, 0..1 (radial falloff per lamp). */
  private lightAt(x: number, y: number, lamps: { x: number; y: number }[]): number {
    let best = 0;
    for (const l of lamps) {
      const dist = Math.hypot(x - l.x, y - l.y);
      best = Math.max(best, Math.max(0, 1 - dist / 300));
    }
    return best;
  }

  /** Test hook: park the camera (parallax verification screenshots). */
  debugSetCamera(x: number): void {
    this.props.cameraXRef.current = x;
    this.props.targetCamXRef.current = x;
  }

  private drawBars(
    x: number,
    feetY: number,
    heightPx: number,
    hpRatio: number,
    manaRatio: number,
    stacks: number
  ): void {
    if (hpRatio >= 1 && manaRatio <= 0.05 && stacks <= 0) return;
    const g = this.fxG;
    const topY = feetY - heightPx - 8;
    const bw = 44;
    g.rect(x - bw / 2 - 1, topY, bw + 2, 10).fill(INK);
    g.rect(x - bw / 2, topY + 1, Math.round(bw * Math.max(0, hpRatio)), 5)
      .fill(hpRatio > 0.4 ? 0x34c759 : 0xe53935);
    g.rect(x - bw / 2, topY + 7, Math.round(bw * Math.min(1, manaRatio)), 2).fill(0x38bdf8);
    for (let i = 0; i < Math.min(5, stacks); i++) {
      g.rect(x - bw / 2 + i * 9, topY + 11, 7, 3).fill(0xffb703);
    }
  }

  update(dt: number, time: number): void {
    if (this.destroyed) return;
    const p = this.props;
    const canvasEl = p.canvasRef.current;
    if (canvasEl) resizePixiApp(this.app, canvasEl);
    const state = this.getState();
    const viewW = this.app.screen.width;
    const viewH = this.app.screen.height;
    if (!p.dragRef.current.active) {
      p.cameraXRef.current +=
        (p.targetCamXRef.current - p.cameraXRef.current) * Math.min(1, dt * 10);
    }
    const cameraX = p.cameraXRef.current;
    const scale = roomStageScale(viewW, viewH);
    // Center vertically inside the free stage area between top and bottom bars.
    const topOffset = Math.max(0, Math.round((viewH - ROOM_H * scale) / 2));
    this.world.scale.set(scale, scale);
    // Camera snapped to whole screen px: a fractional offset would
    // resample every backdrop/sprite off-grid and smear pixel edges
    // (hitboxes below keep the exact cameraX for pointer math).
    this.world.position.set(Math.round(-cameraX * scale), topOffset);

    const hitboxes: RoomHitbox[] = [];
    const lang = state.language;
    const country = state.activeCountry;
    const petIds = state.branches[country]?.equippedPets ?? [];
    const firstLockedIdx = state.rooms.findIndex((r) => !r.unlocked);
    const cacheRes = this.app.renderer.resolution;
    const seenActors = new Set<string>();

    this.dynG.clear();
    this.fxG.clear();
    const starSpots: { x: number; y: number }[] = [];

    const alertActive = p.enemySimsRef.current.some((e) => e.hp > 0);
    // Wave cleared (alert on -> off): staff celebrate once. No
    // celebrate at boot (prevAlertActive starts false).
    if (this.prevAlertActive && !alertActive) this.celebrateStart = time;
    this.prevAlertActive = alertActive;
    for (let i = 0; i < ROOMS.length; i++) {
      const def = ROOMS[i];
      const st = state.rooms[i];
      const rx = i * ROOM_STRIDE + 18;
      const screenLeft = (rx - cameraX) * scale;
      const screenRight = screenLeft + ROOM_W * scale;
      const slot = this.rooms.get(i);
      if (screenRight < -80 || screenLeft > viewW + 80) {
        if (slot) slot.art.container.visible = false;
    if (def.id === 'gate') slot?.art.resetGateWalk?.();
        this.syncRoomLights(i, rx, [], time);
        continue;
      }

      const rel = rx + ROOM_W / 2 - (cameraX + viewW / (2 * scale));

      if (!st.unlocked) {
        const isFrontier = i === firstLockedIdx;
        const art = this.ensureRoomArt(i, `locked|${lang}|${isFrontier}`, () =>
          buildLockedRoomArt(def, i, isFrontier, lang, cacheRes)
        );
        art.container.visible = true;
        art.setParallax(rel);
        art.updateScenicDynamic(time, alertActive);
        art.drawDynamic(this.dynG, rx, time, false, i === state.activeRoomIndex);
        this.syncRoomLights(i, rx, [], time);
        hitboxes.push({
          kind: 'locked_room',
          roomId: def.id,
          roomIndex: i,
          screenX: (rx - cameraX) * scale,
          screenY: topOffset,
          w: ROOM_W * scale,
          h: ROOM_H * scale,
        });
        continue;
      }

      const art = this.ensureRoomArt(
        i,
        `room|${country}|${lang}|${st.trapLevel}`,
        () => buildRoomArt(def, st, lang, country, cacheRes)
      );
      art.container.visible = true;
      art.setParallax(rel);
      art.updateScenicDynamic(time, alertActive);
      art.drawDynamic(this.dynG, rx, time, false, i === state.activeRoomIndex);
      this.syncRoomLights(i, rx, art.lampPoints, time);
      const lampsWorld = art.lampPoints.map((pt) => ({ x: rx + pt.x, y: 120 }));

      const isGate = def.id === 'gate';
      if (isGate) continue;

      // Staff
      for (const s of p.staffSimsRef.current) {
        if (s.roomId !== def.id) continue;
        const heroDef = HERO_BY_ID[s.heroId];
        if (!heroDef) continue;
        const key = `s:${s.heroId}`;
        seenActors.add(key);
        const view = this.actorView(key);
        const sx = rx + s.x;
        const feetY = s.y;
        const casting = time < s.castUntil && !s.knockedOut;
        const pose = selectPose({
          knockedOut: s.knockedOut,
          stunned: time < s.stunUntil || time < s.boundUntil,
          casting,
          castPhase: 0.5,
          attacking: time < s.attackAnimUntil,
          attackPhase: 0.5,
          arena: s.dir === 1,
        });
        const folder = HERO_SPRITE_FOLDER[s.heroId];
        const resolvedPose = resolveAvailablePose(folder, pose);
        const isIdlePose =
          resolvedPose === 'arena-turned-180' ||
          resolvedPose === 'office-facing-left' ||
          resolvedPose === 'full-body';
        // Motion strips for rebuilt characters #1-#15 (phase 2):
        // idle loop + occasional intro while standing, celebrate
        // flourish on wave clear. Combat poses (attack / stun /
        // death / skill) keep the existing selectPose path above;
        // hurt shows as the existing hit-flash overlay.
        const isCharHero = /^char-\d{2}$/.test(folder ?? '');
        const heroNum = isCharHero ? parseInt(folder!.slice(5), 10) : 0;
        const inCombatPose =
          s.knockedOut ||
          casting ||
          time < s.stunUntil ||
          time < s.boundUntil ||
          time < s.attackAnimUntil;
        let motionTexture: string | null = null;
        let blinking = false;
        if (hasHeroFrameSet(s.heroId) && !s.knockedOut) {
          // Hero #1 frame set (10/12/2026): idle v5 + blink frame,
          // attack one cycle in 10 frames, hurt 4, stun 4 loop,
          // celebrate 6, walk 8/direction. No intro, no pasted blink.
          let ft = this.frameCycleTimers.get(key);
          if (!ft) {
            ft = { attackUntilSeen: 0, attackStart: -9, hitUntilSeen: 0, hurtStart: -9 };
            this.frameCycleTimers.set(key, ft);
          }
          if (s.attackAnimUntil > ft.attackUntilSeen) {
            ft.attackUntilSeen = s.attackAnimUntil;
            ft.attackStart = time;
          }
          if (s.hitFlashUntil > ft.hitUntilSeen) {
            ft.hitUntilSeen = s.hitFlashUntil;
            ft.hurtStart = time;
          }
          const stunnedNow = time < s.stunUntil || time < s.boundUntil;
          if (stunnedNow) {
            motionTexture = heroFramePath(s.heroId, 'stun', Math.floor(time / 0.16) % 4 + 1);
          } else if (time - ft.attackStart < 0.9 && (time < s.attackAnimUntil || casting || time - ft.attackStart < 0.9)) {
            const f = Math.min(10, Math.floor((time - ft.attackStart) / 0.09) + 1);
            motionTexture = heroFramePath(s.heroId, s.dir < 0 ? 'attack-l' : 'attack', f);
          } else if (time - ft.hurtStart < 0.48) {
            const f = Math.min(4, Math.floor((time - ft.hurtStart) / 0.12) + 1);
            motionTexture = heroFramePath(s.heroId, 'hurt', f);
          } else if (this.celebrateStart >= 0 && time - this.celebrateStart < 0.84) {
            const f = Math.min(6, Math.floor((time - this.celebrateStart) / 0.14) + 1);
            motionTexture = heroFramePath(s.heroId, 'celebrate', f);
          } else if (Math.abs(s.vx) > 2) {
            const f = Math.floor(time / 0.14) % 8 + 1;
            motionTexture = heroFramePath(s.heroId, s.vx > 0 ? 'walk-r' : 'walk-l', f);
          } else {
            // Idle v5: open frame held, blink frame 200ms every ~3s.
            const blink = (time % 3) > 2.8;
            motionTexture = heroFramePath(s.heroId, 'idle', blink ? 2 : 1);
          }
        } else if (isCharHero && !inCombatPose) {

          if (this.celebrateStart >= 0 && time - this.celebrateStart < 0.72) {
            const f = Math.min(6, Math.floor((time - this.celebrateStart) / 0.12) + 1);
            motionTexture = heroMotionFramePath(s.heroId, 'celebrate', f);
          }
          if (!motionTexture) {
            // Occasional intro one-shot (~0.78s), then back to idle.
            // First intro 6-21s after the actor appears on stage,
            // then every ~8-16s, staggered per hero.
            let timer = this.introTimers.get(key);
            if (!timer) {
              timer = { nextAt: time + 6 + heroNum, until: 0 };
              this.introTimers.set(key, timer);
            }
            if (time >= timer.nextAt) {
              timer.until = time + 0.78;
              timer.nextAt = timer.until + 8 + ((heroNum * 37) % 8);
            }
            if (time < timer.until) {
              const f = Math.min(6, Math.floor((time - (timer.until - 0.78)) / 0.13) + 1);
              motionTexture = heroMotionFramePath(s.heroId, 'intro', f);
            }
          }
          if (!motionTexture) {
            // Idle loop: 6 frames x 200ms = 1.2s at 5fps (pixel
            // step rule 4-7fps), phase-shifted per hero so the
            // room doesn't breathe in unison.
            const phaseMs = (heroNum * 173) % 1200;
            const f = Math.floor(((time * 1000 + phaseMs) % 1200) / 200) + 1;
            motionTexture = heroMotionFramePath(s.heroId, 'idle', f);
            // Eye-blink cue ~120ms every ~3.4s (same cadence as
            // the Canvas2D renderer).
            blinking = ((time + heroNum * 0.7) % 3.4) > 3.26;
          }
        }
        const heightPx = casting ? 133 : 124;
        const owned = state.ownedHeroes[s.heroId];
        const vs: CharacterViewState = {
          textureName: motionTexture ?? (folder && resolvedPose ? `sprites/${folder}/${resolvedPose}.webp` : null),
          flip: motionTexture ? false : isIdlePose ? false : s.dir === 1,
          heightPx,
          hpRatio: Math.max(0, s.hp / s.maxHp),
          manaRatio: s.mana / 100,
          stacks: s.stacks,
          hitFlash: time < s.hitFlashUntil,
          casting,
          knockedOut: s.knockedOut,
          moving: Math.abs(s.vx) > 2 && !s.knockedOut,
          alpha: s.knockedOut ? 0.85 : 1,
          blinking,
          isMotionStrip: motionTexture !== null,
          // Per-character eye position for the blink cue (measured
          // from the idle-1 face sheet; see CHAR_EYE in artManifest).
          blinkDx: isCharHero ? CHAR_EYE[folder!]?.dx : undefined,
          blinkDy: isCharHero ? CHAR_EYE[folder!]?.dy : undefined,
          seed: heroNum > 0 ? heroNum * 1.37 : (s.heroId.charCodeAt(0) ?? 0) * 1.37,
          skillLabel: casting
            ? (lang === 'vi' ? heroDef.skillNameVi : heroDef.skillName).toUpperCase()
            : null,
          isSpecialty: owned?.assignedRoomId === heroDef.specialtyRoom,
          lightBoost: this.lightAt(sx, feetY - 60, lampsWorld),
          haze: (1 - this.depthOf(feetY)) * 0.65,
          appearance: heroDef.appearance,
          role: heroDef.role,
        };
        view.container.position.set(Math.round(sx), Math.round(feetY));
        view.container.zIndex = feetY;
        view.setState(vs);
        view.update(dt, time);

        // Shadow/bars/ring only once a body is on stage — never an
        // orphan ellipse while textures are still loading.
        if (view.bodyReady) {
          this.drawContactShadow(Math.round(sx), Math.round(feetY), 33);
          if (vs.isSpecialty && !s.knockedOut) {
            starSpots.push({ x: sx, y: feetY - heightPx - 16 });
          }
          if (casting) {
            this.fxG.ellipse(sx, feetY + 3, 46, 12)
              .stroke({ width: 3, color: 0xffd23f, alpha: 0.8 + Math.sin(time * 18) * 0.15 });
          }
          this.drawBars(Math.round(sx), Math.round(feetY), heightPx, vs.hpRatio, vs.manaRatio, s.stacks);
        } else {
          this.shadowsHeld++;
        }

        hitboxes.push({
          kind: 'staff',
          roomId: def.id,
          roomIndex: i,
          heroId: s.heroId,
          screenX: (sx - 26 - cameraX) * scale,
          screenY: topOffset + (s.y - 112) * scale,
          w: 52 * scale,
          h: 114 * scale,
        });
      }

      // Enemies
      for (const e of p.enemySimsRef.current) {
        if (e.roomIndex !== i || e.hp <= 0) continue;
        const eDef = ENEMY_BY_ID[e.type];
        const key = `e:${e.uid}`;
        seenActors.add(key);
        const view = this.actorView(key);
        const ex = e.worldX + 18;
        const feetY = e.y;
        const h = (e.isBoss ? 152 : 116) * (e.isElite ? 1.25 : 1);
        const pose = selectPose({
          dying: e.dyingUntil > time,
          stunned: time < e.stunUntil,
          casting: time < e.castUntil,
          attacking: time < e.attackAnimUntil,
        });
        const folder = ENEMY_SPRITE_FOLDER[e.type];
        const resolvedPose = resolveAvailablePose(folder, pose);
        const vs: CharacterViewState = {
          textureName: folder && resolvedPose ? `sprites/${folder}/${resolvedPose}.webp` : null,
          flip: true, // enemy art faces left; inspectors advance right
          heightPx: h,
          hpRatio: Math.max(0, e.hp / e.maxHp),
          manaRatio: 0,
          stacks: 0,
          hitFlash: time < e.hitFlashUntil,
          casting: time < e.castUntil,
          knockedOut: e.dyingUntil > time,
          moving: time >= e.attackAnimUntil,
          alpha: e.mech?.stealthed ? 0.35 : 1,
          seed: (e.uid.charCodeAt(1) ?? 0) * 1.37,
          skillLabel: null,
          isSpecialty: false,
          lightBoost: this.lightAt(ex, feetY - 60, lampsWorld),
          haze: (1 - this.depthOf(feetY)) * 0.65,
          isEnemy: true,
          suitColor: eDef?.suitColor,
          accentColor: eDef?.accentColor,
          isElite: e.isElite,
          isBoss: e.isBoss,
        };
        view.container.position.set(Math.round(ex), Math.round(feetY));
        view.container.zIndex = feetY;
        view.setState(vs);
        view.update(dt, time);

        if (view.bodyReady) {
          this.drawContactShadow(Math.round(ex), Math.round(feetY), h * 0.3);
          if (e.isElite) {
            this.fxG.ellipse(ex, feetY - h / 2, h * 0.34, h * 0.52)
              .stroke({ width: 2, color: 0xffd23f });
          }
          this.drawBars(Math.round(ex), Math.round(feetY), h, vs.hpRatio, 0, 0);
        } else {
          this.shadowsHeld++;
        }
      }

      // Projectiles in this room
      for (const pr of p.projectilesRef.current) {
        if (pr.roomIndex !== i) continue;
        const c = cssHex(pr.color);
        this.fxG.moveTo(pr.x - pr.dir * 12, pr.y).lineTo(pr.x, pr.y).stroke({ width: 3, color: c });
        this.fxG.rect(pr.x - 2, pr.y - 2, 4, 4).fill(c);
      }

      // Pets wander the reception floor
      if (def.id === 'reception' && petIds.length > 0) {
        petIds.forEach((petId, pi) => {
          const key = `p:${petId}:${pi}`;
          seenActors.add(key);
          const view = this.actorView(key);
          const wander = Math.sin(time * 0.32 + pi * 2.3) * 0.5 + 0.5;
          const px = rx + 70 + wander * (ROOM_W - 160);
          // Hop lifts the body only; the contact shadow stays planted
          // on the floor lane (docs/room-floor-wall.md).
          const petFloorY = roomFloorY(0.35 + 0.45 * (Math.sin(time * 0.21 + pi * 1.7) * 0.5 + 0.5));
          const petY = petFloorY - Math.abs(Math.sin(time * 7 + pi * 2)) * 2.4;
          const folder = PET_SPRITE_FOLDER[petId];
          const resolvedPetPose = resolveAvailablePose(folder, 'full-body');
          view.container.position.set(Math.round(px), Math.round(petY));
          view.container.zIndex = petY;
          view.setState({
            textureName: folder && resolvedPetPose ? `sprites/${folder}/${resolvedPetPose}.webp` : null,
            flip: wander < 0.5,
            heightPx: 60,
            hpRatio: 1,
            manaRatio: 0,
            stacks: 0,
            hitFlash: false,
            casting: false,
            knockedOut: false,
            moving: true,
            alpha: 1,
            seed: pi * 2.3,
            skillLabel: null,
            isSpecialty: false,
            lightBoost: this.lightAt(px, petY - 30, lampsWorld),
            haze: (1 - this.depthOf(petY)) * 0.65,
            isEnemy: true,
            suitColor: '#F59E0B',
            accentColor: '#EC4899',
          });
          view.update(dt, time);
          if (view.bodyReady) {
            this.drawContactShadow(Math.round(px), Math.round(petFloorY), 20);
          } else {
            this.shadowsHeld++;
          }
        });
      }
    }

    // Remove views for actors no longer on stage
    for (const [key, view] of this.actors) {
      if (!seenActors.has(key)) {
        this.actorsLayer.removeChild(view.container);
        view.destroy();
        this.actors.delete(key);
      }
    }

    // Skill FX rings
    for (const rg of p.ringsRef.current) {
      this.fxG.ellipse(rg.worldX + 18, rg.y, rg.r, rg.r * 0.45)
        .stroke({ width: 2.5, color: cssHex(rg.color) });
    }

    // Specialty stars (stage-drawn, batched with the floats)
    for (let i = 0; i < this.starPool.length; i++) {
      const star = this.starPool[i];
      const spot = starSpots[i];
      star.visible = !!spot;
      if (spot) star.position.set(Math.round(spot.x), Math.round(spot.y));
    }

    // Floating combat / income numbers
    const floats = p.floatsRef.current;
    for (let i = 0; i < this.floatPool.length; i++) {
      const text = this.floatPool[i];
      const ft = floats[i];
      if (!ft) {
        text.visible = false;
        continue;
      }
      text.visible = true;
      if (text.text !== ft.text) text.text = ft.text;
      const fill = cssHex(ft.color);
      if (text instanceof BitmapText) {
        if (text.tint !== fill) text.tint = fill;
      } else if ((text.style as TextStyle).fill !== fill) {
        (text.style as TextStyle).fill = fill;
      }
      text.position.set(Math.round(ft.worldX + 18), Math.round(ft.y));
    }

    p.hitboxesRef.current = hitboxes;
    this.frames++;
    if (this.frames === 2) {
      (window as unknown as { __pixiReady?: boolean }).__pixiReady = true;
    }
  }

  updateMsAvg = 0;
  updateMsMax = 0;

  stats(): Record<string, unknown> {
    return {
      frames: this.frames,
      fps: Math.round(this.app.ticker.FPS * 10) / 10,
      updateMsAvg: Math.round(this.updateMsAvg * 100) / 100,
      updateMsMax: Math.round(this.updateMsMax * 100) / 100,
      rendererKind: (this.app as unknown as { __rendererKind?: string }).__rendererKind ?? 'unknown',
      atlasFrames: atlasFrameCount(),
      actors: this.actors.size,
      actorsReady: [...this.actors.values()].filter((v) => v.bodyReady).length,
      shadowsHeld: this.shadowsHeld,
      roomsBuilt: this.rooms.size,
      screen: { w: this.app.screen.width, h: this.app.screen.height },
      resolution: this.app.renderer.resolution,
    };
  }

  destroy(): void {
    this.destroyed = true;
    for (const slot of this.rooms.values()) slot.art.destroy();
    this.rooms.clear();
    for (const view of this.actors.values()) view.destroy();
    this.actors.clear();
    this.app.stage.removeChild(this.world);
    this.world.destroy({ children: true });
  }
}

export const PixiRooms: React.FC<PixiRoomsProps> = (props) => {
  const localCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(props.state);
  stateRef.current = props.state;
  const propsRef = useRef(props);
  propsRef.current = props;

  useEffect(() => {
    const canvas = localCanvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let scene: PixiRoomsScene | null = null;
    let app: Application | null = null;
    let tickFn: ((ticker: { deltaMS: number }) => void) | null = null;
    let ro: ResizeObserver | null = null;
    const onResize = () => {
      if (app) resizePixiApp(app, canvas);
    };

    (async () => {
      try {
        app = await getPixiApp(canvas);
        if (cancelled) return;
        try {
          await loadAtlas();
        } catch (err) {
          console.warn('Pixi atlas failed to load; placeholder art in use', err);
        }
        // Preload every room photo backdrop and prop sheet for buildRoomArt
        // (missing files resolve null and the room falls back to code art).
        await Promise.all([
          'rooms/gate_bg.webp',
          'rooms/security_bg.webp',
          'rooms/props/security_props_sheet.webp',
          'rooms/reception_bg.webp',
          'rooms/props/receptionist_sheet.webp',
          'rooms/props/reception_desk_front.webp',
          'rooms/sales_bg.webp',
          'rooms/props/sales_male_sheet.webp',
          'rooms/props/sales_female_sheet.webp',
          'rooms/props/sales_desk_front.webp',
          'rooms/accounting_bg.webp',
          'rooms/props/accounting_staff_sheet.webp',
          'rooms/props/accounting_desk_front.webp',
          'rooms/hr_bg.webp',
          'rooms/props/hr_staff_sheet.webp',
          'rooms/props/hr_desk_front.webp',
          'rooms/it_bg.webp',
          'rooms/props/it_1_sheet.webp',
          'rooms/props/it_2_sheet.webp',
          'rooms/marketing_bg.webp',
          'rooms/props/mkt_male_sheet.webp',
          'rooms/props/mkt_female_sheet.webp',
          'rooms/props/mkt_right_sheet.webp',
          'rooms/props/marketing_desk_front.webp',
          'rooms/pantry_bg.webp',
          'rooms/props/pantry_staff_sheet.webp',
          'rooms/director_bg.webp',
          'rooms/props/director_staff_sheet.webp',
          'rooms/props/director_desk_front.webp',
          'rooms/props/walk_0.webp',
          'rooms/props/walk_1.webp',
          'rooms/props/walk_2.webp',
          'rooms/props/walk_3.webp',
          'rooms/props/walk_4.webp',
          'rooms/props/walk_5.webp',
          'rooms/props/walk_6.webp',
          'rooms/props/walk_7.webp',
        ].map((p) => loadTextureLoose(p)));
        // Preload idle frames for rebuilt characters currently
        // assigned to rooms, so the first idle loop doesn't step
        // through not-yet-loaded frames (intro/celebrate load on
        // demand; they play seconds later or on wave clear).
        // Fire-and-forget: a slow frame just joins the loop late.
        void Promise.all(
          Object.values(stateRef.current.ownedHeroes)
            .filter((o) => o.assignedRoomId && /^char-\d{2}$/.test(HERO_SPRITE_FOLDER[o.heroId] ?? ''))
            .flatMap((o) =>
              [1, 2, 3, 4, 5, 6].map((n) =>
                loadTextureLoose(`sprites/${HERO_SPRITE_FOLDER[o.heroId]}/idle-${n}.webp`)
              )
            )
        ).catch(() => undefined);
        await ensureBitmapFonts();
        if (cancelled) return;
        resizePixiApp(app, canvas);
        scene = new PixiRoomsScene(app, propsRef.current, () => stateRef.current);
        tickFn = (ticker) => {
          try {
            const t0 = performance.now();
            scene?.update(Math.min(0.05, ticker.deltaMS / 1000), t0 / 1000);
            if (scene) {
              const ms = performance.now() - t0;
              scene.updateMsAvg = scene.updateMsAvg * 0.95 + ms * 0.05;
              scene.updateMsMax = Math.max(scene.updateMsMax * 0.99, ms);
            }
          } catch (err) {
            console.error('PixiRooms frame error', err);
          }
        };
        app.ticker.add(tickFn);
        ro = new ResizeObserver(onResize);
        if (canvas.parentElement) ro.observe(canvas.parentElement);
        window.addEventListener('resize', onResize);
        (window as unknown as { __pixiRooms?: unknown }).__pixiRooms = {
          app,
          scene,
          getStats: () => scene?.stats() ?? {},
        };
      } catch (err) {
        console.error('PixiRooms init failed', err);
      }
    })();

    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
      if (app && tickFn) app.ticker.remove(tickFn);
      scene?.destroy();
      releasePixiApp(canvas);
    };
    // Mount once: live data flows through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <canvas
      ref={(el) => {
        localCanvasRef.current = el;
        props.canvasRef.current = el;
      }}
      onPointerDown={props.onPointerDown}
      onPointerMove={props.onPointerMove}
      onPointerUp={props.onPointerUp}
      className={props.className}
    />
  );
};
