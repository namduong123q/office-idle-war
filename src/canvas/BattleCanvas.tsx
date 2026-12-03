import React, { useEffect, useRef } from 'react';
import {
  BattlePlacement,
  CountryId,
  EnemyType,
  Language,
  OwnedHero,
  StageWave,
} from '../types/game';
import { getEnemyFullStats, getHeroCombatStats } from '../utils/balance';
import { HERO_BY_ID } from '../data/heroes';
import { ENEMY_BY_ID } from '../data/enemies';
import { CharStats, MANA_ON_HIT_DEALT, MANA_ON_HIT_TAKEN, MANA_REGEN_PER_SEC, PassiveDef, ROLE_SKILL, SHEET_ENEMIES, SHEET_PET, SHEET_STAFF, SkillDef, statsAtLevel } from '../data/combatStats';
import { applyDamage, gainMana, healAmount, magicDamage, physicalDamage, pickEnemyTarget, pickStaffTarget, shieldAmount } from '../utils/combat';
import { skillName } from '../data/descriptions';
import { COUNTRY_BY_ID } from '../data/countries';
import { gridToScreen, screenToGrid, TILE_H, TILE_W } from './isoMath';
import {
  drawBattleFloorRug,
  drawBossDesk,
  drawCountryPlateau,
  drawEnemySprite,
  drawFloorSlabEdge,
  drawFloorTile,
  drawForegroundSilhouettes,
  drawHeroStanding,
  drawOfficeBackWalls,
  drawOfficeProps,
} from './pixelSprites';
import { resolveArenaFacing } from './facing';
import { sfx } from '../utils/sound';

interface BattleUnit {
  uid: string;
  heroId: string;
  role: string;
  gx: number;
  gy: number;
  hp: number;
  maxHp: number;
  baseHp: number;
  stats: CharStats;
  skill: SkillDef;
  passive: PassiveDef;
  mana: number;
  manaCap: number;
  stacks: number;
  cooldown: number;
  shield: number;
  shieldUntil: number;
  boundUntil: number;
  isAttackingUntil: number;
  stunUntil: number;
  slowUntil: number;
  slowPct: number;
  aspdBuffUntil: number;
  aspdBuffPct: number;
  roomDmgBuffPct: number;
  roomDmgBuffUntil: number;
  roomDmgStacks: number;
  hitStacks: number;
  hitCount: number;
  passiveTimer: number;
  empoweredNext: boolean;
  stealthUntil: number;
  reviveUsed: boolean;
  reviveAt: number;
  killDmgBonusPct: number;
  targetUid: string;
}

interface BattleEnemy {
  uid: string;
  type: EnemyType;
  gx: number;
  gy: number;
  hp: number;
  maxHp: number;
  stats: CharStats;
  skill: SkillDef;
  passive: PassiveDef;
  mana: number;
  manaCap: number;
  cooldown: number;
  buffed: boolean;
  slowUntil: number;
  slowPct: number;
  stunUntil: number;
  isBoss: boolean;
  bossPhase: number;
  phaseDmgPct: number;
  marks: number;
  bugs: number;
  coinHits: number;
  markUntil: number;
  markPct: number;
  shredUntil: number;
  shredPct: number;
  stealthUntil: number;
  firstHitDone: boolean;
  hitCount: number;
  stunImmuneUntil: number;
}

interface BattleZone {
  gx: number;
  gy: number;
  radius: number;
  until: number;
  tickSec: number;
  nextTick: number;
  side: 'staff' | 'enemy';
  tickPctAtk: number;
  tickPctMatk: number;
  slowPct: number;
  shredPct: number;
  pull: boolean;
  sourceStats: CharStats;
  sourceUid: string;
  allyDmgBuffPct: number;
  allyCritBuffPct: number;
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
  isArena?: boolean;
  arenaEnemyTeam?: BattlePlacement[];
  speedMult: 1 | 2;
  shredderSignal: number;
  onTileClickPrepare: (gx: number, gy: number) => void;
  onBattleEnd: (won: boolean, goldEarned: number, bossHpPct: number) => void;
  onSkillBanner: (text: string) => void;
  onWaveProgress: (currentWave: number, totalWaves: number) => void;
  petCatLevel?: number;
}

