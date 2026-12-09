import React, { useEffect, useRef } from 'react';
import {
  BattlePlacement,
  CountryId,
  EnemyType,
  HeroDef,
  Language,
  OwnedHero,
  PetId,
  RelicId,
  RoomId,
  StageWave,
} from '../../types/game';
import {
  ROOM_STAFF_CAP,
  formatMoney,
  getEnemyGold,
  getEnemyStats,
  getHeroCombatStats,
} from '../../utils/balance';
import { HEROES, HERO_BY_ID } from '../../data/heroes';
import { ENEMY_BY_ID } from '../../data/enemies';
import { COUNTRY_BY_ID, PET_BY_ID } from '../../data/countries';
import { ROOM_BY_ID } from '../../data/rooms';
import { t, t as tr } from '../../utils/i18n'; // tr: alias for scopes where a local `t` (time) shadows the translator
import {
  aggregatePassives,
  getHeroSkill,
} from '../../utils/passives';
import {
  EnemyMechanicState,
  MAGE_BASIC_SPLASH_PCT,
  MAGE_BASIC_SPLASH_TILES,
  SHREDDER_BOSS_HP_PCT,
  SHREDDER_KNOCKBACK_TILES,
  SUPPORT_BASIC_HEAL_PCT,
  TANK_AGGRO_TILES,
  decayStacks,
  empoweredProfile,
  enemyArmorMult,
  freshMechanicState,
  isFlying,
  registerStackHit,
  rollElite,
  slowResistMult,
  stackDamageMult,
  stackManaMult,
  MANA_ON_HIT,
  MANA_ON_HURT,
  MANA_PER_SEC,
} from '../../utils/combat';
import {
  enemySpritePath,
  heroSpritePath,
  resolveAvailablePose,
  ENEMY_SPRITE_FOLDER,
  HERO_SPRITE_FOLDER,
  PET_SPRITE_FOLDER,
  selectPose,
  spritePath,
  SpritePose,
} from '../artManifest';
import { VfxSystem, signatureColor, easeOutBack } from '../vfx';
import { CONTACT_GAP, ENEMY_LANES, SEP_MIN_DDEPTH, SEP_MIN_DX, approachDepth, assignFormation, clampDepth, enemyCombatSlots, floorY } from '../staging';
import { Application, Container, FillGradient, Graphics, Sprite } from 'pixi.js';
import { getPixiApp, releasePixiApp } from './PixiApp';
import { atlasFrameCount, isAtlasLoaded, loadAtlas } from './atlas';
import { CharacterView } from './CharacterView';
import { createCharacterView } from './createCharacterView';
import { ensureBitmapFonts } from './bitmapFont';
import { BattleTextHandle, FONT_RETRON, FONT_SCHOOL, ensureBattleFonts, makeBattleText } from './fonts';
import { glyphTexture, hexToNumber } from './particleTextures';
import { buildRoomBackdrop, RoomBackdrop, STAGE_W as PIXI_STAGE_W, STAGE_H as PIXI_STAGE_H } from './roomBackdrop';
import { PixiVfxRenderer } from './vfxRenderer';
import { sfx } from '../../utils/sound';



// ---------------------------------------------------------------------------
// Battle staging (Campaign): high diagonal view — wall on top, a FLOOR band
// below. Units stand at (x, depth) points on the floor; depth 0 = back of
// the floor (higher on screen), depth 1 = front (lower). Draw order follows
// depth (front occludes back). No perspective scaling: same draw size at
// every depth. Inspectors (enemies) enter from the LEFT in depth lanes,
// queue behind the front layer, and advance right on the boss desk at the
// right end; the player's staff hold the RIGHT side facing left toward
// them. Characters are large — the visual center of the battle — standing
// on a tall floor band with clear shadows and readable bars/numbers.
// ---------------------------------------------------------------------------

const STAGE_W = 960;
const STAGE_H = 440;
const BASELINE_Y = 358; // depth-0.55 feet line (boss-desk lane)
const FLOOR_TOP = 228; // wall/floor boundary
const FLOOR_BACK_Y = 250; // feet y at depth 0
const FLOOR_SPAN = 196; // feet y at depth 1 = 446; lanes clamp to 261.8..434.2
const TILE_PX = 78;
const DESK_X = 884;
const SHREDDER_LINE_X = 792;
const PLAYER_LEASH_X = 430; // Arena only: staff advance no further left than this
const ENEMY_LEASH_X = 530; // Arena only: inspectors advance no further right than this
const STAFF_MIN_X = 150; // Campaign: melee staff may step out to meet inspectors, never past this
const STAFF_RANGED_STEP = 150; // Campaign: ranged/support may step this far left of home to engage
const ENEMY_ENGAGED_CAP = 4; // front layer size; the rest queue behind
// Character draw heights (stage px). `?cs=` overrides for scale comparison.
const CHAR_SCALE =
  typeof window !== 'undefined'
    ? Math.max(0.6, Math.min(1.5, Number(new URLSearchParams(window.location?.search ?? '').get('cs')) || 1))
    : 1;
const HERO_H = Math.round(248 * CHAR_SCALE);
const ENEMY_H = Math.round(238 * CHAR_SCALE);
const ELITE_H = Math.round(268 * CHAR_SCALE);
const BOSS_H = Math.round(308 * CHAR_SCALE);
const PET_H = Math.round(118 * CHAR_SCALE);

const playerSlotX = (slot: number) => 556 + slot * 34;
const enemySlotX = (slot: number) => 404 - slot * 34;

interface BattleUnit {
  uid: string;
  side: 'player' | 'enemy';
  /** Campaign room-by-room: staff belong to one room; enemies advance room to room. Arena = 0. */
  roomIdx: number;
  heroId?: string;
  enemyType?: EnemyType;
  petId?: PetId;
  role?: HeroDef['role'];
  x: number;
  yOff: number;
  /** Floor depth 0 (back) .. 1 (front); drives screen y + draw order. */
  depth: number;
  homeDepth: number;
  /** Entry lane index for campaign enemies. */
  lane: number;
  /** Facing: +1 right, -1 left. Always toward the current opponent. */
  faceDir: 1 | -1;
  /** Draw height (stage px) — fixed per unit, never depth-scaled. */
  charH: number;
  homeX: number;
  hp: number;
  maxHp: number;
  atk: number;
  rangePx: number;
  aspd: number;
  crit: number;
  critDmg: number;
  speed: number;
  mana: number;
  stacks: number;
  empowered: boolean;
  lastHitAt: number;
  cooldown: number;
  shield: number;
  shieldUntil: number;
  stunUntil: number;
  boundUntil: number;
  castUntil: number;
  attackAnimUntil: number;
  hitFlashUntil: number;
  dyingUntil: number;
  knockedOut: boolean;
  buffAspdPct: number;
  buffUntil: number;
  buffDmgPct: number;
  buffDmgUntil: number;
  buffCritPct: number;
  buffCritUntil: number;
  markPct: number;
  markUntil: number;
  dmgDownPct: number;
  dmgDownUntil: number;
  dmgTakenMult: number;
  healMult: number;
  skillDmgMult: number;
  manaGainMult: number;
  tauntedBy: string | null;
  slowPct: number;
  slowUntil: number;
  burnDps: number;
  burnUntil: number;
  gold: number;
  isBoss: boolean;
  isElite: boolean;
  elitePassive?: string;
  mech?: EnemyMechanicState;
  isPet: boolean;
  // VFX visual state (presentation only, never affects combat math)
  hpGhost: number;
  healFlashUntil: number;
  shieldRippleUntil: number;
  recoilX: number;
  squashUntil: number;
  spawnAt: number;
  prevX: number;
  walkDustAt: number;
  /** Last time the unit moved, attacked or cast — drives the no-standstill guarantee. */
  lastActionAt: number;
  // Cutout puppet animation bookkeeping (presentation only)
  walkPhase?: number;
  walkBlend?: number;
  downAt?: number;
}

interface FloatText {
  x: number;
  y: number;
  roomIdx: number;
  text: string;
  color: string;
  age: number;
  big?: boolean;
  crit?: boolean;
  heal?: boolean;
}

interface Projectile {
  x: number;
  y: number;
  roomIdx: number;
  targetUid: string;
  dmg: number;
  side: 'player' | 'enemy';
  empowered: boolean;
  fromUid: string;
  ranged: boolean;
  crit?: boolean;
  heroId?: string;
  trail: { x: number; y: number }[];
}

interface PixiBattleProps {
  country: CountryId;
  lang?: Language;
  phase: 'prepare' | 'fighting' | 'victory' | 'defeat';
  placements: BattlePlacement[];
  selectedHeroToPlace: string | null;
  ownedHeroes: Record<string, OwnedHero>;
  relics?: Record<string, number>;
  waves: StageWave[];
  enemyLevel: number;
  stageNum?: number;
  isArena?: boolean;
  /** Campaign room-by-room defense: ordered rooms with one staff member each. */
  roomStaffing?: { roomId: RoomId; heroIds: string[] }[];
  /** Prepare phase: which room the canvas preview shows. */
  previewRoomIdx?: number;
  arenaEnemyTeam?: BattlePlacement[];
  arenaOpponentPower?: number;
  speedMult: 1 | 2;
  /** Increment to buy back one shredder charge. */
  shredderSignal: number;
  equippedPets?: PetId[];
  onSlotClickPrepare: (slot: number) => void;
  onBattleEnd: (won: boolean, goldEarned: number, kills: number, totalEnemyHp: number, deskHpPct: number, deepestRoomId?: string) => void;
  onSkillBanner: (text: string) => void;
  onWaveProgress: (currentWave: number, totalWaves: number) => void;
  onProgress?: (goldEarned: number, kills: number, totalEnemyHp: number) => void;
  onShredderCharges?: (charges: number) => void;
}

let uidCounter = 0;
const nextUid = () => `u${++uidCounter}`;

