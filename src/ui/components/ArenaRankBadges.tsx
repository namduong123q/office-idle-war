import React from 'react';
import { ARENA_RANKS } from '../../utils/balance';
import type { ArenaRankId } from '../../types/game';

export type ArenaRankTier =
  | 'BRICK'
  | 'BRONZE'
  | 'BRONZE_PRO'
  | 'SILVER'
  | 'SILVER_PRO'
  | 'GOLD'
  | 'GOLD_PRO'
  | 'PLATINUM'
  | 'DIAMOND'
  | 'ROYAL'
  | 'LEGEND';

interface ArenaRankBadgeProps {
  tier: ArenaRankTier;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  /** Nhãn tuỳ chỉnh dưới cúp (mặc định là tên tier) */
  customLabel?: string;
}

type EmblemKind =
  | 'stud'
  | 'paperclip'
  | 'crescent'
  | 'shield'
  | 'star'
  | 'briefcase'
  | 'sparkle'
  | 'gem'
  | 'legendGem';

interface RankTheme {
  cupMain: string;
  cupLight: string;
  cupDark: string;
  wingMain: string;
  wingLight: string;
  pedestalTop: string;
  pedestalFront: string;
  glow?: string;
  isDiamond?: boolean;
  isBrick?: boolean;
  hasCrown?: boolean;
  crownGem?: string;
  crownDot?: string;
  emblem?: EmblemKind;
  /** BRONZE_PRO: dải miệng kép thay dải thường */
  doubleRim?: boolean;
  /** GOLD_PRO: 3 đinh tán sáng trên dải miệng */
  rivetedRim?: boolean;
  /** BRONZE_PRO: bầu cao hơn + đai giữa thân + cánh vểnh lên */
  tallBowl?: boolean;
  /** SILVER_PRO: bầu dạng khiên thuôn xuống dưới + cổ cao (2 vòng) */
  shieldBowl?: boolean;
  /** GOLD_PRO: miệng loe rộng + thân phình */
  wideBowl?: boolean;
  /** GOLD_PRO: bệ rộng hơn mỗi bên */
  widePedestal?: boolean;
}

