import React from 'react';

/* ============================================================================
   1. KHUNG BẢNG CHÍNH + BẢNG TIÊU ĐỀ GỖ VIỀN VÀNG ĐỒNG (OfficePixelPanel)
   ============================================================================ */
interface OfficePixelPanelProps {
  title: string;
  children: React.ReactNode;
  className?: string;
  onClose?: () => void;
  /** 'default' = bảng gỗ viền vàng đồng; 'menu' = bảng/nút tím viền vàng góc khuyết */
  variant?: 'default' | 'menu';
}

export const OfficePixelPanel: React.FC<OfficePixelPanelProps> = ({
  title,
  children,
  className = '',
  onClose,
  variant = 'default',
}) => {
  return (
    <div
      className={`pixel-ui-root relative bg-[#151324] text-[#F4F1EA] select-none ${className}`}
      style={{
        border: '3px solid #0C0A14',
        boxShadow: `
          inset 0 0 0 2px #4A436B,
          inset 0 0 0 5px #25203B,
          inset 0 0 0 7px #120F1F,
          0 6px 0 #090810
        `,
      }}
    >
      {/* 4 Góc chạm khắc pixel */}
      <CornerOrnament position="top-left" />
      <CornerOrnament position="top-right" />
      <CornerOrnament position="bottom-left" />
      <CornerOrnament position="bottom-right" />

      {/* Mũi nhọn trang trí ở giữa cạnh dưới */}
      <svg
        className="pointer-events-none absolute bottom-[2px] left-1/2 -translate-x-1/2 z-10"
        width="36"
        height="12"
        viewBox="0 0 36 12"
        fill="none"
      >
        <path d="M16 0H20V3H23V6H27V9H36V12H0V9H9V6H13V3H16V0Z" fill="#4A436B" />
        <path d="M17 2H19V5H22V8H25V10H11V8H14V5H17V2Z" fill="#25203B" />
      </svg>

      {/* Dải Bảng Tiêu Đề đè lên cạnh trên */}
      <div className="absolute -top-[18px] left-1/2 -translate-x-1/2 z-20 flex items-center justify-center">
        {variant === 'default' ? (
          <div
            className="relative flex items-center justify-center px-6 py-1 border-[2px] border-[#120A06]"
            style={{
              background: `
                radial-gradient(ellipse 72% 95% at 50% 50%, rgba(255,214,150,0.10), transparent 70%),
                repeating-linear-gradient(0deg, rgba(107,66,43,0.55) 0 1px, transparent 1px 4px, rgba(20,10,4,0.35) 4px 5px, transparent 5px 9px),
                repeating-linear-gradient(90deg, rgba(107,66,43,0.30) 0 2px, transparent 2px 26px, rgba(20,10,4,0.22) 26px 28px, transparent 28px 54px),
                #3A2216
              `,
              boxShadow: `
                inset 0 2px 0 #6B422B,
                inset 0 -2px 0 #24130B,
                inset 0 0 0 1px rgba(232,180,84,0.8),
                0 0 0 2px #C98E3A,
                0 0 0 4px #120A06,
                0 0 0 5px #E8B454,
                0 0 0 6px #120A06,
                0 4px 0 2px rgba(0,0,0,0.6)
              `,
            }}
          >
            {/* 4 Nẹp góc chữ L vàng 2 lớp + đinh tán ở điểm góc */}
            <PlaqueCorner position="top-left" />
            <PlaqueCorner position="top-right" />
            <PlaqueCorner position="bottom-left" />
            <PlaqueCorner position="bottom-right" />

            {/* Thoi vàng nhỏ giữa cạnh trên */}
            <GoldDiamond className="absolute left-1/2 -translate-x-1/2 -top-[5px] z-10" size={8} />

            {/* Đinh tán giữa hai đầu trái/phải của plaque */}
            <GoldRivet className="absolute left-[6px] top-1/2 -translate-y-1/2" />
            <GoldRivet className="absolute right-[6px] top-1/2 -translate-y-1/2" />

            {/* Cụm thoi + đinh tán bên trái chữ */}
            <GoldDiamond className="mr-2 shrink-0" />
            <GoldRivet className="mr-2.5 shrink-0" />

            <span
              className="font-bold uppercase tracking-[0.12em] text-xs sm:text-sm text-[#FFF8E7] whitespace-nowrap"
              style={{
                textShadow: '0 2px 0 #140B06, -1px 0 0 #140B06, 1px 0 0 #140B06, 0 -1px 0 #140B06',
              }}
            >
              {title}
            </span>

            {/* Cụm đinh tán + thoi bên phải chữ */}
            <GoldRivet className="ml-2.5 shrink-0" />
            <GoldDiamond className="ml-2 shrink-0" />
          </div>
        ) : (
          <div
            className="relative flex items-center justify-center px-7 py-1.5 bg-[#46384E] border-[2px] border-[#F6D365]"
            style={{
              boxShadow: `
                inset 0 2px 0 #6A5675,
                inset 0 -2px 0 #2B2130,
                inset 0 0 0 1px rgba(246,211,101,0.45),
                0 0 0 2px #140E1A,
                0 4px 0 1px rgba(0,0,0,0.6)
              `,
            }}
          >
            {/* 4 đinh tán vàng ở 4 góc */}
            <span className="absolute -top-[4px] -left-[4px] w-[5px] h-[5px] rounded-full border border-[#140E1A]" style={{ background: 'radial-gradient(circle at 35% 30%, #FFF3C4 0%, #F6D365 50%, #B8860B 100%)', boxShadow: '0 1px 0 rgba(0,0,0,0.5)' }} />
            <span className="absolute -top-[4px] -right-[4px] w-[5px] h-[5px] rounded-full border border-[#140E1A]" style={{ background: 'radial-gradient(circle at 35% 30%, #FFF3C4 0%, #F6D365 50%, #B8860B 100%)', boxShadow: '0 1px 0 rgba(0,0,0,0.5)' }} />
            <span className="absolute -bottom-[4px] -left-[4px] w-[5px] h-[5px] rounded-full border border-[#140E1A]" style={{ background: 'radial-gradient(circle at 35% 30%, #FFF3C4 0%, #F6D365 50%, #B8860B 100%)', boxShadow: '0 1px 0 rgba(0,0,0,0.5)' }} />
            <span className="absolute -bottom-[4px] -right-[4px] w-[5px] h-[5px] rounded-full border border-[#140E1A]" style={{ background: 'radial-gradient(circle at 35% 30%, #FFF3C4 0%, #F6D365 50%, #B8860B 100%)', boxShadow: '0 1px 0 rgba(0,0,0,0.5)' }} />
            <span
              className="font-bold uppercase tracking-[0.1em] text-xs sm:text-sm text-[#FFF4D2] whitespace-nowrap"
              style={{ textShadow: '0 2px 0 #1A1120, -1px 0 0 #1A1120, 1px 0 0 #1A1120' }}
            >
              {title}
            </span>
          </div>
        )}
      </div>

      {/* Nút Đóng [X] */}
      {onClose && (
        <button
          onClick={onClose}
          aria-label="Đóng"
          className="absolute -top-[14px] -right-[14px] z-30 w-10 h-10 flex items-center justify-center bg-[#B8292F] hover:bg-[#D1343B] active:translate-y-[2px] text-white font-bold text-base border-2 border-[#E2D6D5] cursor-pointer"
          style={{
            boxShadow: 'inset 0 2px 0 #E85D63, inset 0 -2px 0 #751418, 0 0 0 2px #140A0C',
          }}
        >
          X
        </button>
      )}

      {/* Nội dung bên trong bảng */}
      <div className="relative z-10 p-4 pt-6">{children}</div>
    </div>
  );
};

