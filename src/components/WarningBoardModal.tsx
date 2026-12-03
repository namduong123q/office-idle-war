import React from 'react';
import { EnemyType, Language } from '../types/game';
import { ENEMY_BY_ID } from '../data/enemies';
import { SHEET_ENEMIES } from '../data/combatStats';
import { enemySkillText, enemyWarnText, skillName } from '../data/descriptions';
import { RichText } from './RichText';
import { t } from '../utils/i18n';
import { spritePortrait } from './ShardIcon';

const ENEMY_SLUGS: Record<string, string> = {
  tax_officer: 'tax-officer',
  tax_sprinter: 'sprinter',
  senior_inspector: 'senior-inspector',
  stamp_officer: 'stamp-officer',
  audit_drone: 'drone-operator',
  shredder_golem: 'shredder-golem',
  undercover_auditor: 'undercover-auditor',
  audit_robot: 'audit-robot',
  chief_inspector: 'chief-inspector',
};

export function enemyPortrait(type: string): string | null {
  const slug = ENEMY_SLUGS[type];
  // Close-up avatar crop, never the full-body standing art.
  return slug ? `sprites/${slug}/avatar.webp` : null;
}

interface WarningBoardModalProps {
  lang: Language;
  enemyType: EnemyType;
  onClose: () => void;
}

/**
 * First-appearance warning board for formidable enemies and the boss.
 * Shown once per enemy type per account (tracked in save.seenEnemyWarnings).
 * Copy comes from the text pack (enemy_<slug>_warn, warn_* keys).
 */
export const WarningBoardModal: React.FC<WarningBoardModalProps> = ({ lang, enemyType, onClose }) => {
  const def = ENEMY_BY_ID[enemyType];
  const sheet = SHEET_ENEMIES[enemyType];
  const portrait = enemyPortrait(enemyType);
  const isBoss = Boolean(def.isBoss);
  const name = lang === 'vi' && def.nameVi ? def.nameVi : def.name;
  const skill = sheet && sheet.skill.id !== 'none' ? skillName(sheet.skill.id, lang) : null;
  const warnProse = enemyWarnText(enemyType, lang);
  const skillProse = enemySkillText(enemyType, lang);

  return (
    <div
      data-testid="warning-board"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4"
      role="alertdialog"
      aria-label={t(lang, 'warn_title')}
    >
      <div
        className={`relative w-full max-w-md max-h-[94dvh] overflow-y-auto parchment-scroll rounded-2xl border-4 ${isBoss ? 'border-red-500' : 'border-amber-400'} bg-[#2A0A0A] p-4 shadow-[0_0_40px_rgba(239,68,68,0.45)]`}
      >
        <div className="text-center font-display text-3xl font-black tracking-wide text-red-400">
          {t(lang, 'warn_title')}
        </div>
        <div className="mt-3 flex items-center gap-4">
          {portrait ? (
            <img
              src={portrait}
              alt={name}
              className={`h-28 w-24 shrink-0 rounded-xl border-2 ${isBoss ? 'border-red-400' : 'border-amber-300'} object-cover bg-[#1B0B2E]`}
            />
          ) : (
            <div className="flex h-28 w-24 shrink-0 items-center justify-center rounded-xl border-2 border-amber-300 bg-[#1B0B2E] text-5xl">
              ⚠️
            </div>
          )}
          <div className="min-w-0">
            <div className="font-display text-2xl font-black leading-tight text-white">{name}</div>
            <div
              className={`mt-1 inline-block rounded-full px-2 py-0.5 text-sm font-bold text-white ${isBoss ? 'bg-red-600/90' : 'bg-amber-600/90'}`}
            >
              {t(lang, isBoss ? 'warn_danger_high' : 'warn_danger_med')}
            </div>
            {skill && (
              <div className="mt-1 inline-block rounded-full bg-red-600/80 px-2 py-0.5 text-sm font-bold text-white">
                ★ {skill}
              </div>
            )}
          </div>
        </div>
        <div className="mt-3 rounded-xl bg-black/40 p-3">
          <div className="text-sm font-black uppercase tracking-wider text-amber-300">{t(lang, 'warnDanger')}</div>
          <p className="mt-1 text-base leading-snug text-red-100">
            {warnProse ? <RichText text={warnProse} /> : t(lang, `warn_${enemyType}_danger`)}
          </p>
          {skillProse && (
            <p className="mt-2 text-base leading-snug text-red-100">
              <span className="font-bold text-amber-200">{t(lang, 'signatureLabel')}: </span>
              <RichText text={skillProse} />
            </p>
          )}
        </div>
        <div className="mt-2 rounded-xl bg-black/40 p-3">
          <div className="text-sm font-black uppercase tracking-wider text-emerald-300">{t(lang, 'warnCounter')}</div>
          <p className="mt-1 text-base leading-snug text-emerald-100">{t(lang, `warn_${enemyType}_counter`)}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-xl border-b-4 border-red-900 bg-red-600 px-4 py-3 font-display text-xl font-black text-white active:translate-y-0.5"
        >
          {t(lang, 'warn_close')}
        </button>
      </div>
    </div>
  );
};