const RANK_THEMES: Record<ArenaRankTier, RankTheme> = {
  BRICK: {
    cupMain: '#B85C38',
    cupLight: '#D98E63',
    cupDark: '#6E2F1B',
    wingMain: '#A34E2E',
    wingLight: '#C97A4E',
    pedestalTop: '#8A3B21',
    pedestalFront: '#5E2812',
    isBrick: true,
  },
  BRONZE: {
    cupMain: '#C86D3B',
    cupLight: '#F29F67',
    cupDark: '#7D3B18',
    wingMain: '#D97E4A',
    wingLight: '#F7B787',
    pedestalTop: '#8C5230',
    pedestalFront: '#59311A',
    emblem: 'stud',
  },
  BRONZE_PRO: {
    cupMain: '#CD7743',
    cupLight: '#F7B787',
    cupDark: '#7D3B18',
    wingMain: '#E08A52',
    wingLight: '#FFD0A3',
    pedestalTop: '#9A5A33',
    pedestalFront: '#59311A',
    emblem: 'paperclip',
    doubleRim: true,
    tallBowl: true,
  },
  SILVER: {
    cupMain: '#B8C4D0',
    cupLight: '#F0F6FC',
    cupDark: '#6E7B8B',
    wingMain: '#CBD5E1',
    wingLight: '#FFFFFF',
    pedestalTop: '#7D8996',
    pedestalFront: '#4A5461',
    emblem: 'crescent',
  },
  SILVER_PRO: {
    cupMain: '#C3D2E0',
    cupLight: '#FFFFFF',
    cupDark: '#5D6D7E',
    wingMain: '#D7E3EE',
    wingLight: '#FFFFFF',
    pedestalTop: '#8797A8',
    pedestalFront: '#4A5461',
    emblem: 'shield',
    shieldBowl: true,
  },
  GOLD: {
    cupMain: '#F5B82E',
    cupLight: '#FFF08A',
    cupDark: '#A86B0D',
    wingMain: '#FAD046',
    wingLight: '#FFF8B8',
    pedestalTop: '#C98A1E',
    pedestalFront: '#7D4E09',
    glow: '#FFE66D',
    emblem: 'star',
  },
  GOLD_PRO: {
    cupMain: '#F7BE38',
    cupLight: '#FFF3A1',
    cupDark: '#96660A',
    wingMain: '#FBD657',
    wingLight: '#FFFBD6',
    pedestalTop: '#D69A24',
    pedestalFront: '#7D4E09',
    glow: '#FFE66D',
    emblem: 'briefcase',
    rivetedRim: true,
    wideBowl: true,
    widePedestal: true,
  },
  PLATINUM: {
    cupMain: '#9AD4E8',
    cupLight: '#E8FAFF',
    cupDark: '#4D89A3',
    wingMain: '#BCE8F7',
    wingLight: '#FFFFFF',
    pedestalTop: '#6B9EB5',
    pedestalFront: '#3B6478',
    glow: '#BCE8F7',
    emblem: 'sparkle',
  },
  DIAMOND: {
    cupMain: '#38BDF8',
    cupLight: '#BAE6FD',
    cupDark: '#0369A1',
    wingMain: '#7DD3FC',
    wingLight: '#F0F9FF',
    pedestalTop: '#2563EB',
    pedestalFront: '#1E3A8A',
    glow: '#7DD3FC',
    isDiamond: true,
  },
  ROYAL: {
    cupMain: '#7C3AED',
    cupLight: '#C4B5FD',
    cupDark: '#3B1163',
    wingMain: '#8B5CF6',
    wingLight: '#DDD6FE',
    pedestalTop: '#5B21B6',
    pedestalFront: '#2E1065',
    glow: '#A78BFA',
    hasCrown: true,
    crownGem: '#8B5CF6',
    crownDot: '#DDD6FE',
    emblem: 'gem',
  },
  LEGEND: {
    /* Đúng ảnh mẫu: thân VÀNG + cánh TÍM + hào quang tím + ngọc đỏ giữa thân */
    cupMain: '#F5B82E',
    cupLight: '#FFF3A1',
    cupDark: '#A86B0D',
    wingMain: '#8B5CF6',
    wingLight: '#C4B5FD',
    pedestalTop: '#5B21B6',
    pedestalFront: '#2E1065',
    glow: '#C4B5FD',
    hasCrown: true,
    crownGem: '#EF4444',
    crownDot: '#38BDF8',
    emblem: 'legendGem',
  },
};

const INK = '#120D1D';
const MORTAR = '#D8C7B0';
const BRICK_TONES = ['#B85C38', '#9C4A2F', '#A34E2E'];

/* ============================================================================
   CÁNH LÔNG XÒE (chuẩn ảnh mẫu): cánh rộng hơn thân cúp, 7 chiếc lông xếp
   lớp quạt — 4 lông chính dài ở sau + 3 lông phủ ngắn ở trước; mỗi lông có
   viền mực (tự thành đường ngăn lông) + vệt sáng dọc mép trên của lông.
   Vẽ 1 cánh trái, cánh phải lật gương.
   ============================================================================ */
const FEATHERS: { d: string; light: string }[] = [
  // 4 lông chính (lớp sau)
  { d: 'M24 22 L10 8 L6 3 L11 12 L16 20 L20 26 Z', light: 'M20 20 L11 10 L8 6' },
  { d: 'M24 26 L7 14 L3 10 L7 17 L13 24 L21 30 Z', light: 'M20 24 L9 15 L6 12' },
  { d: 'M24 30 L8 22 L4 18 L9 24 L15 29 L22 34 Z', light: 'M20 28 L10 23 L7 20' },
  { d: 'M24 33 L11 28 L8 25 L13 30 L18 34 L23 37 Z', light: 'M20 32 L13 29 L10 27' },
  // 3 lông phủ (lớp trước, ngắn hơn)
  { d: 'M25 21 L15 13 L12 10 L16 16 L20 21 L24 24 Z', light: 'M21 20 L16 14 L14 12' },
  { d: 'M25 26 L14 21 L11 18 L15 23 L20 27 L24 29 Z', light: 'M21 25 L15 22 L13 20' },
  { d: 'M25 31 L17 27 L14 25 L18 29 L21 32 L24 33 Z', light: 'M22 30 L18 28 L16 26' },
];