/* Đinh tán vàng cho bảng tiêu đề: tâm sáng #FFE9A8 → vàng #E8B454 → mép tối #7D4E09,
   viền mực #120A06 + bóng dưới 1px */
export const GoldRivet: React.FC<{ className?: string; size?: number }> = ({
  className = '',
  size = 6,
}) => (
  <span
    className={`rounded-full border border-[#120A06] ${className}`}
    style={{
      width: size,
      height: size,
      background:
        'radial-gradient(circle at 35% 30%, #FFE9A8 0%, #E8B454 45%, #7D4E09 100%)',
      boxShadow: '0 1px 0 rgba(0,0,0,0.55)',
    }}
  />
);

/* Thoi vàng xoay 45° — motif trang trí của bảng: lõi sáng, mép tối, viền mực */
export const GoldDiamond: React.FC<{ className?: string; size?: number }> = ({
  className = '',
  size = 7,
}) => (
  <span
    className={`rotate-45 border border-[#120A06] ${className}`}
    style={{
      width: size,
      height: size,
      background: 'linear-gradient(135deg, #FFE9A8 0%, #E8B454 55%, #A66B24 100%)',
      boxShadow: '0 1px 0 rgba(0,0,0,0.5)',
    }}
  />
);

/* Nẹp góc chữ L cho bảng tiêu đề gỗ: khung mực ngoài, lớp vàng tối #A66B24,
   lớp vàng sáng #E8B454, đinh tán ở đúng điểm góc */
