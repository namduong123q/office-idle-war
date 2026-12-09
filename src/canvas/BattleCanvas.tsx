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
} from '../types/game';
import {
  ROOM_STAFF_CAP,
  formatMoney,
  getEnemyGold,
  getEnemyStats,
  getHeroCombatStats,
} from '../utils/balance';
import { HEROES, HERO_BY_ID } from '../data/heroes';
import { ENEMY_BY_ID } from '../data/enemies';
import { COUNTRY_BY_ID, PET_BY_ID } from '../data/countries';
import { ROOM_BY_ID } from '../data/rooms';
import { t, t as tr } from '../utils/i18n'; // tr: alias for scopes where a local `t` (time) shadows the translator
import {
  aggregatePassives,
  getHeroSkill,
} from '../utils/passives';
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
} from '../utils/combat';
import {
  drawSprite,
  enemySpritePath,
  getSpriteImage,
  getStandingSpriteImageForSlug,
  heroSpritePath,
  petSpritePath,
  preloadSprites,
  resolveAvailablePose,
  ENEMY_SPRITE_FOLDER,
  HERO_SPRITE_FOLDER,
  PET_SPRITE_FOLDER,
  selectPose,
  spritePath,
} from './artManifest';
import { getCanvasSpritePlacement } from './spriteMetrics';
import { drawPuppet, preloadPuppets } from './puppet';
import { battleRigState, drawDirectionalCharacter, preloadRigs, RIG_ENABLED_FOLDERS } from './rig';
import { drawEnemySpriteAt, drawHeroStandingAt, drawPetSpriteAt } from './pixelSprites';
import { VfxSystem, drawStunRing, drawShieldBubble, signatureColor, easeOutBack } from './vfx';
import { CONTACT_GAP, ENEMY_LANES, SEP_MIN_DDEPTH, SEP_MIN_DX, approachDepth, assignFormation, clampDepth, enemyCombatSlots, floorY } from './staging';
import { sfx } from '../utils/sound';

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
const BACK_LANE_Y = 262; // floor-prop base line (back lane)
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

