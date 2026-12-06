import React from 'react';

export type ArenaRankTier =
  | 'BRONZE'
  | 'SILVER'
  | 'GOLD'
  | 'PLATINUM'
  | 'DIAMOND'
  | 'LEGEND';

interface ArenaRankBadgeProps {
  tier: ArenaRankTier;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  /** Hiển thị tên tiếng Việt bên dưới nếu cần (VD: "ĐỒNG", "BẠC", "VÀNG"...) */
  customLabel?: string;
}

const RANK_THEMES: Record<
  ArenaRankTier,
  {
    cupMain: string;
    cupLight: string;
    cupDark: string;
    wingMain: string;
    wingLight: string;
    pedestalTop: string;
    pedestalFront: string;
    glow?: string;
    isDiamond?: boolean;
    hasStar?: boolean;
    hasCrown?: boolean;
  }
> = {
  BRONZE: {
    cupMain: '#C86D3B',
    cupLight: '#F29F67',
    cupDark: '#7D3B18',
    wingMain: '#D97E4A',
    wingLight: '#F7B787',
    pedestalTop: '#8C5230',
    pedestalFront: '#59311A',
  },
  SILVER: {
    cupMain: '#B8C4D0',
    cupLight: '#F0F6FC',
    cupDark: '#6E7B8B',
    wingMain: '#CBD5E1',
    wingLight: '#FFFFFF',
    pedestalTop: '#7D8996',
    pedestalFront: '#4A5461',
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
    hasStar: true,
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
  LEGEND: {
    cupMain: '#F5B82E',
    cupLight: '#FFF3A1',
    cupDark: '#9333EA',
    wingMain: '#D946EF',
    wingLight: '#F5D0FE',
    pedestalTop: '#9333EA',
    pedestalFront: '#4C1D95',
    glow: '#E879F9',
    hasCrown: true,
  },
};

export const ArenaRankBadge: React.FC<ArenaRankBadgeProps> = ({
  tier,
  size = 'md',
  showLabel = true,
  customLabel,
}) => {
  const t = RANK_THEMES[tier];
  const pxSize = { sm: 56, md: 80, lg: 108 }[size];

  return (
    <div
      className="pixel-ui-root inline-flex flex-col items-center select-none"
      style={{ imageRendering: 'pixelated' }}
    >
      {/* Khung vẽ Pixel SVG 32x32 phóng to giữ nguyên cạnh vuông */}
      <svg
        width={pxSize}
        height={pxSize}
        viewBox="0 0 32 32"
        fill="none"
        shapeRendering="crispEdges"
      >
        {/* Hào quang lấp lánh cho Gold / Platinum / Diamond / Legend */}
        {t.glow && (
          <g fill={t.glow}>
            <rect x="6" y="4" width="1" height="3" />
            <rect x="5" y="5" width="3" height="1" />
            <rect x="25" y="5" width="1" height="3" />
            <rect x="24" y="6" width="3" height="1" />
            <rect x="4" y="18" width="1" height="2" />
            <rect x="27" y="17" width="1" height="2" />
            {tier === 'LEGEND' && (
              <>
                <rect x="15" y="1" width="2" height="1" />
                <rect x="8" y="2" width="1" height="1" />
                <rect x="23" y="2" width="1" height="1" />
              </>
            )}
          </g>
        )}

        {/* Vương miện riêng cho LEGEND */}
        {t.hasCrown && (
          <g>
            <path d="M12 3H13V4H15V2H17V4H19V3H20V6H12V3Z" fill="#140A1F" />
            <path d="M13 4H14V5H15V3H17V5H18V4H19V6H13V4Z" fill="#FFD166" />
            <rect x="15" y="4" width="2" height="1" fill="#EF4444" />
          </g>
        )}

        {/* ĐÔI CÁNH 2 BÊN */}
        {/* Viền tối cánh trái & phải */}
        <path
          d="M2 7H6V9H8V11H9V16H6V15H4V13H2V7ZM30 7H26V9H24V11H23V16H26V15H28V13H30V7Z"
          fill="#120D1D"
        />
        {/* Màu chính cánh */}
        <path
          d="M3 8H6V10H8V15H6V14H4V12H3V8ZM29 8H26V10H24V15H26V14H28V12H29V8Z"
          fill={t.wingMain}
        />
        {/* Sáng lông vũ */}
        <path
          d="M3 8H5V9H7V11H4V10H3V8ZM29 8H27V9H25V11H28V10H29V8Z"
          fill={t.wingLight}
        />

        {/* THÂN CÚP HOẶC VIÊN KIM CƯƠNG */}
        {t.isDiamond ? (
          /* Viên Kim Cương cho DIAMOND */
          <g>
            <path d="M11 6H21L24 10L16 19L8 10L11 6Z" fill="#0B132B" />
            <path d="M12 7H20L22 10L16 17L10 10L12 7Z" fill={t.cupMain} />
            <path d="M12 7H17L15 10H10L12 7Z" fill={t.cupLight} />
            <path d="M16 10H22L16 17V10Z" fill={t.cupDark} />
          </g>
        ) : (
          /* Bầu Cúp Cổ Điển */
          <g>
            {/* Viền ngoài bầu cúp */}
            <path
              d="M9 6H23V12H22V15H20V17H18V18H14V17H12V15H10V12H9V6Z"
              fill="#120D1D"
            />
            {/* Thân chính */}
            <path
              d="M10 7H22V12H21V14H19V16H13V14H11V12H10V7Z"
              fill={t.cupMain}
            />
            {/* Mảng sáng bên trái */}
            <path d="M11 8H14V13H12V11H11V8Z" fill={t.cupLight} />
            {/* Mảng tối bên phải */}
            <path d="M19 8H21V12H20V14H18V12H19V8Z" fill={t.cupDark} />
            {/* Miệng cúp sáng */}
            <rect x="10" y="7" width="12" height="1" fill={t.cupLight} />

            {/* Ngôi sao giữa cúp GOLD */}
            {t.hasStar && (
              <path
                d="M15 9H17V10H18V11H17V13H16V12H15V13H14V11H13V10H15V9Z"
                fill="#FFFBE6"
              />
            )}
          </g>
        )}

        {/* CỔ & CHÂN CÚP */}
        <rect x="14" y="18" width="4" height="3" fill="#120D1D" />
        <rect x="15" y="18" width="2" height="3" fill={t.cupMain} />
        <rect x="12" y="21" width="8" height="2" fill="#120D1D" />
        <rect x="13" y="21" width="6" height="1" fill={t.cupLight} />

        {/* BỆ ĐỨNG (PEDESTAL) */}
        <path d="M9 23H23V25H24V29H8V25H9V23Z" fill="#120D1D" />
        <rect x="10" y="24" width="12" height="1" fill={t.pedestalTop} />
        <rect x="9" y="25" width="14" height="3" fill={t.pedestalFront} />
        {/* Viền sáng mặt bệ */}
        <rect x="10" y="25" width="12" height="1" fill={t.pedestalTop} />
      </svg>

      {/* BẢNG TÊN BẬC RANK BÊN DƯỚI */}
      {showLabel && (
        <div
          className="-mt-1 px-2.5 py-0.5 bg-[#1B182E] border border-[#4A436B] text-[10px] font-bold uppercase tracking-wider text-[#F4F1EA]"
          style={{
            boxShadow: '0 2px 0 #0B0914',
            textShadow: '0 1px 0 #0B0914',
          }}
        >
          {customLabel ?? tier}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   4. HÀNG HIỂN THỊ TRỌN BỘ 6 CÚP (Dùng cho bảng Bậc Hạng / Thưởng Mùa Arena)
   ============================================================================ */
export const ArenaRankShowcase: React.FC<{ currentTier?: ArenaRankTier }> = ({
  currentTier,
}) => {
  const tiers: ArenaRankTier[] = [
    'BRONZE',
    'SILVER',
    'GOLD',
    'PLATINUM',
    'DIAMOND',
    'LEGEND',
  ];

  return (
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 justify-items-center">
      {tiers.map((tier) => {
        const isCurrent = currentTier === tier;
        return (
          <div
            key={tier}
            className={`p-1.5 transition-transform ${
              isCurrent
                ? 'bg-[#2B2447] border-2 border-[#FCE38A] scale-105'
                : 'opacity-90'
            }`}
          >
            <ArenaRankBadge tier={tier} size="sm" />
          </div>
        );
      })}
    </div>
  );
};
