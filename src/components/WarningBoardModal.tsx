import React, { useEffect, useState } from 'react';
import { EnemyType, Language } from '../types/game';
import { ENEMY_BY_ID } from '../data/enemies';
import { SHEET_ENEMIES } from '../data/combatStats';
import { enemySkillText, enemyWarnText, skillName } from '../data/descriptions';
import { RichText } from './RichText';
import { t } from '../utils/i18n';
import { enemyAvatarPath, enemySpritePath } from '../canvas/artManifest';

export function enemyPortrait(type: string): string | null {
  // Close-up avatar crop (or portrait fallback), never full-body art.
  return enemyAvatarPath(type) ?? enemySpritePath(type, 'portrait');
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
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => { setImgFailed(false); }, [portrait]);
  const isBoss = Boolean(def.isBoss);
  const name = lang === 'vi' && def.nameVi ? def.nameVi : def.name;
  const skill = sheet && sheet.skill.id !== 'none' ? skillName(sheet.skill.id, lang) : null;
  const warnProse = enemyWarnText(enemyType, lang);
  const skillProse = enemySkillText(enemyType, lang);

  return (
    <div
      data-testid="warning-board"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-3"
      role="alertdialog"
      aria-label={t(lang, 'warn_title')}
    >
      <div
        className={`relative w-full max-w-sm max-h-[min(88dvh,372px)] overflow-y-auto parchment-scroll rounded-xl border-4 ${isBoss ? 'border-red-500' : 'border-amber-400'} bg-[#2A0A0A] p-3 shadow-[0_0_40px_rgba(239,68,68,0.45)]`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t(lang, 'closeBtn')}
          className="wood-modal-close absolute z-40 w-10 h-10 flex items-center justify-center text-white btn-3d cursor-pointer"
          style={{ top: 6, right: 6 }}
        >
          <span className="font-display font-black text-[18px] leading-none">✕</span>
        </button>
        <div className="text-center font-display text-[20px] font-black tracking-wide text-red-400 px-10">
          {t(lang, 'warn_title')}
        </div>
        <div className="mt-2 flex items-center gap-3">
          {portrait && !imgFailed ? (
            <img
              src={portrait}
              alt={name}
              onError={() => setImgFailed(true)}
              className={`h-20 w-16 shrink-0 rounded-lg border-2 ${isBoss ? 'border-red-400' : 'border-amber-300'} object-cover object-top bg-[#1B0B2E]`}
            />
          ) : (
            <div className="flex h-20 w-16 shrink-0 items-center justify-center rounded-lg border-2 border-amber-300 bg-[#1B0B2E] text-3xl">
              ⚠️
            </div>
          )}
          <div className="min-w-0">
            <div className="font-display text-[17px] font-black leading-tight text-white">{name}</div>
            <div className="mt-1 flex flex-wrap gap-1">
              <span
                className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-bold text-white ${isBoss ? 'bg-red-600/90' : 'bg-amber-600/90'}`}
              >
                {t(lang, isBoss ? 'warn_danger_high' : 'warn_danger_med')}
              </span>
              {skill && (
                <span className="inline-block rounded bg-red-600/80 px-1.5 py-0.5 text-[11px] font-bold text-white">
                  ★ {skill}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="mt-2 rounded-lg bg-black/40 p-2">
          <div className="text-[12px] font-black tracking-wide text-amber-300">{t(lang, 'warnDanger')}</div>
          <p className="mt-0.5 text-[12px] leading-snug text-red-100">
            {warnProse ? <RichText text={warnProse} /> : t(lang, `warn_${enemyType}_danger`)}
          </p>
          {skillProse && (
            <p className="mt-1 text-[12px] leading-snug text-red-100">
              <span className="font-bold text-amber-200">{t(lang, 'signatureLabel')}: </span>
              <RichText text={skillProse} />
            </p>
          )}
        </div>
        <div className="mt-1.5 rounded-lg bg-black/40 p-2">
          <div className="text-[12px] font-black tracking-wide text-emerald-300">{t(lang, 'warnCounter')}</div>
          <p className="mt-0.5 text-[12px] leading-snug text-emerald-100">{t(lang, `warn_${enemyType}_counter`)}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-2.5 w-full rounded-lg border-b-4 border-red-900 bg-red-600 px-3 py-2 font-display text-[15px] font-black text-white active:translate-y-0.5 cursor-pointer"
        >
          {t(lang, 'warn_close')}
        </button>
      </div>
    </div>
  );
};