const WingSide: React.FC<{ t: RankTheme }> = ({ t }) => {
  if (t.isBrick) {
    /* Cánh gạch: cùng bố cục quạt, mỗi "lông" là 1 viên gạch dài —
       mạch vữa sáng làm đường ngăn thay viền mực. */
    return (
      <g strokeLinejoin="round">
        {FEATHERS.map((f, i) => (
          <path
            key={i}
            d={f.d}
            fill={BRICK_TONES[i % BRICK_TONES.length]}
            stroke={MORTAR}
            strokeWidth="2"
          />
        ))}
        {FEATHERS.map((f, i) => (
          <path
            key={`l${i}`}
            d={f.light}
            fill="none"
            stroke="#D98E63"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        ))}
      </g>
    );
  }
  return (
    <g strokeLinejoin="round">
      {FEATHERS.map((f, i) => (
        <path key={i} d={f.d} fill={t.wingMain} stroke={INK} strokeWidth="2" />
      ))}
      {FEATHERS.map((f, i) => (
        <path
          key={`l${i}`}
          d={f.light}
          fill="none"
          stroke={t.wingLight}
          strokeWidth="2"
          strokeLinecap="round"
        />
      ))}
    </g>
  );
};

const Wings: React.FC<{ t: RankTheme }> = ({ t }) => {
  /* BRONZE_PRO: cánh vểnh lên (xoay quanh gốc cánh) */
  const inner = t.tallBowl ? (
    <g transform="rotate(-9 24 26)">
      <WingSide t={t} />
    </g>
  ) : (
    <WingSide t={t} />
  );
  return (
    <g>
      {inner}
      <g transform="translate(64 0) scale(-1 1)">{inner}</g>
    </g>
  );
};

/* Tia sao 4 cánh quanh cúp (GOLD trở lên + các tier có glow) */
const Sparkle4: React.FC<{ cx: number; cy: number; r: number; color: string }> = ({
  cx,
  cy,
  r,
  color,
}) => (
  <g>
    <path
      d={`M ${cx} ${cy - r} L ${cx + 1.5} ${cy - 1.5} L ${cx + r} ${cy} L ${cx + 1.5} ${cy + 1.5} L ${cx} ${cy + r} L ${cx - 1.5} ${cy + 1.5} L ${cx - r} ${cy} L ${cx - 1.5} ${cy - 1.5} Z`}
      fill={color}
    />
    <rect x={cx - 1} y={cy - 1} width="2" height="2" fill="#FFFFFF" />
  </g>
);

const Crown: React.FC<{ t: RankTheme }> = ({ t }) => (
  <g>
    <path
      d="M24 4 H27 V6 H29 V2 H35 V6 H37 V4 H40 V12 H24 Z"
      fill="#140A1F"
    />
    <path
      d="M25 5 H27 V7 H30 V4 H34 V7 H37 V5 H39 V11 H25 Z"
      fill="#FFD166"
    />
    <rect x="25" y="10" width="14" height="1" fill="#A86B0D" />
    <rect x="31" y="5" width="2" height="3" fill={t.crownGem} />
    <rect x="26" y="7" width="2" height="2" fill={t.crownDot} />
    <rect x="36" y="7" width="2" height="2" fill={t.crownDot} />
  </g>
);

