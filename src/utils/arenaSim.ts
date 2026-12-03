// Arena hex-board battle simulation (specs/arena-tft.md §3–§6).
// Pure logic: the canvas renderer reads unit/float/projectile state each
// frame. Combat numbers come from the shared systems (getArenaStats,
// skills.ts via getHeroSkill, combat.ts mana/stacks) — nothing re-invented.

import { HeroRole, OwnedHero, RelicId } from '../types/game';
import { HERO_BY_ID } from '../data/heroes';
import {
  BoardSize,
  HexCoord,
  PrepPackId,
  PREP_PACK_BY_ID,
  SUPPORT_BUTTONS,
  SupportId,
  SynergyBonus,
  computeSynergies,
  findPath,
  getArenaStats,
  hexDistance,
  hexKey,
  hexesInRadius,
} from '../data/arena';
import { aggregatePassives, getHeroSkill } from './passives';
import {
  MAGE_BASIC_SPLASH_PCT,
  MANA_ON_HIT,
  MANA_ON_HURT,
  MANA_PER_SEC,
  SUPPORT_BASIC_HEAL_PCT,
  TANK_AGGRO_TILES,
  decayStacks,
  empoweredProfile,
  registerStackHit,
  stackDamageMult,
  stackManaMult,
} from './combat';

export type ArenaSide = 'player' | 'enemy';

export interface ArenaUnitSetup {
  heroId: string;
  owned: OwnedHero;
  cell: HexCoord;
}

export interface ArenaSideSetup {
  mains: ArenaUnitSetup[];
  bench: { heroId: string; owned: OwnedHero }[]; // priority order
  packs: PrepPackId[];
  gearHeroId?: string;
  gearKind?: 'atk' | 'hp';
}

export interface ArenaFloat {
  x: number; // board-space px (renderer maps)
  y: number;
  text: string;
  color: string;
  bornAt: number;
  big?: boolean;
}

export interface ArenaProjectile {
  fromUid: number;
  toUid: number;
  bornAt: number;
  travelSec: number;
  color: string;
  onHit: () => void;
}

export type ArenaEvent =
  | { type: 'skill'; side: ArenaSide; heroId: string; skillNameEn: string; skillNameVi: string; uid: number }
  | { type: 'death'; side: ArenaSide; heroId: string }
  | { type: 'benchIn'; side: ArenaSide; heroId: string }
  | { type: 'support'; side: ArenaSide; supportId: SupportId }
  | { type: 'firstBlood'; side: ArenaSide }
  | { type: 'packReveal'; side: ArenaSide; packId: PrepPackId };

export interface ArenaUnit {
  uid: number;
  side: ArenaSide;
  heroId: string;
  role: HeroRole;
  cell: HexCoord;
  // render interpolation (board px, set by renderer mapping each frame)
  px: number;
  py: number;
  hp: number;
  maxHp: number;
  atk: number;
  crit: number;
  critDmg: number;
  aspd: number;
  range: number;
  moveSpeed: number;
  mana: number;
  cooldown: number;
  shield: number;
  shieldUntil: number;
  stunUntil: number;
  frozenUntil: number;
  slowPct: number;
  slowUntil: number;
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
  invulnUntil: number;
  attackAnimUntil: number;
  castUntil: number;
  hitFlashUntil: number;
  dead: boolean;
  deathAt: number;
  fromBench: boolean;
  stacks: number;
  empowered: boolean;
  lastHitAt: number;
  dmgTakenMult: number;
  healMult: number;
  skillDmgMult: number;
  manaGainMult: number;
  riposteArmed: boolean;
  tauntedBy: number | null;
  tauntUntil: number;
  dotDps: number;
  dotUntil: number;
  targetUid: number | null;
  path: HexCoord[];
  pathTimer: number;
  moveProgress: number; // 0..1 toward next path cell
  facing: 1 | -1; // 1 = faces right, -1 = faces left
  dmgDealt: number;
  healDone: number;
  kills: number;
}

interface SupportState {
  chargesLeft: number;
  readyAt: number;
}

interface PendingBench {
  side: ArenaSide;
  at: number;
  cell: HexCoord;
}

const BATTLE_TIME_LIMIT = 90;
const BENCH_DELAY_SEC = 1;
const BENCH_INVULN_SEC = 0.8;
const REVIVE_HP_PCT = 30;

let uidSeq = 1;

export class ArenaSim {
  board: BoardSize;
  units: ArenaUnit[] = [];
  floats: ArenaFloat[] = [];
  projectiles: ArenaProjectile[] = [];
  events: ArenaEvent[] = [];
  time = 0;
  ended = false;
  winner: ArenaSide | null = null;
  private benchQueues: Record<ArenaSide, { heroId: string; owned: OwnedHero }[]> = { player: [], enemy: [] };
  private benchFallen: Record<ArenaSide, string[]> = { player: [], enemy: [] };
  private pendingBench: PendingBench[] = [];
  private synergy: Record<ArenaSide, SynergyBonus>;
  private packs: Record<ArenaSide, PrepPackId[]>;
  private supports: Record<ArenaSide, Record<SupportId, SupportState>>;
  private reviveUsed: Record<ArenaSide, boolean> = { player: false, enemy: false };
  private firstBloodDone = false;
  private packRevealed: Record<ArenaSide, Set<PrepPackId>> = { player: new Set(), enemy: new Set() };
  private relics?: Record<RelicId, number>;
  private setups: Record<ArenaSide, ArenaSideSetup>;
  private botSupportTimer = 0;