export const PLACEABLE_TILES: { gx: number; gy: number }[] = [
  { gx: -2, gy: -1 },
  { gx: -2, gy: 0 },
  { gx: -2, gy: 1 },
  { gx: -1, gy: -2 },
  { gx: -1, gy: -1 },
  { gx: -1, gy: 1 },
  { gx: -1, gy: 2 },
  { gx: 0, gy: -2 },
  { gx: 0, gy: -1 },
  { gx: 0, gy: 1 },
  { gx: 0, gy: 2 },
  { gx: 1, gy: -1 },
  { gx: 1, gy: 0 },
  { gx: 1, gy: 1 },
];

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
  isArena,
  arenaEnemyTeam,
  speedMult,
  shredderSignal,
  onTileClickPrepare,
  onBattleEnd,
  onSkillBanner,
  onWaveProgress,
  petCatLevel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<{
    units: BattleUnit[];
    enemies: BattleEnemy[];
    bossHp: number;
    bossMaxHp: number;
    waveIdx: number;
    waveTimer: number;
    elapsed: number;
    goldEarned: number;
    finished: boolean;
    shredderUsed: boolean;
    projectiles: { x: number; y: number; tx: number; ty: number; p: number; color: string }[];
    floats: { x: number; y: number; text: string; color: string; age: number }[];
    rings: { x: number; y: number; r: number; color: string; age: number }[];
    zones: BattleZone[];
    coins: { gx: number; gy: number; value: number }[];
  }>({
    units: [],
    enemies: [],
    bossHp: 600,
    bossMaxHp: 600,
    waveIdx: 0,
    waveTimer: 0.6,
    elapsed: 0,
    goldEarned: 0,
    finished: false,
    shredderUsed: false,
    projectiles: [],
    floats: [],
    rings: [],
    zones: [],
    coins: [],
  });

  useEffect(() => {
    if (phase !== 'fighting') return;

    const units: BattleUnit[] = placements.map((pl, idx) => {
      const def = HERO_BY_ID[pl.heroId];
      const owned = ownedHeroes[pl.heroId];
      const stats = getHeroCombatStats(def, owned, relics as any);
      const sheet = SHEET_STAFF[pl.heroId];
      return {
        uid: `u_${idx}_${pl.heroId}`,
        heroId: pl.heroId,
        role: def.role,
        gx: pl.gx,
        gy: pl.gy,
        hp: stats.hp,
        maxHp: stats.hp,
        baseHp: sheet ? sheet.stats.hp : stats.hp,
        stats: stats.full,
        skill: sheet ? sheet.skill : ROLE_SKILL[def.role],
        passive: sheet ? sheet.passive : { id: 'none' },
        mana: 0,
        manaCap: stats.manaCap,
        stacks: 0,
        cooldown: 0.2,
        shield: 0,
        shieldUntil: 0,
        boundUntil: 0,
        isAttackingUntil: 0,
        stunUntil: 0,
        slowUntil: 0,
        slowPct: 0,
        aspdBuffUntil: 0,
        aspdBuffPct: 0,
        roomDmgBuffPct: 0,
        roomDmgBuffUntil: 0,
        roomDmgStacks: 0,
        hitStacks: 0,
        hitCount: 0,
        passiveTimer: 0,
        empoweredNext: false,
        stealthUntil: 0,
        reviveUsed: false,
        reviveAt: 0,
        killDmgBonusPct: 0,
        targetUid: '',
      };
    });

    if (propsRef.current.petCatLevel && propsRef.current.petCatLevel > 0) {
      const catStats = statsAtLevel(SHEET_PET.stats, Math.min(20, propsRef.current.petCatLevel));
      units.push({
        uid: 'u_pet_cat', heroId: 'office_cat', role: 'support',
        gx: -1.5, gy: 2.2, hp: catStats.hp, maxHp: catStats.hp, baseHp: SHEET_PET.stats.hp,
        stats: catStats, skill: SHEET_PET.skill, passive: SHEET_PET.passive,
        mana: 0, manaCap: catStats.manaCap, stacks: 0, cooldown: 0.2, shield: 0, shieldUntil: 0,
        boundUntil: 0, isAttackingUntil: 0, stunUntil: 0, slowUntil: 0, slowPct: 0,
        aspdBuffUntil: 0, aspdBuffPct: 0, roomDmgBuffPct: 0, roomDmgBuffUntil: 0, roomDmgStacks: 0,
        hitStacks: 0, hitCount: 0, passiveTimer: 0, empoweredNext: false, stealthUntil: 0,
        reviveUsed: false, reviveAt: 0, killDmgBonusPct: 0, targetUid: '',
      });
    }
    const initialEnemies: BattleEnemy[] = [];
    if (isArena && arenaEnemyTeam) {
      arenaEnemyTeam.forEach((op, idx) => {
        const def = HERO_BY_ID[op.heroId];
        const stats = getHeroCombatStats(def, {
          heroId: op.heroId,
          level: Math.max(1, enemyLevel),
          stars: 1,
          shards: 0,
        });
        const arenaType: EnemyType =
          def.role === 'tank' ? 'senior_inspector' : def.role === 'mage' ? 'audit_drone' : 'tax_officer';
        const sheetE = SHEET_ENEMIES[arenaType];
        initialEnemies.push({
          uid: `ae_${idx}`,
          type: arenaType,
          gx: 2.8 - (idx % 2) * 0.7,
          gy: -1.5 + idx * 0.75,
          hp: stats.hp,
          maxHp: stats.hp,
          stats: stats.full,
          skill: { id: 'none' },
          passive: sheetE ? sheetE.passive : { id: 'none' },
          mana: 0,
          manaCap: stats.manaCap,
          cooldown: 0.4,
          buffed: false,
          slowUntil: 0,
          slowPct: 0,
          stunUntil: 0,
          isBoss: false,
          bossPhase: 1,
          phaseDmgPct: 0,
          marks: 0,
          bugs: 0,
          coinHits: 0,
          markUntil: 0,
          markPct: 0,
          shredUntil: 0,
          shredPct: 0,
          stealthUntil: 0,
          firstHitDone: true,
          hitCount: 0,
          stunImmuneUntil: 0,
        });
      });
    }

    stateRef.current = {
      units,
      enemies: initialEnemies,
      bossHp: 600 + enemyLevel * 30,
      bossMaxHp: 600 + enemyLevel * 30,
      waveIdx: isArena ? 1 : 0,
      waveTimer: 0.8,
      elapsed: 0,
      goldEarned: 0,
      finished: false,
      shredderUsed: false,
      projectiles: [],
      floats: [],
      rings: [],
      zones: [],
      coins: [],
    };
    onWaveProgress(isArena ? 1 : 0, isArena ? 1 : waves.length);
  }, [phase]);

  useEffect(() => {
    if (shredderSignal <= 0 || phase !== 'fighting') return;
    const st = stateRef.current;
    if (st.shredderUsed) return;
    st.shredderUsed = true;
    sfx.skill();
    onSkillBanner(lang === 'vi' ? 'MÁY HỦY TÀI LIỆU KHẨN CẤP!' : 'EMERGENCY PAPER SHREDDER!');
    for (const e of st.enemies) {
      const dmg = Math.round(e.maxHp * 0.55);
      e.hp -= dmg;
      const pt = gridToScreen(e.gx, e.gy);
      st.floats.push({ x: pt.x, y: pt.y - 35, text: `-${dmg}`, color: '#F97316', age: 0 });
    }
  }, [shredderSignal, phase, lang]);

  const propsRef = useRef({
    country,
    lang,
    phase,
    placements,
    selectedHeroToPlace,
    waves,
    enemyLevel,
    isArena,
    speedMult,
    onBattleEnd,
    onSkillBanner,
    onWaveProgress,
    petCatLevel,
  });
  propsRef.current = {
    country,
    lang,
    phase,
    placements,
    selectedHeroToPlace,
    waves,
    enemyLevel,
    isArena,
    speedMult,
    onBattleEnd,
    onSkillBanner,
    onWaveProgress,
    petCatLevel,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const {
        country: curCountry,
        phase: curPhase,
        placements: curPlacements,
        waves: curWaves,
        enemyLevel: curLv,
        isArena: arenaMode,
        speedMult: spdM,
      } = propsRef.current;

      const dt = rawDt * (curPhase === 'fighting' ? spdM : 1);
      const timeSec = now / 1000;

      const parent = canvas.parentElement;
      if (parent) {
        const dpr = window.devicePixelRatio || 1;
        const w = parent.clientWidth;
        const h = parent.clientHeight;
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      const viewW = canvas.clientWidth;
      const viewH = canvas.clientHeight;
      const st = stateRef.current;

      if (curPhase === 'fighting' && !st.finished) {
        st.elapsed += dt;
        const now = st.elapsed;
        const cLang = propsRef.current.lang;

        const floatAt = (gx: number, gy: number, text: string, color: string, dy = -30) => {
          const pt = gridToScreen(gx, gy);
          st.floats.push({ x: pt.x, y: pt.y + dy, text, color, age: 0 });
        };
        const effArmor = (e: BattleEnemy) => Math.max(0, e.stats.armor * (1 - (now < e.shredUntil ? e.shredPct / 100 : 0)));
        const effMr = (e: BattleEnemy) => e.stats.mr;
        const markMult = (e: BattleEnemy) => 1 + (now < e.markUntil ? e.markPct / 100 : 0);
        const unitDmgMult = (u: BattleUnit) => {
          let m = 1 + u.killDmgBonusPct / 100;
          if (now < u.roomDmgBuffUntil) m *= 1 + (u.roomDmgBuffPct * u.roomDmgStacks) / 100;
          const ps = u.passive;
          if (ps.lowHpDmgBuffPct && u.hp / u.maxHp < (ps.lowHpThresholdPct ?? 40) / 100) m *= 1 + ps.lowHpDmgBuffPct / 100;
          for (const z of st.zones) {
            if (z.side === 'staff' && now < z.until && Math.hypot(z.gx - u.gx, z.gy - u.gy) <= z.radius) m *= 1 + z.allyDmgBuffPct / 100;
          }
          return m;
        };
        const unitCrit = (u: BattleUnit) => {
          let c = u.stats.crit;
          for (const z of st.zones) {
            if (z.side === 'staff' && now < z.until && Math.hypot(z.gx - u.gx, z.gy - u.gy) <= z.radius) c += z.allyCritBuffPct / 100;
          }
          return Math.min(0.6, c);
        };
        const unitAspd = (u: BattleUnit) => {
          let a = u.stats.aspd;
          if (now < u.aspdBuffUntil) a *= 1 + u.aspdBuffPct / 100;
          if (u.passive.hitAspdStackPct) a *= 1 + (u.passive.hitAspdStackPct * u.hitStacks) / 100;
          if (now < u.slowUntil) a *= 1 - u.slowPct / 100;
          if (now < u.boundUntil) a *= 0.55;
          return a;
        };

        const damageEnemy = (src: BattleUnit, e: BattleEnemy, pct: number, kind: 'physical' | 'magic', guaranteedCrit = false): number => {
          if (e.hp <= 0) return 0;
          const mult = unitDmgMult(src) * markMult(e);
          const res = kind === 'physical'
            ? physicalDamage(src.stats.atk * mult, pct, effArmor(e), src.stats.pen, unitCrit(src), Math.random, guaranteedCrit)
            : magicDamage(src.stats.matk * mult, pct, effMr(e), src.stats.mpen, unitCrit(src), Math.random, guaranteedCrit);
          e.hp -= res.amount;
          floatAt(e.gx, e.gy, `-${res.amount}${res.isCrit ? '!' : ''}`, res.isCrit ? '#FB923C' : '#FACC15', res.isCrit ? -36 : -30);
          gainMana(src, MANA_ON_HIT_DEALT);
          if (src.passive.lifestealPct && src.hp / src.maxHp < (src.passive.lowHpThresholdPct ?? 40) / 100) {
            const heal = Math.round(res.amount * (src.passive.lifestealPct / 100));
            src.hp = Math.min(src.maxHp, src.hp + heal);
            if (heal > 0) floatAt(src.gx, src.gy, `+${heal}`, '#4ADE80');
          }
          if (e.hp <= 0) onEnemyKilled(src, e);
          return res.amount;
        };

        const damageUnit = (e: BattleEnemy, u: BattleUnit, pct: number, kind: 'physical' | 'magic', multOverride?: number): number => {
          if (u.hp <= 0) return 0;
          let mult = (multOverride ?? 1) * (1 + e.phaseDmgPct / 100) * (e.buffed ? 1 + (e.passive.auraDmgPct ?? 10) / 100 : 1);
          if (e.passive.firstHitMult && !e.firstHitDone) { mult *= e.passive.firstHitMult; e.firstHitDone = true; }
          if (e.passive.bossBurnPct && e.hp / e.maxHp < (e.passive.bossBurnThresholdPct ?? 30) / 100 && kind === 'physical') {
            const burn = magicDamage(e.stats.matk, e.passive.bossBurnPct * 4, u.stats.mr, e.stats.mpen, 0);
            applyDamage(u, burn.amount);
          }
          const res = kind === 'physical'
            ? physicalDamage(e.stats.atk * mult, pct, u.stats.armor, e.stats.pen, e.stats.crit)
            : magicDamage(e.stats.matk * mult, pct, u.stats.mr, e.stats.mpen, e.stats.crit);
          const dealt = applyDamage(u, res.amount);
          floatAt(u.gx, u.gy, `-${res.amount}`, '#EF4444', -26);
          gainMana(u, MANA_ON_HIT_TAKEN);
          if (u.hp <= 0) onUnitDown(u);
          return dealt;
        };

        const healUnit = (healer: BattleUnit, target: BattleUnit, pctMatk: number, pctMaxHp = 0, pctMissing = 0) => {
          if (target.hp <= 0) return;
          const heal = healAmount(healer.stats.matk, pctMatk, target.maxHp, target.hp, pctMaxHp, pctMissing);
          target.hp = Math.min(target.maxHp, target.hp + heal);
          if (heal > 0) floatAt(target.gx, target.gy, `+${heal}`, '#4ADE80', -32);
        };

        const onEnemyKilled = (src: BattleUnit | null, e: BattleEnemy) => {
          st.goldEarned += ENEMY_BY_ID[e.type].goldReward;
          if (e.passive.deathStunAlliesSec) {
            for (const o of st.enemies) {
              if (o !== e && o.hp > 0 && Math.hypot(o.gx - e.gx, o.gy - e.gy) <= (e.passive.auraRadius ?? 3)) {
                o.stunUntil = now + (e.passive.deathStunAlliesSec ?? 0.5);
              }
            }
          }
          if (src) {
            const ps = src.passive;
            if (ps.killHealPctMaxHp) healUnit(src, src, 0, ps.killHealPctMaxHp);
            if (ps.killMoveBuffPct) { src.aspdBuffPct = Math.max(src.aspdBuffPct, ps.killMoveBuffPct); src.aspdBuffUntil = now + (ps.killMoveBuffSec ?? 2); }
            if (ps.stealthSec) src.stealthUntil = now + ps.stealthSec;
            if (ps.killDmgStackPct) src.killDmgBonusPct = Math.min(ps.killDmgStackMaxPct ?? 20, src.killDmgBonusPct + ps.killDmgStackPct);
            if (ps.coinDropChance && Math.random() * 100 < ps.coinDropChance) {
              st.coins.push({ gx: e.gx, gy: e.gy, value: 3 });
            }
          }
          // Team Spirit room morale: any ally kill buffs the room
          for (const u of st.units) {
            if (u.hp > 0 && u.passive.killRoomDmgBuffPct) {
              u.roomDmgBuffPct = u.passive.killRoomDmgBuffPct;
              u.roomDmgStacks = Math.min(u.passive.killRoomDmgBuffStacks ?? 5, u.roomDmgStacks + 1);
              u.roomDmgBuffUntil = now + (u.passive.killRoomDmgBuffSec ?? 5);
            }
          }
        };

        const onUnitDown = (u: BattleUnit) => {
          if (u.passive.reviveOnce && !u.reviveUsed) {
            u.reviveUsed = true;
            u.hp = 1;
            u.reviveAt = now + 3;
            u.stealthUntil = now + 3;
            floatAt(u.gx, u.gy, cLang === 'vi' ? 'CHÍN MẠNG!' : 'NINE LIVES!', '#4ADE80', -36);
          }
        };

        const castSkill = (u: BattleUnit, target: BattleEnemy | null) => {
          const sk = u.skill;
          u.mana = 0;
          u.stacks = 0;
          sfx.skill();
          const def = HERO_BY_ID[u.heroId];
          const hName = u.heroId === 'office_cat' ? (cLang === 'vi' ? SHEET_PET.nameVi : SHEET_PET.nameEn) : cLang === 'vi' && def.nameVi ? def.nameVi : def.name;
          const sName = SHEET_STAFF[u.heroId] || u.heroId === 'office_cat' ? skillName(sk.id, cLang) : (cLang === 'vi' ? def.skillNameVi : def.skillName);
          propsRef.current.onSkillBanner(`${hName}: ${sName}!`);
          const sp = gridToScreen(u.gx, u.gy);
          st.rings.push({ x: sp.x, y: sp.y, r: 10, color: '#FACC15', age: 0 });
          if (u.passive.empoweredNextPct) u.empoweredNext = true;

          const aliveEnemies = st.enemies.filter((e) => e.hp > 0);
          const aliveUnits = st.units.filter((x) => x.hp > 0);
          const lowestAlly = [...aliveUnits].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];

          if (sk.coins && sk.dmgPctAtk) {
            for (let i = 0; i < sk.coins && aliveEnemies.length > 0; i++) {
              const e = aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)];
              if (e.hp <= 0) continue;
              e.coinHits += 1;
              damageEnemy(u, e, sk.dmgPctAtk, 'physical');
              if (sk.stunCoinThreshold && e.coinHits >= sk.stunCoinThreshold && sk.stunSec) {
                e.stunUntil = now + sk.stunSec;
                e.coinHits = 0;
              }
            }
            return;
          }
          if (sk.healPctMatk || sk.healPctMaxHp || sk.healPctMissingHp) {
            if (sk.radius) {
              for (const a of aliveUnits) healUnit(u, a, sk.healPctMatk ?? 0, sk.healPctMaxHp ?? 0, sk.healPctMissingHp ?? 0);
            } else if (lowestAlly) {
              healUnit(u, lowestAlly, sk.healPctMatk ?? 0, sk.healPctMaxHp ?? 0, sk.healPctMissingHp ?? 0);
            }
          }
          if (sk.shieldFlatBase || sk.shieldPctMaxHp) {
            u.shield = Math.max(u.shield, shieldAmount(u.maxHp, u.baseHp, sk.shieldFlatBase ?? 0, sk.shieldPctMaxHp ?? 0));
            u.shieldUntil = now + (sk.shieldSec ?? 4);
            floatAt(u.gx, u.gy, cLang === 'vi' ? 'LÁ CHẮN!' : 'SHIELD!', '#E5E7EB', -34);
          }
          if (sk.selfAspdBuffPct) { u.aspdBuffPct = sk.selfAspdBuffPct; u.aspdBuffUntil = now + (sk.selfAspdBuffSec ?? 3); }
          if (sk.durationSec && (sk.tickPctAtk || sk.tickPctMatk || sk.allyDmgBuffPct || sk.slowPct)) {
            st.zones.push({
              gx: target ? target.gx : u.gx, gy: target ? target.gy : u.gy,
              radius: sk.radius ?? 2.2, until: now + sk.durationSec,
              tickSec: sk.tickSec ?? 0.5, nextTick: now + (sk.tickSec ?? 0.5),
              side: 'staff', tickPctAtk: sk.tickPctAtk ?? 0, tickPctMatk: sk.tickPctMatk ?? 0,
              slowPct: sk.slowPct ?? 0, shredPct: sk.enemyArmorShredPct ?? 0,
              pull: sk.id === 'paper_storm', sourceStats: u.stats, sourceUid: u.uid,
              allyDmgBuffPct: sk.allyDmgBuffPct ?? 0, allyCritBuffPct: sk.allyCritBuffPct ?? 0,
            });
          }
          if (sk.dmgPctAtk || sk.dmgPctMatk) {
            const kind: 'physical' | 'magic' = sk.dmgPctMatk ? 'magic' : 'physical';
            const pct = sk.dmgPctMatk ?? sk.dmgPctAtk ?? 100;
            const hits = sk.hits ?? 1;
            const targets = sk.radius && target
              ? aliveEnemies.filter((e) => Math.hypot(e.gx - target.gx, e.gy - target.gy) <= (sk.radius ?? 0))
              : target ? [target] : [];
            for (const e of targets) {
              for (let h = 0; h < hits; h++) {
                if (e.hp <= 0) break;
                const hpBefore = e.hp;
                damageEnemy(u, e, pct * (h === hits - 1 && sk.lastHitMult ? sk.lastHitMult : 1), kind, sk.guaranteedCrit);
                if (sk.stunSec && e.hp > 0) e.stunUntil = now + sk.stunSec;
                if (sk.markDmgTakenPct && e.hp > 0) { e.markPct = sk.markDmgTakenPct; e.markUntil = now + (sk.markSec ?? 3); }
                if (hpBefore > 0 && e.hp <= 0 && sk.manaRefundPctOnKill) {
                  u.mana = Math.min(u.manaCap, u.mana + (u.manaCap * sk.manaRefundPctOnKill) / 100);
                }
              }
            }
          }
        };

        const castEnemySkill = (e: BattleEnemy) => {
          const sk = e.skill;
          e.mana = 0;
          sfx.skill();
          const targets = st.units.filter((u) => u.hp > 0);
          if (targets.length === 0) return;
          // densest cluster center
          let cx = targets[0].gx, cy = targets[0].gy, best = -1;
          for (const t of targets) {
            const n = targets.filter((o) => Math.hypot(o.gx - t.gx, o.gy - t.gy) <= (sk.radius ?? 2)).length;
            if (n > best) { best = n; cx = t.gx; cy = t.gy; }
          }
          if (sk.dmgPctAtk) {
            for (const u of targets) {
              if (Math.hypot(u.gx - cx, u.gy - cy) <= (sk.radius ?? 2)) {
                damageUnit(e, u, sk.dmgPctAtk, 'physical');
                if (sk.stunSec && u.hp > 0) u.stunUntil = now + sk.stunSec;
              }
            }
          }
          if (sk.durationSec) {
            st.zones.push({
              gx: cx, gy: cy, radius: sk.radius ?? 1.8, until: now + sk.durationSec,
              tickSec: sk.tickSec ?? 0.5, nextTick: now + (sk.tickSec ?? 0.5),
              side: 'enemy', tickPctAtk: sk.tickPctAtk ?? 0, tickPctMatk: sk.tickPctMatk ?? 0,
              slowPct: 0, shredPct: 0, pull: sk.id === 'shredder_vortex',
              sourceStats: e.stats, sourceUid: e.uid, allyDmgBuffPct: 0, allyCritBuffPct: 0,
            });
          }
          floatAt(cx, cy, cLang === 'vi' ? 'ĐẶC KỸ!' : 'SPECIAL!', '#F87171', -40);
        };

        // --- waves ---
        if (!arenaMode && st.waveIdx < curWaves.length) {
          st.waveTimer -= dt;
          if (st.waveTimer <= 0) {
            const wave = curWaves[st.waveIdx];
            st.waveIdx += 1;
            propsRef.current.onWaveProgress(st.waveIdx, curWaves.length);
            st.waveTimer = wave.delaySec;
            for (const u of st.units) { u.mana = 0; u.stacks = 0; u.hitStacks = 0; }
            let idx = 0;
            for (const group of wave.enemies) {
              const def = ENEMY_BY_ID[group.type];
              const eStats = getEnemyFullStats(group.type, def.baseHp, def.baseAtk, curLv, curCountry, def.isElite, def.isBoss);
              const sheetE = SHEET_ENEMIES[group.type];
              for (let c = 0; c < group.count; c++) {
                const isTunnel = group.type === 'tunnel_auditor';
                const sx = isTunnel ? 1.8 : 3.2;
                const sy = isTunnel ? (idx % 2 === 0 ? 1 : -1) * 1.1 : -2.2 + (idx % 5) * 1.1;
                st.enemies.push({
                  uid: `e_${st.waveIdx}_${idx}_${Math.random()}`,
                  type: group.type, gx: sx, gy: sy,
                  hp: eStats.hp, maxHp: eStats.hp, stats: eStats,
                  skill: sheetE ? sheetE.skill : { id: 'none' },
                  passive: sheetE ? sheetE.passive : { id: 'none' },
                  mana: 0, manaCap: eStats.manaCap, cooldown: 0.3, buffed: false,
                  slowUntil: 0, slowPct: 0, stunUntil: 0,
                  isBoss: Boolean(def.isBoss), bossPhase: 1, phaseDmgPct: 0,
                  marks: 0, bugs: 0, coinHits: 0, markUntil: 0, markPct: 0,
                  shredUntil: 0, shredPct: 0,
                  stealthUntil: sheetE?.passive.stealthEntrySec ? now + sheetE.passive.stealthEntrySec : 0,
                  firstHitDone: !sheetE?.passive.firstHitMult, hitCount: 0, stunImmuneUntil: 0,
                });
                idx++;
              }
            }
          }
        }

        // --- zones tick ---
        for (const z of st.zones) {
          if (now >= z.until) continue;
          if (z.pull) {
            const victims = z.side === 'staff' ? st.enemies.filter((e) => e.hp > 0) : st.units.filter((u) => u.hp > 0);
            for (const v of victims) {
              const d = Math.hypot(z.gx - v.gx, z.gy - v.gy);
              if (d > 0.3 && d <= z.radius + 0.6) {
                v.gx += ((z.gx - v.gx) / d) * 1.1 * dt;
                v.gy += ((z.gy - v.gy) / d) * 1.1 * dt;
              }
            }
          }
          if (now >= z.nextTick) {
            z.nextTick = now + z.tickSec;
            if (z.side === 'staff') {
              const src = st.units.find((u) => u.uid === z.sourceUid);
              for (const e of st.enemies) {
                if (e.hp <= 0 || Math.hypot(z.gx - e.gx, z.gy - e.gy) > z.radius) continue;
                if (z.shredPct) { e.shredPct = z.shredPct; e.shredUntil = now + z.tickSec + 0.1; }
                if (src && z.tickPctAtk) damageEnemy(src, e, z.tickPctAtk, 'physical');
                if (src && z.tickPctMatk) damageEnemy(src, e, z.tickPctMatk, 'magic');
                if (z.slowPct) { e.slowPct = z.slowPct; e.slowUntil = now + z.tickSec + 0.1; }
                if (src && src.passive.markStacks) {
                  e.marks = Math.min(src.passive.markStacks, e.marks + 1);
                }
              }
            } else {
              const srcE = st.enemies.find((e) => e.uid === z.sourceUid);
              for (const u of st.units) {
                if (u.hp <= 0 || Math.hypot(z.gx - u.gx, z.gy - u.gy) > z.radius) continue;
                if (srcE && z.tickPctAtk) damageUnit(srcE, u, z.tickPctAtk, 'physical');
                if (srcE && z.tickPctMatk) damageUnit(srcE, u, z.tickPctMatk, 'magic');
              }
            }
          }
        }
        st.zones = st.zones.filter((z) => now < z.until);

        // --- enemies act ---
        const robots = st.enemies.filter((e) => e.type === 'audit_robot' && e.hp > 0);
        for (const e of st.enemies) {
          if (e.hp <= 0) continue;
          e.buffed = robots.some((r) => r !== e && Math.hypot(r.gx - e.gx, r.gy - e.gy) <= (r.passive.auraRadius ?? 3));
          gainMana(e, MANA_REGEN_PER_SEC * dt);
          if (e.skill.id !== 'none' && e.mana >= e.stats.manaCap) castEnemySkill(e);

          if (e.isBoss && e.passive.bossPhaseHpStepPct) {
            const lostSteps = Math.floor((1 - e.hp / e.maxHp) / ((e.passive.bossPhaseHpStepPct ?? 20) / 100));
            if (lostSteps > e.bossPhase - 1) {
              e.bossPhase = lostSteps + 1;
              e.phaseDmgPct = lostSteps * (e.passive.bossPhaseDmgPct ?? 10);
              propsRef.current.onSkillBanner(cLang === 'vi' ? 'UY QUYỀN: GỌI THÊM LÍNH!' : 'AUTHORITY: REINFORCEMENTS!');
              const def = ENEMY_BY_ID['tax_officer'];
              const eStats = getEnemyFullStats('tax_officer', def.baseHp, def.baseAtk, curLv, curCountry, false, false);
              for (let i = 0; i < (e.passive.bossSummonCount ?? 2); i++) {
                st.enemies.push({
                  uid: `sum_${now}_${i}_${Math.random()}`, type: 'tax_officer', gx: e.gx + 0.4, gy: e.gy + (i === 0 ? 0.5 : -0.5),
                  hp: eStats.hp, maxHp: eStats.hp, stats: eStats,
                  skill: { id: 'none' }, passive: { id: 'none' },
                  mana: 0, manaCap: eStats.manaCap, cooldown: 0.3, buffed: false, slowUntil: 0, slowPct: 0, stunUntil: 0,
                  isBoss: false, bossPhase: 1, phaseDmgPct: 0, marks: 0, bugs: 0, coinHits: 0,
                  markUntil: 0, markPct: 0, shredUntil: 0, shredPct: 0, stealthUntil: 0,
                  firstHitDone: true, hitCount: 0, stunImmuneUntil: 0,
                });
              }
            }
          }

          if (now < e.stunUntil) continue;
          const targetUnit = pickEnemyTarget(st.units, e.gx, e.gy, now);
          const targetGx = targetUnit ? targetUnit.gx : -2.5;
          const targetGy = targetUnit ? targetUnit.gy : 0;
          const dist = Math.hypot(targetGx - e.gx, targetGy - e.gy);
          const slowMult = now < e.slowUntil ? 1 - e.slowPct / 100 : 1;
          const effSpeed = e.stats.moveSpeed * 0.3 * (e.buffed ? 1 + (e.passive.auraAspdPct ?? 15) / 100 : 1) * slowMult;
          if (dist > e.stats.range * 0.55) {
            e.gx += ((targetGx - e.gx) / dist) * effSpeed * dt;
            e.gy += ((targetGy - e.gy) / dist) * effSpeed * dt;
          } else {
            e.cooldown -= dt * (e.buffed ? 1 + (e.passive.auraAspdPct ?? 15) / 100 : 1);
            if (e.cooldown <= 0) {
              e.cooldown = 1 / e.stats.aspd;
              e.hitCount += 1;
              if (targetUnit) {
                const kind: 'physical' | 'magic' = e.stats.matk > e.stats.atk ? 'magic' : 'physical';
                damageUnit(e, targetUnit, 100, kind);
                if (e.passive.basicSlowPct && targetUnit.hp > 0) {
                  targetUnit.slowPct = e.passive.basicSlowPct;
                  targetUnit.slowUntil = now + (e.passive.basicSlowSec ?? 1);
                }
                if (e.type === 'red_tape_officer') targetUnit.boundUntil = now + 2.5;
              } else {
                const dmg = Math.round(e.stats.atk * (1 + e.phaseDmgPct / 100));
                st.bossHp -= dmg;
                floatAt(-2.5, 0, `-${dmg}`, '#EF4444', -36);
              }
            }
          }
        }

        // --- units act ---
        for (const u of st.units) {
          if (u.hp <= 0) continue;
          if (u.reviveAt > 0 && now >= u.reviveAt) { u.hp = u.maxHp; u.reviveAt = 0; }
          if (u.shield > 0 && now >= u.shieldUntil) u.shield = 0;
          gainMana(u, MANA_REGEN_PER_SEC * dt);
          const ps = u.passive;

          // interval passives
          if (ps.intervalSec) {
            u.passiveTimer += dt;
            if (u.passiveTimer >= ps.intervalSec) {
              u.passiveTimer = 0;
              if (ps.shieldPctMaxHp) {
                u.shield = Math.max(u.shield, shieldAmount(u.maxHp, u.baseHp, 0, ps.shieldPctMaxHp));
                u.shieldUntil = now + ps.intervalSec;
              }
              if (ps.aspdBuffPct) { u.aspdBuffPct = ps.aspdBuffPct; u.aspdBuffUntil = now + (ps.aspdBuffSec ?? 3); }
              if (ps.healPctMaxHp) healUnit(u, u, 0, ps.healPctMaxHp);
              if (ps.armorShredPct) {
                const top = st.enemies.filter((e) => e.hp > 0).sort((a, b) => b.hp - a.hp)[0];
                if (top) { top.shredPct = ps.armorShredPct; top.shredUntil = now + (ps.armorShredSec ?? 3); }
              }
            }
          }
          if (ps.allyRegenPctMaxHpPerSec) {
            for (const a of st.units) {
              if (a.hp > 0 && a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + (a.maxHp * ps.allyRegenPctMaxHpPerSec * dt) / 100);
            }
          }
          if (now < u.stunUntil) continue;

          const target = pickStaffTarget(st.enemies, u.role, u.gx, u.gy, now);
          if (target && u.targetUid && target.uid !== u.targetUid && ps.hitAspdStackPct) u.hitStacks = 0;
          if (target) u.targetUid = target.uid;

          if (target) {
            const bestDist = Math.hypot(target.gx - u.gx, target.gy - u.gy);
            const reach = u.stats.range * 0.55;
            if ((u.role === 'tank' || u.role === 'assassin' || u.role === 'brawler') && bestDist > reach && bestDist < 3.6) {
              const spd = u.stats.moveSpeed * 0.3;
              u.gx += ((target.gx - u.gx) / bestDist) * spd * dt;
              u.gy += ((target.gy - u.gy) / bestDist) * spd * dt;
            }
          }

          u.cooldown -= dt;
          const manaFull = u.mana >= u.manaCap;
          const stackReady = u.skill.stacksToCast ? u.stacks >= u.skill.stacksToCast : false;
          if ((manaFull || stackReady) && target) {
            castSkill(u, target);
            u.cooldown = 1 / unitAspd(u);
            continue;
          }
          if (!target) continue;
          const distNow = Math.hypot(target.gx - u.gx, target.gy - u.gy);
          if (distNow > u.stats.range * 0.55 + 0.35 || u.cooldown > 0) continue;
          u.cooldown = 1 / unitAspd(u);
          u.isAttackingUntil = now + 0.18;
          u.hitCount += 1;
          u.stacks += 1;

          // support basic: heal most-wounded ally when someone is hurt
          const hurtAlly = st.units.filter((x) => x.hp > 0 && x.hp < x.maxHp * 0.92).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
          if (ps.basicHealPctMatk && hurtAlly) {
            healUnit(u, hurtAlly, ps.basicHealPctMatk);
            gainMana(u, MANA_ON_HIT_DEALT);
            continue;
          }

          let pct = 100;
          let kind: 'physical' | 'magic' = u.stats.matk > u.stats.atk && (u.role === 'mage' || ps.basicMagic) ? 'magic' : 'physical';
          if (ps.basicDmgPctMatk && u.role === 'support') { kind = 'magic'; pct = ps.basicDmgPctMatk; }
          let guaranteedCrit = false;
          if (ps.everyNthHitN && u.hitCount % ps.everyNthHitN === 0) {
            pct *= ps.everyNthHitMult ?? 2;
            target.gx = Math.min(3.4, target.gx + 0.35);
          }
          if (ps.executeBonusPct && target.hp / target.maxHp < (ps.executeThresholdPct ?? 30) / 100) pct *= 1 + ps.executeBonusPct / 100;
          if (ps.stackDmgPct) pct *= 1 + (ps.stackDmgPct * Math.min(ps.stackMax ?? 5, u.stacks - 1)) / 100;
          if (ps.stackDashPctAtk && u.stacks > (ps.stackMax ?? 5)) { pct = ps.stackDashPctAtk; u.stacks = 0; }
          if (u.empoweredNext) { pct *= 1 + (ps.empoweredNextPct ?? 80) / 100; u.empoweredNext = false; healUnit(u, u, 0, ps.empoweredHealPctMaxHp ?? 0); }
          if (ps.behindBonusPct) pct *= 1 + ps.behindBonusPct / 100;
          if (u.stacks >= 5 && !u.skill.stacksToCast && !ps.stackDmgPct) { pct *= 2; guaranteedCrit = true; u.stacks = 0; }

          const hpBefore = target.hp;
          if (target.type === 'copycat_auditor' && u.role === 'marksman') {
            const refl = Math.round(u.stats.atk * 0.35);
            applyDamage(u, refl);
            pct *= 0.65;
          }
          damageEnemy(u, target, pct, kind, guaranteedCrit);
          sfx.hit();
          if (ps.hitAspdStackPct) u.hitStacks = Math.min(ps.hitAspdStackMax ?? 5, u.hitStacks + 1);
          if (ps.bouncePct && target.hp >= 0) {
            const other = st.enemies.filter((e) => e.hp > 0 && e !== target).sort((a, b) => Math.hypot(a.gx - target.gx, a.gy - target.gy) - Math.hypot(b.gx - target.gx, b.gy - target.gy))[0];
            if (other) damageEnemy(u, other, ps.bouncePct, 'physical');
          }
          if (ps.markStacks && target.hp > 0) {
            target.marks += 1;
            if (target.marks >= ps.markStacks) {
              target.marks = 0;
              damageEnemy(u, target, ps.markDetonatePctAtk ?? 120, 'physical');
              if (target.hp > 0) { target.slowPct = ps.markSlowPct ?? 20; target.slowUntil = now + (ps.markSlowSec ?? 1); }
            }
          }
          if (ps.bugStacks && target.hp > 0) {
            target.bugs += 1;
            if (target.bugs >= ps.bugStacks) {
              target.bugs = 0;
              target.stunUntil = now + (ps.bugStunSec ?? 0.4);
              damageEnemy(u, target, ps.bugDmgPctMatk ?? 100, 'magic');
            }
          }
          if (ps.markDmgTakenPct && target.hp > 0) { target.markPct = ps.markDmgTakenPct; target.markUntil = now + (ps.markSec ?? 3); }
          if (ps.basicStunSec && target.hp > 0 && now >= target.stunImmuneUntil) {
            target.stunUntil = now + ps.basicStunSec;
            target.stunImmuneUntil = now + 2;
          }
          if (u.role === 'marksman' || u.role === 'mage' || u.role === 'support') {
            const sp = gridToScreen(u.gx, u.gy);
            const ep = gridToScreen(target.gx, target.gy);
            st.projectiles.push({ x: sp.x, y: sp.y - 18, tx: ep.x, ty: ep.y - 16, p: 0, color: kind === 'magic' ? '#C084FC' : u.role === 'support' ? '#4ADE80' : '#F8FAFC' });
          }
          void hpBefore;
        }

        // coins on the field: cat collects, others auto-collect slowly
        for (const c of st.coins) {
          const cat = st.units.find((u) => u.heroId === 'office_cat' && u.hp > 0);
          if (cat) {
            const low = st.units.filter((x) => x.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
            if (low) healUnit(cat, low, 0, 1);
          }
          st.goldEarned += c.value;
        }
        st.coins = [];

        st.enemies = st.enemies.filter((e) => e.hp > 0);
        st.projectiles = st.projectiles.filter((pr) => { pr.p += dt * 5; return pr.p < 1; });
        st.floats = st.floats.filter((ft) => { ft.age += dt; ft.y -= dt * 24; return ft.age < 0.85; });
        st.rings = st.rings.filter((rg) => { rg.age += dt; rg.r += dt * 75; return rg.age < 0.45; });

        const aliveUnits = st.units.some((u) => u.hp > 0);
        const wavesDone = arenaMode || st.waveIdx >= curWaves.length;
        if (st.bossHp <= 0 || !aliveUnits) {
          st.finished = true;
          sfx.defeat();
          propsRef.current.onBattleEnd(false, st.goldEarned, Math.max(0, st.bossHp / st.bossMaxHp));
        } else if (wavesDone && st.enemies.length === 0) {
          st.finished = true;
          sfx.victory();
          propsRef.current.onBattleEnd(true, st.goldEarned, st.bossHp / st.bossMaxHp);
        }
      }

      // === RENDER HIGH-CONTRAST DARK GUILD-HALL BATTLE ARENA ===
      const cDef = COUNTRY_BY_ID[curCountry];
      const bg = ctx.createLinearGradient(0, 0, 0, viewH);
      bg.addColorStop(0, '#0D0617');
      bg.addColorStop(1, '#1E1033');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const scale = Math.min(viewW / 660, viewH / 300, 1.5);
      ctx.translate(Math.round(viewW / 2), Math.round(viewH * 0.56));
      ctx.scale(scale, scale);

      drawCountryPlateau(
        ctx,
        -3,
        3,
        cDef.plateauTop,
        cDef.plateauSide,
        cDef.sceneryAccent,
        curCountry,
        timeSec
      );

      for (let gx = -3; gx <= 3; gx++) {
        for (let gy = -3; gy <= 3; gy++) {
          drawFloorTile(ctx, gx, gy, true);
          if (
            curPhase === 'prepare' &&
            PLACEABLE_TILES.some((t) => t.gx === gx && t.gy === gy)
          ) {
            const pt = gridToScreen(gx, gy);
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y - TILE_H / 2 + 2);
            ctx.lineTo(pt.x + TILE_W / 2 - 4, pt.y);
            ctx.lineTo(pt.x, pt.y + TILE_H / 2 - 2);
            ctx.lineTo(pt.x - TILE_W / 2 + 4, pt.y);
            ctx.closePath();
            ctx.fillStyle = propsRef.current.selectedHeroToPlace
              ? 'rgba(56, 178, 77, 0.30)'
              : 'rgba(245, 166, 35, 0.18)';
            ctx.fill();
            ctx.strokeStyle = propsRef.current.selectedHeroToPlace ? '#22C55E' : '#D97706';
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
        }
      }

      drawBattleFloorRug(ctx, -3, 3, cDef.sceneryAccent);

      drawFloorSlabEdge(ctx, -3, 3);
      drawOfficeBackWalls(ctx, -3, 3, timeSec);
      drawOfficeProps(ctx, -3, 3);

      const drawList: { depth: number; draw: () => void }[] = [];
      drawList.push({
        depth: -2.5,
        draw: () =>
          drawBossDesk(ctx, -2.5, 0, timeSec, {
            enemyClose: st.enemies.some((e) => Math.hypot(e.gx + 2.5, e.gy) < 2),
            celebrating: curPhase === 'victory',
          }),
      });

      if (curPhase === 'prepare') {
        for (const pl of curPlacements) {
          const hero = HERO_BY_ID[pl.heroId];
          drawList.push({
            depth: pl.gx + pl.gy,
            draw: () =>
              drawHeroStanding(ctx, pl.gx, pl.gy, hero.appearance, timeSec, {
                hpRatio: 1,
                manaRatio: 0,
                dir: resolveArenaFacing(pl.heroId).dir,
                stacks: 0,
              }),
          });
        }
      } else {
        for (const u of st.units) {
          if (u.hp <= 0) continue;
          const hero = HERO_BY_ID[u.heroId];
          const appearance = hero ? hero.appearance : { skin: '#F5C542', hair: '#F5C542', hairStyle: 'cat', shirt: '#F5C542', pants: '#F5C542', accessory: 'none' };
          drawList.push({
            depth: u.gx + u.gy,
            draw: () =>
              drawHeroStanding(ctx, u.gx, u.gy, appearance as any, timeSec, {
                hpRatio: u.hp / u.maxHp,
                manaRatio: u.manaCap > 0 ? u.mana / u.manaCap : 0,
                stacks: u.stacks,
                isAttacking: st.elapsed < u.isAttackingUntil,
                dir: resolveArenaFacing(u.heroId).dir,
              }),
          });
        }
        for (const e of st.enemies) {
          const def = ENEMY_BY_ID[e.type];
          drawList.push({
            depth: e.gx + e.gy + 0.05,
            draw: () =>
              drawEnemySprite(ctx, e.gx, e.gy, e.type, def.suitColor, def.accentColor, timeSec, {
                hpRatio: e.hp / e.maxHp,
                buffed: e.buffed,
                isBoss: e.isBoss,
                flip: resolveArenaFacing(e.type).flip,
              }),
          });
        }
      }

      drawList.sort((a, b) => a.depth - b.depth);
      for (const item of drawList) item.draw();

      for (const rg of st.rings) {
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(rg.x, rg.y, rg.r, rg.r * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const pr of st.projectiles) {
        const px = pr.x + (pr.tx - pr.x) * pr.p;
        const py = pr.y + (pr.ty - pr.y) * pr.p - Math.sin(pr.p * Math.PI) * 16;
        ctx.fillStyle = pr.color;
        ctx.fillRect(Math.round(px - 3), Math.round(py - 3), 6, 6);
      }

      ctx.font = '800 20px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      for (const ft of st.floats) {
        ctx.strokeStyle = '#09040F';
        ctx.lineWidth = 4;
        ctx.strokeText(ft.text.toUpperCase(), ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text.toUpperCase(), ft.x, ft.y);
      }

      ctx.restore();
      drawForegroundSilhouettes(ctx, viewW, viewH);
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    if (phase !== 'prepare') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 660, rect.height / 300, 1.5);
    const sx = (e.clientX - rect.left - rect.width / 2) / scale;
    const sy = (e.clientY - rect.top - rect.height * 0.56) / scale;
    const g = screenToGrid(sx, sy);
    if (PLACEABLE_TILES.some((t) => t.gx === g.gx && t.gy === g.gy)) {
      sfx.place();
      onTileClickPrepare(g.gx, g.gy);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      className="w-full h-full block pixelated cursor-pointer"
    />
  );
};