/* ===== Biểu tượng giữa thân (tâm 32,26; dy dời cho biến thể bầu) ===== */
const Emblem: React.FC<{ t: RankTheme; dy?: number }> = ({ t, dy = 0 }) => {
  const g = (children: React.ReactNode) => (
    <g transform={`translate(0 ${dy})`}>{children}</g>
  );
  switch (t.emblem) {
    case 'stud': // BRONZE — đinh tròn lớn: vòng tối + lõi sáng + chấm trắng
      return g(
        <g>
          <path
            d="M29 20 H35 L38 23 V29 L35 32 H29 L26 29 V23 Z"
            fill={t.cupDark}
          />
          <path
            d="M30 22 H34 L36 24 V28 L34 30 H30 L28 28 V24 Z"
            fill={t.cupLight}
          />
          <rect x="30" y="23" width="2" height="2" fill="#FFFFFF" />
        </g>,
      );
    case 'paperclip': // BRONZE_PRO — kẹp giấy: nét ngoài tối, nét trong sáng
      return g(
        <g fill="none" strokeLinecap="round">
          <path
            d="M30 32 V20 a2.5 2.5 0 0 1 5 0 V29 a1.8 1.8 0 0 1 -3.6 0 V22"
            stroke={t.cupDark}
            strokeWidth="5"
          />
          <path
            d="M30 32 V20 a2.5 2.5 0 0 1 5 0 V29 a1.8 1.8 0 0 1 -3.6 0 V22"
            stroke={t.cupLight}
            strokeWidth="2.5"
          />
        </g>,
      );
    case 'crescent': // SILVER — trăng liềm dày
      return g(
        <path
          d="M37 19 A7.5 7.5 0 1 0 37 33 A6 6 0 1 1 37 19 Z"
          fill={t.cupLight}
          stroke={t.cupDark}
          strokeWidth="1.5"
        />,
      );
    case 'shield': // SILVER_PRO — khiên + dấu cộng
      return g(
        <g>
          <path
            d="M26 19 H38 V25 C38 29.5 35.2 31.8 32 33 C28.8 31.8 26 29.5 26 25 Z"
            fill={t.cupLight}
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="31" y="22" width="2" height="7" fill={t.cupDark} />
          <rect x="28.5" y="24.5" width="7" height="2" fill={t.cupDark} />
        </g>,
      );
    case 'star': // GOLD — sao khắc: sao tối + lõi sao sáng (đúng ảnh mẫu)
      return g(
        <g>
          <path
            d="M32 18.5 L34.1 23.8 L39.8 24.1 L35.4 27.6 L36.9 33.2 L32 30 L27.1 33.2 L28.6 27.6 L24.2 24.1 L29.9 23.8 Z"
            fill={t.cupDark}
          />
          <path
            d="M32 22 L33.1 24.9 L36.2 25 L33.8 27 L34.6 30 L32 28.3 L29.4 30 L30.2 27 L27.8 25 L30.9 24.9 Z"
            fill={t.cupLight}
          />
        </g>,
      );
    case 'briefcase': // GOLD_PRO — cặp tài liệu
      return g(
        <g>
          <rect x="29" y="19" width="6" height="1.5" fill={t.cupDark} />
          <rect x="29" y="20.5" width="1.5" height="2" fill={t.cupDark} />
          <rect x="33.5" y="20.5" width="1.5" height="2" fill={t.cupDark} />
          <rect
            x="25"
            y="22"
            width="14"
            height="10"
            fill={t.cupLight}
            stroke={t.cupDark}
            strokeWidth="2"
          />
          <rect x="25" y="26" width="14" height="2" fill={t.cupDark} />
          <rect x="30" y="25" width="4" height="4" fill={t.cupDark} />
          <rect x="31" y="26" width="2" height="2" fill={t.cupLight} />
        </g>,
      );
    case 'sparkle': // PLATINUM — tia 4 cánh lớn lõi trắng
      return g(
        <g>
          <path
            d="M32 17.5 L34.2 23.8 L40.5 26 L34.2 28.2 L32 34.5 L29.8 28.2 L23.5 26 L29.8 23.8 Z"
            fill={t.cupLight}
            stroke={t.cupDark}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <rect x="31" y="25" width="2" height="2" fill="#FFFFFF" />
        </g>,
      );
    case 'gem': // ROYAL — viên ngọc khắc mặt trên thân tím
      return g(
        <g>
          <path
            d="M27 21 H37 L39.5 24.5 L32 32.5 L24.5 24.5 Z"
            fill={t.cupLight}
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M24.5 24.5 H39.5" stroke={t.cupDark} strokeWidth="1.5" />
          <path d="M29 21 L30.5 24.5 M35 21 L33.5 24.5 M32 24.5 V32.5" stroke={t.cupDark} strokeWidth="1" />
          <rect x="28.5" y="22" width="2" height="1.5" fill="#FFFFFF" />
        </g>,
      );
    case 'legendGem': // LEGEND — ngọc lửa đỏ/cam phát sáng giữa thân vàng
      return g(
        <g>
          <path d="M32 18 L39.5 26 L32 34 L24.5 26 Z" fill="#FB923C" />
          <path
            d="M28 21.5 H36 L38 25 L32 31.5 L26 25 Z"
            fill="#DC2626"
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M30 22.5 H34 L35.2 25 L32 28.5 L28.8 25 Z" fill="#FCA5A5" />
          <rect x="29.5" y="22.5" width="2" height="1.5" fill="#FFFFFF" />
          <path d="M22.5 28 L20.5 23.5 L23.5 22 L24.5 25.5 Z" fill="#FB923C" />
          <path d="M41.5 28 L43.5 23.5 L40.5 22 L39.5 25.5 Z" fill="#FB923C" />
        </g>,
      );
    default:
      return null;
  }
};

