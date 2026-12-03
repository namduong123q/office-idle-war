// Single source of truth for combat numbers.
// Every number shown in skill/passive descriptions is generated from the
// constants in this file, and the battle engine consumes the same constants,
// so description text can never drift from combat behavior.

import { HeroRole, Language, Rarity } from '../types/game';

export interface CharStats {
  hp: number;
  atk: number;
  matk: number;
  armor: number;
  mr: number;
  crit: number; // 0..0.6
  pen: number;
  mpen: number;
  manaCap: number;
  aspd: number; // attacks per second
  range: number; // tiles
  moveSpeed: number;
  hpGrowth: number; // per-level HP growth (0.09 default; ranged supports 0.07/0.075)
}

export const GROWTH = { hp: 0.09, atk: 0.08, armor: 0.05, critPerLevel: 0.005, critCap: 0.6 };
export const CRIT_MULT = 1.5;
export const MANA_REGEN_PER_SEC = 1;
export const MANA_ON_HIT_DEALT = 1;
export const MANA_ON_HIT_TAKEN = 2;

export function statsAtLevel(base: CharStats, level: number): CharStats {
  const n = Math.max(0, level - 1);
  return {
    ...base,
    hp: Math.round(base.hp * Math.pow(1 + base.hpGrowth, n)),
    atk: Math.round(base.atk * Math.pow(1 + GROWTH.atk, n)),
    matk: Math.round(base.matk * Math.pow(1 + GROWTH.atk, n)),
    armor: Math.round(base.armor * Math.pow(1 + GROWTH.armor, n)),
    mr: Math.round(base.mr * Math.pow(1 + GROWTH.armor, n)),
    crit: Math.min(GROWTH.critCap, base.crit + GROWTH.critPerLevel * n),
  };
}

// ---------------------------------------------------------------------------
// Sheet characters (Chapter 1 cast + tax team + cat) — exact Lv1 tables from
// the owner's skill sheet. Sprite folder slugs match public/sprites/<slug>.
// ---------------------------------------------------------------------------

export interface SheetChar {
  stats: CharStats;
  sprite: string;
  skill: SkillDef;
  passive: PassiveDef;
  nameEn: string;
  nameVi: string;
}

export interface SkillDef {
  id: string;
  // damage
  dmgPctAtk?: number; // % of ATK (physical)
  dmgPctMatk?: number; // % of MATK (magic)
  hits?: number;
  lastHitMult?: number; // final hit multiplier (e.g. 2 = double)
  radius?: number; // AoE radius in tiles
  durationSec?: number;
  tickSec?: number;
  tickPctAtk?: number;
  tickPctMatk?: number;
  // healing / shield
  healPctMatk?: number; // % of MATK
  healPctMaxHp?: number;
  healPctMissingHp?: number;
  shieldFlatBase?: number; // flat at Lv1 scale, grows with maxHp ratio
  shieldPctMaxHp?: number;
  shieldSec?: number;
  // control / modifiers
  stunSec?: number;
  slowPct?: number;
  slowSec?: number;
  selfAspdBuffPct?: number;
  selfAspdBuffSec?: number;
  allyDmgBuffPct?: number;
  allyCritBuffPct?: number;
  enemyArmorShredPct?: number;
  markDmgTakenPct?: number;
  markSec?: number;
  manaRefundPctOnKill?: number;
  guaranteedCrit?: boolean;
  stacksToCast?: number; // alternative cast trigger (Team Spirit)
  coins?: number; // Ledger Witch coin rain
  stunCoinThreshold?: number;
}

