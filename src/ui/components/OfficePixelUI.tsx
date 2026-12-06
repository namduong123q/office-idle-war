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
            className="relative flex items-center justify-center px-6 py-1 bg-[#3A2216] border-[2px] border-[#120A06]"
            style={{
              boxShadow: `
                inset 0 2px 0 #6B422B,
                inset 0 -2px 0 #24130B,
                0 0 0 2px #C98E3A,
                0 0 0 4px #120A06,
                0 4px 0 2px rgba(0,0,0,0.6)
              `,
            }}
          >
            {/* 4 Tai kẹp vàng đồng */}
            <span className="absolute -top-[5px] -left-[5px] w-[7px] h-[5px] bg-[#E8B454] border border-[#120A06]" />
            <span className="absolute -bottom-[5px] -left-[5px] w-[7px] h-[5px] bg-[#A66B24] border border-[#120A06]" />
            <span className="w-[3px] h-[3px] bg-[#E8B454] mr-2.5 shadow-[0_1px_0_#120A06]" />

            <span
              className="font-bold uppercase tracking-[0.08em] text-xs sm:text-sm text-[#FFF8E7] whitespace-nowrap"
              style={{
                textShadow: '0 2px 0 #140B06, -1px 0 0 #140B06, 1px 0 0 #140B06, 0 -1px 0 #140B06',
              }}
            >
              {title}
            </span>

            <span className="w-[3px] h-[3px] bg-[#E8B454] ml-2.5 shadow-[0_1px_0_#120A06]" />
            <span className="absolute -top-[5px] -right-[5px] w-[7px] h-[5px] bg-[#E8B454] border border-[#120A06]" />
            <span className="absolute -bottom-[5px] -right-[5px] w-[7px] h-[5px] bg-[#A66B24] border border-[#120A06]" />
          </div>
        ) : (
          <div
            className="relative flex items-center justify-center px-7 py-1.5 bg-[#46384E] border-[2px] border-[#F6D365]"
            style={{
              boxShadow: `
                inset 0 2px 0 #6A5675,
                inset 0 -2px 0 #2B2130,
                0 0 0 2px #140E1A,
                0 4px 0 1px rgba(0,0,0,0.6)
              `,
            }}
          >
            <span className="absolute -top-[4px] -left-[4px] w-[4px] h-[4px] bg-[#F6D365]" />
            <span className="absolute -top-[4px] -right-[4px] w-[4px] h-[4px] bg-[#F6D365]" />
            <span className="absolute -bottom-[4px] -left-[4px] w-[4px] h-[4px] bg-[#F6D365]" />
            <span className="absolute -bottom-[4px] -right-[4px] w-[4px] h-[4px] bg-[#F6D365]" />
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
          className="absolute -top-[14px] right-3 z-30 w-7 h-7 flex items-center justify-center bg-[#B8292F] hover:bg-[#D1343B] active:translate-y-[2px] text-white font-bold text-xs border-2 border-[#E2D6D5] cursor-pointer"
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

      {/* Khung thanh EXP */}
      <div
        className="relative h-5 w-full bg-[#241B15] border-2 border-[#E8B454] overflow-hidden"
        style={{ boxShadow: '0 0 0 2px #120A06, inset 0 2px 0 #120A06' }}
      >
        {/* Phần màu vàng tiến trình */}
        <div
          className="h-full bg-[#F6C844] transition-all duration-200"
          style={{
            width: `${clamped}%`,
            boxShadow: 'inset 0 2px 0 #FFF3A8, inset 0 -3px 0 #C9821E',
          }}
        />
        {/* Các vạch chia ô dọc giống ảnh mẫu */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to right, transparent, transparent 18%, #120A06 18%, #120A06 20%)',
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
