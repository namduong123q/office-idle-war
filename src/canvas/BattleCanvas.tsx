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
  StageWave,
} from '../types/game';
import {
  formatMoney,
  getEnemyGold,
  getEnemyStats,
  getHeroCombatStats,
} from '../utils/balance';
import { HEROES, HERO_BY_ID } from '../data/heroes';
import { ENEMY_BY_ID } from '../data/enemies';
import { COUNTRY_BY_ID, PET_BY_ID } from '../data/countries';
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
  bossDeskHp,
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
  heroSpritePath,
  PET_SPRITE_FOLDER,
  selectPose,
  spritePath,
} from './artManifest';
import { drawEnemySpriteAt, drawHeroStandingAt, drawPetSpriteAt } from './pixelSprites';
import { sfx } from '../utils/sound';

// ---------------------------------------------------------------------------
// Flat-stage battle (Campaign / Arena / Bot). The player's team holds the
// LEFT side facing right (arena-turned-180 artwork); enemies enter from the
// RIGHT and advance on the boss desk at the left end. One ground line, no
// isometric grid — built to receive the transparent pose artwork as-is.
// ---------------------------------------------------------------------------

const STAGE_W = 960;
const STAGE_H = 540;
const BASELINE_Y = 440;
const TILE_PX = 54;
const DESK_X = 78;
const SHREDDER_LINE_X = 170;
const PLAYER_LEASH_X = 540;
const ENEMY_LEASH_X = 420;

const playerSlotX = (slot: number) => 404 - slot * 30;
const enemySlotX = (slot: number) => 556 + slot * 30;

interface BattleUnit {
  uid: string;
  side: 'player' | 'enemy';
  heroId?: string;
  enemyType?: EnemyType;
  petId?: PetId;
  role?: HeroDef['role'];
  x: number;
  yOff: number;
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
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  big?: boolean;
}

