import { CountryId, EnemyType, StageDef, StageWave } from '../types/game';
import { COUNTRIES, COUNTRY_BY_ID } from './countries';
import { t } from '../utils/i18n';
import type { Language } from '../types/game';
import { HEROES } from './heroes';
import { ENEMY_BY_ID } from './enemies';
import { getEnemyStats } from '../utils/balance';

const UNLOCK_STAGES = [3, 7, 12, 18, 24, 30];

// Campaign unlock stages grant SHARDS (never full heroes, never Heroic):
// the reward is UNLOCK_SHARDS[rarity] shards of the named hero.
const COUNTRY_HERO_UNLOCKS: Record<CountryId, string[]> = (() => {
  const map = {} as Record<CountryId, string[]>;
  for (const c of COUNTRIES) {
    if (c.id === 'global') {
      map[c.id] = ['visitor_badge', 'ledger_witch', 'iron_gate', 'silent_blade', 'billboard', 'steel_umbrella'];
    } else {
      map[c.id] = HEROES.filter((h) => h.country === c.id && h.rarity !== 'heroic')
        .sort((a, b) => a.unlockLevel - b.unlockLevel)
        .slice(0, 6)
        .map((h) => h.id);
    }
  }
  return map;
})();

function enemyPool(stageNum: number): EnemyType[] {
  const pool: EnemyType[] = ['tax_officer'];
  if (stageNum >= 2) pool.push('tax_sprinter');
  if (stageNum >= 4) pool.push('senior_inspector');
  if (stageNum >= 6) pool.push('team_leader');
  if (stageNum >= 8) pool.push('stamp_officer');
  if (stageNum >= 10) pool.push('audit_drone');
  if (stageNum >= 13) pool.push('undercover_auditor');
  if (stageNum >= 15) pool.push('red_tape_officer');
  if (stageNum >= 17) pool.push('tunnel_auditor');
  if (stageNum >= 20) pool.push('copycat_auditor');
  if (stageNum >= 22) pool.push('demolition_auditor');
  if (stageNum >= 24) pool.push('audit_robot');
  return pool;
}

// Deterministic pseudo-random from a seed so stage previews match battles.
function seeded(seed: number): () => number {
  let h = seed * 2654435761 % 4294967296;
  return () => {
    h = (h * 1664525 + 1013904223) % 4294967296;
    return h / 4294967296;
  };
}

// Wave composition by point budget (enemies.md §6.1): frontline ~55%,
// ranged/support ~25%, specials ~20% of the budget; Huge waves ×1.5 budget,
// Final wave ×1.6. Budget grows with stage and wave index.
function buildWave(stageNum: number, waveIdx: number, waveCount: number, isElite: boolean, isBoss: boolean): StageWave {
  const rand = seeded(stageNum * 100 + waveIdx * 7 + 13);
  const pool = enemyPool(stageNum);
  const isFinal = waveIdx === waveCount - 1;
  const isHuge = !isFinal && stageNum >= 11 && waveIdx > 0 && waveIdx % 3 === 2;
  let budget = 5 + stageNum * 1.6 + waveIdx * 2.2;
  if (isHuge) budget *= 1.5;
  if (isFinal) budget *= 1.6;
  if (isElite && isFinal) budget *= 1.35;

  const counts = new Map<EnemyType, number>();
  const spend = (type: EnemyType) => {
    const cost = ENEMY_BY_ID[type]?.costPoints ?? 1;
    if (budget < cost) return false;
    budget -= cost;
    counts.set(type, (counts.get(type) ?? 0) + 1);
    return true;
  };

  const frontline: EnemyType[] = pool.filter((tp) => ['tax_officer', 'tax_sprinter', 'senior_inspector', 'stamp_officer', 'tunnel_auditor', 'demolition_auditor'].includes(tp));
  const ranged: EnemyType[] = pool.filter((tp) => ['team_leader', 'audit_drone', 'red_tape_officer', 'copycat_auditor'].includes(tp));
  const specials: EnemyType[] = pool.filter((tp) => ['undercover_auditor', 'audit_robot'].includes(tp));

  // Guaranteed frontline presence.
  spend('tax_officer');
  if (stageNum >= 2) spend('tax_sprinter');

  const maxEnemies = isBoss && isFinal ? 20 : 26;
  let guard = 0;
  while (budget >= 1 && guard < 40) {
    const totalSoFar = [...counts.values()].reduce((a, b) => a + b, 0);
    if (totalSoFar >= maxEnemies) break;
    guard += 1;
    const r = rand();
    const bucket = r < 0.55 ? frontline : r < 0.8 ? ranged : specials.length > 0 ? specials : frontline;
    if (bucket.length === 0) continue;
    const type = bucket[Math.floor(rand() * bucket.length)];
    if (!spend(type)) {
      // Try the cheapest frontline unit before giving up.
      if (!spend('tax_officer')) break;
    }
  }

  if (isElite && isFinal) {
    counts.set('audit_robot', (counts.get('audit_robot') ?? 0) + 1);
    counts.set('demolition_auditor', (counts.get('demolition_auditor') ?? 0) + 1);
  }
  if (isBoss && isFinal) {
    counts.set('chief_inspector', 1);
  }

  return {
    enemies: [...counts.entries()].map(([type, count]) => ({ type, count })),
    delaySec: waveIdx === 0 ? 1.5 : 2.5,
    flag: isFinal && waveCount > 1 ? 'final' : isHuge ? 'huge' : undefined,
  };
}