export interface PassiveDef {
  id: string;
  // numeric fields, all optional per character
  intervalSec?: number;
  aspdBuffPct?: number;
  aspdBuffSec?: number;
  healPctMaxHp?: number;
  shieldPctMaxHp?: number;
  allyRegenPctMaxHpPerSec?: number;
  killRoomDmgBuffPct?: number;
  killRoomDmgBuffSec?: number;
  killRoomDmgBuffStacks?: number;
  lowHpThresholdPct?: number;
  lowHpDmgBuffPct?: number;
  lifestealPct?: number;
  killHealPctMaxHp?: number;
  markStacks?: number;
  markDetonatePctAtk?: number;
  markSlowPct?: number;
  markSlowSec?: number;
  executeBonusPct?: number; // extra dmg vs low-hp targets
  executeThresholdPct?: number;
  killMoveBuffPct?: number;
  killMoveBuffSec?: number;
  hitAspdStackPct?: number;
  hitAspdStackMax?: number;
  bugStacks?: number;
  bugStunSec?: number;
  bugDmgPctMatk?: number;
  armorShredPct?: number;
  armorShredSec?: number;
  killDmgStackPct?: number;
  killDmgStackMaxPct?: number;
  stackDmgPct?: number;
  stackMax?: number;
  stackDashPctAtk?: number;
  empoweredNextPct?: number;
  empoweredHealPctMaxHp?: number;
  stealthSec?: number;
  reviveOnce?: boolean;
  everyNthHitMult?: number;
  everyNthHitN?: number;
  bouncePct?: number;
  coinDropChance?: number;
  basicStunSec?: number;
  basicSlowPct?: number;
  basicSlowSec?: number;
  basicHealPctMatk?: number;
  basicMagic?: boolean;
  markDmgTakenPct?: number;
  markSec?: number;
  basicDmgPctMatk?: number;
  behindBonusPct?: number;
  // enemy passives
  auraAspdPct?: number;
  auraDmgPct?: number;
  auraRadius?: number;
  deathStunAlliesSec?: number;
  stealthEntrySec?: number;
  firstHitMult?: number;
  bossPhaseHpStepPct?: number;
  bossPhaseDmgPct?: number;
  bossSummonCount?: number;
  bossBurnThresholdPct?: number;
  bossBurnPct?: number;
}

const S = (p: Partial<CharStats> & Pick<CharStats, 'hp' | 'atk' | 'manaCap'>): CharStats => ({
  matk: 0, armor: 0, mr: 0, crit: 0.05, pen: 0, mpen: 0, aspd: 1, range: 1, moveSpeed: 3,
  hpGrowth: GROWTH.hp, ...p,
});

