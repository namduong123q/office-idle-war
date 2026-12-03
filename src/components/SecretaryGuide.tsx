import React, { useState } from 'react';
import { Language } from '../types/game';
import { SECRETARY_POSE_EMOJI, SECRETARY_SCRIPTS } from '../data/secretary';
import { t } from '../utils/i18n';
import { sfx } from '../utils/sound';
import { TactileButton } from './ChunkyUI';
import { X } from 'lucide-react';

interface SecretaryGuideProps {
  lang: Language;
  scriptId: string;
  onDone: (scriptId: string) => void; // finished or closed with X
  onSkipAll: () => void;
}

// Stacked dialogue frame: secretary portrait + speech box + X close.
// Sits above the game; closing returns to whatever was underneath.
export const SecretaryGuide: React.FC<SecretaryGuideProps> = ({ lang, scriptId, onDone, onSkipAll }) => {
  const lines = SECRETARY_SCRIPTS[scriptId] ?? [];
  const [idx, setIdx] = useState(0);
  // Art hookup: pose artwork at /secretary/pose-<pose>.webp (Gemini); the
  // emoji placeholder shows until the file exists or if it fails to load.
  const [missingPoses, setMissingPoses] = useState<Record<string, boolean>>({});
  if (lines.length === 0) return null;
  const line = lines[Math.min(idx, lines.length - 1)];
  const isLast = idx >= lines.length - 1;
  const vi = lang === 'vi';

  return (
    <div className="fixed inset-x-0 bottom-0 z-[70] flex justify-start pointer-events-none px-2 pb-2">
      <div className="pointer-events-auto w-full max-w-md max-h-[46dvh] overflow-y-auto parchment-scroll bg-[#1D1030] border-[3px] border-[#09040F] shadow-[0_6px_0_#09040F] flex items-stretch gap-0">
        {/* Portrait */}
        <div className="shrink-0 w-[88px] bg-gradient-to-b from-[#3B2161] to-[#241338] border-r-[3px] border-[#09040F] flex flex-col items-center justify-center py-1.5">
          {missingPoses[line.pose] ? (
            <div className="w-10 h-10 rounded-full bg-[#FFD23F] border-[3px] border-[#09040F] flex items-center justify-center text-xl leading-none">
              👩‍💼
            </div>
          ) : (
            <img
              src={`/secretary/pose-${line.pose}.webp`}
              alt=""
              className="w-16 h-16 object-contain"
              onError={() => setMissingPoses((m) => ({ ...m, [line.pose]: true }))}
            />
          )}
          <div className="mt-1 text-[20px] font-display font-extrabold text-[#FFD23F] text-center leading-tight px-1 break-words">
            {t(lang, 'secretaryName')}
          </div>
          <div className="text-xl leading-none mt-1">{SECRETARY_POSE_EMOJI[line.pose]}</div>
        </div>
        {/* Speech */}
        <div className="flex-1 min-w-0 p-2.5 flex flex-col">
          <p className="text-[22px] font-semibold text-[#F4ECFF] leading-tight break-words flex-1">
            {vi ? line.vi : line.en}
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[20px] font-bold text-[#B8A6D9] tabular-nums">
              {idx + 1}/{lines.length}
            </span>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <button
                onClick={() => {
                  sfx.click();
                  onSkipAll();
                }}
                className="px-3 py-2 min-h-11 text-[20px] leading-tight font-display font-extrabold text-[#B8A6D9] border-2 border-[#3B2A5A] bg-[#12081F] cursor-pointer active:translate-y-0.5"
              >
                {t(lang, 'skipTutorial')}
              </button>
              <TactileButton
                variant="green"
                onClick={() => {
                  sfx.click();
                  if (isLast) onDone(scriptId);
                  else setIdx(idx + 1);
                }}
                className="!px-3 !py-2 text-[22px]"
              >
                {isLast ? t(lang, 'secretaryDone') : t(lang, 'secretaryNext')}
              </TactileButton>
            </div>
          </div>
        </div>
        {/* X close */}
        <button
          onClick={() => {
            sfx.click();
            onDone(scriptId);
          }}
          aria-label={t(lang, 'closeLabel')}
          className="shrink-0 self-start m-1.5 w-10 h-10 bg-[#B71C1C] border-2 border-[#09040F] shadow-[0_2px_0_#09040F] text-white flex items-center justify-center cursor-pointer active:translate-y-0.5"
        >
          <X className="w-5 h-5 stroke-[3]" />
        </button>
      </div>
    </div>
  );
};