/* ===== Sinh dãy gạch so le (cho thân/bệ cúp gạch, dùng kèm clipPath) ===== */
function brickRows(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  rowH: number,
  brickW: number,
): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let row = 0;
  for (let y = y0; y < y1; y += rowH + 1.5, row++) {
    const off = row % 2 === 0 ? 0 : (brickW + 2) / 2;
    for (let x = x0 - off; x < x1; x += brickW + 2) {
      out.push(
        <rect
          key={`${row}-${x}`}
          x={x}
          y={y}
          width={brickW}
          height={rowH}
          fill={BRICK_TONES[(row + Math.round(x)) % BRICK_TONES.length]}
        />,
        <rect
          key={`t${row}-${x}`}
          x={x}
          y={y}
          width={brickW}
          height={1}
          fill="#D98E63"
        />,
      );
    }
  }
  return out;
}

/* ===== Bệ ĐẶC bậc thang + khối lục giác khắc (chuẩn ảnh mẫu) ===== */
const Pedestal: React.FC<{ t: RankTheme }> = ({ t }) => {
  if (t.isBrick) {
    return (
      <g>
        {/* Bậc trên: 1 hàng gạch */}
        <rect x="22" y="46" width="20" height="4" fill="#9C4A2F" stroke={INK} strokeWidth="2" />
        <rect x="28" y="46" width="1.5" height="4" fill={MORTAR} />
        <rect x="34" y="46" width="1.5" height="4" fill={MORTAR} />
        {/* Khối lục giác gạch */}
        <path
          d="M17 51 H47 L51 55 L47 61 H17 L13 55 Z"
          fill={MORTAR}
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <clipPath id="brickHexClip">
          <path d="M17 51 H47 L51 55 L47 61 H17 L13 55 Z" />
        </clipPath>
        <g clipPath="url(#brickHexClip)">{brickRows(12, 52, 51.5, 61, 4, 9)}</g>
        {/* "Viên gạch tên" giữa bệ */}
        <rect x="26" y="53" width="12" height="5" fill="#C97A4E" stroke={INK} strokeWidth="1.5" />
      </g>
    );
  }
  const w = t.widePedestal;
  return (
    <g strokeLinejoin="round">
      {/* Bậc trên */}
      <rect
        x={w ? 19 : 22}
        y="46"
        width={w ? 26 : 20}
        height="4"
        fill={t.pedestalTop}
        stroke={INK}
        strokeWidth="2"
      />
      {/* Khối lục giác đặc */}
      <path
        d={
          w
            ? 'M14 51 H50 L54 55 L50 61 H14 L10 55 Z'
            : 'M17 51 H47 L51 55 L47 61 H17 L13 55 Z'
        }
        fill={t.pedestalFront}
        stroke={INK}
        strokeWidth="2"
      />
      {/* Mặt vát sáng trên khối */}
      <path
        d={w ? 'M16 51 H48 L50 53 H14 Z' : 'M19 51 H45 L47 53 H17 Z'}
        fill={t.pedestalTop}
      />
      {/* Tấm biển khắc giữa mặt + ngọc + 2 đinh */}
      <rect
        x={w ? 24 : 25}
        y="53"
        width={w ? 16 : 14}
        height="6"
        fill={t.pedestalTop}
        stroke={INK}
        strokeWidth="1.5"
      />
      <path d="M32 54 L34 56 L32 58 L30 56 Z" fill={t.cupMain} />
      <rect x="31" y="55" width="1" height="1" fill="#FFFFFF" />
      <rect x={w ? 26 : 27} y="55" width="2" height="2" fill={t.cupLight} />
      <rect x={w ? 36 : 35} y="55" width="2" height="2" fill={t.cupLight} />
    </g>
  );
};