function buildStageWaves(stageNum: number, isElite: boolean, isBoss: boolean): StageWave[] {
  const waveCount = stageNum === 30 ? 6 : stageNum >= 21 ? 5 : stageNum >= 11 ? 4 : 3;
  return Array.from({ length: waveCount }, (_, w) => buildWave(stageNum, w, waveCount, isElite, isBoss));
}

// Estimated enemy power of a stage (for preview vs team power).
export function stageEnemyPower(stage: StageDef): number {
  let power = 0;
  for (const wave of stage.waves) {
    for (const e of wave.enemies) {
      const def = ENEMY_BY_ID[e.type];
      if (!def) continue;
      const stats = getEnemyStats(def.baseHp, def.baseAtk, stage.stageNum, stage.country, false, def.isBoss);
      power += e.count * (stats.hp * 0.5 + stats.atk * 10);
    }
  }
  return Math.round(power);
}

export function stageEnemyCounts(stage: StageDef): { type: EnemyType; count: number }[] {
  const counts = new Map<EnemyType, number>();
  for (const wave of stage.waves) {
    for (const e of wave.enemies) counts.set(e.type, (counts.get(e.type) ?? 0) + e.count);
  }
  return [...counts.entries()].map(([type, count]) => ({ type, count }));
}

export const STAGES_BY_COUNTRY: Record<CountryId, StageDef[]> = COUNTRIES.reduce(
  (acc, c) => {
    const unlocks = COUNTRY_HERO_UNLOCKS[c.id];
    const list: StageDef[] = [];
    for (let s = 1; s <= 30; s++) {
      const isElite = s === 10 || s === 20;
      const isBoss = s === 30;
      const unlockIdx = UNLOCK_STAGES.indexOf(s);
      const unlockHeroId = unlockIdx >= 0 ? unlocks[unlockIdx] : undefined;
      const slotsAvailable = Math.min(8, 3 + Math.floor((s - 1) / 4));
      const difficultyLabel = isBoss
        ? 'Boss'
        : isElite
        ? 'Elite'
        : s % 5 === 0
        ? 'Hard'
        : 'Normal';

      list.push({
        country: c.id,
        stageNum: s,
        name: isBoss
          ? c.bossName
          : isElite
          ? `Elite Audit #${s}`
          : `Floor ${s}`,
        isElite,
        isBoss,
        unlockHeroId,
        slotsAvailable,
        waves: buildStageWaves(s, isElite, isBoss),
        // Display estimates; actual rewards are computed at battle end
        // (enemy gold + win bonus; XP from kills/HP pool with 5% floor).
        rewardGold: Math.round((80 + s * 35) * c.incomeMultiplier * (isBoss ? 3 : isElite ? 1.8 : 1)),
        rewardXp: Math.round((45 + s * 18) * (isBoss ? 2.5 : isElite ? 1.6 : 1)),
        difficultyLabel,
      });
    }
    acc[c.id] = list;
    return acc;
  },
  {} as Record<CountryId, StageDef[]>
);


export function getStageDisplayName(stage: StageDef, lang: Language): string {
  if (stage.isBoss) {
    const c = COUNTRY_BY_ID[stage.country];
    return lang === 'vi' ? c.bossNameVi : c.bossName;
  }
  if (stage.isElite) return `${t(lang, 'eliteAudit')} #${stage.stageNum}`;
  return `${t(lang, 'floorWord')} ${stage.stageNum}`;
}