  constructor(
    board: BoardSize,
    player: ArenaSideSetup,
    enemy: ArenaSideSetup,
    relics?: Record<RelicId, number>
  ) {
    this.board = board;
    this.relics = relics;
    this.setups = { player, enemy };
    this.synergy = {
      player: computeSynergies(player.mains.map((m) => m.heroId)).bonus,
      enemy: computeSynergies(enemy.mains.map((m) => m.heroId)).bonus,
    };
    this.packs = { player: player.packs, enemy: enemy.packs };
    this.supports = {
      player: this.freshSupports(),
      enemy: this.freshSupports(),
    };
    this.benchQueues = { player: [...player.bench], enemy: [...enemy.bench] };
    for (const m of player.mains) this.spawnUnit('player', m.heroId, m.owned, m.cell, false);
    for (const m of enemy.mains) this.spawnUnit('enemy', m.heroId, m.owned, m.cell, false);
    // Opening packs: shields / haste apply at t=0.
    for (const side of ['player', 'enemy'] as ArenaSide[]) {
      for (const packId of this.packs[side]) {
        const def = PREP_PACK_BY_ID[packId];
        if (!def) continue;
        if (def.shieldPct) {
          for (const u of this.unitsOf(side)) {
            u.shield = Math.max(u.shield, (u.maxHp * def.shieldPct) / 100);
            u.shieldUntil = def.shieldSec ?? 5;
          }
          this.revealPack(side, packId);
        }
        if (def.aspdPct) {
          for (const u of this.unitsOf(side)) {
            u.buffAspdPct = def.aspdPct;
            u.buffUntil = def.aspdSec ?? 6;
          }
          this.revealPack(side, packId);
        }
      }
      const syn = this.synergy[side];
      if (syn.shieldStartPct > 0) {
        for (const u of this.unitsOf(side)) {
          u.shield = Math.max(u.shield, (u.maxHp * syn.shieldStartPct) / 100);
          u.shieldUntil = Math.max(u.shieldUntil, 6);
        }
      }
      if (syn.openingAspdPct > 0) {
        for (const u of this.unitsOf(side)) {
          u.buffAspdPct = Math.max(u.buffAspdPct, syn.openingAspdPct);
          u.buffUntil = Math.max(u.buffUntil, syn.openingAspdSec);
        }
      }
    }
  }

  private freshSupports(): Record<SupportId, SupportState> {
    const out = {} as Record<SupportId, SupportState>;
    for (const s of SUPPORT_BUTTONS) out[s.id] = { chargesLeft: s.charges, readyAt: 0 };
    return out;
  }

  private revealPack(side: ArenaSide, packId: PrepPackId) {
    if (this.packRevealed[side].has(packId)) return;
    this.packRevealed[side].add(packId);
    this.events.push({ type: 'packReveal', side, packId });
  }

  unitsOf(side: ArenaSide): ArenaUnit[] {
    return this.units.filter((u) => u.side === side && !u.dead);
  }

  benchState(side: ArenaSide): { waiting: string[]; fallen: string[] } {
    return {
      waiting: this.benchQueues[side].map((b) => b.heroId),
      fallen: [...this.benchFallen[side]],
    };
  }

  supportState(side: ArenaSide): Record<SupportId, SupportState> {
    return this.supports[side];
  }