export const PixiBattle: React.FC<PixiBattleProps> = ({
  country,
  lang = 'en',
  phase,
  placements,
  selectedHeroToPlace,
  ownedHeroes,
  relics,
  waves,
  enemyLevel,
  stageNum = 1,
  isArena = false,
  roomStaffing,
  previewRoomIdx = 0,
  arenaEnemyTeam,
  arenaOpponentPower,
  speedMult,
  shredderSignal,
  equippedPets = [],
  onSlotClickPrepare,
  onBattleEnd,
  onSkillBanner,
  onWaveProgress,
  onProgress,
  onShredderCharges,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  /** Per-unit HP-bar lift (px) so neighbouring bars never overlap. */
  /** Prerendered 7-layer room backdrops, keyed by room|lang|country. */
  const stateRef = useRef<{
    units: BattleUnit[];
    floats: FloatText[];
    projectiles: Projectile[];
    time: number;
    waveIdx: number;
    spawnQueue: { type: EnemyType; at: number; hpScale: number }[];
    waveDelayUntil: number;
    goldEarned: number;
    kills: number;
    totalEnemyHp: number;
    deskHp: number;
    deskMaxHp: number;
    shredderCharges: number;
    banner: string;
    bannerUntil: number;
    ended: boolean;
    lastShredderSignal: number;
    lastProgressAt: number;
    spawnCount: number;
    vfx: VfxSystem;
    /** Campaign rooms (ordered); arena = single pseudo-room. */
    rooms: { roomId: RoomId; heroIds: string[] }[];
    camRoom: number;
    slideFrom: number;
    slideT: number;
    slideDur: number;
    deepestRoom: number;
    staffTotal: number;
    bossBannerShown: boolean;
  } | null>(null);
  const propsRef = useRef({ phase, placements, selectedHeroToPlace, speedMult, shredderSignal, previewRoomIdx });
  propsRef.current = { phase, placements, selectedHeroToPlace, speedMult, shredderSignal, previewRoomIdx };

  const buildHeroUnit = (
    heroId: string,
    side: 'player' | 'enemy',
    slot: number,
    owned: OwnedHero,
    bonuses: ReturnType<typeof aggregatePassives>['perHero'][string] | undefined,
    scale = 1
  ): BattleUnit => {
    const hero = HERO_BY_ID[heroId];
    const stats = getHeroCombatStats(hero, owned, relics as Record<RelicId, number> | undefined, bonuses);
    const x = side === 'player' ? playerSlotX(slot) : enemySlotX(slot);
    return {
      uid: nextUid(),
      side,
      roomIdx: 0,
      heroId,
      role: hero.role,
      x,
      yOff: 0,
      depth: 0.5,
      homeDepth: 0.5,
      lane: 0,
      faceDir: side === 'player' ? -1 : 1,
      charH: HERO_H,
      homeX: x,
      hp: Math.round(stats.hp * scale),
      maxHp: Math.round(stats.hp * scale),
      atk: stats.atk * scale,
      rangePx: stats.range * TILE_PX,
      aspd: stats.aspd,
      crit: stats.crit,
      critDmg: stats.critDmg,
      speed: Math.max(30, stats.moveSpeed * TILE_PX),
      mana: 0,
      stacks: 0,
      empowered: false,
      lastHitAt: 0,
      cooldown: 0,
      shield: 0,
      shieldUntil: 0,
      stunUntil: 0,
      boundUntil: 0,
      castUntil: 0,
      attackAnimUntil: 0,
      hitFlashUntil: 0,
      dyingUntil: 0,
      knockedOut: false,
      buffAspdPct: 0,
      buffUntil: 0,
      buffDmgPct: 0,
      buffDmgUntil: 0,
      buffCritPct: 0,
      buffCritUntil: 0,
      markPct: 0,
      markUntil: 0,
      dmgDownPct: 0,
      dmgDownUntil: 0,
      dmgTakenMult: stats.dmgTakenMult,
      healMult: stats.healMult,
      skillDmgMult: stats.skillDmgMult,
      manaGainMult: stats.manaGainMult,
      tauntedBy: null,
      slowPct: 0,
      slowUntil: 0,
      burnDps: 0,
      burnUntil: 0,
      gold: 0,
      isBoss: false,
      isElite: false,
      isPet: false,
      hpGhost: Math.round(stats.hp * scale),
      healFlashUntil: 0,
      shieldRippleUntil: 0,
      recoilX: 0,
      squashUntil: 0,
      spawnAt: 0,
      prevX: x,
      walkDustAt: 0,
      lastActionAt: 0,
    };
  };

  const buildOpponentTeam = (): BattleUnit[] => {
    let team = arenaEnemyTeam;
    if (!team || team.length === 0) {
      // Revenge / power-only opponents: pick strong heroes of the country.
      const synth = (h: HeroDef): OwnedHero => ({
        heroId: h.id,
        level: Math.max(1, enemyLevel),
        stars: 1,
        shards: 0,
        assignedRoomId: null,
        equipment: {},
      });
      const pool = HEROES.filter((h) => h.country === country)
        .sort(
          (a, b) =>
            getHeroCombatStats(b, synth(b), relics as Record<RelicId, number> | undefined).power -
            getHeroCombatStats(a, synth(a), relics as Record<RelicId, number> | undefined).power
        )
        .slice(0, 5);
      team = pool.map((h, i) => ({ heroId: h.id, slot: i }));
    }
    const synthOwned: Record<string, OwnedHero> = {};
    for (const p of team) {
      synthOwned[p.heroId] = {
        heroId: p.heroId,
        level: Math.max(1, enemyLevel),
        stars: 1,
        shards: 0,
        assignedRoomId: null,
        equipment: {},
      };
    }
    const rawPower = team.reduce((sum, p) => {
      const h = HERO_BY_ID[p.heroId];
      return h ? sum + getHeroCombatStats(h, synthOwned[p.heroId], relics as Record<RelicId, number> | undefined).power : sum;
    }, 0);
    const target = arenaOpponentPower ?? rawPower;
    const scale = rawPower > 0 ? Math.max(0.3, Math.min(3, target / rawPower)) : 1;
    const oppPassives = aggregatePassives(
      team
        .map((p) => ({ def: HERO_BY_ID[p.heroId], owned: synthOwned[p.heroId] }))
        .filter((x) => x.def)
    );
    return team
      .filter((p) => HERO_BY_ID[p.heroId])
      .map((p) => buildHeroUnit(p.heroId, 'enemy', p.slot, synthOwned[p.heroId], oppPassives.perHero[p.heroId], scale));
  };

  const initBattle = () => {
    void loadAtlas(); // warm the atlas so casts never flash placeholders
    // Warm only this battle's puppet rigs (staff + stage enemies): loading
    // all 46 rigs at once spikes memory on weak devices.
    {
      const slugs = new Set<string>();
      const staffIds = (roomStaffing ?? []).flatMap((r) => r.heroIds);
      for (const id of [...staffIds, ...placements.map((p) => p.heroId)]) {
        const f = HERO_SPRITE_FOLDER[id];
        if (f) slugs.add(f);
      }
      for (const f of Object.values(ENEMY_SPRITE_FOLDER)) slugs.add(f);
    }
    // Campaign: the defense is the company's rooms in order, each held by
    // its own staff (one person per room, ROOM_STAFF_CAP — owner rule
    // 08/12/2026). Arena keeps the legacy placement team.
    const rooms: { roomId: RoomId; heroIds: string[] }[] =
      !isArena && roomStaffing && roomStaffing.length > 0
        ? roomStaffing.map((r) => ({ roomId: r.roomId, heroIds: r.heroIds.slice(0, ROOM_STAFF_CAP) }))
        : [{ roomId: 'security' as RoomId, heroIds: placements.map((p) => p.heroId) }];
    const allStaffIds = rooms.flatMap((r) => r.heroIds);
    const placedHeroes = allStaffIds
      .map((id) => ({ def: HERO_BY_ID[id], owned: ownedHeroes[id] }))
      .filter((x) => x.def && x.owned);
    const passives = aggregatePassives(placedHeroes);
    const units: BattleUnit[] = [];
    if (isArena) {
      units.push(
        ...placements
          .filter((p) => HERO_BY_ID[p.heroId] && ownedHeroes[p.heroId])
          .map((p) => buildHeroUnit(p.heroId, 'player', p.slot, ownedHeroes[p.heroId], passives.perHero[p.heroId]))
      );
    } else {
      rooms.forEach((room, roomIdx) => {
        const roomUnits = room.heroIds
          .filter((id) => HERO_BY_ID[id] && ownedHeroes[id])
          .map((id, i) => buildHeroUnit(id, 'player', i, ownedHeroes[id], passives.perHero[id]));
        // Formation inside their own room: front rank toward the door the
        // inspectors enter from, supports at the back.
        const slots = assignFormation(roomUnits, 500, 236, -1);
        roomUnits.forEach((u, i) => {
          u.roomIdx = roomIdx;
          u.x = slots[i].x;
          u.homeX = slots[i].x;
          u.depth = slots[i].depth;
          u.homeDepth = slots[i].depth;
          u.prevX = u.x;
        });
        units.push(...roomUnits);
      });
    }

    // Equipped pets fight beside the team (simple melee, no mana/skills).
    const ctf = COUNTRY_BY_ID[country]?.costMultiplier ?? 1;
    equippedPets.forEach((petId, i) => {
      const pet = PET_BY_ID[petId];
      if (!pet) return;
      const x = playerSlotX(Math.min(7, (rooms[0]?.heroIds.length ?? 0) + i)) + 16;
      units.push({
        uid: nextUid(),
        side: 'player',
        roomIdx: 0,
        petId,
        x,
        yOff: 0,
        depth: 0.85,
        homeDepth: 0.85,
        lane: 0,
        faceDir: -1,
        charH: PET_H,
        homeX: x,
        hp: Math.round(pet.battleHp * ctf),
        maxHp: Math.round(pet.battleHp * ctf),
        atk: pet.battleAtk * ctf,
        rangePx: 1.1 * TILE_PX,
        aspd: 1.1,
        crit: 0.1,
        critDmg: 1.65,
        speed: 62,
        mana: 0,
        stacks: 0,
        empowered: false,
        lastHitAt: 0,
        cooldown: 0,
        shield: 0,
        shieldUntil: 0,
        stunUntil: 0,
        boundUntil: 0,
        castUntil: 0,
        attackAnimUntil: 0,
        hitFlashUntil: 0,
        dyingUntil: 0,
        knockedOut: false,
        buffAspdPct: 0,
        buffUntil: 0,
      buffDmgPct: 0,
      buffDmgUntil: 0,
      buffCritPct: 0,
      buffCritUntil: 0,
      markPct: 0,
      markUntil: 0,
      dmgDownPct: 0,
      dmgDownUntil: 0,
        dmgTakenMult: 1,
        healMult: 1,
        skillDmgMult: 1,
        manaGainMult: 1,
        tauntedBy: null,
        slowPct: 0,
        slowUntil: 0,
        burnDps: 0,
        burnUntil: 0,
        gold: 0,
        isBoss: false,
        isElite: false,
        isPet: true,
        hpGhost: Math.round(pet.battleHp * ctf),
        healFlashUntil: 0,
        shieldRippleUntil: 0,
        recoilX: 0,
        squashUntil: 0,
        spawnAt: 0,
        prevX: x,
        walkDustAt: 0,
        lastActionAt: 0,
      });
    });

    if (isArena) units.push(...buildOpponentTeam());

    const deskMax = 0;
    stateRef.current = {
      units,
      floats: [],
      projectiles: [],
      time: 0,
      waveIdx: -1,
      spawnQueue: [],
      waveDelayUntil: 0.6,
      goldEarned: 0,
      kills: 0,
      totalEnemyHp: 0,
      deskHp: deskMax,
      deskMaxHp: deskMax,
      shredderCharges: 1,
      banner: '',
      bannerUntil: 0,
      ended: false,
      vfx: new VfxSystem(),
      lastShredderSignal: shredderSignal,
      lastProgressAt: 0,
      spawnCount: 0,
      rooms,
      camRoom: 0,
      slideFrom: 0,
      slideT: 1,
      slideDur: 0.7,
      deepestRoom: 0,
      staffTotal: units.filter((u) => u.side === 'player').length,
      bossBannerShown: false,
    };
    onWaveProgress(0, isArena ? 1 : waves.length);
    onShredderCharges?.(1);
  };

  useEffect(() => {
    void loadAtlas();
    void ensureBitmapFonts();
    initBattle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase === 'fighting') initBattle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase === 'fighting']);

  useEffect(() => {
    if (phase === 'prepare') initBattle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomStaffing, placements]);

  // ---- combat helpers ------------------------------------------------------
  const alive = (u: BattleUnit) => u.hp > 0 && !u.knockedOut;
  const foesOf = (st: NonNullable<typeof stateRef.current>, u: BattleUnit) =>
    st.units.filter((x) => x.side !== u.side && alive(x) && (isArena || x.roomIdx === u.roomIdx));
  const alliesOf = (st: NonNullable<typeof stateRef.current>, u: BattleUnit) =>
    st.units.filter((x) => x.side === u.side && alive(x) && (isArena || x.roomIdx === u.roomIdx));

  const addFloat = (st: NonNullable<typeof stateRef.current>, x: number, y: number, text: string, color: string, big = false, kind?: { crit?: boolean; heal?: boolean }, roomIdx?: number) => {
    st.floats.push({ x: x + (Math.random() - 0.5) * 12, y, roomIdx: roomIdx ?? st.camRoom, text, color, age: 0, big, crit: kind?.crit, heal: kind?.heal });
  };

  // Contact point on a unit for impact effects.
  const groundY = (u: BattleUnit) => floorY(u.depth, FLOOR_BACK_Y, FLOOR_SPAN);
  const contactY = (u: BattleUnit) => groundY(u) - u.charH * 0.58;
  const heroSig = (u?: BattleUnit) => {
    if (!u?.heroId) return '#FFFFFF';
    const h = HERO_BY_ID[u.heroId];
    return signatureColor(u.heroId, h?.rarity, h?.appearance?.shirt);
  };

  const damageUnit = (
    st: NonNullable<typeof stateRef.current>,
    target: BattleUnit,
    rawDmg: number,
    opts: { attacker?: BattleUnit; ranged?: boolean; empowered?: boolean; skill?: boolean; crit?: boolean } = {}
  ) => {
    if (!alive(target)) return;
    const mech = target.mech;
    // Stamp Officer shield blocks ranged basics (not empowered / skills).
    if (mech && mech.shieldHp > 0 && opts.ranged && !opts.empowered && !opts.skill) {
      mech.shieldHp -= rawDmg;
      addFloat(st, target.x, groundY(target) - target.charH - 16, 'BLOCKED', '#E2E8F0');
      st.vfx.hitSpark(target.x, contactY(target), '#E2E8F0', 5);
      target.shieldRippleUntil = st.time + 0.18;
      return;
    }
    let dmg = rawDmg * target.dmgTakenMult;
    // Roster-24 modifiers: attacker damage buff / damage-down, target mark.
    if (opts.attacker) {
      if (st.time < opts.attacker.buffDmgUntil) dmg *= 1 + opts.attacker.buffDmgPct / 100;
      if (st.time < opts.attacker.dmgDownUntil) dmg *= 1 - opts.attacker.dmgDownPct / 100;
    }
    if (st.time < target.markUntil) dmg *= 1 + target.markPct / 100;
    if (target.enemyType) dmg *= enemyArmorMult(target.enemyType, target.hp, target.maxHp, target.elitePassive);
    // Copycat reflects marksman basics.
    if (
      target.enemyType === 'copycat_auditor' &&
      opts.attacker?.role === 'marksman' &&
      !opts.empowered &&
      !opts.skill
    ) {
      damageUnit(st, opts.attacker, rawDmg * 0.35, {});
    }
    let shieldBroke = false;
    if (target.shield > 0 && st.time < target.shieldUntil) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      dmg -= absorbed;
      target.shieldRippleUntil = st.time + 0.18;
      if (target.shield <= 0) shieldBroke = true;
    }
    target.hp -= dmg;
    target.hitFlashUntil = st.time + 0.09;
    target.squashUntil = st.time + 0.16;
    // VFX: contact effects by attack type (Chu's conventions).
    {
      const vfx = st.vfx;
      const cy = contactY(target);
      const atk = opts.attacker;
      const dir: 1 | -1 = atk ? (target.x >= atk.x ? 1 : -1) : target.side === 'player' ? 1 : -1;
      target.recoilX = dir * (target.isBoss ? 2 : opts.crit || opts.skill ? 7 : 4.5);
      if (shieldBroke) vfx.shieldBreak(target.x, cy);
      if (opts.ranged && !opts.skill) {
        const atkHero = atk?.heroId ? HERO_BY_ID[atk.heroId] : null;
        if (atkHero?.rarity === 'rare') vfx.waterSplash(target.x, cy);
        else if (atk?.heroId === 'tea_lady') vfx.starBurst(target.x, cy, '#FFFFFF', false);
        else if (atk?.heroId === 'ledger_witch') { vfx.hitSpark(target.x, cy, '#FFD23F', 8); }
        else if (atk?.heroId === 'silent_blade') { vfx.hitSpark(target.x, cy, '#7DD3FC', 6); }
        else vfx.hitSpark(target.x, cy, heroSig(atk), 6);
      } else if (!opts.skill) {
        // Melee basic: white crescent slash (signature color for non-Rare).
        vfx.slash(target.x - dir * 10, cy, dir, heroSig(atk), Boolean(opts.empowered));
        vfx.hitSpark(target.x, cy, '#FFE27A', opts.crit ? 10 : 6);
      } else {
        vfx.hitSpark(target.x, cy, heroSig(atk), opts.crit ? 12 : 8);
      }
      if (opts.crit) { vfx.hitStop(st.time, 0.045); vfx.addTrauma(0.22, dir, 0); }
      else if (opts.skill) vfx.addTrauma(0.12, dir, 0);
      if (opts.empowered) { vfx.hitStop(st.time, 0.06); vfx.addTrauma(0.3, dir, 0); }
    }
    if (target.heroId) {
      const stackMana = stackManaMult(target.stacks);
      target.mana = Math.min(100, target.mana + MANA_ON_HURT * target.manaGainMult * stackMana);
      if (target.role === 'tank') target.lastHitAt = st.time;
    }
    addFloat(st, target.x, groundY(target) - target.charH - 14, `-${Math.round(dmg)}`, opts.crit ? '#FF8A00' : target.side === 'player' ? '#FB7185' : '#FFD23F', Boolean(opts.crit), { crit: opts.crit });
    if (target.hp <= 0) {
      target.hp = 0;
      target.dyingUntil = st.time + 0.55;
      if (target.heroId || target.isPet) target.knockedOut = true;
      if (target.enemyType) {
        st.kills += 1;
        const tankKill = opts.attacker?.role === 'tank';
        const g = Math.round(target.gold * (tankKill ? 1.25 : 1));
        st.goldEarned += g;
        addFloat(st, target.x, groundY(target) - target.charH - 30, `+${formatMoney(g)}`, '#FFD23F');
        st.vfx.deathBurst(target.x, groundY(target), target.isBoss ? '#FFD23F' : '#FCA5A5');
        st.vfx.spawnCoins(target.x, contactY(target), target.isBoss ? 12 : 5);
        if (target.isBoss) { st.vfx.addTrauma(0.65, 0, 1); st.vfx.zoomPulse(st.time, 0.035); st.vfx.flash(st.time, '#FFD23F', 0.18); }
        if (target.enemyType === 'audit_robot') {
          for (const u of st.units) {
            if (u.side === 'enemy' && u.uid !== target.uid && alive(u)) {
              u.stunUntil = Math.max(u.stunUntil, st.time + 0.5);
            }
          }
          addFloat(st, target.x, groundY(target) - target.charH - 36, 'EMP!', '#22D3EE', true);
        }
      }
    }
  };

  const healUnit = (st: NonNullable<typeof stateRef.current>, target: BattleUnit, amount: number) => {
    if (!alive(target)) return;
    const healed = Math.min(target.maxHp - target.hp, amount);
    if (healed <= 0) return;
    target.hp += healed;
    target.healFlashUntil = st.time + 0.5;
    st.vfx.healFx(target.x, contactY(target) + 6, groundY(target));
    addFloat(st, target.x, groundY(target) - target.charH - 14, `+${Math.round(healed)}`, '#34D399', false, { heal: true });
  };

  const castSkill = (st: NonNullable<typeof stateRef.current>, u: BattleUnit) => {
    const hero = u.heroId ? HERO_BY_ID[u.heroId] : null;
    if (!hero) return;
    const skill = getHeroSkill(hero);
    u.mana = 0;
    u.castUntil = st.time + 0.45;
    u.lastActionAt = st.time;
    const name = lang === 'vi' ? hero.skillNameVi : hero.skillName;
    addFloat(st, u.x, groundY(u) - u.charH - 34, name.toUpperCase(), '#FFD23F', true);
    u.squashUntil = st.time + 0.3;
    st.vfx.castCharge(u.x, contactY(u), heroSig(u));
    st.vfx.castRelease(u.x, contactY(u), heroSig(u), Math.max(46, (skill.radius ?? 1.5) * TILE_PX));
    st.vfx.addTrauma(skill.kind === 'aoe' ? 0.32 : 0.18, u.side === 'player' ? -1 : 1, 0);
    if (skill.kind === 'aoe') st.vfx.zoomPulse(st.time, 0.02);
    if (u.side === 'player') onSkillBanner(name);
    const foes = foesOf(st, u);
    const allies = alliesOf(st, u);
    const dmgBase = u.atk * ((skill.dmgPct ?? 0) / 100) * u.skillDmgMult;
    const radiusTiles = skill.radius ?? 0;
    const frontmost = (list: BattleUnit[]) =>
      list.length === 0 ? null : list.reduce((a, b) => (u.side === 'player' ? (a.x > b.x ? a : b) : a.x < b.x ? a : b));
    const applyKillRewards = (target: BattleUnit) => {
      if (target.hp > 0) return;
      if ((skill.manaRefundPctOnKill ?? 0) > 0) u.mana = Math.min(100, u.mana + (skill.manaRefundPctOnKill ?? 0));
      if ((skill.healOnKillPctMaxHp ?? 0) > 0) healUnit(st, u, (u.maxHp * (skill.healOnKillPctMaxHp ?? 0)) / 100 * u.healMult);
    };
    const applyDebuffs = (target: BattleUnit) => {
      if ((skill.markDmgTakenPct ?? 0) > 0) {
        target.markPct = Math.max(target.markPct, skill.markDmgTakenPct ?? 0);
        target.markUntil = st.time + (skill.markSec ?? 0);
      }
      if ((skill.enemyDmgDownPct ?? 0) > 0) {
        target.dmgDownPct = Math.max(target.dmgDownPct, skill.enemyDmgDownPct ?? 0);
        target.dmgDownUntil = st.time + (skill.enemyDmgDownSec ?? 0);
      }
      if ((skill.slowPct ?? 0) > 0) {
        target.slowPct = Math.max(target.slowPct, (skill.slowPct ?? 0) / 100);
        target.slowUntil = st.time + (skill.slowSec ?? 0);
      }
      if ((skill.stunSec ?? 0) > 0) target.stunUntil = Math.max(target.stunUntil, st.time + (skill.stunSec ?? 0));
      if ((skill.dotPct ?? 0) > 0) {
        target.burnDps = (u.atk * (skill.dotPct ?? 0)) / 100;
        target.burnUntil = st.time + (skill.dotSec ?? 0);
      }
      if (skill.knockback) {
        target.x += (u.side === 'player' ? -1 : 1) * 2 * TILE_PX;
      }
    };

    // Per-hero signature skill effects (skill-sheet conventions).
    if (u.heroId === 'warm_heart') { st.vfx.bellWave(u.x, contactY(u), 120); st.vfx.hearts(u.x, contactY(u) - 10, 6); }
    if (u.heroId === 'tea_lady') { const t = frontmost(foes); if (t) { st.vfx.starBurst(t.x, contactY(t), '#EF4444', true); st.vfx.starBurst(t.x - 26, contactY(t) + 8, '#EF4444', true); } }
    if (u.heroId === 'ledger_witch') { const c = frontmost(foes); if (c) st.vfx.coinRain(c.x, groundY(c), (skill.radius ?? 2) * TILE_PX * 2, 18); }
    if (u.heroId === 'iron_stapler') st.vfx.paperTrail(u.x, contactY(u), u.side === 'player' ? -1 : 1);
    if (u.heroId === 'iron_gate') { st.vfx.rings.push({ x: u.x, y: groundY(u), maxR: 64, color: '#E2E8F0', age: 0, dur: 0.4, width: 4, flat: true }); }
    if (u.heroId === 'aegis_director' || u.heroId === 'silent_blade') {
      const path = heroSpritePath(u.heroId, 'skill-end');
      st.vfx.afterimage(path, u.x, groundY(u), u.charH, u.faceDir > 0, '#7C3AED');
    }

    if (skill.kind === 'heal' || (skill.healPct ?? 0) > 0) {
      const healAmt = (ally: BattleUnit) => (ally.maxHp * (skill.healPct ?? 0)) / 100 * u.healMult;
      const healedAllies: BattleUnit[] = [];
      if ((skill.healTargets ?? 0) > 0) {
        const sorted = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
        for (const a of sorted.slice(0, skill.healTargets)) { healUnit(st, a, healAmt(a)); healedAllies.push(a); }
      } else if (radiusTiles > 0) {
        for (const a of allies) {
          if (Math.abs(a.x - u.x) <= radiusTiles * TILE_PX) { healUnit(st, a, healAmt(a)); healedAllies.push(a); }
        }
      } else {
        const weakest = allies.reduce((a, b) => (a.hp / a.maxHp < b.hp / b.maxHp ? a : b), u);
        healUnit(st, weakest, healAmt(weakest));
        healedAllies.push(weakest);
      }
      if ((skill.shieldPct ?? 0) > 0) {
        for (const a of healedAllies) {
          a.shield = Math.max(a.shield, (a.maxHp * (skill.shieldPct ?? 0)) / 100);
          a.shieldUntil = st.time + (skill.shieldSec ?? 0);
        }
      }
      if (skill.cleanseSlow) {
        for (const a of healedAllies) { a.slowPct = 0; a.slowUntil = 0; }
      }
      if ((skill.buffAspdPct ?? 0) > 0) {
        for (const a of allies) {
          a.buffAspdPct = skill.buffAspdPct ?? 0;
          a.buffUntil = st.time + (skill.buffSec ?? 0);
        }
      }
      if ((skill.buffCritPct ?? 0) > 0) {
        for (const a of allies) {
          a.buffCritPct = skill.buffCritPct ?? 0;
          a.buffCritUntil = st.time + (skill.buffSec ?? 0);
        }
      }
      if ((skill.buffDmgPct ?? 0) > 0) {
        for (const a of allies) {
          a.buffDmgPct = skill.buffDmgPct ?? 0;
          a.buffDmgUntil = st.time + (skill.buffSec ?? 0);
        }
      }
      // Hybrid heal skills (Warm Heart bell, Cooling Fan chill) also hit foes.
      if (dmgBase > 0 || (skill.slowPct ?? 0) > 0 || (skill.stunSec ?? 0) > 0) {
        for (const f of foes) {
          if (Math.abs(f.x - u.x) <= Math.max(radiusTiles, 1.5) * TILE_PX) {
            if (dmgBase > 0) damageUnit(st, f, dmgBase, { attacker: u, skill: true });
            applyDebuffs(f);
            applyKillRewards(f);
          }
        }
      }
      return;
    }
    if (skill.kind === 'shield') {
      u.shield = (u.maxHp * (skill.shieldPct ?? 0)) / 100;
      u.shieldUntil = st.time + (skill.shieldSec ?? 0);
      if ((skill.healPct ?? 0) > 0) healUnit(st, u, (u.maxHp * (skill.healPct ?? 0)) / 100 * u.healMult);
      if ((skill.tauntSec ?? 0) > 0) {
        for (const f of foes) {
          if (Math.abs(f.x - u.x) <= (skill.tauntRadius ?? 3) * TILE_PX) f.tauntedBy = u.uid;
        }
      }
      if (dmgBase > 0) {
        for (const f of foes) {
          if (Math.abs(f.x - u.x) <= Math.max(1, radiusTiles) * TILE_PX) {
            damageUnit(st, f, dmgBase, { attacker: u, skill: true });
            applyDebuffs(f);
            applyKillRewards(f);
          }
        }
      }
      return;
    }
    if (skill.kind === 'dash') {
      const target =
        u.role === 'assassin'
          ? foes.reduce((a, b) => (a.hp < b.hp ? a : b), foes[0])
          : frontmost(foes);
      if (target) {
        const ghostPath = u.heroId ? heroSpritePath(u.heroId, 'skill-start') : null;
        st.vfx.afterimage(ghostPath, u.x, groundY(u), u.charH, u.faceDir > 0, heroSig(u));
        u.x = target.x + (u.side === 'player' ? 64 : -64);
        u.depth = target.depth; // land on the target's floor lane
        u.faceDir = target.x >= u.x ? 1 : -1;
        const crit = u.role === 'assassin' || skill.critGuaranteed;
        damageUnit(st, target, dmgBase * (crit ? u.critDmg : 1), { attacker: u, skill: true });
        applyDebuffs(target);
        applyKillRewards(target);
      }
      return;
    }
    if (skill.kind === 'multi') {
      const inRange = foes.filter((f) => Math.abs(f.x - u.x) <= Math.max(u.rangePx, 3.5 * TILE_PX));
      const pool = inRange.length > 0 ? inRange : foes;
      for (let i = 0; i < (skill.hits ?? 1) && pool.length > 0; i++) {
        const target = pool[Math.floor(Math.random() * pool.length)];
        const isLast = i === (skill.hits ?? 1) - 1;
        const hitDmg = dmgBase * (isLast ? (skill.lastHitMult ?? 1) : 1) * (skill.critGuaranteed ? u.critDmg : 1);
        damageUnit(st, target, hitDmg, { attacker: u, skill: true, crit: Boolean(skill.critGuaranteed) });
        applyDebuffs(target);
        applyKillRewards(target);
      }
      return;
    }
    if (skill.kind === 'aoe') {
      if ((skill.shieldPct ?? 0) > 0) {
        u.shield = Math.max(u.shield, (u.maxHp * (skill.shieldPct ?? 0)) / 100);
        u.shieldUntil = st.time + (skill.shieldSec ?? 0);
      }
      if ((skill.buffDmgPct ?? 0) > 0 || (skill.buffCritPct ?? 0) > 0 || (skill.buffAspdPct ?? 0) > 0) {
        for (const a of allies) {
          if ((skill.buffDmgPct ?? 0) > 0) { a.buffDmgPct = skill.buffDmgPct ?? 0; a.buffDmgUntil = st.time + (skill.buffSec ?? 0); }
          if ((skill.buffCritPct ?? 0) > 0) { a.buffCritPct = skill.buffCritPct ?? 0; a.buffCritUntil = st.time + (skill.buffSec ?? 0); }
          if ((skill.buffAspdPct ?? 0) > 0) { a.buffAspdPct = skill.buffAspdPct ?? 0; a.buffUntil = st.time + (skill.buffSec ?? 0); }
        }
      }
      const center = frontmost(foes);
      if (center) {
        for (const f of foes) {
          if (Math.abs(f.x - center.x) <= radiusTiles * TILE_PX) {
            damageUnit(st, f, dmgBase, { attacker: u, skill: true });
            applyDebuffs(f);
            applyKillRewards(f);
          }
        }
      }
      return;
    }
    // single
    const target = frontmost(foes);
    if (target) {
      damageUnit(st, target, dmgBase, { attacker: u, skill: true });
      applyDebuffs(target);
      applyKillRewards(target);
    }
  };

  const spawnEnemy = (st: NonNullable<typeof stateRef.current>, type: EnemyType, hpScale = 1, atRoom = 0, atX?: number) => {
    const def = ENEMY_BY_ID[type];
    const elitePassive = def.isBoss ? undefined : rollElite(stageNum);
    const isElite = Boolean(elitePassive);
    const stats = getEnemyStats(def.baseHp, def.baseAtk, enemyLevel, country, isElite, def.isBoss);
    const maxHp = Math.round(stats.hp * hpScale);
    st.totalEnemyHp += maxHp;
    const lane = def.isBoss ? 1 : st.spawnCount % ENEMY_LANES.length;
    st.spawnCount += 1;
    if (def.isBoss && !st.bossBannerShown) {
      st.bossBannerShown = true;
      st.banner = t(lang, 'bossIncoming');
      st.bannerUntil = st.time + 1.8;
      st.vfx.flash(st.time, '#7F1D1D', 0.25);
      st.vfx.addTrauma(0.5, -1, 0);
    }
    st.units.push({
      uid: nextUid(),
      side: 'enemy',
      roomIdx: atRoom,
      enemyType: type,
      x: atX ?? -20 - lane * 16 - Math.random() * 22,
      yOff: 0,
      depth: def.isBoss ? 0.46 : ENEMY_LANES[lane],
      homeDepth: def.isBoss ? 0.46 : ENEMY_LANES[lane],
      lane,
      faceDir: 1,
      charH: def.isBoss ? BOSS_H : isElite ? ELITE_H : ENEMY_H,
      homeX: 0,
      hp: maxHp,
      maxHp,
      atk: Math.round(stats.atk * (elitePassive === 'brutal' ? 1.2 : 1)),
      rangePx: Math.max(64, def.range * 64),
      aspd: 0.9,
      crit: 0,
      critDmg: 1,
      speed: def.speed * 56 * (elitePassive === 'swift' ? 1.2 : 1),
      mana: 0,
      stacks: 0,
      empowered: false,
      lastHitAt: 0,
      cooldown: 0.4,
      shield: 0,
      shieldUntil: 0,
      stunUntil: 0,
      boundUntil: 0,
      castUntil: 0,
      attackAnimUntil: 0,
      hitFlashUntil: 0,
      dyingUntil: 0,
      knockedOut: false,
      buffAspdPct: 0,
      buffUntil: 0,
      buffDmgPct: 0,
      buffDmgUntil: 0,
      buffCritPct: 0,
      buffCritUntil: 0,
      markPct: 0,
      markUntil: 0,
      dmgDownPct: 0,
      dmgDownUntil: 0,
      dmgTakenMult: elitePassive === 'armored' ? 0.85 : 1,
      healMult: 1,
      skillDmgMult: 1,
      manaGainMult: 1,
      tauntedBy: null,
      slowPct: 0,
      slowUntil: 0,
      burnDps: 0,
      burnUntil: 0,
      gold: getEnemyGold(def.goldReward, enemyLevel, country, isElite, def.isBoss),
      isBoss: Boolean(def.isBoss),
      isElite,
      elitePassive,
      mech: { ...freshMechanicState(type, maxHp, st.time), elitePassive },
      isPet: false,
      hpGhost: maxHp,
      healFlashUntil: 0,
      shieldRippleUntil: 0,
      recoilX: 0,
      squashUntil: 0,
      spawnAt: st.time,
      prevX: -50,
      walkDustAt: 0,
      lastActionAt: 0,
    });
  };

  const startWave = (st: NonNullable<typeof stateRef.current>, idx: number) => {
    st.waveIdx = idx;
    st.shredderCharges = 1;
    onShredderCharges?.(1);
    // Fallen staff stay down until the stage ends; survivors regroup at
    // their room formation spots as the next wave invades from the gate.
    for (const u of st.units) {
      if (u.side === 'player' && alive(u)) {
        u.mana = 0;
        u.stacks = 0;
        u.empowered = false;
        u.shield = 0;
        u.x = u.homeX;
        u.depth = u.homeDepth;
        u.faceDir = -1;
      }
    }
    if (st.camRoom !== 0) {
      st.slideFrom = st.camRoom;
      st.camRoom = 0;
      st.slideT = 0;
      st.slideDur = 0.45;
    }
    const wave = waves[idx];
    st.spawnQueue = [];
    let t = st.time + 0.4;
    for (const group of wave.enemies) {
      for (let i = 0; i < group.count; i++) {
        st.spawnQueue.push({ type: group.type, at: t, hpScale: 1 });
        t += 0.7;
      }
    }
    const label =
      wave.flag === 'huge'
        ? tr(lang, 'waveHuge')
        : wave.flag === 'final'
        ? tr(lang, 'waveFinal')
        : `${tr(lang, 'waveWord').toUpperCase()} ${idx + 1}`;
    st.banner = label;
    st.bannerUntil = st.time + 1.6;
    if (wave.flag === 'huge' || wave.flag === 'final') { st.vfx.addTrauma(0.45, 0, 0); st.vfx.flash(st.time, '#7F1D1D', 0.2); }
    onWaveProgress(idx + 1, waves.length);
    sfx.click();
  };

  const fireShredder = (st: NonNullable<typeof stateRef.current>) => {
    if (st.shredderCharges <= 0) return;
    st.shredderCharges -= 1;
    onShredderCharges?.(st.shredderCharges);
    sfx.victory();
    st.banner = t(lang, 'emergencyShredder');
    st.bannerUntil = st.time + 1.4;
    st.vfx.addTrauma(0.55, -1, 0);
    st.vfx.flash(st.time, '#FCA5A5', 0.14);
    for (let i = 0; i < 3; i++) st.vfx.paperTrail(SHREDDER_LINE_X - i * 46, BASELINE_Y - 60 - i * 22, -1);
    for (const u of st.units) {
      if (u.side !== 'enemy' || !alive(u) || u.roomIdx !== st.camRoom || u.x < STAGE_W / 2) continue;
      if (u.isBoss) {
        damageUnit(st, u, u.maxHp * SHREDDER_BOSS_HP_PCT, { skill: true });
        u.x -= SHREDDER_KNOCKBACK_TILES * TILE_PX;
      } else {
        damageUnit(st, u, u.hp + u.shield + 9999, { skill: true });
      }
    }
  };

  const stepBattle = (st: NonNullable<typeof stateRef.current>, rawDt: number) => {
    // Hit-stop: units freeze for a few frames on heavy contact while
    // particles keep flying (research report technique #3).
    const frozen = st.time < st.vfx.hitStopUntil;
    const dt = frozen ? rawDt * 0.06 : rawDt;
    st.vfx.update(rawDt);
    st.time += dt;
    const time = st.time;
    // Visual decay: ghost HP drains slowly, recoil springs back, walk dust.
    for (const u of st.units) {
      if (u.hpGhost > u.hp) u.hpGhost = Math.max(u.hp, u.hpGhost - u.maxHp * 0.35 * rawDt);
      else u.hpGhost = u.hp;
      u.recoilX *= Math.pow(0.0001, rawDt);
      const moved = Math.abs(u.x - u.prevX);
      if (moved > 2.5) u.lastActionAt = time;
      if (moved > 14 * rawDt && alive(u) && time >= u.walkDustAt) {
        u.walkDustAt = time + 0.22;
        st.vfx.dust(u.x, groundY(u), 2);
      }
      // Puppet walk cycle: phase advances with distance travelled; blend
      // eases in/out so legs settle instead of freezing mid-stride.
      u.walkPhase = (u.walkPhase ?? 0) + moved * 0.055;
      const puppetMoving =
        alive(u) && moved > 0.4 && time >= u.attackAnimUntil && time >= u.castUntil &&
        time >= u.stunUntil && time >= u.boundUntil;
      const walkTarget = puppetMoving ? 1 : 0;
      u.walkBlend = (u.walkBlend ?? 0) + (walkTarget - (u.walkBlend ?? 0)) * Math.min(1, dt * 7);
      if (u.hp <= 0 && !u.downAt) u.downAt = time;
      if (u.hp > 0) u.downAt = 0;
      u.prevX = u.x;
    }

    // Shredder rebuy signal
    if (propsRef.current.shredderSignal !== st.lastShredderSignal) {
      st.lastShredderSignal = propsRef.current.shredderSignal;
      st.shredderCharges += 1;
      onShredderCharges?.(st.shredderCharges);
    }

    if (!isArena) {
      // Camera slide between rooms
      if (st.slideT < 1) st.slideT = Math.min(1, st.slideT + rawDt / Math.max(0.05, st.slideDur));
      // Spawn queue (inspectors invade from the gate, room 0)
      while (st.spawnQueue.length > 0 && st.spawnQueue[0].at <= time) {
        const s = st.spawnQueue.shift()!;
        spawnEnemy(st, s.type, s.hpScale);
      }
      const staffAlivePct = st.staffTotal > 0 ? st.units.filter((u) => u.side === 'player' && alive(u)).length / st.staffTotal : 1;
      const enemiesLeft = st.units.some((u) => u.side === 'enemy' && (alive(u) || u.dyingUntil > time));
      if (!enemiesLeft && st.spawnQueue.length === 0 && !st.ended) {
        if (st.waveIdx + 1 < waves.length) {
          if (time >= st.waveDelayUntil) startWave(st, st.waveIdx + 1);
        } else if (st.waveIdx >= 0) {
          st.ended = true;
          onBattleEnd(true, st.goldEarned, st.kills, st.totalEnemyHp, staffAlivePct, st.rooms[st.deepestRoom]?.roomId);
          return;
        }
      }
      if (st.waveIdx < 0 && time >= st.waveDelayUntil && waves.length > 0) startWave(st, 0);
      // Shredder auto-fire when inspectors push deep into the camera room
      if (st.shredderCharges > 0 && st.units.some((u) => u.side === 'enemy' && alive(u) && u.roomIdx === st.camRoom && u.x > SHREDDER_LINE_X)) {
        fireShredder(st);
      }
      // Defeat: an inspector reaches the boss desk in the final room
      if (!st.ended && st.units.some((u) => u.side === 'enemy' && alive(u) && u.roomIdx === st.rooms.length - 1 && u.x >= DESK_X - 40 && !st.units.some((p) => p.side === 'player' && alive(p) && p.roomIdx === u.roomIdx))) {
        st.ended = true;
        onBattleEnd(false, st.goldEarned, st.kills, st.totalEnemyHp, staffAlivePct, st.rooms[st.rooms.length - 1]?.roomId);
        return;
      }
    } else {
      const playerAlive = st.units.some((u) => u.side === 'player' && alive(u));
      const enemyAlive = st.units.some((u) => u.side === 'enemy' && alive(u));
      if ((!playerAlive || !enemyAlive) && !st.ended && time > 0.5) {
        st.ended = true;
        onBattleEnd(enemyAlive === false && playerAlive, st.goldEarned, st.kills, st.totalEnemyHp, 1);
        return;
      }
    }

    // Robot aura + team-leader heal aura (campaign enemies)
    const robotRooms = new Set(st.units.filter((u) => u.enemyType === 'audit_robot' && alive(u)).map((u) => u.roomIdx));
    const leaderAlive = st.units.filter((u) => u.enemyType === 'team_leader' && alive(u));

    // ---- floor staging: combat slots per room (Campaign) ----
    // Inspectors fight from assigned slots: the front layer (up to
    // ENEMY_ENGAGED_CAP) pairs each inspector with a distinct staff
    // member at CONTACT_GAP on a stepped depth lane; the rest queue
    // behind on staggered lanes and step up when a front slot frees.
    // Melee staff get matching contact slots so both sides spread out
    // instead of converging on one point. A hard separation pass after
    // movement guarantees no two same-side bodies overlap heavily.
    const enemySlots = new Map<string, { x: number; depth: number; targetUid: string | null; front: boolean }>();
    const staffContactX = new Map<string, number>();
    if (!isArena) {
      for (let r = 0; r < st.rooms.length; r++) {
        const staff = st.units
          .filter((u) => u.side === 'player' && alive(u) && u.roomIdx === r)
          .sort((a, b) => a.x - b.x);
        const roomFoes = st.units
          .filter((u) => u.enemyType && alive(u) && u.roomIdx === r && !(u.mech && u.mech.undergroundUntil > time))
          .sort((a, b) => b.x - a.x);
        if (staff.length === 0 || roomFoes.length === 0) continue;
        const slots = enemyCombatSlots(staff, roomFoes, ENEMY_ENGAGED_CAP);
        for (const [uid, s] of slots) enemySlots.set(uid, s);
        // Melee staff contact slots: staggered right of the front inspector.
        const frontFoe = roomFoes[0];
        staff
          .filter((u) => u.rangePx <= 1.6 * TILE_PX && u.role !== 'support')
          .forEach((u, j) => {
            staffContactX.set(u.uid, Math.max(STAFF_MIN_X, Math.min(u.homeX + 30, frontFoe.x + CONTACT_GAP + j * 46)));
          });
      }
    }

    for (const u of st.units) {
      if (!alive(u)) continue;
      // Burn / regen
      if (u.burnDps > 0 && time < u.burnUntil) damageUnit(st, u, u.burnDps * dt, {});
      if (u.elitePassive === 'regen') u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.01 * dt);
      if (!alive(u)) continue;

      const stunned = time < u.stunUntil || time < u.boundUntil;
      const mech = u.mech;
      if (mech && mech.undergroundUntil > time) continue;
      if (mech && u.enemyType === 'undercover_auditor' && mech.stealthed) {
        const near = st.units.some((x) => x.side === 'player' && alive(x) && x.roomIdx === u.roomIdx && Math.abs(x.x - u.x) < 70);
        if (near) mech.stealthed = false;
      }
      // Boss phases
      if (mech && u.isBoss) {
        const frac = u.hp / u.maxHp;
        if (mech.bossPhase === 1 && frac < 0.66) {
          mech.bossPhase = 2;
          u.shield = u.maxHp * 0.25;
          u.shieldUntil = time + 9999;
          addFloat(st, u.x, groundY(u) - u.charH - 22, 'PHASE 2!', '#FB7185', true);
          for (let i = 0; i < 3; i++) spawnEnemy(st, 'tax_officer', 0.6);
        } else if (mech.bossPhase === 2 && frac < 0.33) {
          mech.bossPhase = 3;
          u.speed *= 1.3;
          addFloat(st, u.x, groundY(u) - u.charH - 22, 'PHASE 3!', '#FB7185', true);
        }
      }
      if (mech && u.enemyType === 'stamp_officer' && !mech.enraged && u.hp / u.maxHp < 0.3) {
        mech.enraged = true;
        u.speed *= 1.4;
        u.atk *= 1.4;
        addFloat(st, u.x, groundY(u) - u.charH - 20, 'ENRAGE!', '#FB7185', true);
      }
      if (stunned) continue;

      const foes = foesOf(st, u);
      const slowMult = time < u.slowUntil ? 1 - u.slowPct * (u.enemyType ? slowResistMult(u.enemyType) : 1) : 1;

      // ---- hero / pet AI ----
      if (u.heroId || u.isPet) {
        if (u.heroId) {
          const ss = { stacks: u.stacks, empowered: u.empowered, lastHitAt: u.lastHitAt };
          decayStacks(ss, time);
          u.stacks = ss.stacks;
          u.empowered = ss.empowered;
          u.lastHitAt = ss.lastHitAt;
          if (foes.length > 0) {
            u.mana = Math.min(100, u.mana + MANA_PER_SEC * dt * u.manaGainMult * stackManaMult(u.stacks));
          }
          if (u.mana >= 100) {
            const skill = getHeroSkill(HERO_BY_ID[u.heroId]);
            const needsTarget = skill.kind !== 'heal' && skill.kind !== 'shield' && (skill.healPct ?? 0) <= 0;
            if (!needsTarget || foes.length > 0) castSkill(st, u);
          }
        }
        // Target: assassin weakest; others frontmost (closest to own side).
        const canHit = (f: BattleUnit) =>
          !(f.enemyType ? isFlying(f.enemyType) : false) || u.rangePx > 1.6 * TILE_PX || u.role === 'mage' || u.role === 'support';
        const candidates = foes.filter(canHit);
        let target: BattleUnit | null = null;
        if (u.tauntedBy) target = foes.find((f) => f.uid === u.tauntedBy) ?? null;
        if (!target && candidates.length > 0) {
          target =
            u.role === 'assassin'
              ? candidates.reduce((a, b) => (a.hp < b.hp ? a : b))
              : candidates.reduce((a, b) => (u.side === 'player' ? (a.x > b.x ? a : b) : a.x < b.x ? a : b));
        }
        const buffMult = time < u.buffUntil ? 1 + u.buffAspdPct / 100 : 1;
        u.cooldown -= dt * buffMult;
        if (target) {
          // Always face the opponent being fought.
          u.faceDir = target.x >= u.x ? 1 : -1;
          const dist = Math.abs(target.x - u.x);
          const holdsFormation = u.rangePx > 1.6 * TILE_PX || u.role === 'support';
          // No-standstill guarantee: a unit with a living foe in the room
          // that has neither moved nor attacked for 1.4s pushes in hard.
          const stalled = !isArena && time - u.lastActionAt > 1.4 && time - u.spawnAt > 1.4;
          if (!isArena) {
            // Formation depth stays distinct per staff member (tank front,
            // support back); melee blends slightly toward the foe's lane.
            const wantDepth = holdsFormation ? u.homeDepth : clampDepth(u.homeDepth * 0.75 + target.depth * 0.25);
            u.depth = approachDepth(u.depth, wantDepth, 0.9, dt);
          }
          const reach = isArena ? u.rangePx : u.rangePx + (holdsFormation ? 20 : 42);
          if (dist > reach) {
            const dir = target.x > u.x ? 1 : -1;
            if (isArena) {
              const leash = u.side === 'player' ? PLAYER_LEASH_X : ENEMY_LEASH_X;
              const next = u.x + dir * u.speed * slowMult * dt;
              u.x = u.side === 'player' ? Math.max(next, leash) : Math.min(next, leash);
            } else if (holdsFormation && !stalled) {
              // Ranged/support step out of formation only as far as needed
              // to bring the foe into range — then they shoot.
              const wantX = Math.max(u.homeX - STAFF_RANGED_STEP, target.x + u.rangePx * 0.82);
              const step = u.speed * slowMult * dt;
              u.x += Math.sign(wantX - u.x) * Math.min(Math.abs(wantX - u.x), step);
            } else {
              // Melee step to their contact slot (staggered per staff
              // member) instead of all converging on the same point.
              const slotX = staffContactX.get(u.uid) ?? target.x + CONTACT_GAP;
              const wantX = Math.max(STAFF_MIN_X, Math.min(u.homeX + 30, slotX));
              const step = u.speed * slowMult * (stalled ? 1.35 : 1) * dt;
              u.x += Math.sign(wantX - u.x) * Math.min(Math.abs(wantX - u.x), step);
            }
          } else if (u.cooldown <= 0) {
            u.cooldown = 1 / Math.max(0.2, u.aspd);
            u.attackAnimUntil = time + 0.25;
            u.lastActionAt = time;
            const critChanceNow = u.crit + (time < u.buffCritUntil ? u.buffCritPct / 100 : 0);
            const isCrit = Math.random() < critChanceNow || u.empowered;
            // Register the hit first: returns true when this attack is empowered.
            let wasEmpowered = u.empowered;
            if (u.heroId && u.role) {
              const ss = { stacks: u.stacks, empowered: u.empowered, lastHitAt: u.lastHitAt };
              wasEmpowered = registerStackHit(ss, time, u.role, isCrit);
              u.stacks = ss.stacks;
              u.empowered = ss.empowered;
              u.lastHitAt = ss.lastHitAt;
              u.mana = Math.min(100, u.mana + MANA_ON_HIT * u.manaGainMult * stackManaMult(u.stacks));
            }
            const stackMult = wasEmpowered ? 1 : stackDamageMult(u.stacks);
            let dmg = u.atk * stackMult * (isCrit ? u.critDmg : 1);
            const ranged = u.rangePx > 1.6 * TILE_PX;
            if (wasEmpowered && u.role) {
              const prof = empoweredProfile(u.role);
              dmg *= prof.dmgMult;
              if (prof.healAoePct > 0) {
                for (const a of alliesOf(st, u)) {
                  if (Math.abs(a.x - u.x) <= prof.healRadiusTiles * TILE_PX) {
                    healUnit(st, a, (a.maxHp * prof.healAoePct) / 100 * u.healMult);
                  }
                }
              }
              if (prof.selfShieldPct > 0) {
                u.shield = (u.maxHp * prof.selfShieldPct) / 100;
                u.shieldUntil = time + 4;
              }
              if (prof.pierce) {
                for (const f of foes) damageUnit(st, f, dmg, { attacker: u, ranged, empowered: true, crit: isCrit });
              } else {
                damageUnit(st, target, dmg, { attacker: u, ranged, empowered: true, crit: isCrit });
                if (prof.splashPct > 0) {
                  for (const f of foes) {
                    if (f.uid !== target.uid && Math.abs(f.x - target.x) <= prof.splashRadiusTiles * TILE_PX) {
                      damageUnit(st, f, dmg * (prof.splashPct / 100), { attacker: u, ranged, empowered: true });
                    }
                  }
                }
                if (prof.knockback) target.x += (u.side === 'player' ? -1 : 1) * 2 * TILE_PX;
                if (prof.slowPct > 0) {
                  target.slowPct = Math.max(target.slowPct, prof.slowPct / 100);
                  target.slowUntil = time + prof.slowSec;
                }
              }
            } else if (ranged) {
              st.projectiles.push({
                x: u.x,
                y: groundY(u) - u.charH * 0.62,
                roomIdx: u.roomIdx,
                targetUid: target.uid,
                dmg,
                side: u.side,
                empowered: false,
                fromUid: u.uid,
                ranged: true,
                crit: isCrit,
                heroId: u.heroId,
                trail: [],
              });
              if (u.role === 'mage') {
                for (const f of foes) {
                  if (f.uid !== target.uid && Math.abs(f.x - target.x) <= MAGE_BASIC_SPLASH_TILES * TILE_PX) {
                    damageUnit(st, f, dmg * (MAGE_BASIC_SPLASH_PCT / 100), { attacker: u, ranged: true });
                  }
                }
              }
            } else {
              damageUnit(st, target, dmg, { attacker: u, ranged: false, crit: isCrit });
            }
            // Support basics also mend the weakest ally.
            if (u.role === 'support') {
              const allies = alliesOf(st, u);
              const weakest = allies.reduce((a, b) => (a.hp / a.maxHp < b.hp / b.maxHp ? a : b), u);
              healUnit(st, weakest, (weakest.maxHp * SUPPORT_BASIC_HEAL_PCT) / 100 * u.healMult);
              const ss = { stacks: u.stacks, empowered: u.empowered, lastHitAt: u.lastHitAt };
              registerStackHit(ss, time, 'support', false);
              u.stacks = ss.stacks;
              u.empowered = ss.empowered;
              u.lastHitAt = ss.lastHitAt;
            }
          }
        } else if (u.role === 'tank') {
          // Patrol around home.
          const patrolTarget = u.homeX + Math.sin(time * 0.7 + u.homeX) * 44;
          u.faceDir = patrolTarget >= u.x ? 1 : -1;
          u.x += Math.sign(patrolTarget - u.x) * Math.min(Math.abs(patrolTarget - u.x), 46 * dt);
          if (!isArena) u.depth = approachDepth(u.depth, u.homeDepth, 0.7, dt);
        } else {
          u.x += (u.homeX - u.x) * Math.min(1, dt * 2);
          if (!isArena) u.depth = approachDepth(u.depth, u.homeDepth, 0.7, dt);
          u.faceDir = u.side === 'player' ? -1 : 1;
        }
        continue;
      }

      // ---- campaign enemy AI ----
      if (u.enemyType) {
        // Team-leader heal aura
        if (leaderAlive.length > 0 && u.enemyType !== 'team_leader') {
          const near = leaderAlive.some((l) => l.roomIdx === u.roomIdx && Math.abs(l.x - u.x) < 150);
          if (near) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.04 * dt);
        }
        const robotHere = robotRooms.has(u.roomIdx);
        const auraSpeed = robotHere && u.enemyType !== 'audit_robot' ? 1.3 : 1;
        const auraAtk = robotHere && u.enemyType !== 'audit_robot' ? 1.25 : 1;
        // Sprinter burst
        let burstMult = 1;
        if (mech && u.enemyType === 'tax_sprinter') {
          if (time >= mech.burstUntil && time >= mech.burstCooldownAt) {
            mech.burstUntil = time + 1;
            mech.burstCooldownAt = time + 4;
          }
          if (time < mech.burstUntil) burstMult = 1.6;
        }
        // Demolition throws mini sprinters
        if (mech && u.enemyType === 'demolition_auditor' && time >= mech.throwCooldownAt) {
          mech.throwCooldownAt = time + 6;
          spawnEnemy(st, 'tax_sprinter', 0.5, u.roomIdx, u.x - 34);
        }
        // Red-tape bind
        if (mech && u.enemyType === 'red_tape_officer') {
          if (mech.bindWarnAt > 0 && time >= mech.bindWarnAt) {
            const target = st.units.find((x) => x.uid === mech.bindTargetUid && alive(x));
            if (target) {
              target.boundUntil = time + 3;
              addFloat(st, target.x, groundY(target) - target.charH - 20, 'BOUND!', '#22D3EE', true);
            }
            mech.bindWarnAt = 0;
            mech.bindTargetUid = null;
          } else if (time >= mech.bindCooldownAt) {
            const candidates = st.units.filter((x) => x.side === 'player' && alive(x) && x.roomIdx === u.roomIdx && Math.abs(x.x - u.x) <= u.rangePx + 60);
            if (candidates.length > 0) {
              mech.bindCooldownAt = time + 6;
              mech.bindWarnAt = time + 1;
              mech.bindTargetUid = candidates[0].uid;
              u.castUntil = time + 1;
              addFloat(st, u.x, groundY(u) - u.charH - 20, '!', '#FB7185', true);
            }
          }
        }

        // Target selection: the combat slot pairs each front inspector
        // with a distinct staff member; taunt and tank aggro override.
        const slot = enemySlots.get(u.uid);
        let target: BattleUnit | null = null;
        if (u.tauntedBy) target = st.units.find((x) => x.uid === u.tauntedBy && alive(x) && x.roomIdx === u.roomIdx) ?? null;
        if (!target && slot?.targetUid) target = st.units.find((x) => x.uid === slot.targetUid && alive(x)) ?? null;
        if (!target) {
          const roomPlayers = st.units.filter((x) => x.side === 'player' && alive(x) && x.roomIdx === u.roomIdx);
          // Assassins are targeted LAST (skill sheet): enemies pick from the
          // non-assassin pool while any non-assassin defender stands in the room.
          const nonAssassins = roomPlayers.filter((x) => x.role !== 'assassin');
          const players = nonAssassins.length > 0 ? nonAssassins : roomPlayers;
          if (players.length > 0) {
            if (u.enemyType === 'undercover_auditor') {
              const backline = players.filter((p) => p.rangePx > 1.6 * TILE_PX);
              target = (backline.length > 0 ? backline : players).reduce((a, b) => (a.x > b.x ? a : b));
            } else {
              const tankNear = players.find((p) => p.role === 'tank' && Math.abs(p.x - u.x) <= TANK_AGGRO_TILES * TILE_PX);
              target = tankNear ?? players.reduce((a, b) => (Math.abs(a.x - u.x) < Math.abs(b.x - u.x) ? a : b));
            }
          }
        }

        u.cooldown -= dt * auraSpeed;
        if (target) {
          u.faceDir = target.x >= u.x ? 1 : -1;
          const dist = Math.abs(target.x - u.x);
          const stalled = time - u.lastActionAt > 1.4 && time - u.spawnAt > 1.4;
          const rangedFoe = u.rangePx > 1.6 * TILE_PX;
          const canStrike = slot ? slot.front || rangedFoe : true;
          const reach = u.rangePx + 52;
          // If the paired target is out of reach but another defender is
          // closer, fight that one — nobody stands at a slot swinging
          // at air while a foe is in range.
          if (dist > reach + 30) {
            const nearer = st.units
              .filter((x) => x.side === 'player' && alive(x) && x.roomIdx === u.roomIdx)
              .sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x))[0];
            if (nearer && Math.abs(nearer.x - u.x) < dist - 20) target = nearer;
          }
          const dist2 = Math.abs(target.x - u.x);
          // Move to the assigned slot (x + depth lane); slots keep the
          // front layer spread across the staff line instead of piling
          // onto one defender. At the slot but still out of reach: step
          // out toward the target. Without a slot (taunt/aggro
          // override), close straight to striking distance.
          let wantX = slot ? slot.x : target.x - CONTACT_GAP;
          if (slot && Math.abs(wantX - u.x) <= 14 && dist2 > reach) wantX = target.x - CONTACT_GAP;
          const wantDepth = slot ? slot.depth : clampDepth(target.depth * 0.5 + ENEMY_LANES[u.lane] * 0.5);
          const slotGap = Math.abs(wantX - u.x);
          if (dist2 > reach || slotGap > 14) {
            const step = u.speed * slowMult * auraSpeed * burstMult * (stalled ? 1.35 : 1) * dt;
            u.x += Math.sign(wantX - u.x) * Math.min(slotGap, step);
            u.depth = approachDepth(u.depth, wantDepth, 0.85, dt);
            if (stalled && dist <= reach + 70) u.cooldown = Math.min(u.cooldown, 0);
          } else if (canStrike && u.cooldown <= 0) {
            u.cooldown = 1 / Math.max(0.2, u.aspd);
            u.attackAnimUntil = time + 0.25;
            u.lastActionAt = time;
            // Tax Officer Stamp Slam / boss P3 slam
            const slamReady =
              mech &&
              ((u.enemyType === 'tax_officer' && time >= mech.slamCooldownAt) ||
                (u.isBoss && mech.bossPhase === 3 && time >= mech.slamCooldownAt));
            if (slamReady && mech) {
              mech.slamCooldownAt = time + (u.isBoss ? 4 : 5);
              const slamDmg = u.atk * (u.isBoss ? 2 : 1.5) * auraAtk;
              for (const p of st.units) {
                if (p.side === 'player' && alive(p) && p.roomIdx === u.roomIdx && Math.abs(p.x - u.x) <= 70) {
                  damageUnit(st, p, slamDmg, { attacker: u });
                  p.stunUntil = Math.max(p.stunUntil, time + 0.5);
                }
              }
              addFloat(st, u.x, groundY(u) - u.charH - 20, 'STAMP SLAM!', '#FB7185', true);
              st.vfx.addTrauma(u.isBoss ? 0.5 : 0.3, -1, 1);
              st.vfx.hitStop(time, u.isBoss ? 0.07 : 0.04);
              st.vfx.rings.push({ x: u.x, y: groundY(u), maxR: 80, color: '#FB7185', age: 0, dur: 0.4, width: 5, flat: true });
              st.vfx.dust(u.x, groundY(u), 8);
            } else if (u.rangePx > 1.6 * TILE_PX) {
              st.projectiles.push({
                x: u.x,
                y: groundY(u) - u.charH * 0.62,
                roomIdx: u.roomIdx,
                targetUid: target.uid,
                dmg: u.atk * auraAtk,
                side: 'enemy',
                empowered: false,
                fromUid: u.uid,
                ranged: true,
                trail: [],
              });
            } else {
              let atkMult = auraAtk;
              if (u.enemyType === 'tax_officer') {
                const mates = st.units.filter((x) => x.enemyType === 'tax_officer' && x.uid !== u.uid && alive(x) && x.roomIdx === u.roomIdx && Math.abs(x.x - u.x) < 80).length;
                atkMult *= 1 + Math.min(0.25, mates * 0.05);
              }
              if (u.enemyType === 'team_leader') atkMult *= 1.1;
              damageUnit(st, target, u.atk * atkMult, { attacker: u });
            }
          }
        } else {
          // This room's staff are down: march through to the next room.
          u.faceDir = 1;
          u.depth = approachDepth(u.depth, ENEMY_LANES[u.lane], 0.6, dt);
          const marchSpeed = u.speed * 2.2 * slowMult * auraSpeed * burstMult;
          if (u.roomIdx >= st.rooms.length - 1) {
            // Final room: head for the boss desk (reaching it ends the stage).
            if (u.x < DESK_X - 40) u.x += marchSpeed * dt;
          } else {
            u.x += marchSpeed * dt;
            if (u.x > STAGE_W + 26) {
              u.roomIdx += 1;
              u.x = -46;
              st.deepestRoom = Math.max(st.deepestRoom, u.roomIdx);
              if (u.roomIdx > st.camRoom) {
                st.slideFrom = st.camRoom;
                st.camRoom = u.roomIdx;
                st.slideT = 0;
                st.slideDur = 0.7;
                const def = ROOM_BY_ID[st.rooms[u.roomIdx].roomId];
                st.banner = def ? t(lang, def.nameKey) : '';
                st.bannerUntil = time + 1.5;
                sfx.click();
              }
            }
          }
        }
      }
    }

    // ---- hard separation pass (Campaign): no two bodies pile up ----
    // Positional constraint: same-side screen overlap stays under ~30%
    // (push along x and depth, rear unit yields most so chains
    // converge); opposing centers stay at least 80px apart so nobody
    // walks through a foe.
    if (!isArena) {
      const live = st.units.filter((u) => alive(u) && !(u.mech && u.mech.undergroundUntil > time));
      for (let iter = 0; iter < 6; iter++) {
        for (let i = 0; i < live.length; i++) {
          for (let j = i + 1; j < live.length; j++) {
            const a = live[i];
            const b = live[j];
            if (a.roomIdx !== b.roomIdx) continue;
            const dx = b.x - a.x;
            const dd = b.depth - a.depth;
            if (a.side === b.side) {
              const horiz = Math.max(0, 1 - Math.abs(dx) / 124);
              const vert = Math.max(0, 1 - (Math.abs(dd) * FLOOR_SPAN) / 248);
              if (horiz * vert <= 0.3) continue;
              const dirX = dx !== 0 ? Math.sign(dx) : a.depth <= b.depth ? 1 : -1;
              const needDx = Math.min(SEP_MIN_DX, 124 * (1 - 0.3 / Math.max(0.05, vert)));
              const pushTotal = Math.max(0, needDx - Math.abs(dx));
              const aIsRear = a.side === 'enemy' ? a.x <= b.x : a.x >= b.x;
              const shareA = aIsRear ? 0.75 : 0.25;
              a.x -= dirX * pushTotal * shareA;
              b.x += dirX * pushTotal * (1 - shareA);
              const dDir = dd !== 0 ? Math.sign(dd) : 1;
              const needDd = Math.min(SEP_MIN_DDEPTH, (248 / FLOOR_SPAN) * (1 - 0.3 / Math.max(0.05, horiz)));
              const dPush = Math.max(0, (needDd - Math.abs(dd)) / 2);
              a.depth = clampDepth(a.depth - dDir * dPush * 0.6);
              b.depth = clampDepth(b.depth + dDir * dPush * 0.6);
            } else {
              if (Math.abs(dx) >= 80 || Math.abs(dd) >= 0.34) continue;
              const dirX = dx !== 0 ? Math.sign(dx) : a.side === 'enemy' ? -1 : 1;
              const push = 80 - Math.abs(dx);
              const shareA = a.side === 'enemy' ? 0.65 : 0.35;
              a.x -= dirX * push * shareA;
              b.x += dirX * push * (1 - shareA);
            }
            a.x = Math.max(-70, Math.min(STAGE_W + 70, a.x));
            b.x = Math.max(-70, Math.min(STAGE_W + 70, b.x));
          }
        }
      }
    }

    // Projectiles
    st.projectiles = st.projectiles.filter((p) => {
      const target = st.units.find((x) => x.uid === p.targetUid);
      if (!target || !alive(target)) return false;
      const dir = target.x > p.x ? 1 : -1;
      p.x += dir * 500 * dt;
      // Home vertically to the target's chest on its floor lane, so the
      // shot visibly travels from the thrower to the victim.
      const ty = groundY(target) - target.charH * 0.6;
      p.y += (ty - p.y) * Math.min(1, dt * 10);
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 5) p.trail.shift();
      if (Math.abs(target.x - p.x) < 18) {
        const attacker = st.units.find((x) => x.uid === p.fromUid);
        damageUnit(st, target, p.dmg, { attacker, ranged: p.ranged, empowered: p.empowered, crit: p.crit });
        return false;
      }
      return p.x > -60 && p.x < STAGE_W + 60;
    });

    // Cleanup dead enemies after death pose
    st.units = st.units.filter((u) => !(u.enemyType && u.hp <= 0 && u.dyingUntil > 0 && time >= u.dyingUntil));

    // Floats
    st.floats = st.floats
      .map((f) => ({ ...f, age: f.age + dt, y: f.y - dt * 26 }))
      .filter((f) => f.age < 0.9);

    if (onProgress && time - st.lastProgressAt > 0.5) {
      st.lastProgressAt = time;
      onProgress(st.goldEarned, st.kills, st.totalEnemyHp);
    }
  };


  // ---- rendering -----------------------------------------------------------

  // =========================================================================
  // PixiJS rendering (Phần 1B). Everything above this line is the original
  // BattleCanvas simulation, unchanged. Below: the GPU renderer that draws
  // the same state — room-by-room camera slide, depth-sorted floor,
  // ParticleContainer VFX, BitmapText damage numbers, boss letterbox.
  // =========================================================================

    interface UnitView {
    root: Container;
    view: CharacterView;
    shadow: Graphics;
    casterRing: Graphics;
    bubble: Graphics;
    bars: Graphics;
    barsKey: string;
    stars: Sprite[];
    descKey: string;
  }

  const describeUnit = (u: BattleUnit): { folder: string | null; key: string } => {
    if (u.heroId) return { folder: HERO_SPRITE_FOLDER[u.heroId] ?? null, key: `h:${u.heroId}` };
    if (u.enemyType) return { folder: ENEMY_SPRITE_FOLDER[u.enemyType] ?? null, key: `e:${u.enemyType}` };
    return { folder: (u.petId && PET_SPRITE_FOLDER[u.petId]) || null, key: `p:${u.petId}` };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let destroyed = false;
    let app: Application | null = null;
    let ro: ResizeObserver | null = null;

    const unitViews = new Map<string, UnitView>();
    // Per-unit HP-bar lift (px) so neighbouring bars never overlap —
    // mirrors the Canvas2D barLift layout (stagger up, clamp y >= 46).
    const barLifts = new Map<string, number>();
    const roomViews = new Map<number, { backdrop: RoomBackdrop; units: Container }>();
    const floatPool: BattleTextHandle[] = [];
    const roomNamePool: BattleTextHandle[] = [];
    const slotNumPool: BattleTextHandle[] = [];
    const projPool: { main: Sprite; trail: Sprite[] }[] = [];
    let progressKey = '';
    let shadowsHeld = 0;
    let bannerText: BattleTextHandle | null = null;
    let letterboxT = 0;
    let frameDt = 0.016;

    const getUnitView = (u: BattleUnit, parent: Container): UnitView => {
      let uv = unitViews.get(u.uid);
      const { folder, key } = describeUnit(u);
      if (uv && uv.descKey !== key) {
        uv.view.destroy();
        uv.root.destroy({ children: true });
        unitViews.delete(u.uid);
        uv = undefined;
      }
      if (!uv) {
        const root = new Container();
        const shadow = new Graphics();
        const casterRing = new Graphics();
        const view = createCharacterView();
        const bubble = new Graphics();
        const bars = new Graphics();
        const stars: Sprite[] = [];
        for (let i = 0; i < 3; i++) {
          const s = new Sprite(glyphTexture('star'));
          s.anchor.set(0.5);
          s.tint = 0xffd23f;
          s.visible = false;
          stars.push(s);
        }
        root.addChild(shadow, casterRing, view.container, bubble, ...stars, bars);
        uv = { root, view, shadow, casterRing, bubble, bars, barsKey: '', stars, descKey: key };
        unitViews.set(u.uid, uv);
      }
      if (uv.root.parent !== parent) parent.addChild(uv.root);
      return uv;
    };

    const syncUnit = (st: NonNullable<typeof stateRef.current>, u: BattleUnit, parent: Container) => {
      const time = st.time;
      const uv = getUnitView(u, parent);
      const { folder } = describeUnit(u);
      const baseY = groundY(u);
      const flying = u.enemyType ? isFlying(u.enemyType) : false;
      const drawY = flying ? baseY - 88 : baseY;
      const knocked = u.knockedOut || u.hp <= 0;
      const casting = time < u.castUntil;
      const attacking = time < u.attackAnimUntil;
      const stunned = time < u.stunUntil || time < u.boundUntil;
      const moving = alive(u) && !attacking && !casting && !stunned;
      const seed = (u.uid.charCodeAt(1) ?? 0) * 1.37;
      const movedRecently = Math.abs(u.x - u.prevX) > 0.02 || (alive(u) && !attacking && !casting && !stunned && Math.abs(u.x - u.homeX) > 2);
      const bob = knocked ? 0 : movedRecently ? Math.abs(Math.sin(time * 9 + seed)) * -3.2 : Math.sin(time * 2.1 + seed) * 1.6;
      const squash = time < u.squashUntil ? -Math.sin(((u.squashUntil - time) / 0.3) * Math.PI) : casting ? Math.sin(Math.min(1, (0.45 - (u.castUntil - time)) / 0.45) * Math.PI) * 0.7 : 0;
      const flash = time < u.hitFlashUntil;
      const h = u.charH;
      const castScale = casting ? 1.07 : 1;

      uv.root.position.set(Math.round(u.x + u.recoilX), Math.round(baseY)); // integer px
      uv.root.zIndex = u.depth * 1000 + u.x * 0.001;
      uv.view.container.position.set(0, flying ? -88 : 0);
      uv.view.container.scale.set(castScale, castScale * (1 + squash * 0.05));
      uv.view.container.rotation = knocked && u.enemyType ? -0.22 : 0;

      // Pose + flip (same facing law as the Canvas2D renderer).
      let pose: SpritePose;
      let flip = false;
      if (u.heroId) {
        pose = selectPose({
          dying: knocked && u.dyingUntil > 0,
          knockedOut: knocked,
          stunned,
          casting,
          castPhase: casting ? 1 - (u.castUntil - time) / 0.45 : 0,
          attacking,
          attackPhase: attacking ? 1 - (u.attackAnimUntil - time) / 0.25 : 0,
          arena: u.faceDir > 0,
        });
        const isIdlePose = pose === 'arena-turned-180' || pose === 'office-facing-left';
        flip = isIdlePose ? false : u.faceDir > 0;
      } else if (u.enemyType) {
        pose = selectPose({
          dying: u.hp <= 0,
          knockedOut: false,
          stunned,
          casting,
          castPhase: casting ? 1 - (u.castUntil - time) / 0.45 : 0,
          attacking,
          attackPhase: attacking ? 1 - (u.attackAnimUntil - time) / 0.25 : 0,
          arena: false,
        });
        flip = u.faceDir > 0;
      } else {
        pose = 'full-body';
        flip = u.faceDir < 0;
      }
      const resolvedPose = resolveAvailablePose(folder, pose);
      if (u.heroId) {
        const isIdlePose =
          resolvedPose === 'arena-turned-180' ||
          resolvedPose === 'office-facing-left' ||
          resolvedPose === 'full-body';
        flip = isIdlePose ? false : u.faceDir > 0;
      }
      const dyingFade = u.enemyType && u.hp <= 0 && u.dyingUntil > 0 ? Math.max(0.25, (u.dyingUntil - time) / 0.55) : 1;
      const alpha = u.heroId ? (knocked ? 0.85 : 1) : u.enemyType ? (u.mech?.stealthed ? 0.4 : 1) * dyingFade : 1;
      // Core CharacterView seam: pose sprite + state; the view owns
      // bob/flash/pill/lamp-haze tint, the stage owns bars/shadow.
      const hero = u.heroId ? HERO_BY_ID[u.heroId] : undefined;
      const edef = u.enemyType ? ENEMY_BY_ID[u.enemyType] : undefined;
      const lampDist = Math.min(Math.abs(u.x - 150), Math.abs(u.x - 800));
      uv.view.setState({
        textureName: folder && resolvedPose ? `sprites/${folder}/${resolvedPose}.webp` : null,
        flip,
        heightPx: h,
        hpRatio: u.maxHp > 0 ? Math.max(0, u.hp / u.maxHp) : 0,
        manaRatio: Math.min(1, u.mana / 100),
        stacks: u.stacks,
        hitFlash: flash,
        casting,
        knockedOut: knocked,
        moving: movedRecently,
        alpha,
        seed,
        skillLabel: casting && hero ? (lang === 'vi' ? hero.skillNameVi : hero.skillName).toUpperCase() : null,
        isSpecialty: false,
        lightBoost: Math.max(0, 1 - lampDist / 420),
        haze: 1 - u.depth,
        appearance: hero?.appearance,
        role: u.role,
        isEnemy: Boolean(u.enemyType),
        suitColor: edef?.suitColor,
        accentColor: edef?.accentColor,
        isElite: u.isElite,
        isBoss: u.isBoss,
      });
      uv.view.update(frameDt, time);
      // Body gate: shadow/ring/bubble/bars wait until the view has
      // a body on stage (sprite, mannequin mesh or placeholder) —
      // no orphan ellipse while textures load.
      const bodyReady = uv.view.bodyReady;
      if (!bodyReady) shadowsHeld++;

      // Contact shadow by depth lane: near lanes cast a darker,
      // tighter shadow; far lanes a lighter, wider one (soft double
      // ellipse = cheap blur). Flying = smaller/fainter.
      const sg = uv.shadow;
      sg.clear();
      if (bodyReady) {
        const laneK = flying ? 0.3 : 0.55 + u.depth * 0.45;
        const shRx = h * (flying ? 0.2 : 0.24 + u.depth * 0.07);
        sg.ellipse(0, 5, shRx * 1.35, h * 0.095).fill({ color: 0x05020a, alpha: 0.16 * laneK });
        sg.ellipse(0, 4, shRx, h * 0.07).fill({ color: 0x05020a, alpha: (flying ? 0.3 : 0.52) * laneK });
        if (u.isElite) {
          sg.ellipse(0, 2, 30, 8).stroke({ color: 0xffd23f, width: 3, cap: 'round' });
        }
      }

      // Caster ring + mana-ready glow.
      const cg = uv.casterRing;
      cg.clear();
      if (bodyReady && casting && alive(u)) {
        const sig = hexToNumber(u.heroId ? heroSig(u) : '#FB7185');
        const pulse = 0.75 + Math.sin(time * 18) * 0.2;
        cg.ellipse(0, 4, h * 0.42, h * 0.11).stroke({ color: sig, width: 3.5, alpha: pulse, cap: 'round' });
        cg.ellipse(0, 4, h * 0.52, h * 0.14).stroke({ color: sig, width: 3, alpha: 0.35, cap: 'round' });
      } else if (bodyReady && u.heroId && alive(u) && u.mana >= 92 && u.mana < 100) {
        cg.ellipse(0, 3, 30, 9).stroke({ color: 0xfde68a, width: 2.5, alpha: 0.35 + Math.sin(time * 10) * 0.15, cap: 'round' });
      }

      // Shield bubble (smooth circle, ripple on hit).
      const bg = uv.bubble;
      bg.clear();
      if (bodyReady && alive(u) && u.shield > 0 && time < u.shieldUntil) {
        const ripple = time < u.shieldRippleUntil ? (u.shieldRippleUntil - time) / 0.18 : 0;
        const r = h * 0.62 * (1 + ripple * 0.06);
        const cy = (flying ? -88 : 0) - h * 0.5;
        bg.circle(0, cy, r).fill({ color: 0xe2e8f0, alpha: 0.1 + ripple * 0.12 });
        bg.circle(0, cy, r).stroke({ color: 0xe2e8f0, width: 3, alpha: 0.75, cap: 'round' });
        bg.arc(0, cy, r * 0.82, Math.PI * 1.15, Math.PI * 1.55).stroke({ color: 0xffffff, width: 4, alpha: 0.5, cap: 'round' });
      }

      // Stun stars orbiting the head.
      const headY = (flying ? -88 : 0) - h - 2;
      uv.stars.forEach((s, i) => {
        if (!(bodyReady && stunned && alive(u))) {
          s.visible = false;
          return;
        }
        const a = time * 4.2 + seed + (i / 3) * Math.PI * 2;
        s.visible = true;
        s.position.set(Math.cos(a) * 22, headY + Math.sin(a) * 6);
        const sc = 13 / 70;
        s.scale.set(sc, sc);
        s.rotation = a;
      });

      // HP / mana bars — same visibility rule as Canvas2D drawBars:
      // HP once damaged (bosses always), mana with HP or when full,
      // stack pips even without an HP bar. Rounded, thick dark
      // outline (chuẩn nét).
      const showHp = alive(u) && (u.hp < u.maxHp || u.isBoss || u.shield > 0 || u.hpGhost > u.hp);
      const showMana = alive(u) && Boolean(u.heroId) && (showHp || u.mana >= 100);
      const showBars = bodyReady && (showHp || showMana || (alive(u) && u.stacks > 0));
      const bw = Math.round(h * 0.36);
      const lift = barLifts.get(u.uid) ?? 0;
      const topY = (flying ? -88 : 0) - h - 10 - lift;
      const barsKey = showBars
        ? `${Math.round(u.hp)}|${Math.round(u.hpGhost)}|${Math.round(u.shield)}|${Math.round(u.mana)}|${u.stacks}|${u.empowered ? 1 : 0}|${time < u.healFlashUntil ? 1 : 0}|${u.mana >= 100 ? Math.floor(time * 7) : 0}|${Math.round(lift)}`
        : 'hidden';
      if (barsKey !== uv.barsKey) {
        uv.barsKey = barsKey;
        const g = uv.bars;
        g.clear();
        if (showBars) {
          const x0 = -bw / 2;
          if (showHp) {
            g.roundRect(x0 - 1.5, topY - 1.5, bw + 3, 12, 4).fill({ color: 0x09040f });
            const ghostW = Math.max(0, bw * Math.max(0, u.hpGhost / u.maxHp));
            if (ghostW > 0) g.roundRect(x0, topY, ghostW, 9, 3).fill({ color: 0xf8fafc, alpha: 0.85 });
            const hpW = Math.max(0, bw * Math.max(0, u.hp / u.maxHp));
            if (hpW > 0) {
              g.roundRect(x0, topY, hpW, 9, 3).fill({ color: time < u.healFlashUntil ? 0x4ade80 : u.side === 'player' ? 0x34c759 : 0xd92b2b });
            }
            if (u.shield > 0) {
              g.roundRect(x0, topY, Math.min(bw, (bw * u.shield) / u.maxHp), 3.5, 1.5).fill({ color: 0xe2e8f0 });
            }
          }
          if (u.heroId && showMana) {
            g.roundRect(x0 - 1.5, topY + 11, bw + 3, 8, 3).fill({ color: 0x09040f });
            const manaFull = u.mana >= 100;
            const manaColor = manaFull ? (Math.sin(time * 14) > 0 ? 0xfde68a : 0x1ccad8) : 0x1ccad8;
            const manaW = bw * Math.min(1, u.mana / 100);
            if (manaW > 0) g.roundRect(x0, topY + 12.5, manaW, 5, 2).fill({ color: manaColor });
          }
          if (u.heroId) {
            for (let i = 0; i < Math.min(5, u.stacks); i++) {
              g.roundRect(-24 + i * 10, topY - 12, 8, 6, 2).fill({ color: u.empowered ? 0xff7a00 : 0xffd23f }).stroke({ color: 0x09040f, width: 1.5, join: 'round' });
            }
          }
        }
      }

      // Skill pill is drawn by the CharacterView (skillLabel).
    };

    const buildScene = async () => {
      app = await getPixiApp(canvas);
      if (destroyed) return;
      await Promise.all([loadAtlas(), ensureBattleFonts()]);
      if (destroyed) return;
      // Warm the texture packer for the whole cast (atlas-first inside).

      const root = new Container();
      app.stage.addChild(root);
      const roomsLayer = new Container();
      const markers = new Graphics();
      const progressG = new Graphics();
      const progressTexts = new Container();
      const floatLayer = new Container();
      const bannerLayer = new Container();
      const letterbox = new Graphics();
      const warnStrip = new Graphics();
      bannerText = makeBattleText(FONT_SCHOOL, 54, 0xffd23f);
      bannerText.view.position.set(PIXI_STAGE_W / 2, 150);
      bannerLayer.addChild(warnStrip, bannerText.view, letterbox);
      const vfxRenderer = new PixiVfxRenderer();
      vfxRenderer.setStageSize(PIXI_STAGE_W, PIXI_STAGE_H);
      root.addChild(roomsLayer, markers, progressG, progressTexts, floatLayer, bannerLayer, vfxRenderer.flashLayer);

      const roomView = (r: number) => {
        let rv = roomViews.get(r);
        const st0 = stateRef.current;
        const roomId = st0?.rooms[r]?.roomId;
        if (rv && (rv as { roomId?: string }).roomId !== roomId) {
          // Room staffing changed (prepare phase) — rebuild the backdrop.
          // Detach unit views first so they survive the holder teardown.
          for (const uv of unitViews.values()) {
            if (uv.root.parent === rv.units) uv.root.removeFromParent();
          }
          if (vfxRenderer.behind.parent === (rv as { holder?: Container }).holder) vfxRenderer.behind.removeFromParent();
          if (vfxRenderer.front.parent === (rv as { holder?: Container }).holder) vfxRenderer.front.removeFromParent();
          for (const pv of projPool) {
            if (pv.main.parent === (rv as { holder?: Container }).holder) {
              pv.main.removeFromParent();
              pv.trail.forEach((ts) => ts.removeFromParent());
            }
          }
          rv.backdrop.destroy();
          ((rv as { holder?: Container }).holder!).destroy({ children: true });
          roomViews.delete(r);
          rv = undefined;
        }
        if (!rv) {
          const def = isArena ? undefined : roomId ? ROOM_BY_ID[roomId] : undefined;
          const backdrop = buildRoomBackdrop(def, {
            isFinalRoom: !isArena && !!st0 && r === st0.rooms.length - 1,
            roomName: def ? t(lang, def.nameKey) : '',
            isArena,
            countrySign: (() => {
              const cDef = COUNTRY_BY_ID[country];
              return `${cDef?.flag ?? ''} ${lang === 'vi' ? cDef?.nameVi ?? '' : cDef?.name ?? ''}`;
            })(),
          });
          const units = new Container();
          units.sortableChildren = true;
          // Far-layer haze (sương mờ lớp xa): a soft blue-grey wash
          // pinned mid-depth — units behind it (depth < 0.34) read as
          // farther away, front units stay crisp.
          const haze = new Graphics();
          const hazeGrad = new FillGradient(0, FLOOR_TOP - 26, 0, FLOOR_BACK_Y + 84);
          hazeGrad.addColorStop(0, 'rgba(147,167,196,0.20)');
          hazeGrad.addColorStop(0.55, 'rgba(147,167,196,0.10)');
          hazeGrad.addColorStop(1, 'rgba(147,167,196,0)');
          haze.rect(0, FLOOR_TOP - 26, PIXI_STAGE_W, FLOOR_BACK_Y + 84 - (FLOOR_TOP - 26)).fill({ fill: hazeGrad });
          haze.zIndex = 0.34;
          units.addChild(haze);
          const holder = new Container();
          holder.addChild(backdrop.container, units);
          roomsLayer.addChild(holder);
          rv = { backdrop, units };
          (rv as { holder?: Container }).holder = holder;
          (rv as { roomId?: string }).roomId = roomId;
          roomViews.set(r, rv);
        }
        return rv;
      };

      const resize = () => {
        // Size from the PARENT box, not the canvas: Pixi's autoDensity
        // writes an inline style height on the canvas at init (when
        // the flex parent is still at its min-height), which then
        // pins canvas.clientHeight and deadlocks a canvas-based
        // resize. Resizing the renderer to the parent box rewrites
        // that inline style to the true size.
        const parent = canvas.parentElement;
        const w = parent?.clientWidth ?? canvas.clientWidth;
        const h = parent?.clientHeight ?? canvas.clientHeight;
        if (app && w > 0 && h > 0 && (app.screen.width !== w || app.screen.height !== h)) {
          app.renderer.resize(w, h);
        }
      };
      resize();
      ro = new ResizeObserver(resize);
      if (canvas.parentElement) ro.observe(canvas.parentElement);

      let simMsAvg = 0;
      let updateMsAvg = 0;
      const tick = () => {
        if (!app) return;
        // The flex parent can shrink after mount (bottom bar swaps
        // between phases) without a ResizeObserver callback landing
        // in time; re-check the box every frame (two layout reads,
        // no writes unless the size actually changed).
        resize();
        try {
          const tickT0 = performance.now();
          const rawDt = Math.min(0.05, app.ticker.deltaMS / 1000);
          const st = stateRef.current;
          if (st && propsRef.current.phase === 'fighting' && !st.ended) {
            frameDt = rawDt;
            stepBattle(st, rawDt * propsRef.current.speedMult);
          } else if (st) {
            st.time += rawDt;
            st.vfx.update(rawDt);
          }
          simMsAvg = simMsAvg * 0.92 + (performance.now() - tickT0) * 0.08;
          if (!st) return;
          const time = st.time;
          const phaseNow = propsRef.current.phase;
          const inPrepare = phaseNow === 'prepare';
          const effRoom = isArena ? 0 : inPrepare ? Math.max(0, Math.min(st.rooms.length - 1, propsRef.current.previewRoomIdx)) : st.camRoom;
          const slideEase = 1 - Math.pow(1 - st.slideT, 3);
          const slideDir = st.camRoom >= st.slideFrom ? 1 : -1;
          const sliding = !isArena && !inPrepare && st.slideT < 1 && st.slideFrom !== st.camRoom;
          const roomOffset = (r: number) => {
            if (!sliding) return 0;
            return r === st.camRoom ? slideDir * (1 - slideEase) * PIXI_STAGE_W : -slideDir * slideEase * PIXI_STAGE_W;
          };
          const drawnRooms = sliding ? [st.slideFrom, st.camRoom] : [effRoom];

          // Stage transform (fit + shake), same as Canvas2D. The
          // stage is bottom-anchored: the floor sits flush on the
          // frame's bottom edge on any canvas aspect, so no dark
          // letterbox strip ever opens under the floor.
          const shake = st.vfx.shakeOffset();
          const sw = app.screen.width;
          const sh = app.screen.height;
          const scale = Math.max(0.4, Math.min(sw / PIXI_STAGE_W, sh / PIXI_STAGE_H, 1.6)) * shake.zoom;
          root.scale.set(scale, scale);
          // Whole screen px (shake included): fractional stage offset
          // smears every sprite off the pixel grid.
          root.position.set(
            Math.round((sw - PIXI_STAGE_W * scale) / 2 + shake.x * scale),
            Math.round(sh - PIXI_STAGE_H * scale + shake.y * scale)
          );

          // HP-bar layout: visible bars stagger upward so neighbours
          // never sit on top of each other (same rule as Canvas2D).
          barLifts.clear();
          for (const r of drawnRooms) {
            const us = st.units
              .filter((u) => u.roomIdx === r && alive(u) && (u.hp < u.maxHp || u.isBoss || u.shield > 0 || (u.heroId && u.mana >= 100) || u.stacks > 0))
              .sort((a, b) => a.depth - b.depth || a.x - b.x);
            const placed: { x: number; y: number }[] = [];
            for (const u of us) {
              const flying = u.enemyType ? isFlying(u.enemyType) : false;
              const headY = (flying ? groundY(u) - 88 : groundY(u)) - u.charH - 8;
              let y = Math.max(46, headY);
              for (const p of placed) {
                if (Math.abs(p.x - u.x) < 112 && Math.abs(p.y - y) < 20) y = Math.max(46, Math.min(y, p.y - 20));
              }
              barLifts.set(u.uid, headY - y);
              placed.push({ x: u.x, y });
            }
          }

          // Rooms + units (painter's algorithm via zIndex = depth).
          const seenUnits = new Set<string>();
          for (const r of drawnRooms) {
            const rv = roomView(r);
            const holder = (rv as { holder?: Container }).holder!;
            holder.visible = true;
            holder.position.x = Math.round(roomOffset(r));
            rv.backdrop.setParallax(roomOffset(r));
            rv.backdrop.tick(time);
            rv.backdrop.setShredderVisible(!isArena && r === st.camRoom && !inPrepare, st.shredderCharges);
            const roomUnits = st.units.filter((u) => u.roomIdx === r);
            for (const u of roomUnits) {
              seenUnits.add(u.uid);
              syncUnit(st, u, rv.units);
            }
          }
          for (const [r, rv] of roomViews) {
            if (!drawnRooms.includes(r)) {
              ((rv as { holder?: Container }).holder!).visible = false;
            }
          }
          const allUids = new Set(st.units.map((u) => u.uid));
          for (const [uid, uv] of unitViews) {
            if (!allUids.has(uid)) {
              // Unit left the simulation (new battle / cleanup) — free it.
              uv.view.destroy();
              uv.root.destroy({ children: true });
              unitViews.delete(uid);
            } else {
              uv.root.visible = seenUnits.has(uid);
            }
          }

          // VFX (effRoom space, like the Canvas2D renderer).
          const effHolder = roomView(effRoom);
          const effUnitsParent = (effHolder as { holder?: Container }).holder!;
          if (vfxRenderer.behind.parent !== effUnitsParent) {
            effUnitsParent.addChildAt(vfxRenderer.behind, 1);
          }
          if (vfxRenderer.front.parent !== effUnitsParent) {
            effUnitsParent.addChild(vfxRenderer.front);
          }
          vfxRenderer.sync(st.vfx);

          // Projectiles (effRoom only) with fading trails.
          const projs = st.projectiles.filter((p) => isArena || p.roomIdx === effRoom);
          projs.forEach((p, i) => {
            let pv = projPool[i];
            if (!pv) {
              const main = new Sprite(glyphTexture('glow'));
              main.anchor.set(0.5);
              const trail: Sprite[] = [];
              for (let k = 0; k < 5; k++) {
                const ts = new Sprite(glyphTexture('glow'));
                ts.anchor.set(0.5);
                trail.push(ts);
              }
              effUnitsParent.addChild(...trail, main);
              pv = { main, trail };
              projPool[i] = pv;
            }
            if (pv.main.parent !== effUnitsParent) effUnitsParent.addChild(...pv.trail, pv.main);
            const hero = p.heroId ? HERO_BY_ID[p.heroId] : null;
            const color = p.side === 'enemy' ? '#FB7185' : hero ? signatureColor(p.heroId, hero.rarity, hero.appearance?.shirt) : '#7DD3FC';
            let texKind: 'star' | 'coin' | 'paper' | 'drop' | 'glow' = 'glow';
            let tint = hexToNumber(color);
            if (p.heroId === 'tea_lady') { texKind = 'star'; tint = 0xf9a8d4; }
            else if (p.heroId === 'ledger_witch') { texKind = 'coin'; tint = 0xffd23f; }
            else if (p.heroId === 'silent_blade') { texKind = 'paper'; tint = 0x38bdf8; }
            else if (hero?.rarity === 'rare') { texKind = 'drop'; tint = 0x38bdf8; }
            pv.main.visible = true;
            pv.main.texture = glyphTexture(texKind);
            pv.main.tint = tint;
            pv.main.position.set(p.x, p.y);
            const ms = 17 / 70;
            pv.main.scale.set(ms * 1.6, ms * 1.6);
            pv.main.rotation = time * 6;
            pv.trail.forEach((ts, k) => {
              const tp = p.trail[k];
              if (!tp) {
                ts.visible = false;
                return;
              }
              ts.visible = true;
              ts.tint = tint;
              ts.position.set(tp.x, tp.y);
              const ts2 = (4.5 * (k / Math.max(1, p.trail.length)) + 1) / 35;
              ts.scale.set(ts2, ts2);
              ts.alpha = (k / Math.max(1, p.trail.length)) * 0.35;
            });
          });
          for (let i = projs.length; i < projPool.length; i++) {
            projPool[i].main.visible = false;
            projPool[i].trail.forEach((ts) => (ts.visible = false));
          }

          // Room progress bar.
          if (!isArena && st.rooms.length > 0) {
            const segW = (PIXI_STAGE_W - 16) / st.rooms.length;
            const pKey = `${effRoom}|${st.deepestRoom}|${st.units.filter((u) => u.side === 'player').map((u) => (alive(u) ? 1 : 0)).join('')}|${st.units.some((u) => u.side === 'enemy' && alive(u)) ? st.units.filter((u) => u.side === 'enemy' && alive(u)).map((u) => u.roomIdx).join(',') : ''}|${Math.floor(time * 3)}`;
            if (pKey !== progressKey) {
              progressKey = pKey;
              progressG.clear();
              st.rooms.forEach((room, i) => {
                const x = 8 + i * segW;
                const staffHere = st.units.filter((u) => u.side === 'player' && u.roomIdx === i);
                const aliveHere = staffHere.filter((u) => alive(u)).length;
                const breached = i < st.deepestRoom || (i === st.deepestRoom && staffHere.length > 0 && aliveHere === 0 && st.units.some((u) => u.side === 'enemy' && alive(u) && u.roomIdx > i));
                const isCam = i === effRoom;
                progressG.roundRect(x + 1, 6, segW - 2, 30, 5)
                  .fill({ color: breached ? 0x7f1d1d : isCam ? 0x92400e : aliveHere > 0 ? 0x14532d : 0x1f2937 })
                  .stroke({ color: isCam ? (Math.sin(time * 6) > 0 ? 0xffd23f : 0xb45309) : 0x09040f, width: isCam ? 3 : 2, join: 'round' });
                staffHere.forEach((u, di) => {
                  progressG.circle(x + segW / 2 + (di - (staffHere.length - 1) / 2) * 13, 30, 4).fill({ color: alive(u) ? 0x4ade80 : 0x450a0a }).stroke({ color: 0x09040f, width: 1.5 });
                });
                let label = roomNamePool[i];
                if (!label) {
                  // Secondary text −12% (Chu 4/12): progress labels shrink;
                  // damage numbers + skill names keep full size.
                  label = makeBattleText(FONT_RETRON, 13, 0xfff4d6);
                  roomNamePool[i] = label;
                  progressTexts.addChild(label.view);
                }
                const def = ROOM_BY_ID[room.roomId];
                label.setText(def ? t(lang, def.nameKey) : '');
                label.view.position.set(x + segW / 2, 17);
                label.view.visible = true;
                if (st.units.some((u) => u.side === 'enemy' && alive(u) && u.roomIdx === i)) {
                  progressG.moveTo(x + segW / 2 - 6, 40).lineTo(x + segW / 2 + 6, 40).lineTo(x + segW / 2, 50).closePath().fill({ color: 0xf87171 }).stroke({ color: 0x09040f, width: 1.5, join: 'round' });
                }
              });
              for (let i = st.rooms.length; i < roomNamePool.length; i++) roomNamePool[i].view.visible = false;
            }
          } else {
            progressG.clear();
            roomNamePool.forEach((l) => (l.view.visible = false));
          }

          // Prepare markers.
          markers.clear();
          slotNumPool.forEach((s) => (s.view.visible = false));
          if (inPrepare && !isArena) {
            markers.position.x = roomOffset(effRoom);
            const roomUnits = st.units.filter((u) => u.side === 'player' && u.roomIdx === effRoom);
            const preview = assignFormation(roomUnits.map((u) => ({ role: u.role })), 500, 236, -1);
            for (let sIdx = 0; sIdx < ROOM_STAFF_CAP; sIdx++) {
              const slotPos = preview[sIdx] ?? { x: 500 + sIdx * 118, depth: 0.5 };
              const y = floorY(slotPos.depth, FLOOR_BACK_Y, FLOOR_SPAN);
              markers.ellipse(slotPos.x, y + 4, 28, 9).stroke({ color: sIdx < roomUnits.length ? 0x34c759 : 0xffd23f, width: 3, cap: 'round' });
            }
          } else if (inPrepare && isArena) {
            markers.position.x = 0;
            const placedSlots = new Set(propsRef.current.placements.map((p) => p.slot));
            for (let sIdx = 0; sIdx < 8; sIdx++) {
              const y = floorY(0.5, FLOOR_BACK_Y, FLOOR_SPAN);
              markers.ellipse(playerSlotX(sIdx), y + 4, 28, 9).stroke({ color: placedSlots.has(sIdx) ? 0x34c759 : 0xffd23f, width: 3, cap: 'round' });
              let num = slotNumPool[sIdx];
              if (!num) {
                num = makeBattleText(FONT_RETRON, 15, 0xffd23f); // secondary −12%
                slotNumPool[sIdx] = num;
                root.addChild(num.view);
              }
              num.setText(String(sIdx + 1));
              num.view.position.set(playerSlotX(sIdx), y + 24);
              num.view.visible = true;
            }
          }

          // Damage / heal floats (GPU BitmapText, ease-out-back pop).
          const floats = st.floats.filter((f) => isArena || f.roomIdx === effRoom);
          floatLayer.position.x = roomOffset(effRoom);
          floats.forEach((f, i) => {
            let ft = floatPool[i];
            if (!ft) {
              ft = makeBattleText(FONT_RETRON, 30, 0xffffff);
              floatPool[i] = ft;
              floatLayer.addChild(ft.view);
            }
            const pop = easeOutBack(Math.min(1, f.age / 0.16));
            const base = f.crit ? 54 : f.big ? 44 : f.heal ? 34 : 30;
            ft.setText(f.text);
            ft.setTint(hexToNumber(f.color));
            ft.setFontSize(Math.round(base * (0.6 + 0.4 * pop)));
            ft.view.position.set(f.x, f.y);
            ft.view.alpha = Math.max(0, 1 - f.age / 0.95);
            ft.view.visible = true;
          });
          for (let i = floats.length; i < floatPool.length; i++) floatPool[i].view.visible = false;

          // Banner + huge-wave warning + boss letterbox.
          const bannerActive = Boolean(st.banner) && time < st.bannerUntil;
          const isBossBanner = bannerActive && /BOSS|TRÙM/i.test(st.banner);
          const isHugeBanner = bannerActive && /HUGE|FINAL|KHỔNG LỒ|CUỐI/i.test(st.banner);
          letterboxT += ((isBossBanner ? 1 : 0) - letterboxT) * Math.min(1, rawDt * 6);
          letterbox.clear();
          if (letterboxT > 0.01) {
            const bh = 54 * letterboxT;
            letterbox.rect(0, 0, PIXI_STAGE_W, bh).fill({ color: 0x000000 });
            letterbox.rect(0, PIXI_STAGE_H - bh, PIXI_STAGE_W, bh).fill({ color: 0x000000 });
          }
          warnStrip.clear();
          if (bannerText) {
            if (bannerActive) {
              bannerText.setText(st.banner);
              bannerText.setTint(isHugeBanner || isBossBanner ? 0xfb7185 : 0xffd23f);
              const pulse = isHugeBanner ? 1 + Math.sin(time * 10) * 0.05 : 1;
              bannerText.view.scale.set(pulse, pulse);
              bannerText.view.visible = true;
              if (isHugeBanner) {
                warnStrip.roundRect(PIXI_STAGE_W / 2 - 330, 112, 660, 72, 10).fill({ color: 0x7f1d1d, alpha: 0.55 }).stroke({ color: 0xfb7185, width: 3.5, join: 'round' });
              }
            } else {
              bannerText.view.visible = false;
            }
          }

          updateMsAvg = updateMsAvg * 0.92 + (performance.now() - tickT0) * 0.08;
          // Perf introspection for phone-test/pixi-battle-perf.mjs.
          (window as unknown as { __pixiBattle?: unknown }).__pixiBattle = {
            app,
            stats: () => ({
              fps: Math.round(app!.ticker.FPS),
              simMs: Math.round(simMsAvg * 10) / 10,
              updateMs: Math.round(updateMsAvg * 10) / 10,
              pages: atlasFrameCount(),
              pendingTex: isAtlasLoaded() ? 0 : 1,
              units: st.units.length,
              shadowsHeld,
              particles: st.vfx.particles.length,
              room: effRoom,
              time: Math.round(st.time * 10) / 10,
            }),
          };
        } catch (err) {
          console.error('PixiBattle frame error', err);
        }
      };
      app.ticker.add(tick);
      (window as unknown as { __pixiReady?: boolean }).__pixiReady = true;
    };

    void buildScene();

    return () => {
      destroyed = true;
      ro?.disconnect();
      for (const uv of unitViews.values()) {
        uv.view.destroy();
        uv.root.destroy({ children: true });
      }
      for (const rv of roomViews.values()) rv.backdrop.destroy();
      if (app) {
        app.ticker.stop();
        releasePixiApp(canvas);
        app = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (propsRef.current.phase !== 'prepare') return;
    if (!isArena) return; // campaign prep is driven by the room cards UI
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const W = rect.width;
    const H = rect.height;
    const scale = Math.max(0.4, Math.min(W / PIXI_STAGE_W, H / PIXI_STAGE_H, 1.6));
    const ox = (W - PIXI_STAGE_W * scale) / 2;
    const oy = H - PIXI_STAGE_H * scale; // bottom-anchored stage
    const x = (e.clientX - rect.left - ox) / scale;
    const y = (e.clientY - rect.top - oy) / scale;
    let best = -1;
    let bestDist = 90;
    for (let s = 0; s < 8; s++) {
      const sy = floorY(0.5, FLOOR_BACK_Y, FLOOR_SPAN);
      const d = Math.hypot(playerSlotX(s) - x, (sy - y) * 1.6);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    if (best >= 0) onSlotClickPrepare(best);
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      className="absolute inset-0 w-full h-full block touch-none"
      aria-label={t(lang, 'battleStageLabel')}
    />
  );
};

