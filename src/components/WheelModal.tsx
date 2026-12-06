import React, { useState } from 'react';
import { GameState } from '../types/game';
import { WHEEL_SLICES, WheelSlice, rollWheelSlice } from '../data/shop';
import { t } from '../utils/i18n';
import { TactileButton, WoodModal } from './ChunkyUI';
import { sfx } from '../utils/sound';
import { List, RotateCw, Sparkles } from 'lucide-react';

function sliceLabel(lang: GameState['language'], s: WheelSlice): string {
  switch (s.kind) {
    case 'income_2x': return `${t(lang, 'wheelProfit')} (${Math.round(s.value / 60)}m)`;
    case 'speed_2x': return `${t(lang, 'wheelSpeed')} (${Math.round(s.value / 60)}m)`;
    case 'gems': return `+${s.value} ${t(lang, 'wheelGems')}`;
    case 'cash_burst': return `${Math.round(s.value / 60)}m ${t(lang, 'wheelCash')}`;
    case 'key_golden': return t(lang, 'wheelGoldenKey');
    case 'key_metallic': return t(lang, 'wheelMetallicKey');
    default: return s.label;
  }
}

interface WheelModalProps {
  state: GameState;
  onClose: () => void;
  onSpinStart: () => void;
  onSpinReward: (slice: WheelSlice) => void;
}