export const PlaqueCorner: React.FC<{
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}> = ({ position }) => {
  const posClasses = {
    'top-left': '-top-[6px] -left-[6px]',
    'top-right': '-top-[6px] -right-[6px] scale-x-[-1]',
    'bottom-left': '-bottom-[6px] -left-[6px] scale-y-[-1]',
    'bottom-right': '-bottom-[6px] -right-[6px] scale-[-1]',
  }[position];

  return (
    <span className={`pointer-events-none absolute w-[11px] h-[11px] ${posClasses}`}>
      {/* Khung mực chữ L */}
      <span className="absolute top-0 left-0 w-[11px] h-[4px] bg-[#120A06]" />
      <span className="absolute top-0 left-0 w-[4px] h-[11px] bg-[#120A06]" />
      {/* Lớp vàng tối */}
      <span className="absolute top-[1px] left-[1px] w-[9px] h-[3px] bg-[#A66B24]" />
      <span className="absolute top-[1px] left-[1px] w-[3px] h-[9px] bg-[#A66B24]" />
      {/* Lớp vàng sáng */}
      <span className="absolute top-[1px] left-[1px] w-[9px] h-[2px] bg-[#E8B454]" />
      <span className="absolute top-[1px] left-[1px] w-[2px] h-[9px] bg-[#E8B454]" />
      {/* Đinh tán ở điểm góc */}
      <GoldRivet className="absolute -top-[3px] -left-[3px]" />
    </span>
  );
};

const CornerOrnament: React.FC<{
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}> = ({ position }) => {
  const posClasses = {
    'top-left': 'top-[2px] left-[2px] rotate-0',
    'top-right': 'top-[2px] right-[2px] scale-x-[-1]',
    'bottom-left': 'bottom-[2px] left-[2px] scale-y-[-1]',
    'bottom-right': 'bottom-[2px] right-[2px] scale-[-1]',
  }[position];

  return (
    <svg
      className={`pointer-events-none absolute w-5 h-5 z-10 ${posClasses}`}
      viewBox="0 0 16 16"
      fill="none"
    >
      <path d="M0 0H14V3H6V6H3V14H0V0Z" fill="#5A5280" />
      <path d="M2 2H11V4H5V5H4V11H2V2Z" fill="#786EA6" />
      <rect x="6" y="6" width="2" height="2" fill="#5A5280" />
    </svg>
  );
};

/* ============================================================================
   2. NÚT BẤM PIXEL CHUẨN (OK / CANCEL / MENU)
   ============================================================================ */
interface OfficePixelButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'ok' | 'cancel' | 'menu';
}