export const SHEET_STAFF: Record<string, SheetChar> = {
  gate_keeper: {
    nameEn: 'Gate Keeper', nameVi: 'Ông Bảo Vệ', sprite: 'gate-keeper',
    stats: S({ hp: 1000, atk: 55, matk: 20, armor: 28, mr: 24, crit: 0.05, manaCap: 24, aspd: 1.0, range: 1, moveSpeed: 3.2 }),
    passive: { id: 'coffee', intervalSec: 8, aspdBuffPct: 15, aspdBuffSec: 3, healPctMaxHp: 1 },
    skill: { id: 'gate_heal', healPctMatk: 100, healPctMaxHp: 5, selfAspdBuffPct: 30, selfAspdBuffSec: 5 },
  },
  iron_gate: {
    nameEn: 'Iron Gate', nameVi: 'Cổng Thép', sprite: 'iron-gate',
    stats: S({ hp: 1300, atk: 48, matk: 0, armor: 45, mr: 38, crit: 0.05, manaCap: 45, aspd: 0.8, range: 1, moveSpeed: 2.8 }),
    passive: { id: 'steel_body', intervalSec: 8, shieldPctMaxHp: 5, basicStunSec: 0.5 },
    skill: { id: 'steel_bastion', shieldFlatBase: 500, shieldSec: 2, healPctMissingHp: 2 },
  },
  warm_heart: {
    nameEn: 'Warm Heart', nameVi: 'Ấm Lòng', sprite: 'warm-heart',
    stats: S({ hp: 700, atk: 30, matk: 55, armor: 20, mr: 26, crit: 0.05, mpen: 5, manaCap: 22, aspd: 0.9, range: 4, moveSpeed: 3.0, hpGrowth: 0.07 }),
    passive: { id: 'warm_aura', allyRegenPctMaxHpPerSec: 0.5, basicHealPctMatk: 80, basicDmgPctMatk: 60 },
    skill: { id: 'welcome_aura', healPctMatk: 150, healPctMaxHp: 4, dmgPctMatk: 80, radius: 2.2, stunSec: 0.2 },
  },
  team_spirit: {
    nameEn: 'Team Spirit', nameVi: 'Lửa Đội', sprite: 'team-spirit',
    stats: S({ hp: 720, atk: 65, matk: 10, armor: 22, mr: 22, crit: 0.15, pen: 5, manaCap: 26, aspd: 1.05, range: 4, moveSpeed: 3.1, hpGrowth: 0.075 }),
    passive: { id: 'morale', killRoomDmgBuffPct: 1, killRoomDmgBuffSec: 5, killRoomDmgBuffStacks: 5 },
    skill: { id: 'morale_boost', dmgPctAtk: 100, hits: 2, guaranteedCrit: true, stacksToCast: 5 },
  },
  chief_guard: {
    nameEn: 'Chief Guard', nameVi: 'Trưởng Vệ Sĩ', sprite: 'truong-ve-si',
    stats: S({ hp: 1150, atk: 95, matk: 10, armor: 35, mr: 30, crit: 0.12, pen: 12, manaCap: 34, aspd: 1.0, range: 1, moveSpeed: 3.2 }),
    passive: { id: 'indomitable', lowHpThresholdPct: 40, lowHpDmgBuffPct: 25, lifestealPct: 15, killHealPctMaxHp: 5, everyNthHitN: 3, everyNthHitMult: 2 },
    skill: { id: 'total_counter', dmgPctAtk: 180, radius: 1.8, stunSec: 0.6, shieldPctMaxHp: 10, shieldSec: 4 },
  },
  stamp_master: {
    nameEn: 'Stamp Master', nameVi: 'Thần Dấu', sprite: 'stamp-master',
    stats: S({ hp: 800, atk: 70, matk: 40, armor: 26, mr: 22, crit: 0.08, pen: 5, mpen: 5, manaCap: 24, aspd: 0.95, range: 1, moveSpeed: 3.1 }),
    passive: { id: 'ink_marks', markStacks: 3, markDetonatePctAtk: 120, markSlowPct: 20, markSlowSec: 1 },
    skill: { id: 'paper_storm', durationSec: 3, tickSec: 0.5, tickPctAtk: 60, radius: 1.8 },
  },
  deal_closer: {
    nameEn: 'Deal Closer', nameVi: 'Thánh Chốt Đơn', sprite: 'deal-closer',
    stats: S({ hp: 760, atk: 88, matk: 10, armor: 20, mr: 18, crit: 0.15, pen: 15, manaCap: 28, aspd: 1.1, range: 3, moveSpeed: 3.6 }),
    passive: { id: 'closer', executeBonusPct: 15, executeThresholdPct: 30, killMoveBuffPct: 10, killMoveBuffSec: 2 },
    skill: { id: 'charm_deal', dmgPctAtk: 220, stunSec: 0.7, manaRefundPctOnKill: 50 },
  },
  telesales: {
    nameEn: 'Telesales', nameVi: 'Nhân Viên Gọi Điện', sprite: 'telesales',
    stats: S({ hp: 650, atk: 72, matk: 0, armor: 16, mr: 14, crit: 0.12, pen: 8, manaCap: 27, aspd: 1.15, range: 3, moveSpeed: 3.4 }),
    passive: { id: 'rapid_calls', hitAspdStackPct: 1, hitAspdStackMax: 5 },
    skill: { id: 'closing_call', dmgPctAtk: 100, hits: 3, lastHitMult: 2 },
  },
  code_wizard: {
    nameEn: 'Code Wizard', nameVi: 'Phù Thủy Code', sprite: 'code-wizard',
    stats: S({ hp: 700, atk: 22, matk: 90, armor: 16, mr: 28, crit: 0.08, mpen: 12, manaCap: 16, aspd: 0.85, range: 4, moveSpeed: 3.0 }),
    passive: { id: 'overload', bugStacks: 5, bugStunSec: 0.4, bugDmgPctMatk: 100 },
    skill: { id: 'firewall', durationSec: 4, tickSec: 0.5, tickPctMatk: 40, radius: 2.4, slowPct: 40 },
  },
  strategist: {
    nameEn: 'Strategist', nameVi: 'Quân Sư', sprite: 'strategist',
    stats: S({ hp: 720, atk: 25, matk: 75, armor: 20, mr: 26, crit: 0.08, mpen: 10, manaCap: 19, aspd: 0.9, range: 4, moveSpeed: 3.0, hpGrowth: 0.075 }),
    passive: { id: 'foresight', intervalSec: 12, armorShredPct: 10, armorShredSec: 3, markDmgTakenPct: 10, markSec: 3 },
    skill: { id: 'master_plan', durationSec: 6, allyDmgBuffPct: 15, allyCritBuffPct: 10, slowPct: 20 },
  },
  ledger_witch: {
    nameEn: 'Ledger Witch', nameVi: 'Bà Chúa Sổ Sách', sprite: 'ledger-witch',
    stats: S({ hp: 700, atk: 105, matk: 20, armor: 18, mr: 20, crit: 0.16, pen: 12, manaCap: 38, aspd: 1.1, range: 5, moveSpeed: 3.1 }),
    passive: { id: 'compound', killDmgStackPct: 1, killDmgStackMaxPct: 20, bouncePct: 60, coinDropChance: 20 },
    skill: { id: 'golden_ledger', durationSec: 2.5, coins: 8, dmgPctAtk: 45, stunCoinThreshold: 5, stunSec: 0.4 },
  },
  viral_queen: {
    nameEn: 'Viral Queen', nameVi: 'Nữ Hoàng Viral', sprite: 'viral-queen',
    stats: S({ hp: 720, atk: 110, matk: 15, armor: 18, mr: 16, crit: 0.24, pen: 20, manaCap: 30, aspd: 1.2, range: 2, moveSpeed: 3.7 }),
    passive: { id: 'viral_stacks', stackDmgPct: 4, stackMax: 5, stackDashPctAtk: 200, executeBonusPct: 20, executeThresholdPct: 40 },
    skill: { id: 'viral_wave', dmgPctAtk: 150, radius: 1.6, markDmgTakenPct: 15, markSec: 3 },
  },
  aegis_director: {
    nameEn: 'Shadow Executive', nameVi: 'Tay Phải Bóng Tối', sprite: 'shadow-executive',
    stats: S({ hp: 880, atk: 120, matk: 30, armor: 26, mr: 24, crit: 0.22, pen: 25, mpen: 10, manaCap: 30, aspd: 1.2, range: 1, moveSpeed: 3.8 }),
    passive: { id: 'ghost', empoweredNextPct: 80, empoweredHealPctMaxHp: 5, stealthSec: 1, behindBonusPct: 30 },
    skill: { id: 'silent_order', durationSec: 3, tickSec: 0.5, tickPctMatk: 60, radius: 2.2, enemyArmorShredPct: 20, stunSec: 0.5 },
  },
};