  private spawnUnit(side: ArenaSide, heroId: string, owned: OwnedHero, cell: HexCoord, fromBench: boolean): ArenaUnit | null {
    const hero = HERO_BY_ID[heroId];
    if (!hero) return null;
    const setup = this.setups[side];
    const passives = aggregatePassives(
      setup.mains.map((m) => ({ def: HERO_BY_ID[m.heroId], owned: m.owned })).filter((x) => x.def)
    );
    const st = getArenaStats(hero, owned, this.relics, passives.perHero[heroId]);
    const syn = this.synergy[side];
    let hp = Math.round(st.hp * (1 + syn.hpPct / 100));
    let atk = st.atk * (1 + Math.min(50, syn.atkPct) / 100);
    // Gear pack: +15% atk or hp for the chosen hero.
    if (setup.packs.includes('gear_up') && setup.gearHeroId === heroId) {
      const pct = PREP_PACK_BY_ID.gear_up.gearPct ?? 15;
      if (setup.gearKind === 'hp') hp = Math.round(hp * (1 + pct / 100));
      else atk *= 1 + pct / 100;
    }
    const manaPack = setup.packs.includes('mana_flow') ? (PREP_PACK_BY_ID.mana_flow.manaPct ?? 25) : 0;
    const unit: ArenaUnit = {
      uid: uidSeq++,
      side,
      heroId,
      role: hero.role,
      cell: { ...cell },
      px: 0,
      py: 0,
      hp,
      maxHp: hp,
      atk,
      crit: Math.min(0.6, st.crit + syn.critPct / 100),
      critDmg: st.critDmg,
      aspd: st.aspd * (1 + syn.aspdPct / 100),
      range: st.range + syn.rangeBonus,
      moveSpeed: st.moveSpeed,
      mana: 0,
      cooldown: 0.3 + Math.random() * 0.3,
      shield: 0,
      shieldUntil: 0,
      stunUntil: 0,
      frozenUntil: 0,
      slowPct: 0,
      slowUntil: 0,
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
      invulnUntil: fromBench ? this.time + BENCH_INVULN_SEC : 0,
      attackAnimUntil: 0,
      castUntil: 0,
      hitFlashUntil: 0,
      dead: false,
      deathAt: 0,
      fromBench,
      stacks: 0,
      empowered: false,
      lastHitAt: 0,
      dmgTakenMult: Math.max(0.4, st.dmgTakenMult),
      healMult: st.healMult * (1 + syn.healPct / 100),
      skillDmgMult: st.skillDmgMult * (1 + syn.skillDmgPct / 100),
      manaGainMult: st.manaGainMult * (1 + (syn.manaPct + manaPack) / 100),
      riposteArmed: setup.packs.includes('riposte'),
      tauntedBy: null,
      tauntUntil: 0,
      dotDps: 0,
      dotUntil: 0,
      targetUid: null,
      path: [],
      pathTimer: 0,
      moveProgress: 0,
      facing: side === 'player' ? 1 : -1,
      dmgDealt: 0,
      healDone: 0,
      kills: 0,
    };
    if (fromBench && setup.packs.includes('bench_armor')) {
      const def = PREP_PACK_BY_ID.bench_armor;
      unit.shield = (unit.maxHp * (def.benchShieldPct ?? 30)) / 100;
      unit.shieldUntil = this.time + (def.benchShieldSec ?? 4);
      this.revealPack(side, 'bench_armor');
    }
    this.units.push(unit);
    return unit;
  }

  // -------------------------------------------------------------------------
  // Support buttons
  // -------------------------------------------------------------------------

  useSupport(side: ArenaSide, id: SupportId): boolean {
    if (this.ended) return false;
    const def = SUPPORT_BUTTONS.find((s) => s.id === id);
    const st = this.supports[side][id];
    if (!def || !st || st.chargesLeft <= 0 || this.time < st.readyAt) return false;
    st.chargesLeft -= 1;
    st.readyAt = this.time + def.cooldownSec;
    const allies = this.unitsOf(side);
    const foes = this.unitsOf(side === 'player' ? 'enemy' : 'player');
    if (def.healPct) {
      for (const u of allies) this.heal(u, (u.maxHp * def.healPct) / 100, null);
    }
    if (def.shieldPct) {
      for (const u of allies) {
        u.shield = Math.max(u.shield, (u.maxHp * def.shieldPct) / 100);
        u.shieldUntil = this.time + (def.shieldSec ?? 5);
      }
    }
    if (def.aspdPct) {
      for (const u of allies) {
        u.buffAspdPct = Math.max(u.buffAspdPct, def.aspdPct);
        u.buffUntil = this.time + (def.aspdSec ?? 6);
      }
    }
    if (def.freezeSec) {
      for (const u of foes) u.frozenUntil = Math.max(u.frozenUntil, this.time + def.freezeSec);
    }
    this.events.push({ type: 'support', side, supportId: id });
    return true;
  }