export const OfficePixelButton: React.FC<OfficePixelButtonProps> = ({
  variant = 'ok',
  children,
  className = '',
  ...props
}) => {
  const styles = {
    ok: {
      bg: 'bg-[#3B7A3E] hover:bg-[#468F49] border-[#D8E2DC] text-white',
      shadow: 'inset 0 2px 0 #63B367, inset 0 -2px 0 #214A23, 0 0 0 2px #111A12',
      textShadow: '0 2px 0 #111A12',
    },
    cancel: {
      bg: 'bg-[#B8292F] hover:bg-[#CF3238] border-[#E2D6D5] text-white',
      shadow: 'inset 0 2px 0 #E85D63, inset 0 -2px 0 #751418, 0 0 0 2px #1A0E10',
      textShadow: '0 2px 0 #1A0E10',
    },
    menu: {
      bg: 'bg-[#46384E] hover:bg-[#574661] border-[#F6D365] text-[#FFF4D2]',
      shadow: 'inset 0 2px 0 #6A5675, inset 0 -2px 0 #2B2130, 0 0 0 2px #140E1A',
      textShadow: '0 2px 0 #1A1120',
    },
  }[variant];

  return (
    <button
      {...props}
      className={`pixel-ui-root px-5 py-1.5 font-bold text-xs uppercase tracking-wider border-2 active:translate-y-[2px] cursor-pointer select-none ${styles.bg} ${className}`}
      style={{ boxShadow: styles.shadow, textShadow: styles.textShadow }}
    >
      {children}
    </button>
  );
};

/* ============================================================================
   3. THANH EXP CHIA VẠCH VÀNG + NHÃN "NEW" ĐỎ
   ============================================================================ */
interface OfficePixelExpBarProps {
  percent: number; // 0 -> 100
  label?: string;
  isNew?: boolean;
}

export const OfficePixelExpBar: React.FC<OfficePixelExpBarProps> = ({
  percent,
  label = `EXP ${Math.round(percent)}%`,
  isNew = false,
}) => {
  const clamped = Math.max(0, Math.min(100, percent));

  return (
    <div className="pixel-ui-root relative inline-block w-full max-w-[260px] select-none">
      {/* Nhãn NEW góc phải trên */}
      {isNew && (
        <span
          className="absolute -top-4 right-1 z-20 px-1.5 py-0.5 bg-[#D93829] text-white font-bold text-[10px] leading-none border border-[#140A0C]"
          style={{
            boxShadow: 'inset 0 1px 0 #FF7B70, 0 2px 0 #140A0C',
            textShadow: '0 1px 0 #140A0C',
          }}
        >
          NEW
        </span>
      )}

      {/* Khung thanh EXP — màu quét từ sheet UI: khung vàng #ECBF5A (sáng
          trên #FDE59D, đáy #AB7C38), viền mực #1A1206, rãnh #2B292C */}
      <div
        className="relative h-5 w-full bg-[#2B292C] border-2 border-[#ECBF5A] overflow-hidden"
        style={{ boxShadow: '0 0 0 2px #1A1206, inset 0 2px 0 #FDE59D, inset 0 -2px 0 #AB7C38' }}
      >
        {/* Phần màu vàng tiến trình: gradient 3 chặng của sheet */}
        <div
          className="h-full transition-all duration-200"
          style={{
            width: `${clamped}%`,
            background: 'linear-gradient(180deg, #FDED8D 0%, #F7BF48 55%, #C49138 100%)',
            boxShadow: 'inset 0 2px 0 #FDED8D, inset 0 -3px 0 #C49138',
          }}
        />
        {/* Các vạch chia ô dọc giống ảnh mẫu */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to right, transparent, transparent 18%, #1A1206 18%, #1A1206 20%)',
          }}
        />
      </div>

      {/* Chữ EXP 80% bên dưới */}
      <div
        className="mt-1 text-[11px] font-bold text-[#FFF8E7] tracking-wider"
        style={{ textShadow: '0 1px 0 #120A06' }}
      >
        {label}
      </div>
    </div>
  );
};
