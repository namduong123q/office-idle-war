import { CountryId, EnemyType, StageDef, StageWave } from '../types/game';
import { COUNTRIES, COUNTRY_BY_ID } from './countries';
import { t } from '../utils/i18n';
import type { Language } from '../types/game';
import { HEROES } from './heroes';

const UNLOCK_STAGES = [3, 7, 12, 18, 24, 30];

const COUNTRY_HERO_UNLOCKS: Record<CountryId, string[]> = (() => {
  const map = {} as Record<CountryId, string[]>;
  for (const c of COUNTRIES) {
    const list = HEROES.filter((h) => h.country === c.id);
    if (c.id === 'global') {
      // Unlock 6 iconic heroes across stages 3, 7, 12, 18, 24, 30
      map[c.id] = [
        'inkjet_lady',
        'coffee_storm',
        'ledger_witch',
        'iron_gate',
        'silent_blade',
        'aegis_director',
      ];
    } else {
      map[c.id] = list.slice(0, 6).map((h) => h.id);
    }
  }
  return map;
})();

function buildStageWaves(stageNum: number, isElite: boolean, isBoss: boolean): StageWave[] {
  // Campaign wave structure: stages 1-10: 3 waves, 11-20: 4, 21-29: 5, 30: 6 + boss. Mini-bosses at 10/20.
  const waveCount = stageNum === 30 ? 6 : stageNum >= 21 ? 5 : stageNum >= 11 ? 4 : 3;
  const waves: StageWave[] = [];
  const pool: EnemyType[] = ['tax_officer'];
  if (stageNum >= 2) pool.push('tax_sprinter');
  if (stageNum >= 4) pool.push('senior_inspector');
  if (stageNum >= 6) pool.push('team_leader');
  if (stageNum >= 8) pool.push('stamp_officer');
  if (stageNum >= 10) pool.push('audit_drone');
  if (stageNum >= 12) pool.push('shredder_golem');
  if (stageNum >= 13) pool.push('undercover_auditor');
  if (stageNum >= 15) pool.push('red_tape_officer');
  if (stageNum >= 17) pool.push('tunnel_auditor');
  if (stageNum >= 20) pool.push('copycat_auditor');
  if (stageNum >= 22) pool.push('demolition_auditor');
  if (stageNum >= 24) pool.push('audit_robot');

  for (let w = 0; w < waveCount; w++) {
    const entries: { type: EnemyType; count: number }[] = [];
    const baseCount = Math.min(8, 2 + Math.floor((stageNum + w * 2) / 5));
    const primary = pool[Math.min(pool.length - 1, (stageNum + w) % pool.length)];
    entries.push({ type: primary, count: baseCount });

    if (stageNum >= 3) {
      const secondary = pool[(stageNum + w * 3) % pool.length];
      if (secondary !== primary) {
        entries.push({ type: secondary, count: Math.max(1, Math.floor(baseCount * 0.6)) });
      }
    }
    if (isElite && w === waveCount - 1) {
      // Mini-boss wave (stages 10 & 20)
      entries.push({ type: 'audit_robot', count: 1 });
      entries.push({ type: 'demolition_auditor', count: 1 });
      entries.push({ type: 'senior_inspector', count: 2 });
    } else if (stageNum >= 18 && w === waveCount - 1) {
      entries.push({ type: 'audit_robot', count: 1 });
      entries.push({ type: 'demolition_auditor', count: 1 });
    }
    if (isBoss && w === waveCount - 1) {
      entries.push({ type: 'chief_inspector', count: 1 });
    }

    waves.push({
      enemies: entries,
      delaySec: w === 0 ? 1.5 : 8,
    });
  }
  return waves;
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
        rewardGold: Math.round((80 + s * 35) * c.incomeMultiplier * (isBoss ? 3 : isElite ? 1.8 : 1)),
        rewardXp: Math.round((110 + s * 45) * (isBoss ? 2.5 : isElite ? 1.6 : 1)),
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