  private botSupportAi(dt: number) {
    this.botSupportTimer -= dt;
    if (this.botSupportTimer > 0) return;
    this.botSupportTimer = 0.5;
    const side: ArenaSide = 'enemy';
    const allies = this.unitsOf(side);
    if (allies.length === 0) return;
    const hpPct = allies.reduce((s, u) => s + u.hp, 0) / Math.max(1, allies.reduce((s, u) => s + u.maxHp, 0));
    if (hpPct < 0.4) this.useSupport(side, 'team_heal');
    else if (hpPct < 0.55) this.useSupport(side, 'team_shield');
    if (this.time > 12) this.useSupport(side, 'team_haste');
    // Freeze when 3+ player units cluster within radius 1 of one cell.
    const foes = this.unitsOf('player');
    outer: for (const f of foes) {
      let n = 0;
      for (const o of foes) if (hexDistance(f.cell, o.cell) <= 1) n++;
      if (n >= 3) {
        this.useSupport(side, 'floor_freeze');
        break outer;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Combat helpers
  // -------------------------------------------------------------------------

  private addFloat(u: ArenaUnit, text: string, color: string, big = false) {
    this.floats.push({ x: u.px, y: u.py, text, color, bornAt: this.time, big });
    if (this.floats.length > 60) this.floats.splice(0, this.floats.length - 60);
  }

  private heal(target: ArenaUnit, amount: number, source: ArenaUnit | null) {
    if (target.dead || amount <= 0) return;
    const real = Math.min(amount, target.maxHp - target.hp);
    target.hp += real;
    if (source) source.healDone += real;
    if (real > 0) this.addFloat(target, `+${Math.round(real)}`, '#4ADE80');
  }

  private gainMana(u: ArenaUnit, amount: number) {
    u.mana = Math.min(100, u.mana + amount * u.manaGainMult * stackManaMult(u.stacks));
  }

  private damage(
    target: ArenaUnit,
    raw: number,
    source: ArenaUnit | null,
    opts: { magic?: boolean; crit?: boolean; noFloat?: boolean } = {}
  ) {
    if (target.dead || this.time < target.invulnUntil) return;
    const reduction = opts.magic ? 1 - (1 - target.dmgTakenMult) * 0.5 : target.dmgTakenMult;
    let dmg = raw * reduction;
    // Sheet buffs/debuffs: attacker damage buff + damage-down, target mark.
    if (source) {
      if (this.time < source.buffDmgUntil) dmg *= 1 + source.buffDmgPct / 100;
      if (this.time < source.dmgDownUntil) dmg *= Math.max(0, 1 - source.dmgDownPct / 100);
    }
    if (this.time < target.markUntil) dmg *= 1 + target.markPct / 100;
    // Riposte pack: first hit taken reflects 50%.
    if (target.riposteArmed && source && source.side !== target.side) {
      target.riposteArmed = false;
      this.revealPack(target.side, 'riposte');
      const reflect = dmg * ((PREP_PACK_BY_ID.riposte.reflectPct ?? 50) / 100);
      this.damage(source, reflect, target, { magic: true, noFloat: true });
    }
    if (target.shield > 0 && this.time < target.shieldUntil) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      dmg -= absorbed;
    }
    target.hp -= dmg;
    target.hitFlashUntil = this.time + 0.12;
    if (source) {
      source.dmgDealt += dmg;
      const syn = this.synergy[source.side];
      if (syn.lifestealPct > 0) this.heal(source, (dmg * syn.lifestealPct) / 100, source);
    }
    this.gainMana(target, MANA_ON_HURT);
    if (!opts.noFloat && dmg > 0) {
      const color = opts.crit ? '#FB923C' : target.side === 'enemy' ? '#FDE047' : '#F87171';
      this.addFloat(target, `-${Math.round(dmg)}`, color, Boolean(opts.crit));
    }
    if (target.hp <= 0) this.kill(target, source);
  }

  private kill(target: ArenaUnit, source: ArenaUnit | null) {
    if (target.dead) return;
    target.dead = true;
    target.hp = 0;
    target.deathAt = this.time;
    target.path = [];
    if (source) {
      source.kills += 1;
      const syn = this.synergy[source.side];
      if (syn.manaOnKill > 0) this.gainMana(source, syn.manaOnKill);
    }
    if (!this.firstBloodDone) {
      this.firstBloodDone = true;
      this.events.push({ type: 'firstBlood', side: target.side === 'player' ? 'enemy' : 'player' });
    }
    this.events.push({ type: 'death', side: target.side, heroId: target.heroId });
    // HR synergy: first fallen ally revives once at 30% HP.
    const syn = this.synergy[target.side];
    if (syn.reviveOnce && !this.reviveUsed[target.side]) {
      this.reviveUsed[target.side] = true;
      this.pendingBench.push({ side: target.side, at: this.time + BENCH_DELAY_SEC, cell: { ...target.cell } });
      (this.pendingBench[this.pendingBench.length - 1] as PendingBench & { reviveHeroId?: string }).reviveHeroId = target.heroId;
      return;
    }
    this.benchFallen[target.side].push(target.heroId);
    if (this.benchQueues[target.side].length > 0) {
      this.pendingBench.push({ side: target.side, at: this.time + BENCH_DELAY_SEC, cell: { ...target.cell } });
    }
  }

  private processPendingBench() {
    for (let i = this.pendingBench.length - 1; i >= 0; i--) {
      const p = this.pendingBench[i] as PendingBench & { reviveHeroId?: string };
      if (this.time < p.at) continue;
      this.pendingBench.splice(i, 1);
      const occupied = new Set(this.units.filter((u) => !u.dead).map((u) => hexKey(u.cell)));
      let cell = p.cell;
      if (occupied.has(hexKey(cell))) {
        // nearest free hex on own half
        const half = this.board.rows / 2;
        let best: HexCoord | null = null;
        let bestD = Infinity;
        for (let row = 0; row < this.board.rows; row++) {
          const ownHalf = p.side === 'player' ? row >= half : row < half;
          if (!ownHalf) continue;
          for (let col = 0; col < this.board.cols; col++) {
            const c = { col, row };
            if (occupied.has(hexKey(c))) continue;
            const d = hexDistance(c, p.cell);
            if (d < bestD) {
              bestD = d;
              best = c;
            }
          }
        }
        if (!best) continue;
        cell = best;
      }
      if (p.reviveHeroId) {
        const dead = this.units.find((u) => u.side === p.side && u.heroId === p.reviveHeroId && u.dead);
        if (dead) {
          dead.dead = false;
          dead.hp = Math.round((dead.maxHp * REVIVE_HP_PCT) / 100);
          dead.cell = cell;
          dead.invulnUntil = this.time + BENCH_INVULN_SEC;
          dead.mana = 0;
          this.events.push({ type: 'benchIn', side: p.side, heroId: dead.heroId });
        }
        continue;
      }
      const next = this.benchQueues[p.side].shift();
      if (!next) continue;
      const unit = this.spawnUnit(p.side, next.heroId, next.owned, cell, true);
      if (unit) {
        unit.px = 0;
        unit.py = 0;
        this.events.push({ type: 'benchIn', side: p.side, heroId: next.heroId });
      }
    }
  }

  // -------------------------------------------------------------------------
  // Targeting & movement
  // -------------------------------------------------------------------------

  private pickTarget(u: ArenaUnit): ArenaUnit | null {
    const foes = this.unitsOf(u.side === 'player' ? 'enemy' : 'player');
    if (foes.length === 0) return null;
    if (u.tauntedBy !== null && this.time < u.tauntUntil) {
      const t = foes.find((f) => f.uid === u.tauntedBy);
      if (t) return t;
    }
    let pool = foes;
    if (u.role === 'assassin') {
      // Assassins dive the back line: prefer ranged/support/mage, lowest HP.
      const back = foes.filter((f) => f.role === 'marksman' || f.role === 'mage' || f.role === 'support');
      pool = back.length > 0 ? back : foes;
      return [...pool].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    }
    // Assassins are targeted last while any other enemy lives.
    const nonAssassin = foes.filter((f) => f.role !== 'assassin');
    if (nonAssassin.length > 0) pool = nonAssassin;
    // Tank aggro: prefer a tank within TANK_AGGRO_TILES.
    const tanksNear = pool.filter((f) => f.role === 'tank' && hexDistance(u.cell, f.cell) <= TANK_AGGRO_TILES);
    if (tanksNear.length > 0) pool = tanksNear;
    return [...pool].sort((a, b) => {
      const da = hexDistance(u.cell, a.cell);
      const db = hexDistance(u.cell, b.cell);
      if (da !== db) return da - db;
      return a.hp / a.maxHp - b.hp / b.maxHp;
    })[0];
  }

  private occupiedSet(exceptUid: number): Set<string> {
    const s = new Set<string>();
    for (const u of this.units) {
      if (!u.dead && u.uid !== exceptUid) s.add(hexKey(u.cell));
    }
    return s;
  }

  // -------------------------------------------------------------------------
  // Attacks & skills
  // -------------------------------------------------------------------------

  private basicAttack(u: ArenaUnit, target: ArenaUnit) {
    u.attackAnimUntil = this.time + 0.32;
    const wasEmpowered = registerStackHit(u, this.time, u.role, false);
    const prof = empoweredProfile(u.role);
    const syn = this.synergy[u.side];
    const doHit = () => {
      if (target.dead) return;
      let mult = stackDamageMult(u.stacks);
      let crit = Math.random() < u.crit + (this.time < u.buffCritUntil ? u.buffCritPct / 100 : 0);
      if (wasEmpowered) {
        mult *= prof.dmgMult;
        if (prof.guaranteedCrit) crit = true;
      }
      // Synergy damage modifiers.
      const hpPct = target.hp / target.maxHp;
      if (hpPct > 0.5) mult *= 1 + syn.highHpDmgPct / 100;
      if (hpPct < 0.35) mult *= 1 + syn.executePct / 100;
      const backRow = u.side === 'player' ? target.cell.row < this.board.rows / 4 : target.cell.row >= this.board.rows - this.board.rows / 4;
      if (backRow) mult *= 1 + syn.backlineDmgPct / 100;
      let dmg = u.atk * mult;
      if (crit) {
        dmg *= u.critDmg;
        registerStackHit(u, this.time, u.role, true); // assassin crit stacks faster
      }
      this.damage(target, dmg, u, { magic: u.role === 'mage', crit });
      this.gainMana(u, MANA_ON_HIT);
      // Mage splash.
      if (u.role === 'mage') {
        for (const cell of hexesInRadius(target.cell, 1, this.board)) {
          const other = this.units.find((x) => !x.dead && x.side === target.side && x.uid !== target.uid && x.cell.col === cell.col && x.cell.row === cell.row);
          if (other) this.damage(other, (dmg * MAGE_BASIC_SPLASH_PCT) / 100, u, { magic: true });
        }
      }
      // Empowered splash / slow / knockback.
      if (wasEmpowered) {
        if (prof.splashPct > 0) {
          for (const cell of hexesInRadius(target.cell, Math.max(1, Math.round(prof.splashRadiusTiles)), this.board)) {
            const other = this.units.find((x) => !x.dead && x.side === target.side && x.uid !== target.uid && x.cell.col === cell.col && x.cell.row === cell.row);
            if (other) this.damage(other, (dmg * prof.splashPct) / 100, u, { magic: u.role === 'mage' });
          }
        }
        if (prof.slowPct > 0 && !target.dead) {
          target.slowPct = Math.max(target.slowPct, prof.slowPct);
          target.slowUntil = this.time + prof.slowSec;
        }
        if (prof.knockback && !target.dead) this.knockback(u, target);
        if (prof.selfShieldPct > 0) {
          u.shield = Math.max(u.shield, (u.maxHp * prof.selfShieldPct) / 100);
          u.shieldUntil = this.time + 3;
        }
        if (prof.healAoePct > 0) {
          for (const ally of this.unitsOf(u.side)) {
            if (hexDistance(u.cell, ally.cell) <= prof.healRadiusTiles) {
              this.heal(ally, ((ally.maxHp * prof.healAoePct) / 100) * u.healMult, u);
            }
          }
        }
      }
      // Admin synergy slow on hit.
      if (syn.slowOnHitPct > 0 && !target.dead) {
        target.slowPct = Math.max(target.slowPct, syn.slowOnHitPct);
        target.slowUntil = this.time + syn.slowOnHitSec;
      }
      // Support basic heal.
      if (u.role === 'support') {
        const allies = this.unitsOf(u.side).filter((a) => a.hp < a.maxHp);
        if (allies.length > 0) {
          const weakest = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
          this.heal(weakest, ((u.maxHp * SUPPORT_BASIC_HEAL_PCT) / 100) * u.healMult, u);
          registerStackHit(u, this.time, u.role, false);
        }
      }
    };
    if (u.range > 1) {
      this.projectiles.push({
        fromUid: u.uid,
        toUid: target.uid,
        bornAt: this.time,
        travelSec: 0.22,
        color: u.role === 'mage' ? '#C084FC' : '#FDE047',
        onHit: doHit,
      });
    } else {
      doHit();
    }
  }

  private knockback(from: ArenaUnit, target: ArenaUnit) {
    const dx = Math.sign(target.cell.col - from.cell.col) || (target.side === 'player' ? 1 : -1);
    const dest = { col: target.cell.col + dx, row: target.cell.row };
    if (dest.col < 0 || dest.col >= this.board.cols) return;
    if (this.units.some((x) => !x.dead && x.uid !== target.uid && x.cell.col === dest.col && x.cell.row === dest.row)) return;
    target.cell = dest;
    target.path = [];
  }

  private castSkill(u: ArenaUnit, target: ArenaUnit) {
    const hero = HERO_BY_ID[u.heroId];
    if (!hero) return;
    const skill = getHeroSkill(hero);
    u.mana = 0;
    u.castUntil = this.time + 0.55;
    u.attackAnimUntil = this.time + 0.55;
    this.events.push({ type: 'skill', side: u.side, heroId: u.heroId, skillNameEn: hero.skillName, skillNameVi: hero.skillNameVi, uid: u.uid });
    const syn = this.synergy[u.side];
    const foes = this.unitsOf(u.side === 'player' ? 'enemy' : 'player');
    const allies = this.unitsOf(u.side);
    const skillDmg = (pct: number) => (u.atk * pct * u.skillDmgMult) / 100;
    const applyExtras = (t: ArenaUnit) => {
      if (skill.slowPct && skill.slowSec) {
        t.slowPct = Math.max(t.slowPct, skill.slowPct);
        t.slowUntil = this.time + skill.slowSec;
      }
      if (skill.stunSec) t.stunUntil = Math.max(t.stunUntil, this.time + skill.stunSec);
      if (skill.dotPct && skill.dotSec) {
        t.dotDps = (u.atk * skill.dotPct) / 100;
        t.dotUntil = this.time + skill.dotSec;
      }
      if (skill.knockback) this.knockback(u, t);
      if (skill.tauntSec) {
        t.tauntedBy = u.uid;
        t.tauntUntil = this.time + skill.tauntSec;
      }
      if (skill.markDmgTakenPct && skill.markSec) {
        t.markPct = Math.max(t.markPct, skill.markDmgTakenPct);
        t.markUntil = this.time + skill.markSec;
      }
      if (skill.enemyDmgDownPct && skill.enemyDmgDownSec) {
        t.dmgDownPct = Math.max(t.dmgDownPct, skill.enemyDmgDownPct);
        t.dmgDownUntil = this.time + skill.enemyDmgDownSec;
      }
    };
    // Skill damage with sheet kill rewards (mana refund / heal on kill).
    const skillDamage = (t: ArenaUnit, amount: number, opts: { magic?: boolean; crit?: boolean }) => {
      const wasAlive = !t.dead;
      this.damage(t, amount, u, opts);
      if (wasAlive && t.dead) {
        if (skill.manaRefundPctOnKill) this.gainMana(u, skill.manaRefundPctOnKill);
        if (skill.healOnKillPctMaxHp) this.heal(u, (u.maxHp * skill.healOnKillPctMaxHp) / 100, u);
      }
    };
    const applyAllyBuffs = (ally: ArenaUnit) => {
      const sec = skill.buffSec ?? 4;
      if (skill.buffDmgPct) {
        ally.buffDmgPct = Math.max(ally.buffDmgPct, skill.buffDmgPct);
        ally.buffDmgUntil = this.time + sec;
      }
      if (skill.buffCritPct) {
        ally.buffCritPct = Math.max(ally.buffCritPct, skill.buffCritPct);
        ally.buffCritUntil = this.time + sec;
      }
      if (skill.cleanseSlow) {
        ally.slowPct = 0;
        ally.slowUntil = 0;
      }
    };
    const crit = skill.critGuaranteed ? true : Math.random() < u.crit + (this.time < u.buffCritUntil ? u.buffCritPct / 100 : 0);
    const critMult = crit ? u.critDmg : 1;

    switch (skill.kind) {
      case 'single': {
        skillDamage(target, skillDmg(skill.dmgPct ?? 200) * critMult, { magic: skill.dmgType === 'magic', crit });
        applyExtras(target);
        break;
      }
      case 'multi': {
        const hits = skill.hits ?? 3;
        for (let i = 0; i < hits; i++) {
          const t = foes[i % Math.max(1, foes.length)] ?? target;
          const mult = i === hits - 1 ? (skill.lastHitMult ?? 1) : 1;
          skillDamage(t, skillDmg(skill.dmgPct ?? 120) * critMult * mult, { magic: skill.dmgType === 'magic', crit });
          applyExtras(t);
        }
        break;
      }
      case 'aoe': {
        const radius = Math.max(1, Math.round((skill.radius ?? 1) + syn.skillRadiusBonus));
        for (const cell of hexesInRadius(target.cell, radius, this.board)) {
          const t = foes.find((f) => f.cell.col === cell.col && f.cell.row === cell.row);
          if (t) {
            skillDamage(t, skillDmg(skill.dmgPct ?? 150) * critMult, { magic: skill.dmgType === 'magic', crit });
            applyExtras(t);
          }
        }
        // Self-shield (Chief Guard) + ally buffs around the caster (Strategist).
        if (skill.shieldPct) {
          u.shield = Math.max(u.shield, (u.maxHp * skill.shieldPct) / 100);
          u.shieldUntil = this.time + (skill.shieldSec ?? 4);
        }
        if (skill.buffDmgPct || skill.buffCritPct || skill.cleanseSlow) {
          for (const ally of allies) {
            if (hexDistance(u.cell, ally.cell) <= Math.max(2, radius)) applyAllyBuffs(ally);
          }
        }
        break;
      }
      case 'heal': {
        const radius = Math.max(1, Math.round(skill.radius ?? 2));
        let healed = allies.filter((a) => hexDistance(u.cell, a.cell) <= radius);
        if (skill.healTargets) {
          healed = [...healed].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, skill.healTargets);
        }
        for (const ally of healed) {
          this.heal(ally, ((ally.maxHp * (skill.healPct ?? 20)) / 100) * u.healMult, u);
          applyAllyBuffs(ally);
          if (skill.shieldPct) {
            ally.shield = Math.max(ally.shield, (ally.maxHp * skill.shieldPct) / 100);
            ally.shieldUntil = this.time + (skill.shieldSec ?? 4);
          }
        }
        // Hybrid heals (Warm Heart / Cooling Fan) also hit nearby foes.
        if (skill.dmgPct) {
          for (const f of foes) {
            if (hexDistance(u.cell, f.cell) <= radius) {
              skillDamage(f, skillDmg(skill.dmgPct) * critMult, { magic: skill.dmgType === 'magic', crit });
              applyExtras(f);
            }
          }
        }
        break;
      }
      case 'shield': {
        for (const ally of allies) {
          ally.shield = Math.max(ally.shield, (ally.maxHp * (skill.shieldPct ?? 20)) / 100);
          ally.shieldUntil = this.time + (skill.shieldSec ?? 4);
        }
        if (skill.tauntSec) {
          for (const f of foes) {
            if (hexDistance(u.cell, f.cell) <= (skill.tauntRadius ?? 2)) {
              f.tauntedBy = u.uid;
              f.tauntUntil = this.time + skill.tauntSec;
            }
          }
        }
        break;
      }
      case 'dash': {
        // Dash to a free hex next to the target, then strike.
        const adj = hexesInRadius(target.cell, 1, this.board).filter(
          (c) => !this.units.some((x) => !x.dead && x.uid !== u.uid && x.cell.col === c.col && x.cell.row === c.row)
        );
        if (adj.length > 0) {
          u.cell = adj.sort((a, b) => hexDistance(a, u.cell) - hexDistance(b, u.cell))[0];
          u.path = [];
        }
        skillDamage(target, skillDmg(skill.dmgPct ?? 250) * critMult, { magic: skill.dmgType === 'magic', crit });
        applyExtras(target);
        break;
      }
    }
    if (skill.buffAspdPct && skill.buffSec) {
      u.buffAspdPct = Math.max(u.buffAspdPct, skill.buffAspdPct);
      u.buffUntil = this.time + skill.buffSec;
    }
    // Ally-wide attack-speed buffs (Gate Keeper rally) reach nearby allies.
    if (skill.kind === 'heal' && skill.buffAspdPct && skill.buffSec) {
      for (const ally of allies) {
        if (hexDistance(u.cell, ally.cell) <= Math.max(1, Math.round(skill.radius ?? 2))) {
          ally.buffAspdPct = Math.max(ally.buffAspdPct, skill.buffAspdPct);
          ally.buffUntil = this.time + skill.buffSec;
        }
      }
    }
    if (skill.healPct && skill.kind !== 'heal') {
      this.heal(u, ((u.maxHp * skill.healPct) / 100) * u.healMult, u);
    }
  }

  // -------------------------------------------------------------------------
  // Main tick
  // -------------------------------------------------------------------------

  tick(dt: number) {
    if (this.ended) return;
    this.time += dt;
    this.botSupportAi(dt);
    this.processPendingBench();

    // Projectiles.
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (this.time - p.bornAt >= p.travelSec) {
        this.projectiles.splice(i, 1);
        p.onHit();
      }
    }

    for (const u of this.units) {
      if (u.dead) continue;
      decayStacks(u, this.time);
      this.gainMana(u, MANA_PER_SEC * dt);
      if (u.dotDps > 0 && this.time < u.dotUntil) {
        this.damage(u, u.dotDps * dt, null, { magic: true, noFloat: true });
        if (u.dead) continue;
      }
      const frozen = this.time < u.frozenUntil;
      const stunned = this.time < u.stunUntil;
      if (frozen || stunned) continue;

      const target = this.pickTarget(u);
      u.targetUid = target?.uid ?? null;
      if (!target) continue;
      u.facing = target.cell.col >= u.cell.col ? 1 : -1;

      const dist = hexDistance(u.cell, target.cell);
      const slowMult = this.time < u.slowUntil ? 1 - u.slowPct / 100 : 1;
      if (dist > u.range) {
        // Move toward target.
        u.pathTimer -= dt;
        if (u.pathTimer <= 0 || u.path.length === 0) {
          u.pathTimer = 0.35;
          const path = findPath(u.cell, target.cell, u.range, this.board, this.occupiedSet(u.uid));
          u.path = path ?? [];
          // Keep moveProgress across repaths: resetting it here made
          // long-distance movement impossible (max progress inside
          // one 0.35s repath window is moveSpeed*0.35 <= 0.77 < 1
          // hex, so a unit out of range never stepped a cell).
        }
        if (u.path.length > 0) {
          u.moveProgress += dt * u.moveSpeed * slowMult;
          while (u.moveProgress >= 1 && u.path.length > 0) {
            const next = u.path[0];
            const blockedNow = this.units.some(
              (x) => !x.dead && x.uid !== u.uid && x.cell.col === next.col && x.cell.row === next.row
            );
            if (blockedNow) {
              u.path = [];
              u.moveProgress = 0;
              break;
            }
            u.cell = next;
            u.path.shift();
            u.moveProgress -= 1;
          }
        }
        continue;
      }

      // In range: attack / cast.
      u.path = [];
      const buffMult = this.time < u.buffUntil ? 1 + u.buffAspdPct / 100 : 1;
      u.cooldown -= dt * buffMult * slowMult;
      if (u.mana >= 100) {
        this.castSkill(u, target);
        u.cooldown = Math.max(u.cooldown, 0.4);
        continue;
      }
      if (u.cooldown <= 0) {
        u.cooldown = 1 / Math.max(0.2, u.aspd);
        this.basicAttack(u, target);
      }
    }

    // Floats cleanup.
    this.floats = this.floats.filter((f) => this.time - f.bornAt < 1.1);

    // End conditions.
    const playerAlive = this.unitsOf('player').length + this.benchQueues.player.length + this.pendingBench.filter((p) => p.side === 'player').length;
    const enemyAlive = this.unitsOf('enemy').length + this.benchQueues.enemy.length + this.pendingBench.filter((p) => p.side === 'enemy').length;
    if (playerAlive === 0 || enemyAlive === 0) {
      this.ended = true;
      this.winner = playerAlive > 0 ? 'player' : 'enemy';
      return;
    }
    if (this.time >= BATTLE_TIME_LIMIT) {
      this.ended = true;
      const pct = (side: ArenaSide) => {
        const all = this.units.filter((u) => u.side === side);
        const max = all.reduce((s, u) => s + u.maxHp, 0);
        const cur = all.reduce((s, u) => s + Math.max(0, u.hp), 0);
        return max > 0 ? cur / max : 0;
      };
      this.winner = pct('player') >= pct('enemy') ? 'player' : 'enemy';
    }
  }

  resultStats(): { heroId: string; side: ArenaSide; dmgDealt: number; healDone: number; kills: number; died: boolean }[] {
    return this.units.map((u) => ({
      heroId: u.heroId,
      side: u.side,
      dmgDealt: Math.round(u.dmgDealt),
      healDone: Math.round(u.healDone),
      kills: u.kills,
      died: u.dead,
    }));
  }
}