export const SHEET_ENEMIES: Record<string, SheetChar> = {
  tax_officer: {
    nameEn: 'Tax Officer', nameVi: 'Nhân Viên Thuế', sprite: 'tax-officer',
    stats: S({ hp: 350, atk: 25, matk: 5, armor: 8, mr: 6, crit: 0.05, manaCap: 27, aspd: 0.9, range: 1, moveSpeed: 3.0 }),
    passive: { id: 'none' }, skill: { id: 'none' },
  },
  tax_sprinter: {
    nameEn: 'Sprinter', nameVi: 'Chạy Nhanh', sprite: 'sprinter',
    stats: S({ hp: 300, atk: 22, matk: 0, armor: 6, mr: 6, crit: 0.08, manaCap: 23, aspd: 1.3, range: 1, moveSpeed: 4.2 }),
    passive: { id: 'none' }, skill: { id: 'none' },
  },
  senior_inspector: {
    nameEn: 'Senior Inspector', nameVi: 'Thanh Tra Cấp Cao', sprite: 'senior-inspector',
    stats: S({ hp: 450, atk: 30, matk: 18, armor: 12, mr: 10, crit: 0.05, mpen: 5, manaCap: 31, aspd: 0.85, range: 2, moveSpeed: 2.9 }),
    passive: { id: 'rule_board', basicSlowPct: 15, basicSlowSec: 1 }, skill: { id: 'none' },
  },
  stamp_officer: {
    nameEn: 'Stamp Officer', nameVi: 'Viên Đóng Dấu', sprite: 'stamp-officer',
    stats: S({ hp: 400, atk: 12, matk: 45, armor: 8, mr: 10, crit: 0.08, mpen: 8, manaCap: 19, aspd: 0.8, range: 4, moveSpeed: 2.9 }),
    passive: { id: 'ink_throw', basicMagic: true, basicDmgPctMatk: 100 }, skill: { id: 'none' },
  },
  audit_drone: {
    nameEn: 'Drone Operator', nameVi: 'Điều Khiển Drone', sprite: 'drone-operator',
    stats: S({ hp: 380, atk: 40, matk: 12, armor: 7, mr: 8, crit: 0.12, pen: 5, manaCap: 38, aspd: 1.0, range: 5, moveSpeed: 3.0 }),
    passive: { id: 'none' }, skill: { id: 'none' },
  },
  shredder_golem: {
    nameEn: 'Paper Shredder Golem', nameVi: 'Golem Máy Hủy Giấy', sprite: 'shredder-golem',
    stats: S({ hp: 900, atk: 35, matk: 0, armor: 30, mr: 18, crit: 0.0, manaCap: 50, aspd: 0.7, range: 1, moveSpeed: 2.4 }),
    passive: { id: 'none' },
    skill: { id: 'shredder_vortex', durationSec: 2.5, tickSec: 0.5, tickPctAtk: 50, radius: 1.8 },
  },
  undercover_auditor: {
    nameEn: 'Undercover Auditor', nameVi: 'Kiểm Toán Ngầm', sprite: 'undercover-auditor',
    stats: S({ hp: 480, atk: 55, matk: 12, armor: 12, mr: 10, crit: 0.18, pen: 18, mpen: 5, manaCap: 29, aspd: 1.1, range: 3, moveSpeed: 3.5 }),
    passive: { id: 'disguise', stealthEntrySec: 3, firstHitMult: 2 }, skill: { id: 'none' },
  },
  audit_robot: {
    nameEn: 'Audit Robot', nameVi: 'Robot Kiểm Toán', sprite: 'audit-robot',
    stats: S({ hp: 600, atk: 35, matk: 28, armor: 20, mr: 20, crit: 0.05, mpen: 8, manaCap: 32, aspd: 0.9, range: 4, moveSpeed: 2.8 }),
    passive: { id: 'command_antenna', auraAspdPct: 15, auraDmgPct: 10, auraRadius: 3, deathStunAlliesSec: 0.5 },
    skill: { id: 'none' },
  },
  chief_inspector: {
    nameEn: 'Chief Tax Inspector', nameVi: 'Trưởng Đoàn Thanh Tra', sprite: 'chief-inspector',
    stats: S({ hp: 2600, atk: 95, matk: 50, armor: 45, mr: 40, crit: 0.12, pen: 15, mpen: 10, manaCap: 35, aspd: 0.85, range: 1, moveSpeed: 2.9 }),
    passive: { id: 'authority', bossPhaseHpStepPct: 20, bossPhaseDmgPct: 10, bossSummonCount: 2, bossBurnThresholdPct: 30, bossBurnPct: 20, everyNthHitN: 3, basicSlowPct: 30, basicSlowSec: 1 },
    skill: { id: 'audit_hammer', dmgPctAtk: 200, radius: 2.0, stunSec: 0.8, durationSec: 3, tickSec: 0.5, tickPctAtk: 30 },
  },
};

