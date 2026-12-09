import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../types/game';
import { t } from '../utils/i18n';
import { TactileButton } from './ChunkyUI';
import { sfx } from '../utils/sound';
import { Upload, X } from 'lucide-react';

export const AVATAR_PRESETS = ['🦁', '🦇', '🦊', '🐉', '🦉', '🐺'];

interface AvatarPickerProps {
  lang: Language;
  avatarId: string;
  avatarImage?: string;
  frameLevel: number;
  onPickPreset: (avatarId: string) => void;
  onPickImage: (dataUrl: string) => void;
  onError?: (msg: string) => void;
}

/**
 * Avatar picker: preset emoji avatars + upload-your-own-photo with a
 * square crop step (drag to position, zoom slider). The confirmed crop
 * is downscaled to 256×256 and stored as a data URL in the save.
 */
export const AvatarPicker: React.FC<AvatarPickerProps> = ({
  lang,
  avatarId,
  avatarImage,
  frameLevel,
  onPickPreset,
  onPickImage,
  onError,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const reportError = (msg: string) => {
    setLocalError(msg);
    onError?.(msg);
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      reportError(t(lang, 'invalidImage'));
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      reportError(t(lang, 'invalidImage'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : null;
      if (!url) {
        reportError(t(lang, 'invalidImage'));
        return;
      }
      const img = new Image();
      img.onload = () => setCropSrc(url);
      img.onerror = () => reportError(t(lang, 'invalidImage'));
      img.src = url;
    };
    reader.onerror = () => reportError(t(lang, 'invalidImage'));
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-2">
      <div className="text-[13px] font-display font-extrabold text-[#B8A6D9]">{t(lang, 'avatarPresets')}</div>
      <div className="flex flex-wrap items-center gap-1.5">
        {AVATAR_PRESETS.map((a) => {
          const active = !avatarImage && avatarId === a;
          return (
            <button
              key={a}
              onClick={() => {
                sfx.click();
                onPickPreset(a);
              }}
              className={`w-9 h-9 rounded-full border-[2px] flex items-center justify-center text-[16px] cursor-pointer btn-3d ${
                active ? 'card-gold-glow border-[#FFD23F]' : 'card-plum border-[#09040F]'
              }`}
              aria-label={a}
            >
              {a}
            </button>
          );
        })}
        <button
          onClick={() => {
            sfx.click();
            fileRef.current?.click();
          }}
          className="flex items-center gap-1 px-2.5 py-1.5 border-[2px] border-[#09040F] bg-[#2A1B4A] hover:brightness-125 font-display font-extrabold text-[13px] text-[#E9D5FF] cursor-pointer btn-3d"
        >
          <Upload className="w-3.5 h-3.5" /> {t(lang, 'uploadPhoto')}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      {localError && <div className="text-[12px] text-[#FB7185] font-bold">{localError}</div>}
      {cropSrc && (
        <AvatarCropModal
          lang={lang}
          src={cropSrc}
          frameLevel={frameLevel}
          onCancel={() => setCropSrc(null)}
          onConfirm={(dataUrl) => {
            setCropSrc(null);
            onPickImage(dataUrl);
          }}
          onError={onError}
        />
      )}
    </div>
  );
};

interface AvatarCropModalProps {
  lang: Language;
  src: string;
  frameLevel: number;
  onCancel: () => void;
  onConfirm: (dataUrl: string) => void;
  onError?: (msg: string) => void;
}

const VIEW = 196; // crop viewport px (square)

const AvatarCropModal: React.FC<AvatarCropModalProps> = ({ lang, src, onCancel, onConfirm, onError }) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; ox: number; oy: number }>({
    active: false,
    sx: 0,
    sy: 0,
    ox: 0,
    oy: 0,
  });

  // Base scale covers the square viewport; zoom multiplies it.
  const baseScale = nat ? Math.max(VIEW / nat.w, VIEW / nat.h) : 1;
  const scale = baseScale * zoom;
  const dispW = nat ? nat.w * scale : VIEW;
  const dispH = nat ? nat.h * scale : VIEW;

  const clampOffset = (x: number, y: number) => ({
    x: Math.min(0, Math.max(VIEW - dispW, x)),
    y: Math.min(0, Math.max(VIEW - dispH, y)),
  });

  useEffect(() => {
    setOffset((o) => clampOffset(o.x, o.y));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, nat]);

  const handleConfirm = () => {
    const img = imgRef.current;
    if (!img || !nat) return;
    try {
      const OUT = 256;
      const canvas = document.createElement('canvas');
      canvas.width = OUT;
      canvas.height = OUT;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no ctx');
      // Source rect corresponding to the viewport.
      const sx = -offset.x / scale;
      const sy = -offset.y / scale;
      const sw = VIEW / scale;
      ctx.drawImage(img, sx, sy, sw, sw, 0, 0, OUT, OUT);
      onConfirm(canvas.toDataURL('image/jpeg', 0.85));
    } catch {
      reportError(t(lang, 'invalidImage'));
      onCancel();
    }
  };

  return (
    <div className="fixed inset-0 z-[90] bg-black/80 flex items-center justify-center p-3" onClick={onCancel}>
      <div
        className="card-plum p-3 space-y-2.5 w-full max-w-[300px] max-h-[min(88dvh,372px)] overflow-y-auto parchment-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="font-display font-extrabold text-[22px] text-[#FFD23F]">{t(lang, 'cropAvatar')}</div>
          <button
            onClick={onCancel}
            aria-label={t(lang, 'closeLabel')}
            className="w-10 h-10 shrink-0 bg-[#B71C1C] border-2 border-[#E2D6D5] text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-6 h-6 stroke-[4]" />
          </button>
        </div>
        <div
          className="relative mx-auto overflow-hidden rounded-full border-[3px] border-[#FFD23F] bg-[#12081F] touch-none cursor-grab active:cursor-grabbing"
          style={{ width: VIEW, height: VIEW }}
          onPointerDown={(e) => {
            dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, ox: offset.x, oy: offset.y };
            (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return;
            setOffset(
              clampOffset(
                dragRef.current.ox + (e.clientX - dragRef.current.sx),
                dragRef.current.oy + (e.clientY - dragRef.current.sy)
              )
            );
          }}
          onPointerUp={() => {
            dragRef.current.active = false;
          }}
        >
          <img
            ref={imgRef}
            src={src}
            alt=""
            draggable={false}
            onLoad={(e) => {
              const el = e.currentTarget;
              setNat({ w: el.naturalWidth, h: el.naturalHeight });
              setZoom(1);
              const bs = Math.max(VIEW / el.naturalWidth, VIEW / el.naturalHeight);
              setOffset({
                x: (VIEW - el.naturalWidth * bs) / 2,
                y: (VIEW - el.naturalHeight * bs) / 2,
              });
            }}
            style={{
              position: 'absolute',
              left: offset.x,
              top: offset.y,
              width: dispW,
              height: dispH,
              maxWidth: 'none',
            }}
          />
        </div>
        <div className="text-center text-[12px] text-[#B8A6D9]">{t(lang, 'dragToMove')}</div>
        <label className="flex items-center gap-2 text-[13px] font-display font-extrabold text-[#E9D5FF]">
          {t(lang, 'zoomLabel')}
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="flex-1 accent-[#FFB703]"
          />
        </label>
        <TactileButton variant="green" onClick={handleConfirm} className="w-full !py-1.5 text-[14px]">
          {t(lang, 'confirmLabel')}
        </TactileButton>
      </div>
    </div>
  );
};
