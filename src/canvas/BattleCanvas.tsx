import React, { useEffect, useRef } from 'react';
import {
  BattlePlacement,
  CountryId,
  EnemyType,
  Language,
  OwnedHero,
  StageWave,
} from '../types/game';
import { getEnemyStats, getHeroCombatStats } from '../utils/balance';
import { HERO_BY_ID } from '../data/heroes';
import { ENEMY_BY_ID } from '../data/enemies';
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
  gx: number;
  gy: number;
  hp: number;
  maxHp: number;
  atk: number;
  range: number;
  aspd: number;
  crit: number;
  mana: number;
  stacks: number;
  cooldown: number;
  shield: number;
  boundUntil: number;
  isAttackingUntil: number;
}

interface BattleEnemy {
  uid: string;
  type: EnemyType;
  gx: number;
  gy: number;
  hp: number;
  maxHp: number;
  atk: number;
  speed: number;
  range: number;
  cooldown: number;
  buffed: boolean;
  slowUntil: number;
  isBoss: boolean;
  bossPhase: number;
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
  });

  useEffect(() => {
    if (phase !== 'fighting') return;

    const units: BattleUnit[] = placements.map((pl, idx) => {
      const def = HERO_BY_ID[pl.heroId];
      const owned = ownedHeroes[pl.heroId];
      const stats = getHeroCombatStats(def, owned, relics as any);
      return {
        uid: `u_${idx}_${pl.heroId}`,
        heroId: pl.heroId,
        gx: pl.gx,
        gy: pl.gy,
        hp: stats.hp,
        maxHp: stats.hp,
        atk: stats.atk,
        range: def.range,
        aspd: def.attackSpeed,
        crit: stats.crit,
        mana: 0,
        stacks: 0,
        cooldown: 0.2,
        shield: 0,
        boundUntil: 0,
        isAttackingUntil: 0,
      };
    });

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
        initialEnemies.push({
          uid: `ae_${idx}`,
          type:
            def.role === 'tank'
              ? 'senior_inspector'
              : def.role === 'mage'
              ? 'audit_drone'
              : 'tax_officer',
          gx: 2.8 - (idx % 2) * 0.7,
          gy: -1.5 + idx * 0.75,
          hp: stats.hp,
          maxHp: stats.hp,
          atk: stats.atk,
          speed: 0.68,
          range: def.range,
          cooldown: 0.4,
          buffed: false,
          slowUntil: 0,
          isBoss: false,
          bossPhase: 1,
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

        if (!arenaMode && st.waveIdx < curWaves.length) {
          st.waveTimer -= dt;
          if (st.waveTimer <= 0) {
            const wave = curWaves[st.waveIdx];
            st.waveIdx += 1;
            propsRef.current.onWaveProgress(st.waveIdx, curWaves.length);
            st.waveTimer = wave.delaySec;

            // Reset mana & stacks at wave start
            for (const u of st.units) {
              u.mana = 0;
              u.stacks = 0;
            }

            let idx = 0;
            for (const group of wave.enemies) {
              const def = ENEMY_BY_ID[group.type];
              const eStats = getEnemyStats(
                def.baseHp,
                def.baseAtk,
                curLv,
                curCountry,
                def.isElite,
                def.isBoss
              );
              for (let c = 0; c < group.count; c++) {
                const isTunnel = group.type === 'tunnel_auditor';
                const sx = isTunnel ? 1.8 : 3.2;
                const sy = isTunnel ? (idx % 2 === 0 ? 1 : -1) * 1.1 : -2.2 + (idx % 5) * 1.1;
                st.enemies.push({
                  uid: `e_${st.waveIdx}_${idx}_${Math.random()}`,
                  type: group.type,
                  gx: sx,
                  gy: sy,
                  hp: eStats.hp,
                  maxHp: eStats.hp,
                  atk: eStats.atk,
                  speed: def.speed,
                  range: def.range,
                  cooldown: 0.3,
                  buffed: false,
                  slowUntil: 0,
                  isBoss: Boolean(def.isBoss),
                  bossPhase: 1,
                });
                idx++;
              }
            }
          }
        }

        const robots = st.enemies.filter((e) => e.type === 'audit_robot' && e.hp > 0);
        for (const e of st.enemies) {
          if (e.hp <= 0) continue;
          e.buffed = robots.some((r) => Math.hypot(r.gx - e.gx, r.gy - e.gy) <= 3.0);

          if (e.isBoss && e.hp / e.maxHp < 0.66 && e.bossPhase === 1) {
            e.bossPhase = 2;
            propsRef.current.onSkillBanner(
              propsRef.current.lang === 'vi'
                ? 'TRÙM GIAI ĐOẠN 2: THANH TRA TOÀN DIỆN!'
                : 'BOSS PHASE 2: AUDIT SURGE!'
            );
          } else if (e.isBoss && e.hp / e.maxHp < 0.33 && e.bossPhase === 2) {
            e.bossPhase = 3;
            propsRef.current.onSkillBanner(
              propsRef.current.lang === 'vi'
                ? 'TRÙM GIAI ĐOẠN 3: ĐÁNH GIÁ CHUNG CUỘC!'
                : 'BOSS PHASE 3: FINAL ASSESSMENT!'
            );
          }

          let nearestUnit: BattleUnit | null = null;
          let minD = 999;
          for (const u of st.units) {
            if (u.hp <= 0) continue;
            const d = Math.hypot(u.gx - e.gx, u.gy - e.gy);
            if (d < minD) {
              minD = d;
              nearestUnit = u;
            }
          }

          const targetGx = nearestUnit ? nearestUnit.gx : -2.5;
          const targetGy = nearestUnit ? nearestUnit.gy : 0;
          const dist = Math.hypot(targetGx - e.gx, targetGy - e.gy);
          const slowMult = st.elapsed < e.slowUntil ? 0.65 : 1;
          const effSpeed = e.speed * (e.buffed ? 1.3 : 1) * slowMult;

          if (dist > e.range) {
            e.gx += ((targetGx - e.gx) / dist) * effSpeed * dt;
            e.gy += ((targetGy - e.gy) / dist) * effSpeed * dt;
          } else {
            e.cooldown -= dt;
            if (e.cooldown <= 0) {
              e.cooldown = e.buffed ? 0.85 : 1.15;
              const dmg = Math.round(e.atk * (e.buffed ? 1.25 : 1));
              if (nearestUnit) {
                let rem = dmg;
                if (nearestUnit.shield > 0) {
                  const absorbed = Math.min(nearestUnit.shield, rem);
                  nearestUnit.shield -= absorbed;
                  rem -= absorbed;
                }
                nearestUnit.hp -= rem;
                nearestUnit.mana = Math.min(100, nearestUnit.mana + 10);
                if (e.type === 'red_tape_officer') {
                  nearestUnit.boundUntil = st.elapsed + 2.5;
                }
                const up = gridToScreen(nearestUnit.gx, nearestUnit.gy);
                st.floats.push({ x: up.x, y: up.y - 26, text: `-${dmg}`, color: '#EF4444', age: 0 });
              } else {
                st.bossHp -= dmg;
                const bp = gridToScreen(-2.5, 0);
                st.floats.push({ x: bp.x, y: bp.y - 36, text: `-${dmg}`, color: '#EF4444', age: 0 });
              }
            }
          }
        }

        for (const u of st.units) {
          if (u.hp <= 0) continue;
          const def = HERO_BY_ID[u.heroId];
          u.mana = Math.min(100, u.mana + dt * 6);

          let target: BattleEnemy | null = null;
          let bestDist = 999;
          for (const e of st.enemies) {
            if (e.hp <= 0) continue;
            const d = Math.hypot(e.gx - u.gx, e.gy - u.gy);
            if (def.role === 'assassin') {
              if (!target || e.hp < target.hp) {
                target = e;
                bestDist = d;
              }
            } else if (d < bestDist) {
              bestDist = d;
              target = e;
            }
          }

          if (target) {
            if (def.role === 'tank' && bestDist > u.range && bestDist < 2.8) {
              u.gx += ((target.gx - u.gx) / bestDist) * 0.9 * dt;
              u.gy += ((target.gy - u.gy) / bestDist) * 0.9 * dt;
            } else if (
              (def.role === 'assassin' || def.role === 'brawler') &&
              bestDist > u.range &&
              bestDist < 3.6
            ) {
              const spd = def.role === 'assassin' ? 1.5 : 1.0;
              u.gx += ((target.gx - u.gx) / bestDist) * spd * dt;
              u.gy += ((target.gy - u.gy) / bestDist) * spd * dt;
            }
          }

          const bindFactor = st.elapsed < u.boundUntil ? 0.55 : 1;
          u.cooldown -= dt * bindFactor;

          if (target && bestDist <= u.range + 0.35 && u.cooldown <= 0) {
            u.cooldown = 1 / u.aspd;
            u.isAttackingUntil = st.elapsed + 0.18;

            if (u.mana >= 100) {
              u.mana = 0;
              sfx.skill();
              const cLang = propsRef.current.lang;
              const anyDef = def as any;
              const hName = cLang === 'vi' && anyDef.nameVi ? anyDef.nameVi : def.name;
              const sName = cLang === 'vi' && anyDef.skillNameVi ? anyDef.skillNameVi : anyDef.skillName;
              propsRef.current.onSkillBanner(`${hName}: ${sName}!`);
              const sp = gridToScreen(u.gx, u.gy);
              st.rings.push({ x: sp.x, y: sp.y, r: 10, color: '#FACC15', age: 0 });

              if (def.role === 'support') {
                const hurt = [...st.units]
                  .filter((x) => x.hp > 0)
                  .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
                if (hurt) {
                  const heal = Math.round(hurt.maxHp * 0.24);
                  hurt.hp = Math.min(hurt.maxHp, hurt.hp + heal);
                  const hpP = gridToScreen(hurt.gx, hurt.gy);
                  st.floats.push({ x: hpP.x, y: hpP.y - 32, text: `+${heal}`, color: '#38B24D', age: 0 });
                }
                for (const e of st.enemies) {
                  if (Math.hypot(e.gx - u.gx, e.gy - u.gy) <= 3.2) {
                    e.slowUntil = st.elapsed + 3.0;
                  }
                }
              } else if (def.role === 'tank') {
                u.shield = Math.round(u.maxHp * 0.4);
                const tp = gridToScreen(u.gx, u.gy);
                st.floats.push({
                  x: tp.x,
                  y: tp.y - 34,
                  text: cLang === 'vi' ? 'LÁ CHẮN!' : 'SHIELD!',
                  color: '#38BDF8',
                  age: 0,
                });
              } else if (def.role === 'mage') {
                for (const e of st.enemies) {
                  if (Math.hypot(e.gx - target.gx, e.gy - target.gy) <= 2.2) {
                    const dmg = Math.round(u.atk * 1.9);
                    e.hp -= dmg;
                    const ep = gridToScreen(e.gx, e.gy);
                    st.floats.push({ x: ep.x, y: ep.y - 32, text: `-${dmg}`, color: '#A855F7', age: 0 });
                  }
                }
              } else {
                const mult = def.role === 'assassin' ? 2.6 : 2.1;
                const dmg = Math.round(u.atk * mult);
                target.hp -= dmg;
                const ep = gridToScreen(target.gx, target.gy);
                st.floats.push({ x: ep.x, y: ep.y - 34, text: `-${dmg}!`, color: '#FACC15', age: 0 });
              }
            } else {
              u.stacks += 1;
              let empowered = false;
              if (u.stacks >= 5) {
                empowered = true;
                u.stacks = 0;
              }
              const isCrit = empowered || Math.random() < u.crit;
              let dmg = Math.round(u.atk * (empowered ? 2.0 : isCrit ? 1.65 : 1));
              if (target.type === 'copycat_auditor' && def.role === 'marksman') {
                const refl = Math.round(dmg * 0.35);
                u.hp -= refl;
                dmg = Math.round(dmg * 0.65);
              }
              target.hp -= dmg;
              u.mana = Math.min(100, u.mana + 16);
              sfx.hit();

              const sp = gridToScreen(u.gx, u.gy);
              const ep = gridToScreen(target.gx, target.gy);
              if (def.role === 'marksman' || def.role === 'mage' || def.role === 'support') {
                st.projectiles.push({
                  x: sp.x,
                  y: sp.y - 18,
                  tx: ep.x,
                  ty: ep.y - 16,
                  p: 0,
                  color: def.role === 'mage' ? '#A855F7' : def.role === 'support' ? '#38B24D' : '#F8FAFC',
                });
              }
              st.floats.push({
                x: ep.x,
                y: ep.y - 30,
                text: empowered ? `-${dmg}★` : isCrit ? `-${dmg}!` : `-${dmg}`,
                color: empowered ? '#F97316' : isCrit ? '#FACC15' : '#FFFFFF',
                age: 0,
              });
            }
          }
        }

        st.enemies = st.enemies.filter((e) => {
          if (e.hp <= 0) {
            st.goldEarned += ENEMY_BY_ID[e.type].goldReward;
            return false;
          }
          return true;
        });

        st.projectiles = st.projectiles.filter((pr) => {
          pr.p += dt * 5;
          return pr.p < 1;
        });
        st.floats = st.floats.filter((ft) => {
          ft.age += dt;
          ft.y -= dt * 24;
          return ft.age < 0.85;
        });
        st.rings = st.rings.filter((rg) => {
          rg.age += dt;
          rg.r += dt * 75;
          return rg.age < 0.45;
        });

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
      const scale = Math.min(viewW / 760, viewH / 460, 1.35);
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
          drawList.push({
            depth: u.gx + u.gy,
            draw: () =>
              drawHeroStanding(ctx, u.gx, u.gy, hero.appearance, timeSec, {
                hpRatio: u.hp / u.maxHp,
                manaRatio: u.mana / 100,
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
    const scale = Math.min(rect.width / 760, rect.height / 460, 1.35);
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
