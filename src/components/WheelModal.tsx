import React, { useState } from 'react';
import { GameState } from '../types/game';
import { WHEEL_SLICES, WheelSlice, rollWheelSlice } from '../data/shop';
import { t } from '../utils/i18n';
import { TactileButton, WoodModal } from './ChunkyUI';
import { sfx } from '../utils/sound';
import { RotateCw, Sparkles } from 'lucide-react';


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

  const lang = state.language;
  const maxSpins = state.vipLevel >= 1 ? 6 : 5;
  const spinsLeft = Math.max(0, maxSpins - state.wheelSpinsToday);

  const handleSpin = () => {
    if (spinning || spinsLeft <= 0) return;
    sfx.click();
    onSpinStart(); // consume the daily spin immediately
    setSpinning(true);
    setWonSlice(null);
    // Weighted pick (shop.ts weights); animation lands on the same slice.
    const picked = rollWheelSlice();
    const pickedIdx = WHEEL_SLICES.findIndex((s) => s.id === picked.id);
    const sliceAngle = 360 / WHEEL_SLICES.length;
    // Slice i is centered at i*sliceAngle + sliceAngle/2 (see render below).
    // Land that center exactly under the top pointer, accounting for the
    // wheel's current rotation so the result never drifts between spins.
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
    <WoodModal title={t(lang, 'wheelTitle')} onClose={onClose} maxWidth="max-w-2xl" lang={lang}>
      <div className="flex flex-col sm:flex-row items-center gap-4">
        {/* Pointer + Animated Wheel */}
        <div className="relative shrink-0 w-[280px] h-[280px] max-w-full flex items-center justify-center">
          <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[18px] border-l-transparent border-r-transparent border-t-[#FFD23F] drop-shadow-[0_3px_0_#09040F]" />

          <div
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: spinning ? 'transform 1.65s cubic-bezier(0.15, 0.85, 0.2, 1)' : undefined,
            }}
            className="w-[264px] h-[264px] max-w-full rounded-full border-[5px] border-[#09040F] shadow-[0_6px_0_#09040F] overflow-hidden relative bg-[#1D1030]"
          >
            {WHEEL_SLICES.map((s, idx) => {
              // Wedge i is centered at i*45 + 22.5 degrees (clip wedge is
              // centered on the top axis, so rotate by the center angle).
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
                    transform: `rotate(${deg}deg) translateY(-88px)`,
                  }}
                  className="absolute inset-0 flex items-center justify-center pointer-events-none"
                >
                  <span className="font-display font-extrabold text-[18px] text-white text-stroke-sm max-w-[76px] text-center leading-none whitespace-normal break-words">
                    {sliceLabel(lang, s)}
                  </span>
                </div>
              );
            })}
            <div className="absolute inset-0 m-auto w-12 h-12 rounded-full bg-[#28173F] border-[3px] border-[#09040F] flex items-center justify-center text-[#FFD23F]">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="flex-1 w-full space-y-3 text-center sm:text-left">
          <p className="text-[21px] text-[#E9D5FF] leading-tight break-words">
            {t(lang, 'wheelDesc')} ({spinsLeft}/{maxSpins} {t(lang, 'spinsReady')})
          </p>

        {wonSlice && (
          <div className="card-gold-glow p-3 font-display font-extrabold text-lg text-[#FFD23F] text-stroke-sm break-words leading-tight text-center">
            {t(lang, 'boostActivated')}: {sliceLabel(lang, wonSlice)}!
          </div>
        )}

        <TactileButton
          variant={spinsLeft > 0 ? 'green' : 'gray'}
          disabled={spinning || spinsLeft <= 0}
          onClick={handleSpin}
          className="w-full py-3 text-[36px]"
        >
          <span className="flex items-center justify-center gap-2">
            <RotateCw className={`w-5 h-5 ${spinning ? 'animate-spin' : ''}`} />
            {spinning ? t(lang, 'spinningLabel') : spinsLeft > 0 ? t(lang, 'spinNow') : t(lang, 'dailySpinsUsed')}
          </span>
        </TactileButton>
        </div>
      </div>
    </WoodModal>
  );
};