// Warning-board enemies: formidable + boss. Danger/counter text per language
// lives in i18n (warn_<type>_danger / warn_<type>_counter).
// Office Cat (E pet, Support) — sheet stats; joins battles when equipped.
export const SHEET_PET = {
  nameEn: 'Office Cat', nameVi: 'Mèo Văn Phòng', sprite: 'office-cat',
  stats: S({ hp: 500, atk: 35, matk: 15, armor: 12, mr: 12, crit: 0.10, manaCap: 21, aspd: 1.25, range: 1, moveSpeed: 4.0 }),
  passive: { id: 'nine_lives', reviveOnce: true } as PassiveDef,
  skill: { id: 'coin_collect', healPctMatk: 60, healPctMaxHp: 1 } as SkillDef,
};

export const WARNING_ENEMIES = ['shredder_golem', 'undercover_auditor', 'audit_robot', 'chief_inspector'] as const;

// ---------------------------------------------------------------------------
// Generic heroes (non-sheet roster): role templates calibrated to sheet scale.
// R-equivalent bases; rarity multiplier applied on top (R 1.0 / E 1.25 /
// L 1.6 / H 2.2), matching the sheet's R<E<L<H power order.
// ---------------------------------------------------------------------------

export const RARITY_MULT: Record<Rarity, number> = { rare: 1.0, epic: 1.25, legendary: 1.6, heroic: 2.2 };