interface BattleCanvasProps {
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

export const BattleCanvas: React.FC<BattleCanvasProps> = ({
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
  const barLiftRef = useRef<Map<string, number>>(new Map());
  /** Prerendered 7-layer room backdrops, keyed by room|lang|country. */
  const backdropCacheHolder = useRef<Map<string, HTMLCanvasElement>>(new Map());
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
    preloadSprites(); // warm the pose cache so casts never flash placeholders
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
      preloadPuppets([...slugs]);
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
    preloadRigs(RIG_ENABLED_FOLDERS);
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
  const drawBars = (ctx: CanvasRenderingContext2D, u: BattleUnit, cx: number, topY: number) => {
    const bw = Math.round(u.charH * 0.36);
    const time = stateRef.current?.time ?? 0;
    // Bars appear only when they carry information: HP once damaged
    // (bosses always), mana with the HP bar or when full. Undamaged
    // units stay clean so a crowd never becomes a wall of bars.
    const showHp = u.hp < u.maxHp || u.isBoss || u.shield > 0;
    const showMana = Boolean(u.heroId) && (showHp || u.mana >= 100);
    if (!showHp && !showMana && u.stacks <= 0) return;
    if (!showHp) {
      // No HP bar: show only the mana-full flash and/or stack pips.
      if (showMana) {
        ctx.fillStyle = '#09040F';
        ctx.fillRect(cx - bw / 2 - 1, topY + 9, bw + 2, 8);
        ctx.fillStyle = Math.sin(time * 14) > 0 ? '#FDE68A' : '#1CCAD8';
        ctx.fillRect(cx - bw / 2, topY + 10, bw, 5);
      }
      for (let i = 0; i < Math.min(5, u.stacks); i++) {
        ctx.fillStyle = u.empowered ? '#FF7A00' : '#FFD23F';
        ctx.fillRect(cx - 24 + i * 10, topY - 11, 8, 6);
      }
      return;
    }
    ctx.fillStyle = '#09040F';
    ctx.fillRect(cx - bw / 2 - 1, topY - 1, bw + 2, 11);
    // Ghost segment: recently lost HP drains slowly in white.
    const ghostW = Math.max(0, bw * Math.max(0, u.hpGhost / u.maxHp));
    if (ghostW > 0) { ctx.fillStyle = 'rgba(248,250,252,0.85)'; ctx.fillRect(cx - bw / 2, topY, ghostW, 8); }
    const hpW = Math.max(0, bw * Math.max(0, u.hp / u.maxHp));
    ctx.fillStyle = u.side === 'player' ? '#34C759' : '#D92B2B';
    ctx.fillRect(cx - bw / 2, topY, hpW, 8);
    // Freshly healed segment flashes green, then settles to the bar color.
    if (time < u.healFlashUntil) {
      ctx.fillStyle = 'rgba(74,222,128,0.9)';
      ctx.fillRect(cx - bw / 2, topY, hpW, 8);
    }
    if (u.shield > 0) {
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(cx - bw / 2, topY, Math.min(bw, (bw * u.shield) / u.maxHp), 3);
    }
    if (u.heroId) {
      ctx.fillStyle = '#09040F';
      ctx.fillRect(cx - bw / 2 - 1, topY + 10, bw + 2, 8);
      const manaFull = u.mana >= 100;
      ctx.fillStyle = manaFull ? (Math.sin(time * 14) > 0 ? '#FDE68A' : '#1CCAD8') : '#1CCAD8';
      ctx.fillRect(cx - bw / 2, topY + 11, bw * Math.min(1, u.mana / 100), 5);
      for (let i = 0; i < Math.min(5, u.stacks); i++) {
        ctx.fillStyle = u.empowered ? '#FF7A00' : '#FFD23F';
        ctx.fillRect(cx - 24 + i * 10, topY - 11, 8, 6);
      }
    }
  };

  // Sprite draw with squash/stretch, recoil offset and white hit-flash.
  const whiteCache = new Map<string, HTMLCanvasElement>();
  const whiteVersion = (path: string): HTMLCanvasElement | null => {
    const hit = whiteCache.get(path);
    if (hit) return hit;
    const img = getSpriteImage(path);
    if (!img) return null;
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d');
    if (!g) return null;
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, c.width, c.height);
    whiteCache.set(path, c);
    return c;
  };

  const drawSpriteFx = (
    ctx: CanvasRenderingContext2D,
    path: string | null,
    x: number,
    baselineY: number,
    targetH: number,
    flip: boolean,
    alpha: number,
    squash: number, // -1..1 (negative = squash down, positive = stretch up)
    flash: boolean,
    rot = 0
  ): boolean => {
    if (!path) return false;
    const img = getSpriteImage(path);
    if (!img) return false;
    const { anchorX, anchorY, drawW, drawH } = getCanvasSpritePlacement(
      img,
      targetH,
      path,
      getStandingSpriteImageForSlug
    );
    const dx = -anchorX * drawW;
    const dy = -anchorY * drawH;
    const sy = 1 + squash * 0.16;
    const sx = 1 / sy; // volume preservation
    ctx.save();
    if (alpha < 1) ctx.globalAlpha = alpha;
    ctx.translate(x, baselineY);
    if (rot) ctx.rotate(rot);
    ctx.scale((flip ? -1 : 1) * sx, sy);
    ctx.drawImage(img, dx, dy, drawW, drawH);
    if (flash) {
      const wc = whiteVersion(path);
      if (wc) { ctx.globalAlpha = Math.min(1, alpha) * 0.45; ctx.drawImage(wc, dx, dy, drawW, drawH); }
    }
    ctx.restore();
    return true;
  };

  const drawUnit = (ctx: CanvasRenderingContext2D, st: NonNullable<typeof stateRef.current>, u: BattleUnit) => {
    const time = st.time;
    const baseY = groundY(u);
    const flying = u.enemyType ? isFlying(u.enemyType) : false;
    const drawY = flying ? baseY - 88 : baseY;
    const knocked = u.knockedOut || u.hp <= 0;
    const casting = time < u.castUntil;
    const attacking = time < u.attackAnimUntil;
    const stunned = time < u.stunUntil || time < u.boundUntil;
    const moving = alive(u) && !attacking && !casting && !stunned;
    // Idle breathing + walk bob; squash on hit/cast; recoil offset.
    const seed = (u.uid.charCodeAt(1) ?? 0) * 1.37;
    const movedRecently = Math.abs(u.x - u.prevX) > 0.02 || (alive(u) && !attacking && !casting && !stunned && Math.abs(u.x - u.homeX) > 2);
    const bob = knocked ? 0 : movedRecently ? Math.abs(Math.sin(time * 9 + seed)) * -3.2 : Math.sin(time * 2.1 + seed) * 1.6;
    const squash = time < u.squashUntil ? -Math.sin(((u.squashUntil - time) / 0.3) * Math.PI) : casting ? Math.sin(Math.min(1, (0.45 - (u.castUntil - time)) / 0.45) * Math.PI) * 0.7 : 0;
    const flash = time < u.hitFlashUntil;
    const drawX = u.x + u.recoilX;
    const drawBaseY = drawY + bob;
    const deathRot = knocked && u.enemyType ? -0.22 : 0;
    const h = u.charH;
    const castScale = casting ? 1.07 : 1;

    // Floor shadow: anchors the unit to its floor point (drawn on the
    // floor, under the feet; flying units cast a smaller, fainter shadow).
    ctx.save();
    ctx.fillStyle = flying ? 'rgba(5,2,10,0.34)' : 'rgba(5,2,10,0.52)';
    ctx.beginPath();
    ctx.ellipse(drawX, baseY + 4, h * (flying ? 0.22 : 0.3), h * 0.075, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Caster highlight: glowing ring on the floor + bright outline, so the
    // viewer instantly sees WHO is casting.
    if (casting && alive(u)) {
      const sig = u.heroId ? heroSig(u) : '#FB7185';
      ctx.save();
      ctx.globalAlpha = 0.75 + Math.sin(time * 18) * 0.2;
      ctx.strokeStyle = sig;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(drawX, baseY + 4, h * 0.42, h * 0.11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.ellipse(drawX, baseY + 4, h * 0.52, h * 0.14, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Cutout puppet state (fallback layer under the skeletal rig; the
    // puppet supplies its own breathing/walk bob, so it draws at drawY
    // while the rig/sprite paths keep drawBaseY).
    const puppetDeath = knocked
      ? u.dyingUntil > 0
        ? Math.min(1, Math.max(0, 1 - (u.dyingUntil - time) / 0.55))
        : Math.min(1, (time - (u.downAt || time)) / 0.5)
      : 0;
    const puppetState = {
      time,
      seed,
      moving,
      walkPhase: u.walkPhase ?? 0,
      walkBlend: u.walkBlend ?? 0,
      attacking,
      attackPhase: attacking ? 1 - (u.attackAnimUntil - time) / 0.25 : 0,
      casting,
      castPhase: casting ? Math.min(1, 1 - (u.castUntil - time) / 0.45) : 0,
      hit: time < u.hitFlashUntil ? Math.min(1, (u.hitFlashUntil - time) / 0.15) : 0,
      stunned,
      death: puppetDeath,
      flash,
      squash,
    };

    let drewSprite = false;
    // Skeletal rig first (QA-enabled characters): real stepping/attack
    // motion; static pose sprites remain the fallback everywhere else.
    const rigFolder = u.heroId
      ? HERO_SPRITE_FOLDER[u.heroId]
      : u.enemyType && u.enemyType !== 'audit_robot'
        ? ENEMY_SPRITE_FOLDER[u.enemyType]
        : undefined;
    if (rigFolder && !flying) {
      const rigH = u.charH * castScale;
      const dyingFade = u.hp <= 0 && u.dyingUntil > 0 ? Math.max(0.25, (u.dyingUntil - time) / 0.55) : 1;
      const { heading, state: rigState } = battleRigState({
        faceDir: u.faceDir,
        role: u.role,
        enemyType: u.enemyType,
        side: u.side,
        x: u.x,
        time,
        knockedOut: knocked,
        dyingUntil: u.dyingUntil,
        stunned,
        casting,
        castUntil: u.castUntil,
        attacking,
        attackAnimUntil: u.attackAnimUntil,
        hitFlashUntil: u.hitFlashUntil,
        moving: movedRecently && alive(u),
        speedPx: 46,
        seed,
        squash,
        alpha: (u.heroId ? (knocked ? 0.85 : 1) : (u.mech?.stealthed ? 0.4 : 1) * dyingFade),
        castWindow: u.enemyType ? 1 : 0.45,
        hpRatio: Math.max(0, u.hp / u.maxHp),
      });
      drewSprite = drawDirectionalCharacter(ctx, rigFolder, heading, drawX, drawBaseY, rigH, rigState);
      if (drewSprite && u.isElite) {
        ctx.strokeStyle = '#FFD23F';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(u.x, drawY + 2, 30, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (u.heroId && !drewSprite) {
      const slug = HERO_SPRITE_FOLDER[u.heroId];
      if (slug) {
        drewSprite = drawPuppet(ctx, slug, u.faceDir > 0 ? 'right' : 'left', drawX, drawY, h * castScale, {
          ...puppetState,
          alpha: knocked ? 0.85 : 1,
        });
      }
    }
    if (u.heroId && !drewSprite) {
      const pose = selectPose({
        dying: knocked && u.dyingUntil > 0,
        knockedOut: knocked,
        stunned,
        casting,
        castPhase: casting ? 1 - (u.castUntil - time) / 0.45 : 0,
        attacking,
        attackPhase: attacking ? 1 - (u.attackAnimUntil - time) / 0.25 : 0,
        arena: u.faceDir > 0,
      });
      const folder = HERO_SPRITE_FOLDER[u.heroId];
      const resolvedPose = resolveAvailablePose(folder, pose);
      const path = folder && resolvedPose ? spritePath(folder, resolvedPose) : null;
      if (path && resolvedPose) {
        // Facing law: always face the opponent. Idle art has a dedicated
        // turned variant per direction; action poses are drawn facing
        // left, so mirror them when facing right.
        const isIdlePose =
          resolvedPose === 'arena-turned-180' ||
          resolvedPose === 'office-facing-left' ||
          resolvedPose === 'full-body';
        const flip = isIdlePose ? false : u.faceDir > 0;
        drewSprite = drawSpriteFx(ctx, path, drawX, drawBaseY, h * castScale, flip, knocked ? 0.85 : 1, squash, flash);
        if (!drewSprite && !isIdlePose) {
          // Action pose still loading: show the idle pose, not a placeholder.
          const idlePath = heroSpritePath(u.heroId, u.faceDir > 0 ? 'arena-turned-180' : 'office-facing-left');
          drewSprite = drawSpriteFx(ctx, idlePath, drawX, drawBaseY, h * castScale, false, knocked ? 0.85 : 1, squash, flash);
        }
      }
      if (!drewSprite) {
        const hero = HERO_BY_ID[u.heroId];
        drawHeroStandingAt(ctx, u.x, drawY, (h / 124) * 2.7, hero.appearance, time, {
          hpRatio: Math.max(0, u.hp / u.maxHp),
          manaRatio: u.mana / 100,
          stacks: u.stacks,
          isAttacking: attacking,
          hitFlash: time < u.hitFlashUntil,
          knockedOut: knocked,
          isMoving: moving,
          heroId: u.heroId,
          role: u.role,
          country: hero.country,
          dir: u.faceDir,
        });
        drewSprite = true; // bars drawn by fallback
      }
    } else if (u.enemyType && !drewSprite) {
      const def = ENEMY_BY_ID[u.enemyType];
      const slug = ENEMY_SPRITE_FOLDER[u.enemyType];
      // Audit Robot puppet parts assemble into a flat box at battle scale;
      // keep its pose sprites until the rig parts are fixed.
      if (slug && slug !== 'audit-robot') {
        const dyingFade = u.hp <= 0 && u.dyingUntil > 0 ? Math.max(0.25, (u.dyingUntil - time) / 0.55) : 1;
        drewSprite = drawPuppet(ctx, slug, u.faceDir > 0 ? 'right' : 'left', drawX, drawY, h * castScale, {
          ...puppetState,
          alpha: (u.mech?.stealthed ? 0.4 : 1) * dyingFade,
        });
      }
      if (!drewSprite) {
      const pose = selectPose({
        dying: u.hp <= 0,
        knockedOut: false,
        stunned,
        casting,
        castPhase: casting ? 1 - (u.castUntil - time) / 0.45 : 0,
        attacking,
        attackPhase: attacking ? 1 - (u.attackAnimUntil - time) / 0.25 : 0,
        arena: false,
      });
      const path = enemySpritePath(u.enemyType, pose);
      if (path) {
        const dyingFade = u.hp <= 0 && u.dyingUntil > 0 ? Math.max(0.25, (u.dyingUntil - time) / 0.55) : 1;
        // Enemy art is drawn facing left; mirror when facing right.
        drewSprite = drawSpriteFx(ctx, path, drawX, drawBaseY, h * castScale, u.faceDir > 0, (u.mech?.stealthed ? 0.4 : 1) * dyingFade, squash, flash, deathRot);
        if (!drewSprite && pose !== 'office-facing-left') {
          drewSprite = drawSpriteFx(ctx, enemySpritePath(u.enemyType, 'office-facing-left'), drawX, drawBaseY, h * castScale, u.faceDir > 0, (u.mech?.stealthed ? 0.4 : 1) * dyingFade, squash, flash, deathRot);
        }
      }
      }
      if (!drewSprite) {
        drawEnemySpriteAt(ctx, u.x, drawY, (h / 120) * 2.5, u.enemyType, def.suitColor, def.accentColor, time, {
          hpRatio: Math.max(0, u.hp / u.maxHp),
          isBoss: u.isBoss,
          hitFlash: time < u.hitFlashUntil,
          flip: u.faceDir > 0,
        });
        drewSprite = true;
      }
      if (u.isElite) {
        ctx.strokeStyle = '#FFD23F';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(u.x, drawY + 2, 30, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (u.petId) {
      const folder = PET_SPRITE_FOLDER[u.petId];
      if (folder) {
        drewSprite = drawPuppet(ctx, folder, u.faceDir > 0 ? 'right' : 'left', drawX, drawY, h, puppetState);
        if (!drewSprite) {
          drewSprite = drawSprite(ctx, petSpritePath(u.petId, 'full-body'), u.x, drawY, h, u.faceDir < 0, 1);
        }
      }
      if (!drewSprite) {
        drawPetSpriteAt(ctx, u.x, drawY, 2.2, u.petId, time);
        drewSprite = true;
      }
    }
    drawBars(ctx, u, drawX, Math.max(46, drawY - h - 8 - (barLiftRef.current.get(u.uid) ?? 0)));

    // Skill name pill above the caster's head (who casts what, at a glance).
    if (casting && alive(u) && u.heroId) {
      const hero = HERO_BY_ID[u.heroId];
      const label = (lang === 'vi' ? hero.skillNameVi : hero.skillName).toUpperCase();
      ctx.save();
      ctx.font = 'bold 15px sans-serif';
      const tw = ctx.measureText(label).width + 18;
      const px = drawX - tw / 2;
      const py = drawY - h - 38;
      ctx.fillStyle = 'rgba(9,4,15,0.88)';
      ctx.strokeStyle = heroSig(u);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(px, py, tw, 22, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD23F';
      ctx.textAlign = 'center';
      ctx.fillText(label, drawX, py + 16);
      ctx.restore();
    }
    // Overlays: shield bubble, stun stars, mana-ready glow.
    if (alive(u) && u.shield > 0 && time < u.shieldUntil) {
      const ripple = time < u.shieldRippleUntil ? (u.shieldRippleUntil - time) / 0.18 : 0;
      drawShieldBubble(ctx, drawX, drawY - h * 0.5, h * 0.44, ripple, time);
    }
    if (stunned && alive(u)) {
      drawStunRing(ctx, drawX, drawY - h - 2, time, seed);
    }
    if (u.heroId && alive(u) && u.mana >= 92 && u.mana < 100) {
      ctx.save();
      ctx.globalAlpha = 0.35 + Math.sin(time * 10) * 0.15;
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(drawX, drawY + 3, 30, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  };

  const drawScene = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const st = stateRef.current;
    if (!st) return;
    const shake = st.vfx.shakeOffset();
    const scale = Math.max(0.4, Math.min(w / STAGE_W, h / STAGE_H, 1.6)) * shake.zoom;
    const ox = (w - STAGE_W * scale) / 2 + shake.x * scale;
    // Bottom-anchored stage: floor flush on the frame's bottom edge.
    const oy = h - STAGE_H * scale + shake.y * scale;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // ---- room-by-room rendering (Campaign) ----
    const phaseNow = propsRef.current.phase;
    const inPrepare = phaseNow === 'prepare';
    const effRoom = isArena ? 0 : inPrepare ? Math.max(0, Math.min(st.rooms.length - 1, propsRef.current.previewRoomIdx)) : st.camRoom;
    const slideEase = 1 - Math.pow(1 - st.slideT, 3);
    const slideDir = st.camRoom >= st.slideFrom ? 1 : -1;
    const sliding = !isArena && !inPrepare && st.slideT < 1 && st.slideFrom !== st.camRoom;
    const roomOffset = (r: number) => {
      if (!sliding) return 0;
      return r === st.camRoom ? slideDir * (1 - slideEase) * STAGE_W : -slideDir * slideEase * STAGE_W;
    };
    const drawnRooms = sliding ? [st.slideFrom, st.camRoom] : [effRoom];

    // ---- 7-layer room backdrop (prerendered per room, animated bits live) ----
    // Layers: 1 wall+wainscot, 2 windows/skyline, 3 clock/poster/plaque,
    // 4 doors+lamps, 5 per-room identity props (7-8 per room), 6 floor
    // (planks, rug, paper scraps, edge props), 7 warm light + vignette.
    const paintBackdrop = (g: CanvasRenderingContext2D, def: (typeof ROOM_BY_ID)[RoomId] | undefined, isFinalRoom: boolean) => {
      const accent = def?.accentColor ?? '#E8B03E';
      // 1) Wall + wainscot
      const wallGrad = g.createLinearGradient(0, 0, 0, FLOOR_TOP);
      wallGrad.addColorStop(0, def?.wallColorTop ?? '#2B1B45');
      wallGrad.addColorStop(1, def?.wallColorBottom ?? '#1B1030');
      g.fillStyle = wallGrad;
      g.fillRect(0, 0, STAGE_W, FLOOR_TOP);
      g.fillStyle = 'rgba(9,4,15,0.34)';
      g.fillRect(0, 152, STAGE_W, FLOOR_TOP - 152);
      g.strokeStyle = 'rgba(255,244,214,0.10)';
      g.lineWidth = 2;
      for (let x = 60; x < STAGE_W; x += 120) {
        g.beginPath(); g.moveTo(x, 156); g.lineTo(x, FLOOR_TOP - 8); g.stroke();
      }
      g.fillStyle = accent;
      g.fillRect(0, 150, STAGE_W, 3);
      // Floor plane first (props stand on it): gradient + plank seams
      // run unbroken to the bottom frame edge (STAGE_H).
      const floorGrad = g.createLinearGradient(0, FLOOR_TOP, 0, STAGE_H);
      floorGrad.addColorStop(0, def?.floorColorA ?? '#4A3319');
      floorGrad.addColorStop(1, def?.floorColorB ?? '#2E1F0E');
      g.fillStyle = floorGrad;
      g.fillRect(0, FLOOR_TOP, STAGE_W, STAGE_H - FLOOR_TOP);
      // Accent strip + ink line on the wall/floor boundary (Pixi).
      g.fillStyle = accent;
      g.fillRect(0, FLOOR_TOP, STAGE_W, 5);
      g.strokeStyle = '#09040F';
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, FLOOR_TOP); g.lineTo(STAGE_W, FLOOR_TOP); g.stroke();
      // Plank seams: same rhythm as the Pixi backdrop (5 seams,
      // spacing widening toward the viewer, running to STAGE_H).
      g.strokeStyle = 'rgba(10,6,2,0.4)';
      g.lineWidth = 2;
      for (let i = 1; i <= 5; i++) {
        const tt = i / 6;
        const y = FLOOR_TOP + (STAGE_H - FLOOR_TOP) * (tt * tt * 0.4 + tt * 0.6);
        g.beginPath(); g.moveTo(0, y); g.lineTo(STAGE_W, y); g.stroke();
      }
      g.strokeStyle = 'rgba(10,6,2,0.26)';
      for (let i = 0; i <= 8; i++) {
        const xTop = 60 + i * 105;
        g.beginPath(); g.moveTo(xTop, FLOOR_TOP + 4); g.lineTo(xTop + (i - 4) * 14, STAGE_H); g.stroke();
      }
      if (!isArena) {
        // Enemy lane guides + staff-side wash (Pixi backdrop).
        g.strokeStyle = 'rgba(255,210,63,0.07)';
        for (const d of ENEMY_LANES) {
          const y = floorY(d, FLOOR_BACK_Y, FLOOR_SPAN) + 6;
          g.beginPath(); g.moveTo(0, y); g.lineTo(STAGE_W, y); g.stroke();
        }
        const wash = g.createLinearGradient(440, 0, STAGE_W, 0);
        wash.addColorStop(0, 'rgba(52,199,89,0)');
        wash.addColorStop(1, 'rgba(52,199,89,0.08)');
        g.fillStyle = wash;
        g.fillRect(440, FLOOR_TOP, STAGE_W - 440, STAGE_H - FLOOR_TOP);
      }
      // Warm lamp pools on the floor under the wall sconces (Pixi:
      // pool centres at FLOOR_TOP + 66, x = 150 / STAGE_W - 150).
      for (const lx of [150, STAGE_W - 150]) {
        const pool = g.createRadialGradient(lx, FLOOR_TOP + 66, 4, lx, FLOOR_TOP + 66, 170);
        pool.addColorStop(0, 'rgba(255,184,77,0.10)');
        pool.addColorStop(1, 'rgba(255,184,77,0)');
        g.fillStyle = pool;
        g.save();
        g.translate(lx, FLOOR_TOP + 66);
        g.scale(1, 0.32);
        g.beginPath(); g.arc(0, 0, 170, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      // Elliptical contact shadow under a floor object's base.
      const floorShadow = (cx: number, baseY: number, rx: number) => {
        g.fillStyle = 'rgba(5,2,10,0.16)';
        g.beginPath(); g.ellipse(cx, baseY + 3, rx * 1.3, 8, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(5,2,10,0.34)';
        g.beginPath(); g.ellipse(cx, baseY + 3, rx, 6, 0, 0, Math.PI * 2); g.fill();
      };
      // 2) Windows with skyline
      const drawWindow = (wx: number) => {
        g.fillStyle = '#0B1220';
        g.fillRect(wx, 52, 124, 96);
        const sky = g.createLinearGradient(0, 56, 0, 144);
        sky.addColorStop(0, '#1E3A5C');
        sky.addColorStop(1, '#0F2238');
        g.fillStyle = sky;
        g.fillRect(wx + 5, 57, 114, 86);
        g.fillStyle = '#FDE68A';
        g.beginPath(); g.arc(wx + 96, 74, 8, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#0A1626';
        const heights = [38, 56, 30, 64, 44, 52];
        heights.forEach((hh, i) => g.fillRect(wx + 8 + i * 19, 143 - hh, 16, hh));
        g.fillStyle = 'rgba(253,230,138,0.9)';
        for (let i = 0; i < 14; i++) {
          const lx = wx + 12 + ((i * 37) % 100);
          const ly = 96 + ((i * 23) % 40);
          g.fillRect(lx, ly, 3, 4);
        }
        g.strokeStyle = '#334155';
        g.lineWidth = 4;
        g.strokeRect(wx, 52, 124, 96);
        g.beginPath(); g.moveTo(wx + 62, 52); g.lineTo(wx + 62, 148); g.stroke();
      };
      if (isArena) {
        // Arena wall (Pixi): five tall windows across the wall band.
        for (let i = 0; i < 5; i++) {
          const wx = 140 + i * 170;
          g.fillStyle = '#16283F'; g.fillRect(wx, 60, 110, 130);
          g.fillStyle = '#1E3A5C'; g.fillRect(wx + 6, 66, 98, 118);
          g.strokeStyle = '#0B1220'; g.lineWidth = 4;
          g.beginPath(); g.moveTo(wx + 55, 66); g.lineTo(wx + 55, 184); g.stroke();
          g.strokeStyle = '#09040F'; g.lineWidth = 3; g.strokeRect(wx, 60, 110, 130);
        }
      } else if (def?.id !== 'director') { drawWindow(88); drawWindow(748); }
      // 3) Clock + poster + plaque (campaign rooms only)
      if (!isArena) {
        g.fillStyle = '#F8FAFC';
        g.beginPath(); g.arc(252, 82, 19, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#111827'; g.lineWidth = 3; g.stroke();
        g.beginPath(); g.moveTo(252, 82); g.lineTo(252, 70); g.moveTo(252, 82); g.lineTo(261, 87); g.stroke();
        g.fillStyle = '#F8FAFC';
        g.fillRect(694, 58, 40, 56);
        g.fillStyle = accent;
        g.fillRect(699, 64, 30, 26);
        g.fillStyle = '#111827';
        g.font = 'bold 11px sans-serif';
        g.textAlign = 'center';
        g.fillText('Q3!', 714, 82);
        g.fillStyle = '#E5E7EB';
        g.fillRect(699, 96, 30, 5); g.fillRect(699, 104, 22, 5);
      }
      if (isArena || !def) {
        g.fillStyle = '#FFD23F';
        g.font = 'bold 26px sans-serif';
        const cDef = COUNTRY_BY_ID[country];
        g.fillText(`${cDef?.flag ?? ''} ${lang === 'vi' ? cDef?.nameVi ?? '' : cDef?.name ?? ''}`, STAGE_W / 2, 52);
      } else {
        g.fillStyle = 'rgba(9,4,15,0.62)';
        g.beginPath();
        g.roundRect(STAGE_W / 2 - 190, 34, 380, 62, 8);
        g.fill();
        g.strokeStyle = accent;
        g.lineWidth = 3;
        g.stroke();
        g.fillStyle = '#FFD23F';
        g.font = 'bold 27px sans-serif';
        g.fillText(t(lang, def.nameKey).toUpperCase(), STAGE_W / 2, 66);
        g.fillStyle = '#E9D5FF';
        g.font = 'bold 13.5px sans-serif';
        g.fillText(`${def.signText} · ${def.subSignText}`, STAGE_W / 2, 88);
      }
      // 4) Doors + lamps
      if (!isArena && def) {
        const drawDoor = (x: number, label: string) => {
          const glow = g.createRadialGradient(x + 26, FLOOR_TOP - 132, 2, x + 26, FLOOR_TOP - 132, 44);
          glow.addColorStop(0, 'rgba(232,176,62,0.5)');
          glow.addColorStop(1, 'rgba(232,176,62,0)');
          g.fillStyle = glow;
          g.fillRect(x - 18, FLOOR_TOP - 176, 88, 88);
          g.fillStyle = '#FFD23F';
          g.beginPath(); g.arc(x + 26, FLOOR_TOP - 132, 5, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#0F172A';
          g.fillRect(x, FLOOR_TOP - 118, 52, 118);
          g.strokeStyle = accent;
          g.lineWidth = 3;
          g.strokeRect(x, FLOOR_TOP - 118, 52, 118);
          g.strokeStyle = 'rgba(0,0,0,0.35)';
          g.lineWidth = 2.5;
          g.strokeRect(x + 7, FLOOR_TOP - 110, 38, 102);
          floorShadow(x + 26, FLOOR_TOP + 2, 30);
          g.fillStyle = '#FFD23F';
          g.beginPath(); g.arc(x + 42, FLOOR_TOP - 58, 4.5, 0, Math.PI * 2); g.fill();
          g.font = 'bold 13px sans-serif';
          g.fillText(label, x + 26, FLOOR_TOP - 130);
        };
        drawDoor(10, '◀ IN');
        if (!isFinalRoom) drawDoor(STAGE_W - 62, 'OUT ▶');
        // Wall lamp sconces (Pixi): bracket + bulb + shade at
        // x = 150 / STAGE_W - 150, bulb centre FLOOR_TOP - 136.
        for (const lx of [150, STAGE_W - 150]) {
          g.fillStyle = '#3A2A17'; g.fillRect(lx - 4, FLOOR_TOP - 128, 8, 26);
          g.fillStyle = '#FFE9A8';
          g.beginPath(); g.arc(lx, FLOOR_TOP - 136, 9, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#09040F'; g.lineWidth = 2.5; g.stroke();
          g.fillStyle = '#8A5A2B';
          g.beginPath();
          g.moveTo(lx - 14, FLOOR_TOP - 148); g.lineTo(lx + 14, FLOOR_TOP - 148);
          g.lineTo(lx + 7, FLOOR_TOP - 134); g.lineTo(lx - 7, FLOOR_TOP - 134);
          g.closePath(); g.fill(); g.stroke();
        }
      }
      // 5) Per-room identity props: wall props stay in the wall band;
      // floor props stand on the back lane (BACK_LANE_Y) with contact
      // shadows, matching the Pixi backdrop (docs/room-floor-wall.md).
      if (def) {
        const plant = (px: number, s = 1) => {
          floorShadow(px + 15 * s, BACK_LANE_Y, 22 * s);
          g.fillStyle = '#7C2D12';
          g.fillRect(px, BACK_LANE_Y - 26 * s, 30 * s, 26 * s);
          g.fillStyle = '#22C55E';
          g.beginPath(); g.arc(px + 15 * s, BACK_LANE_Y - 44 * s, 17 * s, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.arc(px + 2 * s, BACK_LANE_Y - 34 * s, 11 * s, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#16A34A';
          g.beginPath(); g.arc(px + 28 * s, BACK_LANE_Y - 36 * s, 10 * s, 0, Math.PI * 2); g.fill();
        };
        if (def.id === 'security') {
          // Three wall monitors 108-164 with mounts (Pixi geometry).
          for (let i = 0; i < 3; i++) {
            const mx = 120 + i * 92;
            g.fillStyle = '#334155'; g.fillRect(mx + 26, 100, 28, 5); g.fillRect(mx + 36, 104, 8, 5);
            g.fillStyle = '#0B1220'; g.fillRect(mx, 108, 80, 56);
            g.fillStyle = i === 1 ? '#7F1D1D' : '#14532D'; g.fillRect(mx + 5, 113, 70, 46);
            g.strokeStyle = 'rgba(74,222,128,0.75)'; g.lineWidth = 2.5;
            g.beginPath();
            g.moveTo(mx + 8, 140); g.lineTo(mx + 72, 132);
            g.stroke();
            g.fillStyle = '#E2E8F0';
            g.font = 'bold 10px sans-serif';
            g.fillText(`CAM ${i + 1}`, mx + 22, 124);
          }
          // Control desk on the floor back lane (Pixi: base 262).
          floorShadow(97, BACK_LANE_Y, 34);
          g.fillStyle = '#334155';
          g.fillRect(70, BACK_LANE_Y - 34, 54, 10);
          g.fillRect(92, BACK_LANE_Y - 24, 8, 24);
        } else if (def.id === 'reception') {
          // Counter on the back lane (Pixi): body 300-660, slab top
          // 200, bell resting on the slab.
          floorShadow(480, BACK_LANE_Y, 190);
          g.fillStyle = '#5B3A1E'; g.fillRect(300, BACK_LANE_Y - 52, 360, 52);
          g.fillStyle = '#7C4A24'; g.fillRect(290, BACK_LANE_Y - 62, 380, 12);
          g.fillStyle = '#FFD23F'; g.beginPath(); g.arc(480, BACK_LANE_Y - 62, 8, Math.PI, 0); g.fill();
          plant(120); plant(800);
        } else if (def.id === 'accounting') {
          for (const sx of [110, 690]) {
            floorShadow(sx + 80, BACK_LANE_Y, 86);
            g.fillStyle = '#3B2A17'; g.fillRect(sx, BACK_LANE_Y - 118, 160, 118);
            for (let r2 = 0; r2 < 3; r2++) {
              for (let b = 0; b < 4; b++) {
                g.fillStyle = ['#B45309', '#1D4ED8', '#047857', '#B91C1C'][(r2 + b) % 4];
                g.fillRect(sx + 8 + b * 38, BACK_LANE_Y - 110 + r2 * 38, 28, 30);
              }
            }
          }
          // Abacus (wall, Pixi frame) + safe + coin stacks (floor)
          g.strokeStyle = '#D6A94A'; g.lineWidth = 4; g.strokeRect(440, 116, 80, 60);
          g.fillStyle = '#FDE68A';
          for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(456 + i * 12, 136 + (i % 2) * 18, 5, 0, Math.PI * 2); g.fill(); }
          floorShadow(837, BACK_LANE_Y, 34);
          g.fillStyle = '#1F2937'; g.fillRect(806, BACK_LANE_Y - 62, 62, 62);
          g.strokeStyle = '#9CA3AF'; g.lineWidth = 3; g.strokeRect(812, BACK_LANE_Y - 56, 50, 50);
          g.beginPath(); g.arc(837, BACK_LANE_Y - 31, 10, 0, Math.PI * 2); g.stroke();
          g.fillStyle = '#FFD23F';
          for (const cx2 of [150, 168, 186]) { g.beginPath(); g.ellipse(cx2, BACK_LANE_Y - 4, 10, 4, 0, 0, Math.PI * 2); g.fill(); }
        } else if (def.id === 'hr') {
          g.fillStyle = '#8A5A2B'; g.fillRect(320, 104, 320, 104);
          g.strokeStyle = '#5B3A1E'; g.lineWidth = 4; g.strokeRect(320, 104, 320, 104);
          const noteCols = ['#FDE68A', '#FBCFE8', '#BFDBFE', '#BBF7D0'];
          for (let i = 0; i < 8; i++) {
            g.fillStyle = noteCols[i % 4];
            g.fillRect(332 + (i % 4) * 76, 114 + Math.floor(i / 4) * 48, 56, 38);
            g.fillStyle = '#B91C1C';
            g.beginPath(); g.arc(360 + (i % 4) * 76, 119 + Math.floor(i / 4) * 48, 3.5, 0, Math.PI * 2); g.fill();
          }
          // Water cooler (floor, back lane, Pixi geometry) + frame + plant
          floorShadow(131, BACK_LANE_Y, 22);
          g.fillStyle = '#38BDF8'; g.fillRect(118, BACK_LANE_Y - 66, 26, 40);
          g.fillStyle = '#E2E8F0'; g.fillRect(114, BACK_LANE_Y - 28, 34, 28);
          g.fillStyle = '#0EA5E9'; g.fillRect(127, BACK_LANE_Y - 18, 8, 8);
          g.fillStyle = '#3B2A17'; g.fillRect(776, 104, 84, 104);
          g.fillStyle = '#FDE68A'; g.fillRect(784, 112, 68, 62);
          g.fillStyle = '#B45309';
          g.beginPath(); g.arc(818, 140, 15, 0, Math.PI * 2); g.fill();
          g.fillRect(800, 156, 36, 16);
          plant(716);
        } else if (def.id === 'sales') {
          g.fillStyle = '#F8FAFC'; g.fillRect(360, 100, 240, 96);
          g.strokeStyle = '#94A3B8'; g.lineWidth = 4; g.strokeRect(360, 100, 240, 96);
          g.strokeStyle = '#16A34A'; g.lineWidth = 5;
          g.beginPath(); g.moveTo(376, 178); g.lineTo(440, 150); g.lineTo(500, 160); g.lineTo(580, 112); g.stroke();
          g.fillStyle = '#16A34A';
          g.beginPath(); g.moveTo(580, 112); g.lineTo(562, 114); g.lineTo(574, 128); g.closePath(); g.fill();
          g.strokeStyle = '#CBD5E1'; g.lineWidth = 2;
          for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(376, 124 + i * 20); g.lineTo(584, 124 + i * 20); g.stroke(); }
          for (const dx of [130, 250, 660]) {
            floorShadow(dx + 42, BACK_LANE_Y, 48);
            g.fillStyle = '#4A2C14'; g.fillRect(dx, BACK_LANE_Y - 30, 84, 30);
            g.fillStyle = '#111827'; g.fillRect(dx + 26, BACK_LANE_Y - 44, 30, 16);
            g.fillStyle = '#FACC15'; g.beginPath(); g.arc(dx + 41, BACK_LANE_Y - 36, 4, 0, Math.PI * 2); g.fill();
          }
        } else if (def.id === 'it') {
          for (const rx of [120, 730]) {
            floorShadow(rx + 55, BACK_LANE_Y, 60);
            g.fillStyle = '#0B1220'; g.fillRect(rx, BACK_LANE_Y - 122, 110, 122);
            for (let r2 = 0; r2 < 5; r2++) {
              g.fillStyle = '#1E293B'; g.fillRect(rx + 8, BACK_LANE_Y - 114 + r2 * 23, 94, 17);
              g.fillStyle = '#4ADE80';
              g.beginPath(); g.arc(rx + 18, BACK_LANE_Y - 106 + r2 * 23, 3.6, 0, Math.PI * 2); g.fill();
              g.fillStyle = '#38BDF8'; g.fillRect(rx + 30, BACK_LANE_Y - 109 + r2 * 23, 44, 4);
            }
          }
          // Sticky-note wall + cable bundle on the floor + plant
          const cols = ['#FDE68A', '#FBCFE8', '#BFDBFE', '#BBF7D0', '#FED7AA'];
          for (let i = 0; i < 12; i++) {
            g.fillStyle = cols[i % 5];
            g.fillRect(348 + (i % 6) * 44, 112 + Math.floor(i / 6) * 44, 36, 36);
          }
          g.strokeStyle = '#111827'; g.lineWidth = 5;
          g.beginPath(); g.moveTo(222, BACK_LANE_Y - 8); g.bezierCurveTo(340, BACK_LANE_Y - 26, 560, BACK_LANE_Y + 2, 742, BACK_LANE_Y - 10); g.stroke();
          plant(880, 0.9);
        } else if (def.id === 'marketing') {
          const cols = ['#F472B6', '#38BDF8', '#FACC15'];
          const words = ['SALE!', 'WOW', 'NEW'];
          for (let i = 0; i < 3; i++) {
            const px = 150 + i * 240;
            g.fillStyle = '#F8FAFC'; g.fillRect(px, 102, 150, 104);
            g.fillStyle = cols[i]; g.fillRect(px + 10, 112, 130, 62);
            g.fillStyle = '#111827'; g.font = 'bold 21px sans-serif';
            g.fillText(words[i], px + 75, 150);
            g.fillStyle = '#E5E7EB'; g.fillRect(px + 10, 182, 130, 8); g.fillRect(px + 10, 194, 90, 8);
          }
          // Ring light (floor, back lane) + plant
          floorShadow(872, BACK_LANE_Y, 20);
          g.strokeStyle = '#F8FAFC'; g.lineWidth = 7;
          g.beginPath(); g.arc(872, BACK_LANE_Y - 84, 26, 0, Math.PI * 2); g.stroke();
          g.fillStyle = '#1F2937'; g.fillRect(868, BACK_LANE_Y - 58, 8, 58);
          plant(84);
        } else if (def.id === 'director') {
          g.fillStyle = '#16283F'; g.fillRect(330, 56, 300, 140);
          g.fillStyle = '#1E3A5C'; g.fillRect(338, 64, 284, 124);
          g.fillStyle = '#FDE68A';
          g.beginPath(); g.arc(576, 86, 11, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#0A1626';
          const hh2 = [52, 74, 40, 84, 60, 70, 46];
          hh2.forEach((hh, i) => g.fillRect(344 + i * 40, 188 - hh, 34, hh));
          g.strokeStyle = '#0B1220'; g.lineWidth = 6;
          g.beginPath(); g.moveTo(480, 56); g.lineTo(480, 196); g.stroke();
          g.strokeRect(330, 56, 300, 140);
          // Trophy shelves (Pixi): boards at 150/196 with brackets
          // under each; crowns rest on the boards.
          const drawCrown = (cx: number, boardTop: number, s: number) => {
            const cy = boardTop - s * 0.5;
            g.fillStyle = '#FFD23F';
            g.beginPath();
            g.moveTo(cx - s, cy + s * 0.5);
            g.lineTo(cx - s, cy - s * 0.3);
            g.lineTo(cx - s * 0.45, cy + s * 0.05);
            g.lineTo(cx, cy - s * 0.62);
            g.lineTo(cx + s * 0.45, cy + s * 0.05);
            g.lineTo(cx + s, cy - s * 0.3);
            g.lineTo(cx + s, cy + s * 0.5);
            g.closePath(); g.fill();
            g.strokeStyle = '#09040F'; g.lineWidth = 2.5; g.stroke();
            g.fillStyle = '#E5483C';
            g.beginPath(); g.arc(cx, cy + s * 0.18, s * 0.14, 0, Math.PI * 2); g.fill();
          };
          for (const tx of [130, 760]) {
            g.fillStyle = '#3B2A17';
            g.fillRect(tx, 150, 90, 10); g.fillRect(tx, 196, 90, 10);
            g.fillRect(tx + 8, 160, 6, 8); g.fillRect(tx + 76, 160, 6, 8);
            g.fillRect(tx + 8, 206, 6, 8); g.fillRect(tx + 76, 206, 6, 8);
            drawCrown(tx + 24, 150, 11);
            drawCrown(tx + 62, 196, 11);
          }
          plant(700);
          // Boss desk (the inspectors' target): base on the mid lane
          // (BASELINE_Y); crown + coins rest on the slab top (264).
          floorShadow(DESK_X, BASELINE_Y, 84);
          g.fillStyle = '#4A2C14';
          g.fillRect(DESK_X - 72, BASELINE_Y - 82, 144, 82);
          g.fillStyle = '#6B4220';
          g.fillRect(DESK_X - 80, BASELINE_Y - 94, 160, 16);
          g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 3;
          g.strokeRect(DESK_X - 56, BASELINE_Y - 66, 112, 44);
          drawCrown(DESK_X, BASELINE_Y - 94, 20);
          g.fillStyle = '#FFD23F';
          for (const [dx, dy] of [[-46, -101], [-30, -101], [34, -101], [50, -101], [-38, -108]] as const) {
            g.beginPath(); g.arc(DESK_X + dx, BASELINE_Y + dy, 7, 0, Math.PI * 2); g.fill();
            g.strokeStyle = '#09040F'; g.lineWidth = 2; g.stroke();
          }
        }
      }
      // 6) Floor decals + edge props over the floor plane (painted
      // above): rug, paper scraps, file boxes, bin.
      // Rug with accent border + diamond pattern
      g.fillStyle = 'rgba(9,4,15,0.30)';
      g.beginPath(); g.roundRect(296, FLOOR_TOP + 34, 368, STAGE_H - FLOOR_TOP - 52, 14); g.fill();
      g.strokeStyle = accent; g.lineWidth = 3;
      g.beginPath(); g.roundRect(296, FLOOR_TOP + 34, 368, STAGE_H - FLOOR_TOP - 52, 14); g.stroke();
      g.strokeStyle = 'rgba(255,244,214,0.20)'; g.lineWidth = 2;
      g.beginPath(); g.roundRect(312, FLOOR_TOP + 46, 336, STAGE_H - FLOOR_TOP - 76, 10); g.stroke();
      g.fillStyle = 'rgba(255,244,214,0.16)';
      for (let i = 0; i < 8; i++) {
        const dx = 344 + i * 40;
        const dy = FLOOR_TOP + 96 + (i % 2) * 44;
        g.beginPath();
        g.moveTo(dx, dy - 9); g.lineTo(dx + 9, dy); g.lineTo(dx, dy + 9); g.lineTo(dx - 9, dy);
        g.closePath(); g.fill();
      }
      if (def?.id === 'director') {
        g.fillStyle = 'rgba(185,28,28,0.4)';
        g.fillRect(430, FLOOR_TOP + 40, 530, 26);
      }
      // Scattered paper scraps (deterministic)
      g.fillStyle = 'rgba(248,250,252,0.5)';
      const scraps: [number, number, number][] = [[180, 300, 0.4], [250, 360, -0.3], [700, 330, 0.2], [760, 390, -0.5], [140, 390, 0.1], [820, 300, 0.6], [420, 404, -0.2], [560, 290, 0.3]];
      for (const [sx, sy, rot] of scraps) {
        g.save();
        g.translate(sx, sy);
        g.rotate(rot);
        g.fillRect(-11, -7, 22, 14);
        g.restore();
      }
      // Edge props: file boxes left, bin right — bases on the
      // stretched mid lane (332, depth ~0.42) with contact shadows.
      floorShadow(44, 332, 30);
      g.fillStyle = '#8A5A2B';
      g.fillRect(16, 292, 56, 40);
      g.fillStyle = '#A06A35';
      g.fillRect(24, 260, 44, 34);
      g.strokeStyle = 'rgba(9,4,15,0.4)'; g.lineWidth = 2;
      g.strokeRect(16, 292, 56, 40);
      floorShadow(901, 332, 20);
      g.fillStyle = '#334155';
      g.fillRect(884, 286, 34, 46);
      g.fillStyle = '#475569';
      g.fillRect(880, 280, 42, 8);
      // 7) Warm light cones + glow + vignette
      for (const lx of [240, 720]) {
        const cone = g.createLinearGradient(0, 0, 0, FLOOR_TOP + 90);
        cone.addColorStop(0, 'rgba(232,176,62,0.16)');
        cone.addColorStop(1, 'rgba(232,176,62,0)');
        g.fillStyle = cone;
        g.beginPath();
        g.moveTo(lx - 14, 0); g.lineTo(lx + 14, 0); g.lineTo(lx + 120, FLOOR_TOP + 90); g.lineTo(lx - 120, FLOOR_TOP + 90);
        g.closePath(); g.fill();
        g.fillStyle = '#FFD23F';
        g.beginPath(); g.arc(lx, 8, 7, 0, Math.PI * 2); g.fill();
      }
      const vg = g.createRadialGradient(STAGE_W / 2, STAGE_H / 2, STAGE_H * 0.42, STAGE_W / 2, STAGE_H / 2, STAGE_W * 0.62);
      vg.addColorStop(0, 'rgba(9,4,15,0)');
      vg.addColorStop(1, 'rgba(9,4,15,0.38)');
      g.fillStyle = vg;
      g.fillRect(0, 0, STAGE_W, STAGE_H);
    };

    const backdropCacheRef = backdropCacheHolder;
    const drawRoomBackdrop = (roomIdx: number, offsetX: number) => {
      const def = isArena ? undefined : ROOM_BY_ID[st.rooms[roomIdx]?.roomId];
      const isFinalRoom = !isArena && roomIdx === st.rooms.length - 1;
      const key = `${def?.id ?? 'arena'}|${lang}|${country}`;
      let img = backdropCacheRef.current.get(key);
      if (!img) {
        img = document.createElement('canvas');
        img.width = STAGE_W;
        img.height = STAGE_H;
        const g = img.getContext('2d');
        if (g) paintBackdrop(g, def, isFinalRoom);
        backdropCacheRef.current.set(key, img);
      }
      ctx.save();
      ctx.translate(offsetX, 0);
      ctx.drawImage(img, 0, 0);
      if (!isArena) {
        // Live overlays: lane hints, staff-side tint, animated prop lights.
        ctx.strokeStyle = 'rgba(255,210,63,0.07)';
        ctx.lineWidth = 2;
        for (const d of ENEMY_LANES) {
          const y = floorY(d, FLOOR_BACK_Y, FLOOR_SPAN) + 6;
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(STAGE_W, y); ctx.stroke();
        }
        const tint = ctx.createLinearGradient(440, 0, STAGE_W, 0);
        tint.addColorStop(0, 'rgba(52,199,89,0)');
        tint.addColorStop(1, 'rgba(52,199,89,0.07)');
        ctx.fillStyle = tint;
        ctx.fillRect(440, FLOOR_TOP, STAGE_W - 440, STAGE_H - FLOOR_TOP);
        const time = st.time;
        if (def?.id === 'security') {
          ctx.fillStyle = Math.sin(time * 5) > 0 ? '#EF4444' : '#7F1D1D';
          ctx.beginPath(); ctx.arc(104 + 192 + 138, 128, 5, 0, Math.PI * 2); ctx.fill();
        } else if (def?.id === 'it') {
          for (const rx of [104, 742]) {
            for (let r2 = 0; r2 < 6; r2++) {
              ctx.fillStyle = Math.sin(time * 4 + r2 * 1.7 + rx) > 0 ? '#4ADE80' : '#166534';
              ctx.beginPath(); ctx.arc(rx + 19, BACK_LANE_Y - 114 + r2 * 21, 3.6, 0, Math.PI * 2); ctx.fill();
            }
          }
        }
        // Shredder zone wash in the camera room.
        if (roomIdx === st.camRoom && !inPrepare) {
          const zone = ctx.createLinearGradient(SHREDDER_LINE_X - 46, 0, SHREDDER_LINE_X + 46, 0);
          const zoneAlpha = st.shredderCharges > 0 ? 0.13 : 0.05;
          zone.addColorStop(0, 'rgba(255,210,63,0)');
          zone.addColorStop(0.5, `rgba(255,210,63,${zoneAlpha})`);
          zone.addColorStop(1, 'rgba(255,210,63,0)');
          ctx.fillStyle = zone;
          ctx.fillRect(SHREDDER_LINE_X - 46, FLOOR_TOP, 92, STAGE_H - FLOOR_TOP);
          // Shredder bin standing on the back lane (262) + shadow.
          ctx.fillStyle = 'rgba(5,2,10,0.34)';
          ctx.beginPath(); ctx.ellipse(SHREDDER_LINE_X, BACK_LANE_Y + 3, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#FFD23F';
          ctx.fillRect(SHREDDER_LINE_X - 13, BACK_LANE_Y - 20, 26, 20);
          ctx.strokeStyle = '#09040F'; ctx.lineWidth = 2.5;
          ctx.strokeRect(SHREDDER_LINE_X - 13, BACK_LANE_Y - 20, 26, 20);
          ctx.fillStyle = '#09040F';
          ctx.fillRect(SHREDDER_LINE_X - 8, BACK_LANE_Y - 15, 16, 3.5);
          // Paper sheet feeding into the bin (Pixi shredder detail).
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.moveTo(SHREDDER_LINE_X - 6, BACK_LANE_Y - 20);
          ctx.lineTo(SHREDDER_LINE_X - 4, BACK_LANE_Y - 27);
          ctx.lineTo(SHREDDER_LINE_X + 4, BACK_LANE_Y - 27);
          ctx.lineTo(SHREDDER_LINE_X + 6, BACK_LANE_Y - 20);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#09040F'; ctx.lineWidth = 2; ctx.stroke();
        }
      }
      ctx.restore();
    };

    for (const r of drawnRooms) drawRoomBackdrop(r, roomOffset(r));

    // Prepare-phase formation markers for the previewed room.
    if (inPrepare && !isArena) {
      const roomUnits = st.units.filter((u) => u.side === 'player' && u.roomIdx === effRoom);
      const preview = assignFormation(roomUnits.map((u) => ({ role: u.role })), 500, 236, -1);
      for (let sIdx = 0; sIdx < ROOM_STAFF_CAP; sIdx++) {
        const slotPos = preview[sIdx] ?? { x: 500 + sIdx * 118, depth: 0.5 };
        const y = floorY(slotPos.depth, FLOOR_BACK_Y, FLOOR_SPAN);
        ctx.strokeStyle = sIdx < roomUnits.length ? 'rgba(52,199,89,0.9)' : 'rgba(255,210,63,0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(slotPos.x, y + 4, 28, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (inPrepare && isArena) {
      const placedSlots = new Set(propsRef.current.placements.map((p) => p.slot));
      for (let sIdx = 0; sIdx < 8; sIdx++) {
        const slotPos = { x: playerSlotX(sIdx), depth: 0.5 };
        const y = floorY(slotPos.depth, FLOOR_BACK_Y, FLOOR_SPAN);
        ctx.strokeStyle = placedSlots.has(sIdx) ? 'rgba(52,199,89,0.9)' : 'rgba(255,210,63,0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(slotPos.x, y + 4, 28, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#FFD23F';
        ctx.font = 'bold 15px "SVN-Retron2000", sans-serif';
        ctx.fillText(String(sIdx + 1), slotPos.x, y + 24);
      }
    }

    ctx.save();
    ctx.translate(roomOffset(effRoom), 0);
    st.vfx.drawBehind(ctx);
    ctx.restore();

    // HP-bar layout: visible bars are staggered upward so neighbouring
    // bars never sit on top of each other, and clamped below the room
    // progress bar (y >= 46).
    {
      const lifts = new Map<string, number>();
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
          lifts.set(u.uid, headY - y);
          placed.push({ x: u.x, y });
        }
      }
      barLiftRef.current = lifts;
    }

    // Painter's algorithm per room: back of the floor first, front last —
    // a unit in front occludes the one behind it.
    for (const r of drawnRooms) {
      ctx.save();
      ctx.translate(roomOffset(r), 0);
      const sorted = st.units.filter((u) => u.roomIdx === r).sort((a, b) => a.depth - b.depth || a.x - b.x);
      for (const u of sorted) drawUnit(ctx, st, u);
      ctx.restore();
    }

    // Room progress bar: how far the inspectors have broken in.
    if (!isArena && st.rooms.length > 0) {
      const segW = (STAGE_W - 16) / st.rooms.length;
      ctx.save();
      ctx.textAlign = 'center';
      st.rooms.forEach((room, i) => {
        const x = 8 + i * segW;
        const staffHere = st.units.filter((u) => u.side === 'player' && u.roomIdx === i);
        const aliveHere = staffHere.filter((u) => alive(u)).length;
        const breached = i < st.deepestRoom || (i === st.deepestRoom && staffHere.length > 0 && aliveHere === 0 && st.units.some((u) => u.side === 'enemy' && alive(u) && u.roomIdx > i));
        const isCam = i === effRoom;
        ctx.fillStyle = breached ? '#7F1D1D' : isCam ? '#92400E' : aliveHere > 0 ? '#14532D' : '#1F2937';
        ctx.fillRect(x + 1, 6, segW - 2, 30);
        ctx.strokeStyle = isCam ? (Math.sin(st.time * 6) > 0 ? '#FFD23F' : '#B45309') : '#09040F';
        ctx.lineWidth = isCam ? 3 : 2;
        ctx.strokeRect(x + 1, 6, segW - 2, 30);
        const def = ROOM_BY_ID[room.roomId];
        ctx.fillStyle = '#FFF4D6';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(def ? t(lang, def.nameKey) : '', x + segW / 2, 20, segW - 8);
        // Staff dots
        staffHere.forEach((u, di) => {
          ctx.fillStyle = alive(u) ? '#4ADE80' : '#450A0A';
          ctx.beginPath();
          ctx.arc(x + segW / 2 + (di - (staffHere.length - 1) / 2) * 13, 30, 4, 0, Math.PI * 2);
          ctx.fill();
        });
        // Enemy front marker (inside the segment, clear of the plaque)
        if (st.units.some((u) => u.side === 'enemy' && alive(u) && u.roomIdx === i)) {
          ctx.fillStyle = '#F87171';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText('▼', x + segW / 2 + segW / 2 - 12, 34);
        }
      });
      ctx.restore();
    }

    // VFX front layer (afterimages, slashes, particles, coins)
    ctx.save();
    ctx.translate(roomOffset(effRoom), 0);
    st.vfx.drawFront(ctx, (a, alpha) => {
      if (!a.path) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      drawSpriteFx(ctx, a.path, a.x, a.y, a.h, a.flip, alpha, 0, true);
      ctx.restore();
    });

    // Projectiles with afterimage trails; shape by thrower.
    for (const p of st.projectiles) {
      const hero = p.heroId ? HERO_BY_ID[p.heroId] : null;
      const color = p.side === 'enemy' ? '#FB7185' : hero ? signatureColor(p.heroId, hero.rarity, hero.appearance?.shirt) : '#7DD3FC';
      for (let i = 0; i < p.trail.length; i++) {
        const tp = p.trail[i];
        ctx.save();
        ctx.globalAlpha = (i / p.trail.length) * 0.35;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, 4.5 * (i / p.trail.length) + 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.heroId === 'tea_lady') {
        // Pom-pom: fluffy star ball.
        ctx.fillStyle = '#F9A8D4';
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#F472B6';
        ctx.beginPath(); ctx.arc(-2, -2, 3.4, 0, Math.PI * 2); ctx.fill();
      } else if (p.heroId === 'ledger_witch') {
        ctx.fillStyle = '#FFD23F'; ctx.strokeStyle = '#B8860B'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(0, 0, 4.5, 6.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (p.heroId === 'silent_blade') {
        ctx.fillStyle = '#1E293B'; ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.roundRect(-4, -7, 8, 14, 2); ctx.fill(); ctx.stroke();
      } else if (hero?.rarity === 'rare') {
        // Water drop.
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.bezierCurveTo(5, -1, 4, 5, 0, 6);
        ctx.bezierCurveTo(-4, 5, -5, -1, 0, -7);
        ctx.fill();
      } else {
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath(); ctx.arc(-1.6, -1.6, 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    // Floats: ease-out-back pop, dark outline, crit bigger + orange.
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(roomOffset(effRoom), 0);
    for (const f of st.floats) {
      if (!isArena && f.roomIdx !== effRoom) continue;
      const pop = easeOutBack(Math.min(1, f.age / 0.16));
      const base = f.crit ? 54 : f.big ? 44 : f.heal ? 34 : 30;
      ctx.font = `bold ${Math.round(base * (0.6 + 0.4 * pop))}px "SVN-Retron2000", sans-serif`;
      ctx.globalAlpha = Math.max(0, 1 - f.age / 0.95);
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(9,4,15,0.85)';
      const fy = Math.max(48, f.y);
      ctx.strokeText(f.text, f.x, fy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, fy);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    st.vfx.drawFlash(ctx, STAGE_W, STAGE_H);

    // Banner: backed ribbon below the room plaque (y 108..156), drawn
    // last with a solid backing so the text is never clipped by the
    // progress bar, the plaque, or passing units.
    if (st.banner && st.time < st.bannerUntil) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (st.bannerUntil - st.time) / 0.25);
      ctx.font = 'bold 34px "SVN-SchoolBackyard", sans-serif';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(st.banner).width;
      const bw2 = Math.min(STAGE_W - 80, tw + 64);
      const bx = STAGE_W / 2 - bw2 / 2;
      ctx.fillStyle = 'rgba(9,4,15,0.88)';
      ctx.beginPath();
      ctx.roundRect(bx, 108, bw2, 48, 10);
      ctx.fill();
      ctx.strokeStyle = '#E8B03E';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#FFD23F';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#09040F';
      ctx.strokeText(st.banner, STAGE_W / 2, 143, bw2 - 24);
      ctx.fillText(st.banner, STAGE_W / 2, 143, bw2 - 24);
      ctx.restore();
    }

    ctx.restore();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    let simAcc = 0;
    const loop = (now: number) => {
      try {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const W = Math.max(1, Math.round(rect.width * dpr));
        const H = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== W || canvas.height !== H) {
          canvas.width = W;
          canvas.height = H;
        }
        const frameDt = (now - last) / 1000;
        const rawDt = Math.min(0.05, frameDt);
        last = now;
        const st = stateRef.current;
        if (st && propsRef.current.phase === 'fighting' && !st.ended) {
          // Fixed-timestep substeps: battle time tracks real time even
          // when fps dips (a clamped dt would slow-mo long battles).
          const STEP = 1 / 30;
          simAcc += Math.min(0.5, frameDt) * propsRef.current.speedMult;
          let steps = 0;
          while (simAcc >= STEP && steps < 12 && !st.ended) {
            stepBattle(st, STEP);
            simAcc -= STEP;
            steps++;
          }
          if (steps === 12) simAcc = 0;
        } else if (st) {
          st.time += rawDt; // idle animation in prepare
          st.vfx.update(rawDt);
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#0D0617';
        ctx.fillRect(0, 0, W, H);
        drawScene(ctx, W, H);
      } catch (err) {
        // Never freeze on a black frame: log and keep the loop alive.
        console.error('BattleCanvas frame error', err);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (propsRef.current.phase !== 'prepare') return;
    if (!isArena) return; // campaign prep is driven by the room cards UI
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = rect.width * dpr;
    const H = rect.height * dpr;
    const scale = Math.max(0.4, Math.min(W / STAGE_W, H / STAGE_H, 1.6));
    const ox = (W - STAGE_W * scale) / 2;
    const oy = H - STAGE_H * scale; // bottom-anchored stage
    const x = ((e.clientX - rect.left) * dpr - ox) / scale;
    const y = ((e.clientY - rect.top) * dpr - oy) / scale;
    const preview = assignFormation(
      Array.from({ length: 8 }, (_, s) => {
        const placed = propsRef.current.placements.find((p) => p.slot === s);
        return { role: placed ? HERO_BY_ID[placed.heroId]?.role : undefined };
      }),
      500,
      236,
      -1
    );
    let best = -1;
    let bestDist = 90;
    for (let s = 0; s < 8; s++) {
      const slotPos = isArena ? { x: playerSlotX(s), depth: 0.5 } : preview[s];
      const sy = floorY(slotPos.depth, FLOOR_BACK_Y, FLOOR_SPAN);
      const d = Math.hypot(slotPos.x - x, (sy - y) * 1.6);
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