/* ===== Cổ cúp: vòng cổ + núm + chân loe ===== */
const Neck: React.FC<{ t: RankTheme }> = ({ t }) => (
  <g>
    {/* Vòng cổ */}
    <path d="M25 38 H39 V42 H25 Z" fill={INK} />
    <rect x="26" y="39" width="12" height="1" fill={t.cupLight} />
    <rect x="26" y="40" width="12" height="1" fill={t.cupDark} />
    {t.shieldBowl && <rect x="26" y="41" width="12" height="1" fill={t.cupLight} />}
    {/* Núm */}
    <rect x="27" y="42" width="10" height="3" fill={INK} />
    <rect x="28" y="42" width="8" height="2" fill={t.cupMain} />
    <rect x="29" y="42" width="2" height="1" fill={t.cupLight} />
    {/* Chân loe */}
    <path d="M24 45 H40 L42 50 H22 Z" fill={INK} />
    <path d="M26 46 H38 L39 48 H25 Z" fill={t.cupMain} />
    <rect x="26" y="46" width="12" height="1" fill={t.cupLight} />
  </g>
);

export const ArenaRankBadge: React.FC<ArenaRankBadgeProps> = ({
  tier,
  size = 'md',
  showLabel = true,
  customLabel,
}) => {
  const t = RANK_THEMES[tier];
  const pxSize = { sm: 80, md: 104, lg: 136 }[size];

  /* Hình học bầu theo biến thể */
  const bowl = t.wideBowl
    ? {
        ink: 'M17 13 H47 V23 L45 29 L42 34 L37 38 L35 39 H29 L27 38 L22 34 L19 29 L17 23 Z',
        fill: 'M19 15 H45 V23 L43 28 L40 32 L35 36 H29 L24 32 L21 28 L19 23 Z',
        fillL: 19,
        fillW: 26,
        rimY: 15,
        hlX: 22,
        shX: 41,
        emblemDy: 0,
      }
    : t.shieldBowl
      ? {
          ink: 'M19 13 H45 V21 L43 28 L38 35 L32 41 L26 35 L21 28 L19 21 Z',
          fill: 'M21 15 H43 V21 L41 27 L36 33 L32 38 L28 33 L23 27 L21 21 Z',
          fillL: 21,
          fillW: 22,
          rimY: 15,
          hlX: 24,
          shX: 39,
          emblemDy: -1,
        }
      : t.tallBowl
        ? {
            ink: 'M19 10 H45 V22 L44 28 L41 34 L37 38 L35 39 H29 L27 38 L23 34 L20 28 L19 22 Z',
            fill: 'M21 12 H43 V22 L42 27 L39 32 L35 36 H29 L25 32 L22 27 L21 22 Z',
            fillL: 21,
            fillW: 22,
            rimY: 12,
            hlX: 24,
            shX: 40,
            emblemDy: -3,
          }
        : {
            ink: 'M19 13 H45 V22 L44 28 L41 34 L37 38 L35 39 H29 L27 38 L23 34 L20 28 L19 22 Z',
            fill: 'M21 15 H43 V22 L42 27 L39 32 L35 36 H29 L25 32 L22 27 L21 22 Z',
            fillL: 21,
            fillW: 22,
            rimY: 15,
            hlX: 24,
            shX: 40,
            emblemDy: 0,
          };

  return (
    <div
      className="pixel-ui-root inline-flex flex-col items-center select-none"
      style={{ imageRendering: 'pixelated' }}
    >
      <svg
        width={pxSize}
        height={pxSize}
        viewBox="0 0 64 64"
        fill="none"
        shapeRendering="crispEdges"
      >
        {/* Hào quang tím LEGEND (sau cùng) */}
        {tier === 'LEGEND' && (
          <g>
            <path d="M32 1 L57 24 L32 47 L7 24 Z" fill="#2A0A4A" />
            <path d="M32 6 L52 24 L32 42 L12 24 Z" fill="#3B1163" />
          </g>
        )}

        {/* Tia sao 4 cánh quanh cúp (GOLD trở lên) */}
        {t.glow && (
          <g>
            <Sparkle4 cx={8} cy={8} r={4} color={t.glow} />
            <Sparkle4 cx={56} cy={6} r={5} color={t.glow} />
            <Sparkle4 cx={54} cy={17} r={3.5} color={t.glow} />
            {tier === 'LEGEND' && <Sparkle4 cx={9} cy={18} r={3.5} color="#FB923C" />}
          </g>
        )}

        {/* Vương miện (ROYAL + LEGEND) */}
        {t.hasCrown && <Crown t={t} />}

        {/* Đôi cánh lông xòe — điểm nhấn chính */}
        <Wings t={t} />

        {t.isDiamond ? (
          /* ============ DIAMOND: thân là VIÊN KIM CƯƠNG lớn nhiều mặt ============ */
          <g strokeLinejoin="round">
            <path
              d="M24 11 H40 L47 19 L32 40 L17 19 Z"
              fill={t.cupMain}
              stroke={INK}
              strokeWidth="2"
            />
            {/* Mặt bàn trên */}
            <path d="M26 13 H38 L42 19 H22 Z" fill={t.cupLight} />
            {/* Facet chái chái */}
            <path d="M22 19 H29 L32 37 Z" fill={t.cupLight} />
            <path d="M35 19 H42 L32 37 Z" fill={t.cupDark} />
            <path d="M29 19 H35 L32 37 Z" fill={t.cupMain} />
            {/* Đường facet */}
            <path
              d="M26 13 L22 19 M38 13 L42 19 M29 19 L32 37 M35 19 L32 37"
              stroke={t.cupDark}
              strokeWidth="1"
              fill="none"
            />
            <rect x="27" y="14" width="3" height="2" fill="#FFFFFF" />
            {/* Cổ đỡ viên kim cương */}
            <rect x="28" y="40" width="8" height="3" fill={INK} />
            <rect x="29" y="40" width="6" height="1" fill={t.cupLight} />
            <path d="M26 43 H38 L39 46 H25 Z" fill={INK} />
            <path d="M27 43.5 H37 L37.5 45 H26.5 Z" fill={t.cupMain} />
          </g>
        ) : t.isBrick ? (
          /* ============ BRICK: thân cúp ghép gạch + mạch vữa ============ */
          <g strokeLinejoin="round">
            <path d={bowl.ink} fill={INK} />
            <path d={bowl.fill} fill={MORTAR} />
            <clipPath id="brickBowlClip">
              <path d={bowl.fill} />
            </clipPath>
            <g clipPath="url(#brickBowlClip)">
              {/* Hàng gạch đứng (soldier) ở dải miệng */}
              {Array.from({ length: 5 }, (_, i) => (
                <g key={`s${i}`}>
                  <rect
                    x={20.5 + i * 5}
                    y="13.5"
                    width="3.5"
                    height="6.5"
                    fill={BRICK_TONES[i % BRICK_TONES.length]}
                  />
                  <rect x={20.5 + i * 5} y="13.5" width="3.5" height="1" fill="#D98E63" />
                </g>
              ))}
              {/* Các hàng gạch ngang so le */}
              {brickRows(16, 48, 21.5, 37, 4, 10)}
            </g>
            <path d={bowl.fill} fill="none" stroke={INK} strokeWidth="1.5" />
            {/* Cổ: 2 viên gạch chồng */}
            <rect x="27" y="38" width="10" height="3" fill="#B85C38" stroke={INK} strokeWidth="1.5" />
            <rect x="27" y="42" width="10" height="3" fill="#9C4A2F" stroke={INK} strokeWidth="1.5" />
            <rect x="27" y="41" width="10" height="1" fill={MORTAR} />
          </g>
        ) : (
          /* ============ CÚP KIM LOẠI THƯỜNG / PRO ============ */
          <g strokeLinejoin="round">
            <path d={bowl.ink} fill={INK} />
            <path d={bowl.fill} fill={t.cupMain} />
            {/* Dải miệng dày có gờ sáng */}
            {t.doubleRim ? (
              <g>
                <rect x={bowl.fillL} y={bowl.rimY} width={bowl.fillW} height="1" fill={t.cupLight} />
                <rect x={bowl.fillL + 1} y={bowl.rimY + 1} width={bowl.fillW - 2} height="1" fill={t.cupDark} />
                <rect x={bowl.fillL + 1} y={bowl.rimY + 2} width={bowl.fillW - 2} height="1" fill={t.cupLight} />
                <rect x={bowl.fillL + 1} y={bowl.rimY + 4} width={bowl.fillW - 2} height="1" fill={t.cupDark} />
              </g>
            ) : (
              <g>
                <rect x={bowl.fillL} y={bowl.rimY} width={bowl.fillW} height="2" fill={t.cupLight} />
                <rect
                  x={bowl.fillL + 1}
                  y={bowl.rimY + 3}
                  width={bowl.fillW - 2}
                  height="1"
                  fill={t.cupDark}
                />
                {t.rivetedRim &&
                  [24, 31, 38].map((x) => (
                    <rect key={x} x={x} y={bowl.rimY + 1} width="2" height="2" fill={t.cupLight} stroke={t.cupDark} strokeWidth="0.5" />
                  ))}
              </g>
            )}
            {/* Vệt sáng dọc lớn giữa-trái + tông tối mép phải (khối tròn) */}
            <rect x={bowl.hlX} y={bowl.rimY + 5} width="3" height="13" fill={t.cupLight} />
            <rect x={bowl.hlX + 1} y={bowl.rimY + 6} width="1" height="9" fill="#FFFFFF" />
            <rect x={bowl.shX} y={bowl.rimY + 5} width="2" height="11" fill={t.cupDark} />
            {/* BRONZE_PRO: đai giữa thân + khóa đai */}
            {t.tallBowl && (
              <g>
                <rect x="23" y="29" width="18" height="3" fill={t.cupDark} />
                <rect x="23" y="29" width="18" height="1" fill={t.cupLight} />
                <rect x="30" y="29" width="4" height="3" fill={t.cupLight} />
                <rect x="31" y="30" width="2" height="1" fill={t.cupDark} />
              </g>
            )}
            {/* Biểu tượng giữa thân */}
            <Emblem t={t} dy={bowl.emblemDy} />
          </g>
        )}

        {/* Cổ + bệ (DIAMOND/BRICK đã tự có cổ riêng) */}
        {!t.isDiamond && !t.isBrick && <Neck t={t} />}
        <Pedestal t={t} />
      </svg>

      {/* BẢNG TÊN dưới cúp (chỉ khi dùng badge lẻ) — 2 đinh vàng ở hai đầu */}
      {showLabel && (
        <div
          className="relative -mt-1 px-4 py-0.5 bg-[#1B182E] border border-[#4A436B] text-[10px] font-bold uppercase tracking-wider text-[#F4F1EA]"
          style={{
            boxShadow: '0 2px 0 #0B0914',
            textShadow: '0 1px 0 #0B0914',
          }}
        >
          <span className="absolute left-1 top-1/2 -translate-y-1/2 w-[3px] h-[3px] bg-[#E8B454] border border-[#0B0914]" />
          <span className="absolute right-1 top-1/2 -translate-y-1/2 w-[3px] h-[3px] bg-[#E8B454] border border-[#0B0914]" />
          {customLabel ?? tier}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   SHOWCASE — cả thang 11 cấp theo ARENA_RANKS, mỗi cấp 1 mẫu cúp riêng,
   nhãn = tên chức danh theo ngôn ngữ. Ô sáng = cấp hiện tại (theo rank id).
   ============================================================================ */
const RANK_TIER: Record<ArenaRankId, ArenaRankTier> = {
  janitor: 'BRICK',
  intern: 'BRONZE',
  junior: 'BRONZE_PRO',
  staff: 'SILVER',
  'team-leader': 'SILVER_PRO',
  'dept-manager': 'GOLD',
  'deputy-director': 'GOLD_PRO',
  director: 'PLATINUM',
  ceo: 'DIAMOND',
  chairman: 'ROYAL',
  overlord: 'LEGEND',
};

export const ArenaRankShowcase: React.FC<{
  currentRankId?: string;
  lang?: string;
}> = ({ currentRankId, lang = 'vi' }) => {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {ARENA_RANKS.map((rank) => {
        const isCurrent = currentRankId === rank.id;
        return (
          <div
            key={rank.id}
            className={`flex flex-col items-center w-[124px] p-1.5 transition-transform ${
              isCurrent
                ? 'bg-[#2B2447] border-2 border-[#FCE38A] scale-105'
                : 'opacity-90'
            }`}
          >
            <ArenaRankBadge
              tier={RANK_TIER[rank.id]}
              size="md"
              showLabel={false}
            />
            <div
              className="mt-1 w-full px-1 py-0.5 bg-[#1B182E] border border-[#4A436B] text-[9px] font-bold uppercase tracking-wide text-[#F4F1EA] text-center leading-tight"
              style={{
                boxShadow: '0 2px 0 #0B0914',
                textShadow: '0 1px 0 #0B0914',
              }}
            >
              {lang === 'vi' ? rank.nameVi : rank.nameEn}
            </div>
          </div>
        );
      })}
    </div>
  );
};