export const WheelModal: React.FC<WheelModalProps> = ({ state, onClose, onSpinStart, onSpinReward }) => {
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [wonSlice, setWonSlice] = useState<WheelSlice | null>(null);
  const [showSlices, setShowSlices] = useState(false);

  const lang = state.language;
  const maxSpins = state.vipLevel >= 1 ? 6 : 5;
  const spinsLeft = Math.max(0, maxSpins - state.wheelSpinsToday);

  const handleSpin = () => {
    if (spinning || spinsLeft <= 0) return;
    sfx.click();
    onSpinStart();
    setSpinning(true);
    setWonSlice(null);
    const picked = rollWheelSlice();
    const pickedIdx = WHEEL_SLICES.findIndex((s) => s.id === picked.id);
    const sliceAngle = 360 / WHEEL_SLICES.length;
    const centerAngle = pickedIdx * sliceAngle + sliceAngle / 2;
    const desiredMod = (360 - centerAngle) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const delta = ((desiredMod - currentMod) % 360 + 360) % 360;
    setRotation(rotation + 1440 + delta);

    setTimeout(() => {
      setSpinning(false);
      const result = WHEEL_SLICES[pickedIdx];
      setWonSlice(result);
      sfx.victory();
      onSpinReward(result);
    }, 1700);
  };

  return (
    <WoodModal title={t(lang, 'wheelTitle')} onClose={onClose} maxWidth="max-w-xl" lang={lang}>
      <div className="flex flex-row items-center gap-3 sm:gap-4">
        {/* Pointer + Compact Animated Wheel */}
        <div className="relative shrink-0 w-[168px] h-[168px] sm:w-[196px] sm:h-[196px] flex items-center justify-center">
          <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[8px] border-r-[8px] border-t-[14px] border-l-transparent border-r-transparent border-t-[#FFD23F] drop-shadow-[0_2px_0_#09040F]" />

          {/* Clip wrapper: once the disc stops at a non-90° angle, its
              rotated border-box is up to 1.31x taller than the disc and
              would otherwise inflate the modal body's scrollable overflow
              area, spawning a phantom scrollbar after every spin. The
              visible circle never leaves this box, so clipping the
              square corners costs nothing visually. */}
          <div className="absolute inset-0 overflow-hidden flex items-center justify-center">
          <div
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: spinning ? 'transform 1.65s cubic-bezier(0.15, 0.85, 0.2, 1)' : undefined,
            }}
            className="w-[160px] h-[160px] sm:w-[186px] sm:h-[186px] rounded-full border-[4px] border-[#09040F] overflow-hidden relative bg-[#1D1030]"
          >
            {WHEEL_SLICES.map((s, idx) => {
              const deg = (360 / WHEEL_SLICES.length) * idx + 22.5;
              return (
                <div
                  key={s.id}
                  style={{
                    transform: `rotate(${deg}deg)`,
                    backgroundColor: s.color,
                    clipPath: 'polygon(50% 50%, 30% 0%, 70% 0%)',
                  }}
                  className="absolute inset-0 opacity-90"
                />
              );
            })}
            {WHEEL_SLICES.map((s, idx) => {
              const deg = (360 / WHEEL_SLICES.length) * idx + 22.5;
              return (
                <div
                  key={`${s.id}_lbl`}
                  style={{
                    transform: `rotate(${deg}deg) translateY(-31%)`,
                  }}
                  className="absolute inset-0 flex items-center justify-center pointer-events-none"
                >
                  <span className="font-display font-extrabold text-[13px] sm:text-[14px] text-white text-stroke-sm max-w-[56px] text-center leading-none whitespace-normal break-words">
                    {sliceLabel(lang, s)}
                  </span>
                </div>
              );
            })}
            {/* Uniform rim ring: one even border thickness all the way around the wheel */}
            <div className="pointer-events-none absolute inset-0 rounded-full border-[5px] border-[#09040F] z-10" />
            <div className="absolute inset-0 m-auto w-8 h-8 rounded-full bg-[#28173F] border-[2.5px] border-[#09040F] flex items-center justify-center text-[#FFD23F]">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-1.5 text-left">
          <p className="text-[12px] sm:text-[13px] text-[#E9D5FF] leading-snug break-words">
            {t(lang, 'wheelDesc')}
          </p>
          <div className="text-[13px] font-display font-extrabold text-[#FFD23F]">
            {spinsLeft}/{maxSpins} {t(lang, 'spinsReady')}
          </div>

          {/* Fixed-height reward slot: always rendered (invisible until a
              prize lands) so the modal's content height is identical before
              and after a spin — the panel never has to grow, so the body
              never starts scrolling mid-session. */}
          <div
            aria-hidden={!wonSlice}
            className={`card-gold-glow h-[48px] px-2 flex items-center font-display font-extrabold text-[12px] text-[#FFD23F] text-stroke-sm break-words leading-tight overflow-hidden ${wonSlice ? '' : 'invisible'}`}
          >
            {wonSlice ? `${t(lang, 'boostActivated')}: ${sliceLabel(lang, wonSlice)}!` : ''}
          </div>

          <div className="flex flex-col gap-1 pt-0.5">
            <TactileButton
              variant={spinsLeft > 0 ? 'green' : 'gray'}
              disabled={spinning || spinsLeft <= 0}
              onClick={handleSpin}
              className="w-full !py-1.5 text-[16px]"
            >
              <span className="flex items-center justify-center gap-1.5">
                <RotateCw className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`} />
                {spinning ? t(lang, 'spinningLabel') : spinsLeft > 0 ? t(lang, 'spinNow') : t(lang, 'dailySpinsUsed')}
              </span>
            </TactileButton>
            <TactileButton variant="blue" onClick={() => setShowSlices(true)} className="w-full !py-1 text-[12px]">
              <List className="w-3.5 h-3.5" /> {lang === 'vi' ? 'Xem phần thưởng' : 'View rewards'}
            </TactileButton>
          </div>
        </div>
      </div>

      {showSlices && (
        <WoodModal title={t(lang, 'wheelTitle')} onClose={() => setShowSlices(false)} maxWidth="max-w-sm" lang={lang}>
          <div className="grid grid-cols-2 gap-1.5">
            {WHEEL_SLICES.map((s) => (
              <div key={s.id} className="card-plum p-2 flex items-center gap-2 text-[12px] font-bold">
                <span className="w-3 h-3 rounded-full border border-[#09040F] shrink-0" style={{ backgroundColor: s.color }} />
                <span className="text-[#F4ECFF] truncate">{sliceLabel(lang, s)}</span>
              </div>
            ))}
          </div>
        </WoodModal>
      )}
    </WoodModal>
  );
};