export const ROLE_TEMPLATE: Record<HeroRole, CharStats> = {
  tank: S({ hp: 1300, atk: 48, matk: 0, armor: 45, mr: 38, crit: 0.05, manaCap: 48, aspd: 0.8, range: 1, moveSpeed: 2.8 }),
  support: S({ hp: 850, atk: 40, matk: 45, armor: 22, mr: 25, crit: 0.05, manaCap: 24, aspd: 0.95, range: 4, moveSpeed: 3.0, hpGrowth: 0.07 }),
  brawler: S({ hp: 900, atk: 72, matk: 10, armor: 28, mr: 24, crit: 0.08, pen: 5, manaCap: 30, aspd: 1.0, range: 1, moveSpeed: 3.1 }),
  mage: S({ hp: 700, atk: 22, matk: 85, armor: 16, mr: 27, crit: 0.08, mpen: 11, manaCap: 18, aspd: 0.88, range: 4, moveSpeed: 3.0 }),
  marksman: S({ hp: 720, atk: 68, matk: 10, armor: 20, mr: 20, crit: 0.16, pen: 8, manaCap: 39, aspd: 1.1, range: 4, moveSpeed: 3.1 }),
  assassin: S({ hp: 700, atk: 85, matk: 10, armor: 18, mr: 16, crit: 0.18, pen: 15, manaCap: 28, aspd: 1.2, range: 2, moveSpeed: 3.6 }),
};

export const ROLE_SKILL: Record<HeroRole, SkillDef> = {
  brawler: { id: 'role_brawler', dmgPctAtk: 220, radius: 1.6 },
  marksman: { id: 'role_marksman', dmgPctAtk: 140, hits: 3 },
  mage: { id: 'role_mage', dmgPctMatk: 190, radius: 2.2 },
  support: { id: 'role_support', healPctMaxHp: 24, slowPct: 35, slowSec: 3 },
  tank: { id: 'role_tank', shieldPctMaxHp: 40, shieldSec: 4 },
  assassin: { id: 'role_assassin', dmgPctAtk: 260, guaranteedCrit: true },
};

export function genericStats(role: HeroRole, rarity: Rarity, hpRatio = 1, atkRatio = 1): CharStats {
  const t = ROLE_TEMPLATE[role];
  const m = RARITY_MULT[rarity];
  return {
    ...t,
    hp: Math.round(t.hp * m * hpRatio),
    atk: Math.round(t.atk * m * atkRatio),
    matk: Math.round(t.matk * m * atkRatio),
    armor: Math.round(t.armor * (0.7 + 0.3 * m)),
    mr: Math.round(t.mr * (0.7 + 0.3 * m)),
    crit: Math.min(0.6, t.crit + (rarity === 'legendary' ? 0.06 : rarity === 'heroic' ? 0.1 : rarity === 'epic' ? 0.03 : 0)),
  };
}