interface Projectile {
  x: number;
  y: number;
  targetUid: string;
  dmg: number;
  side: 'player' | 'enemy';
  empowered: boolean;
  fromUid: string;
  ranged: boolean;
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
  arenaEnemyTeam?: BattlePlacement[];
  arenaOpponentPower?: number;
  speedMult: 1 | 2;
  /** Increment to buy back one shredder charge. */
  shredderSignal: number;
  equippedPets?: PetId[];
  onSlotClickPrepare: (slot: number) => void;
  onBattleEnd: (won: boolean, goldEarned: number, kills: number, totalEnemyHp: number, deskHpPct: number) => void;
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
  } | null>(null);
  const propsRef = useRef({ phase, placements, selectedHeroToPlace, speedMult, shredderSignal });
  propsRef.current = { phase, placements, selectedHeroToPlace, speedMult, shredderSignal };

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
      heroId,
      role: hero.role,
      x,
      yOff: (slot % 2) * 7,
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
    const placedHeroes = placements
      .map((p) => ({ def: HERO_BY_ID[p.heroId], owned: ownedHeroes[p.heroId] }))
      .filter((x) => x.def && x.owned);
    const passives = aggregatePassives(placedHeroes);
    const units: BattleUnit[] = placements
      .filter((p) => HERO_BY_ID[p.heroId] && ownedHeroes[p.heroId])
      .map((p) => buildHeroUnit(p.heroId, 'player', p.slot, ownedHeroes[p.heroId], passives.perHero[p.heroId]));

    // Equipped pets fight beside the team (simple melee, no mana/skills).
    const ctf = COUNTRY_BY_ID[country]?.costMultiplier ?? 1;
    equippedPets.forEach((petId, i) => {
      const pet = PET_BY_ID[petId];
      if (!pet) return;
      const x = playerSlotX(Math.min(7, placements.length + i)) - 14;
      units.push({
        uid: nextUid(),
        side: 'player',
        petId,
        x,
        yOff: 4,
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
      });
    });

    if (isArena) units.push(...buildOpponentTeam());

    const deskMax = isArena ? 0 : bossDeskHp(stageNum, COUNTRY_BY_ID[country]?.costMultiplier ?? 1);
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
      lastShredderSignal: shredderSignal,
      lastProgressAt: 0,
    };
    onWaveProgress(0, isArena ? 1 : waves.length);
    onShredderCharges?.(1);
  };

  useEffect(() => {
    initBattle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase === 'fighting') initBattle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase === 'fighting']);

  // ---- combat helpers ------------------------------------------------------
  const alive = (u: BattleUnit) => u.hp > 0 && !u.knockedOut;
  const foesOf = (st: NonNullable<typeof stateRef.current>, u: BattleUnit) =>
    st.units.filter((x) => x.side !== u.side && alive(x));
  const alliesOf = (st: NonNullable<typeof stateRef.current>, u: BattleUnit) =>
    st.units.filter((x) => x.side === u.side && alive(x));

  const addFloat = (st: NonNullable<typeof stateRef.current>, x: number, y: number, text: string, color: string, big = false) => {
    st.floats.push({ x, y, text, color, age: 0, big });
  };

  const damageUnit = (
    st: NonNullable<typeof stateRef.current>,
    target: BattleUnit,
    rawDmg: number,
    opts: { attacker?: BattleUnit; ranged?: boolean; empowered?: boolean; skill?: boolean } = {}
  ) => {
    if (!alive(target)) return;
    const mech = target.mech;
    // Stamp Officer shield blocks ranged basics (not empowered / skills).
    if (mech && mech.shieldHp > 0 && opts.ranged && !opts.empowered && !opts.skill) {
      mech.shieldHp -= rawDmg;
      addFloat(st, target.x, BASELINE_Y - 120, 'BLOCKED', '#E2E8F0');
      return;
    }
    let dmg = rawDmg * target.dmgTakenMult;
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
    if (target.shield > 0 && st.time < target.shieldUntil) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      dmg -= absorbed;
    }
    target.hp -= dmg;
    target.hitFlashUntil = st.time + 0.12;
    if (target.heroId) {
      const stackMana = stackManaMult(target.stacks);
      target.mana = Math.min(100, target.mana + MANA_ON_HURT * target.manaGainMult * stackMana);
      if (target.role === 'tank') target.lastHitAt = st.time;
    }
    addFloat(st, target.x, BASELINE_Y - 118, `-${Math.round(dmg)}`, target.side === 'player' ? '#FB7185' : '#FFD23F');
    if (target.hp <= 0) {
      target.hp = 0;
      target.dyingUntil = st.time + 0.55;
      if (target.heroId || target.isPet) target.knockedOut = true;
      if (target.enemyType) {
        st.kills += 1;
        const tankKill = opts.attacker?.role === 'tank';
        const g = Math.round(target.gold * (tankKill ? 1.25 : 1));
        st.goldEarned += g;
        addFloat(st, target.x, BASELINE_Y - 140, `+${formatMoney(g)}`, '#FFD23F');
        if (target.enemyType === 'audit_robot') {
          for (const u of st.units) {
            if (u.side === 'enemy' && u.uid !== target.uid && alive(u)) {
              u.stunUntil = Math.max(u.stunUntil, st.time + 0.5);
            }
          }
          addFloat(st, target.x, BASELINE_Y - 160, 'EMP!', '#22D3EE', true);
        }
      }
    }
  };

  const healUnit = (st: NonNullable<typeof stateRef.current>, target: BattleUnit, amount: number) => {
    if (!alive(target)) return;
    const healed = Math.min(target.maxHp - target.hp, amount);
    if (healed <= 0) return;
    target.hp += healed;
    addFloat(st, target.x, BASELINE_Y - 118, `+${Math.round(healed)}`, '#34D399');
  };

  const castSkill = (st: NonNullable<typeof stateRef.current>, u: BattleUnit) => {
    const hero = u.heroId ? HERO_BY_ID[u.heroId] : null;
    if (!hero) return;
    const skill = getHeroSkill(hero);
    u.mana = 0;
    u.castUntil = st.time + 0.45;
    const name = lang === 'vi' ? hero.skillNameVi : hero.skillName;
    addFloat(st, u.x, BASELINE_Y - 150, name.toUpperCase(), '#FFD23F', true);
    if (u.side === 'player') onSkillBanner(name);
    const foes = foesOf(st, u);
    const allies = alliesOf(st, u);
    const dmgBase = u.atk * ((skill.dmgPct ?? 0) / 100) * u.skillDmgMult;
    const radiusTiles = skill.radius ?? 0;
    const frontmost = (list: BattleUnit[]) =>
      list.length === 0 ? null : list.reduce((a, b) => (u.side === 'player' ? (a.x < b.x ? a : b) : a.x > b.x ? a : b));
    const applyDebuffs = (target: BattleUnit) => {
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
        target.x += (u.side === 'player' ? 1 : -1) * 2 * TILE_PX;
      }
    };

    if (skill.kind === 'heal' || (skill.healPct ?? 0) > 0) {
      const healAmt = (ally: BattleUnit) => (ally.maxHp * (skill.healPct ?? 0)) / 100 * u.healMult;
      if (radiusTiles > 0) {
        for (const a of allies) {
          if (Math.abs(a.x - u.x) <= radiusTiles * TILE_PX) healUnit(st, a, healAmt(a));
        }
      } else {
        const weakest = allies.reduce((a, b) => (a.hp / a.maxHp < b.hp / b.maxHp ? a : b), u);
        healUnit(st, weakest, healAmt(weakest));
      }
      if ((skill.buffAspdPct ?? 0) > 0) {
        for (const a of allies) {
          a.buffAspdPct = skill.buffAspdPct ?? 0;
          a.buffUntil = st.time + (skill.buffSec ?? 0);
        }
      }
      return;
    }
    if (skill.kind === 'shield') {
      u.shield = (u.maxHp * (skill.shieldPct ?? 0)) / 100;
      u.shieldUntil = st.time + (skill.shieldSec ?? 0);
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
        u.x = target.x + (u.side === 'player' ? -46 : 46);
        const crit = u.role === 'assassin' || skill.critGuaranteed;
        damageUnit(st, target, dmgBase * (crit ? u.critDmg : 1), { attacker: u, skill: true });
        applyDebuffs(target);
      }
      return;
    }
    if (skill.kind === 'multi') {
      const inRange = foes.filter((f) => Math.abs(f.x - u.x) <= Math.max(u.rangePx, 3.5 * TILE_PX));
      const pool = inRange.length > 0 ? inRange : foes;
      for (let i = 0; i < (skill.hits ?? 1) && pool.length > 0; i++) {
        const target = pool[Math.floor(Math.random() * pool.length)];
        damageUnit(st, target, dmgBase, { attacker: u, skill: true });
        applyDebuffs(target);
      }
      return;
    }
    if (skill.kind === 'aoe') {
      const center = frontmost(foes);
      if (center) {
        for (const f of foes) {
          if (Math.abs(f.x - center.x) <= radiusTiles * TILE_PX) {
            damageUnit(st, f, dmgBase, { attacker: u, skill: true });
            applyDebuffs(f);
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
    }
  };

  const spawnEnemy = (st: NonNullable<typeof stateRef.current>, type: EnemyType, hpScale = 1) => {
    const def = ENEMY_BY_ID[type];
    const elitePassive = def.isBoss ? undefined : rollElite(stageNum);
    const isElite = Boolean(elitePassive);
    const stats = getEnemyStats(def.baseHp, def.baseAtk, enemyLevel, country, isElite, def.isBoss);
    const maxHp = Math.round(stats.hp * hpScale);
    st.totalEnemyHp += maxHp;
    st.units.push({
      uid: nextUid(),
      side: 'enemy',
      enemyType: type,
      x: STAGE_W + 40 + Math.random() * 60,
      yOff: Math.random() * 10,
      homeX: STAGE_W,
      hp: maxHp,
      maxHp,
      atk: Math.round(stats.atk * (elitePassive === 'brutal' ? 1.2 : 1)),
      rangePx: Math.max(40, def.range * 42),
      aspd: 0.9,
      crit: 0,
      critDmg: 1,
      speed: def.speed * 42 * (elitePassive === 'swift' ? 1.2 : 1),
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
    });
  };

  const startWave = (st: NonNullable<typeof stateRef.current>, idx: number) => {
    st.waveIdx = idx;
    st.shredderCharges = 1;
    onShredderCharges?.(1);
    // Revive the team between waves.
    for (const u of st.units) {
      if (u.side === 'player') {
        u.hp = u.maxHp;
        u.knockedOut = false;
        u.mana = 0;
        u.stacks = 0;
        u.empowered = false;
        u.shield = 0;
        u.x = u.homeX;
      }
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
        ? lang === 'vi'
          ? 'ĐỢT KHỔNG LỒ!'
          : 'HUGE WAVE!'
        : wave.flag === 'final'
        ? lang === 'vi'
          ? 'ĐỢT CUỐI!'
          : 'FINAL WAVE!'
        : `${lang === 'vi' ? 'ĐỢT' : 'WAVE'} ${idx + 1}`;
    st.banner = label;
    st.bannerUntil = st.time + 1.6;
    onWaveProgress(idx + 1, waves.length);
    sfx.click();
  };

  const fireShredder = (st: NonNullable<typeof stateRef.current>) => {
    if (st.shredderCharges <= 0) return;
    st.shredderCharges -= 1;
    onShredderCharges?.(st.shredderCharges);
    sfx.victory();
    st.banner = lang === 'vi' ? 'MÁY HỦY TÀI LIỆU!' : 'EMERGENCY SHREDDER!';
    st.bannerUntil = st.time + 1.4;
    for (const u of st.units) {
      if (u.side !== 'enemy' || !alive(u) || u.x > STAGE_W / 2) continue;
      if (u.isBoss) {
        damageUnit(st, u, u.maxHp * SHREDDER_BOSS_HP_PCT, { skill: true });
        u.x += SHREDDER_KNOCKBACK_TILES * TILE_PX;
      } else {
        damageUnit(st, u, u.hp + u.shield + 9999, { skill: true });
      }
    }
  };

  const stepBattle = (st: NonNullable<typeof stateRef.current>, dt: number) => {
    st.time += dt;
    const time = st.time;

    // Shredder rebuy signal
    if (propsRef.current.shredderSignal !== st.lastShredderSignal) {
      st.lastShredderSignal = propsRef.current.shredderSignal;
      st.shredderCharges += 1;
      onShredderCharges?.(st.shredderCharges);
    }

    if (!isArena) {
      // Spawn queue
      while (st.spawnQueue.length > 0 && st.spawnQueue[0].at <= time) {
        const s = st.spawnQueue.shift()!;
        spawnEnemy(st, s.type, s.hpScale);
      }
      const enemiesLeft = st.units.some((u) => u.side === 'enemy' && (alive(u) || u.dyingUntil > time));
      if (!enemiesLeft && st.spawnQueue.length === 0 && !st.ended) {
        if (st.waveIdx + 1 < waves.length) {
          if (time >= st.waveDelayUntil) startWave(st, st.waveIdx + 1);
        } else if (st.waveIdx >= 0) {
          st.ended = true;
          onBattleEnd(true, st.goldEarned, st.kills, st.totalEnemyHp, st.deskMaxHp > 0 ? st.deskHp / st.deskMaxHp : 1);
          return;
        }
      }
      if (st.waveIdx < 0 && time >= st.waveDelayUntil && waves.length > 0) startWave(st, 0);
      // Shredder auto-fire at the desk line
      if (st.shredderCharges > 0 && st.units.some((u) => u.side === 'enemy' && alive(u) && u.x < SHREDDER_LINE_X)) {
        fireShredder(st);
      }
      if (st.deskHp <= 0 && !st.ended) {
        st.ended = true;
        onBattleEnd(false, st.goldEarned, st.kills, st.totalEnemyHp, 0);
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
    const robotAlive = st.units.some((u) => u.enemyType === 'audit_robot' && alive(u));
    const leaderAlive = st.units.filter((u) => u.enemyType === 'team_leader' && alive(u));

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
        const near = st.units.some((x) => x.side === 'player' && alive(x) && Math.abs(x.x - u.x) < 70);
        if (near) mech.stealthed = false;
      }
      // Boss phases
      if (mech && u.isBoss) {
        const frac = u.hp / u.maxHp;
        if (mech.bossPhase === 1 && frac < 0.66) {
          mech.bossPhase = 2;
          u.shield = u.maxHp * 0.25;
          u.shieldUntil = time + 9999;
          addFloat(st, u.x, BASELINE_Y - 170, 'PHASE 2!', '#FB7185', true);
          for (let i = 0; i < 3; i++) spawnEnemy(st, 'tax_officer', 0.6);
        } else if (mech.bossPhase === 2 && frac < 0.33) {
          mech.bossPhase = 3;
          u.speed *= 1.3;
          addFloat(st, u.x, BASELINE_Y - 170, 'PHASE 3!', '#FB7185', true);
        }
      }
      if (mech && u.enemyType === 'stamp_officer' && !mech.enraged && u.hp / u.maxHp < 0.3) {
        mech.enraged = true;
        u.speed *= 1.4;
        u.atk *= 1.4;
        addFloat(st, u.x, BASELINE_Y - 150, 'ENRAGE!', '#FB7185', true);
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
              : candidates.reduce((a, b) => (u.side === 'player' ? (a.x < b.x ? a : b) : a.x > b.x ? a : b));
        }
        const buffMult = time < u.buffUntil ? 1 + u.buffAspdPct / 100 : 1;
        u.cooldown -= dt * buffMult;
        if (target) {
          const dist = Math.abs(target.x - u.x);
          if (dist > u.rangePx) {
            // Advance (melee), leashed to own half.
            const dir = target.x > u.x ? 1 : -1;
            const leash = u.side === 'player' ? PLAYER_LEASH_X : ENEMY_LEASH_X;
            const next = u.x + dir * u.speed * slowMult * dt;
            u.x = u.side === 'player' ? Math.min(next, leash) : Math.max(next, leash);
          } else if (u.cooldown <= 0) {
            u.cooldown = 1 / Math.max(0.2, u.aspd);
            u.attackAnimUntil = time + 0.25;
            const isCrit = Math.random() < u.crit || u.empowered;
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
                for (const f of foes) damageUnit(st, f, dmg, { attacker: u, ranged, empowered: true });
              } else {
                damageUnit(st, target, dmg, { attacker: u, ranged, empowered: true });
                if (prof.splashPct > 0) {
                  for (const f of foes) {
                    if (f.uid !== target.uid && Math.abs(f.x - target.x) <= prof.splashRadiusTiles * TILE_PX) {
                      damageUnit(st, f, dmg * (prof.splashPct / 100), { attacker: u, ranged, empowered: true });
                    }
                  }
                }
                if (prof.knockback) target.x += (u.side === 'player' ? 1 : -1) * 2 * TILE_PX;
                if (prof.slowPct > 0) {
                  target.slowPct = Math.max(target.slowPct, prof.slowPct / 100);
                  target.slowUntil = time + prof.slowSec;
                }
              }
            } else if (ranged) {
              st.projectiles.push({
                x: u.x,
                y: BASELINE_Y - 80,
                targetUid: target.uid,
                dmg,
                side: u.side,
                empowered: false,
                fromUid: u.uid,
                ranged: true,
              });
              if (u.role === 'mage') {
                for (const f of foes) {
                  if (f.uid !== target.uid && Math.abs(f.x - target.x) <= MAGE_BASIC_SPLASH_TILES * TILE_PX) {
                    damageUnit(st, f, dmg * (MAGE_BASIC_SPLASH_PCT / 100), { attacker: u, ranged: true });
                  }
                }
              }
            } else {
              damageUnit(st, target, dmg, { attacker: u, ranged: false });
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
          const patrolTarget = u.homeX + Math.sin(time * 0.7 + u.homeX) * 34;
          u.x += Math.sign(patrolTarget - u.x) * Math.min(Math.abs(patrolTarget - u.x), 46 * dt);
        } else {
          u.x += (u.homeX - u.x) * Math.min(1, dt * 2);
        }
        continue;
      }

      // ---- campaign enemy AI ----
      if (u.enemyType) {
        // Team-leader heal aura
        if (leaderAlive.length > 0 && u.enemyType !== 'team_leader') {
          const near = leaderAlive.some((l) => Math.abs(l.x - u.x) < 150);
          if (near) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.04 * dt);
        }
        const auraSpeed = robotAlive && u.enemyType !== 'audit_robot' ? 1.3 : 1;
        const auraAtk = robotAlive && u.enemyType !== 'audit_robot' ? 1.25 : 1;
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
          spawnEnemy(st, 'tax_sprinter', 0.5);
        }
        // Red-tape bind
        if (mech && u.enemyType === 'red_tape_officer') {
          if (mech.bindWarnAt > 0 && time >= mech.bindWarnAt) {
            const target = st.units.find((x) => x.uid === mech.bindTargetUid && alive(x));
            if (target) {
              target.boundUntil = time + 3;
              addFloat(st, target.x, BASELINE_Y - 150, 'BOUND!', '#22D3EE', true);
            }
            mech.bindWarnAt = 0;
            mech.bindTargetUid = null;
          } else if (time >= mech.bindCooldownAt) {
            const candidates = st.units.filter((x) => x.side === 'player' && alive(x) && Math.abs(x.x - u.x) <= u.rangePx + 60);
            if (candidates.length > 0) {
              mech.bindCooldownAt = time + 6;
              mech.bindWarnAt = time + 1;
              mech.bindTargetUid = candidates[0].uid;
              u.castUntil = time + 1;
              addFloat(st, u.x, BASELINE_Y - 150, '!', '#FB7185', true);
            }
          }
        }

        // Target selection
        let target: BattleUnit | null = null;
        if (u.tauntedBy) target = st.units.find((x) => x.uid === u.tauntedBy && alive(x)) ?? null;
        if (!target) {
          const players = st.units.filter((x) => x.side === 'player' && alive(x));
          if (players.length > 0) {
            if (u.enemyType === 'undercover_auditor') {
              const backline = players.filter((p) => p.rangePx > 1.6 * TILE_PX);
              target = (backline.length > 0 ? backline : players).reduce((a, b) => (a.x < b.x ? a : b));
            } else {
              const tankNear = players.find((p) => p.role === 'tank' && Math.abs(p.x - u.x) <= TANK_AGGRO_TILES * TILE_PX);
              target = tankNear ?? players.reduce((a, b) => (Math.abs(a.x - u.x) < Math.abs(b.x - u.x) ? a : b));
            }
          }
        }

        u.cooldown -= dt * auraSpeed;
        if (target) {
          const dist = Math.abs(target.x - u.x);
          if (dist > u.rangePx) {
            u.x -= u.speed * slowMult * auraSpeed * burstMult * dt;
          } else if (u.cooldown <= 0) {
            u.cooldown = 1 / Math.max(0.2, u.aspd);
            u.attackAnimUntil = time + 0.25;
            // Tax Officer Stamp Slam / boss P3 slam
            const slamReady =
              mech &&
              ((u.enemyType === 'tax_officer' && time >= mech.slamCooldownAt) ||
                (u.isBoss && mech.bossPhase === 3 && time >= mech.slamCooldownAt));
            if (slamReady && mech) {
              mech.slamCooldownAt = time + (u.isBoss ? 4 : 5);
              const slamDmg = u.atk * (u.isBoss ? 2 : 1.5) * auraAtk;
              for (const p of st.units) {
                if (p.side === 'player' && alive(p) && Math.abs(p.x - u.x) <= 70) {
                  damageUnit(st, p, slamDmg, { attacker: u });
                  p.stunUntil = Math.max(p.stunUntil, time + 0.5);
                }
              }
              addFloat(st, u.x, BASELINE_Y - 150, 'STAMP SLAM!', '#FB7185', true);
            } else if (u.rangePx > 1.6 * TILE_PX) {
              st.projectiles.push({
                x: u.x,
                y: BASELINE_Y - 80,
                targetUid: target.uid,
                dmg: u.atk * auraAtk,
                side: 'enemy',
                empowered: false,
                fromUid: u.uid,
                ranged: true,
              });
            } else {
              let atkMult = auraAtk;
              if (u.enemyType === 'tax_officer') {
                const mates = st.units.filter((x) => x.enemyType === 'tax_officer' && x.uid !== u.uid && alive(x) && Math.abs(x.x - u.x) < 80).length;
                atkMult *= 1 + Math.min(0.25, mates * 0.05);
              }
              if (u.enemyType === 'team_leader') atkMult *= 1.1;
              damageUnit(st, target, u.atk * atkMult, { attacker: u });
            }
          }
        } else {
          // No defenders left: march on the desk.
          if (u.x > DESK_X + 30) {
            u.x -= u.speed * slowMult * auraSpeed * burstMult * dt;
          } else if (u.cooldown <= 0) {
            u.cooldown = 1 / Math.max(0.2, u.aspd);
            u.attackAnimUntil = time + 0.25;
            st.deskHp -= u.atk * auraAtk;
            addFloat(st, DESK_X, BASELINE_Y - 150, `-${Math.round(u.atk * auraAtk)}`, '#FB7185');
          }
        }
      }
    }

    // Projectiles
    st.projectiles = st.projectiles.filter((p) => {
      const target = st.units.find((x) => x.uid === p.targetUid);
      if (!target || !alive(target)) return false;
      const dir = target.x > p.x ? 1 : -1;
      p.x += dir * 420 * dt;
      if (Math.abs(target.x - p.x) < 18) {
        const attacker = st.units.find((x) => x.uid === p.fromUid);
        damageUnit(st, target, p.dmg, { attacker, ranged: p.ranged, empowered: p.empowered });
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
    const bw = 46;
    ctx.fillStyle = '#09040F';
    ctx.fillRect(cx - bw / 2 - 1, topY - 1, bw + 2, 7);
    ctx.fillStyle = u.side === 'player' ? '#34C759' : '#D92B2B';
    ctx.fillRect(cx - bw / 2, topY, Math.max(0, bw * Math.max(0, u.hp / u.maxHp)), 5);
    if (u.shield > 0) {
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(cx - bw / 2, topY, Math.min(bw, (bw * u.shield) / u.maxHp), 2);
    }
    if (u.heroId) {
      ctx.fillStyle = '#09040F';
      ctx.fillRect(cx - bw / 2 - 1, topY + 6, bw + 2, 5);
      ctx.fillStyle = '#1CCAD8';
      ctx.fillRect(cx - bw / 2, topY + 7, bw * Math.min(1, u.mana / 100), 3);
      for (let i = 0; i < Math.min(5, u.stacks); i++) {
        ctx.fillStyle = u.empowered ? '#FF7A00' : '#FFD23F';
        ctx.fillRect(cx - 14 + i * 6, topY - 7, 5, 4);
      }
    }
  };

  const drawUnit = (ctx: CanvasRenderingContext2D, st: NonNullable<typeof stateRef.current>, u: BattleUnit) => {
    const time = st.time;
    const baseY = BASELINE_Y + u.yOff;
    const flying = u.enemyType ? isFlying(u.enemyType) : false;
    const drawY = flying ? baseY - 56 : baseY;
    const knocked = u.knockedOut || u.hp <= 0;
    const casting = time < u.castUntil;
    const attacking = time < u.attackAnimUntil;
    const stunned = time < u.stunUntil || time < u.boundUntil;
    const moving = alive(u) && !attacking && !casting && !stunned;

    let drewSprite = false;
    if (u.heroId) {
      const pose = selectPose({
        dying: knocked && u.dyingUntil > 0,
        knockedOut: knocked,
        stunned,
        casting,
        castPhase: casting ? 1 - (u.castUntil - time) / 0.45 : 0,
        attacking,
        attackPhase: attacking ? 1 - (u.attackAnimUntil - time) / 0.25 : 0,
        arena: true,
      });
      const path = heroSpritePath(u.heroId, pose);
      if (path) {
        // Player team faces right (arena pose as-is); opponents face left.
        drewSprite = drawSprite(ctx, path, u.x, drawY, 128, u.side === 'enemy', knocked ? 0.85 : 1);
      }
      if (!drewSprite) {
        const hero = HERO_BY_ID[u.heroId];
        drawHeroStandingAt(ctx, u.x, drawY, 2.7, hero.appearance, time, {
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
          dir: u.side === 'player' ? 1 : -1,
        });
        drewSprite = true; // bars drawn by fallback
      }
    } else if (u.enemyType) {
      const def = ENEMY_BY_ID[u.enemyType];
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
      const h = u.isBoss ? 168 : u.isElite ? 140 : 120;
      if (path) {
        drewSprite = drawSprite(ctx, path, u.x, drawY, h, false, u.mech?.stealthed ? 0.4 : 1);
      }
      if (!drewSprite) {
        drawEnemySpriteAt(ctx, u.x, drawY, 2.5, u.enemyType, def.suitColor, def.accentColor, time, {
          hpRatio: Math.max(0, u.hp / u.maxHp),
          isBoss: u.isBoss,
          hitFlash: time < u.hitFlashUntil,
          flip: true,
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
        drewSprite = drawSprite(ctx, spritePath(folder, 'full-body'), u.x, drawY, 64, false, 1);
      }
      if (!drewSprite) {
        drawPetSpriteAt(ctx, u.x, drawY, 2.2, u.petId, time);
        drewSprite = true;
      }
    }
    drawBars(ctx, u, u.x, drawY - (u.isBoss ? 178 : 138));
  };

  const drawScene = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const st = stateRef.current;
    if (!st) return;
    const scale = Math.max(0.4, Math.min(w / STAGE_W, h / STAGE_H, 1.6));
    const ox = (w - STAGE_W * scale) / 2;
    const oy = (h - STAGE_H * scale) / 2;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // Backdrop: office wall + floor (flat stage)
    const wallGrad = ctx.createLinearGradient(0, 0, 0, BASELINE_Y);
    wallGrad.addColorStop(0, '#2B1B45');
    wallGrad.addColorStop(1, '#1B1030');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, STAGE_W, BASELINE_Y);
    ctx.fillStyle = '#3A2A18';
    ctx.fillRect(0, BASELINE_Y, STAGE_W, STAGE_H - BASELINE_Y);
    ctx.fillStyle = '#54391F';
    ctx.fillRect(0, BASELINE_Y, STAGE_W, 6);
    // Windows + country sign
    ctx.fillStyle = '#16283F';
    for (let i = 0; i < 5; i++) ctx.fillRect(140 + i * 170, 60, 110, 130);
    ctx.fillStyle = '#1E3A5C';
    for (let i = 0; i < 5; i++) ctx.fillRect(146 + i * 170, 66, 98, 118);
    ctx.fillStyle = '#FFD23F';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    const cDef = COUNTRY_BY_ID[country];
    ctx.fillText(`${cDef?.flag ?? ''} ${lang === 'vi' ? cDef?.nameVi ?? '' : cDef?.name ?? ''}`, STAGE_W / 2, 40);

    // Boss desk (campaign): the lose condition, at the left end.
    if (!isArena) {
      ctx.fillStyle = '#4A2C14';
      ctx.fillRect(DESK_X - 52, BASELINE_Y - 58, 104, 58);
      ctx.fillStyle = '#6B4220';
      ctx.fillRect(DESK_X - 58, BASELINE_Y - 66, 116, 12);
      ctx.fillStyle = '#FFD23F';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('👑', DESK_X, BASELINE_Y - 76);
      // Desk HP bar
      const bw = 120;
      ctx.fillStyle = '#09040F';
      ctx.fillRect(DESK_X - bw / 2 - 1, BASELINE_Y - 104, bw + 2, 10);
      ctx.fillStyle = st.deskHp / Math.max(1, st.deskMaxHp) > 0.35 ? '#34C759' : '#D92B2B';
      ctx.fillRect(DESK_X - bw / 2, BASELINE_Y - 103, bw * Math.max(0, st.deskHp / Math.max(1, st.deskMaxHp)), 8);
      // Shredder line marker
      ctx.strokeStyle = st.shredderCharges > 0 ? 'rgba(255,210,63,0.7)' : 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(SHREDDER_LINE_X, BASELINE_Y - 190);
      ctx.lineTo(SHREDDER_LINE_X, BASELINE_Y + 14);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#FFD23F';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('🗑️', SHREDDER_LINE_X, BASELINE_Y - 196);
    }

    // Prepare-phase slot markers
    if (propsRef.current.phase === 'prepare') {
      const placedSlots = new Set(propsRef.current.placements.map((p) => p.slot));
      for (let s = 0; s < 8; s++) {
        const x = playerSlotX(s);
        ctx.strokeStyle = placedSlots.has(s) ? 'rgba(52,199,89,0.9)' : 'rgba(255,210,63,0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x, BASELINE_Y + 6, 26, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#FFD23F';
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText(String(s + 1), x, BASELINE_Y + 26);
      }
    }

    // Units sorted by yOff (depth)
    const sorted = [...st.units].sort((a, b) => a.yOff - b.yOff);
    for (const u of sorted) drawUnit(ctx, st, u);

    // Projectiles
    for (const p of st.projectiles) {
      ctx.fillStyle = p.side === 'player' ? '#7DD3FC' : '#FB7185';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floats
    ctx.textAlign = 'center';
    for (const f of st.floats) {
      ctx.font = f.big ? 'bold 26px sans-serif' : 'bold 17px sans-serif';
      ctx.fillStyle = f.color;
      ctx.globalAlpha = Math.max(0, 1 - f.age / 0.9);
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    // Banner
    if (st.banner && st.time < st.bannerUntil) {
      ctx.font = 'bold 44px sans-serif';
      ctx.fillStyle = '#FFD23F';
      ctx.strokeStyle = '#09040F';
      ctx.lineWidth = 6;
      ctx.strokeText(st.banner, STAGE_W / 2, 150);
      ctx.fillText(st.banner, STAGE_W / 2, 150);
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
        const rawDt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const st = stateRef.current;
        if (st && propsRef.current.phase === 'fighting' && !st.ended) {
          stepBattle(st, rawDt * propsRef.current.speedMult);
        } else if (st) {
          st.time += rawDt; // idle animation in prepare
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
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = rect.width * dpr;
    const H = rect.height * dpr;
    const scale = Math.max(0.4, Math.min(W / STAGE_W, H / STAGE_H, 1.6));
    const ox = (W - STAGE_W * scale) / 2;
    const x = ((e.clientX - rect.left) * dpr - ox) / scale;
    let best = -1;
    let bestDist = 60;
    for (let s = 0; s < 8; s++) {
      const d = Math.abs(playerSlotX(s) - x);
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
      aria-label={lang === 'vi' ? 'Sân đấu' : 'Battle stage'}
    />
  );
};
