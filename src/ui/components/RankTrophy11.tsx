import React, { useEffect, useRef, useState } from 'react';
import { ARENA_RANKS } from '../../utils/balance';

export interface RankTierConfig {
  id: number;
  code: string;
  /** Tên CẤP hiển thị (lấy từ ARENA_RANKS — nguồn chuẩn duy nhất). */
  nameVi: string;
  /** Tên CÚP chính thức của cấp đó — chỉ giữ trong dữ liệu, KHÔNG hiển thị ở bảng xếp hạng. */
  trophyNameVi: string;
  color: string;
}

// Danh sách đủ 11 bậc cúp theo đúng thứ tự từ trái sang phải của 2 ảnh.
// Tier id i tương ứng ARENA_RANKS[i] (cấp index i+1): nameVi = tên cấp để
// hiển thị/tra cứu; trophyNameVi = tên riêng của mẫu cúp thuộc cấp đó.
export const RANK_TIERS_11: RankTierConfig[] = [
  { id: 0,  code: 'MUG_GRASS',    nameVi: ARENA_RANKS[0].nameVi,  trophyNameVi: 'Tập Sự Cốc Sắt',       color: '#A3A3A3' },
  { id: 1,  code: 'BRICK_BROKEN', nameVi: ARENA_RANKS[1].nameVi,  trophyNameVi: 'Gạch Vụn Công Trường', color: '#D97742' },
  { id: 2,  code: 'BRONZE_CRACK', nameVi: ARENA_RANKS[2].nameVi,  trophyNameVi: 'Đồng Rạn Nứt',         color: '#C87D4B' },
  { id: 3,  code: 'BRONZE_WING',  nameVi: ARENA_RANKS[3].nameVi,  trophyNameVi: 'Đồng Cánh Chim',       color: '#E09356' },
  { id: 4,  code: 'SILVER_WING',  nameVi: ARENA_RANKS[4].nameVi,  trophyNameVi: 'Bạc Khiên Băng',       color: '#CBD5E1' },
  { id: 5,  code: 'GOLD_STAR',    nameVi: ARENA_RANKS[5].nameVi,  trophyNameVi: 'Vàng Ngôi Sao',        color: '#FACC15' },
  { id: 6,  code: 'SILVER_SWORD', nameVi: ARENA_RANKS[6].nameVi,  trophyNameVi: 'Bạch Kim Thanh Kiếm',  color: '#F1F5F9' },
  { id: 7,  code: 'IRON_FIST',    nameVi: ARENA_RANKS[7].nameVi,  trophyNameVi: 'Hắc Thiết Nắm Đấm',    color: '#94A3B8' },
  { id: 8,  code: 'DIAMOND_ICE',  nameVi: ARENA_RANKS[8].nameVi,  trophyNameVi: 'Kim Cương Băng Giá',   color: '#38BDF8' },
  { id: 9,  code: 'ROYAL_PURPLE', nameVi: ARENA_RANKS[9].nameVi,  trophyNameVi: 'Tử Tinh Vương Miện',   color: '#C084FC' },
  { id: 10, code: 'INFERNO_LORD', nameVi: ARENA_RANKS[10].nameVi, trophyNameVi: 'Hỏa Ngục Chí Tôn',     color: '#FB923C' },
];

// Cache toàn cục để chỉ tách nền 1 lần duy nhất cho toàn bộ game
let cachedTrophyDataURLs: string[] | null = null;
let loadingPromise: Promise<string[]> | null = null;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Tách nền xanh tím than bằng thuật toán loang từ biên ngoài (Edge Flood-Fill)
 * Giúp xóa sạch nền ngoài nhưng GIỮ NGUYÊN 100% chi tiết tối bên trong cúp.
 */
function extractCellWithFloodFill(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): string {
  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = ctx.getImageData(0, 0, sw, sh);
  const data = imgData.data;
  const visited = new Uint8Array(sw * sh);
  const stack: number[] = [];

  // Kiểm tra pixel có thuộc màu nền tím than đậm của ảnh gốc hay không
  const isNavyBg = (idx: number) => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    return r < 48 && g < 48 && b > 30 && b < 95 && Math.abs(r - g) < 16;
  };

  // Đẩy toàn bộ các điểm trên 4 cạnh viền ngoài vào hàng đợi loang
  for (let x = 0; x < sw; x++) {
    stack.push(x, (sh - 1) * sw + x);
  }
  for (let y = 0; y < sh; y++) {
    stack.push(y * sw, y * sw + (sw - 1));
  }

  while (stack.length > 0) {
    const pos = stack.pop()!;
    if (visited[pos]) continue;
    visited[pos] = 1;

    const pixelIdx = pos * 4;
    if (isNavyBg(pixelIdx)) {
      data[pixelIdx + 3] = 0; // Làm trong suốt pixel nền
      const x = pos % sw;
      const y = (pos - x) / sw;
      if (x > 0) stack.push(pos - 1);
      if (x < sw - 1) stack.push(pos + 1);
      if (y > 0) stack.push(pos - sw);
      if (y < sh - 1) stack.push(pos + sw);
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Tìm khung bao (bounding box) thật của cúp sau khi xóa nền để căn đáy thẳng hàng
  let minX = sw, minY = sh, maxX = 0, maxY = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (data[(y * sw + x) * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return canvas.toDataURL();

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const outSize = Math.max(cropW, cropH) + 8;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outSize;
  outCanvas.height = outSize;
  const outCtx = outCanvas.getContext('2d')!;
  outCtx.imageSmoothingEnabled = false;

  // Căn giữa ngang và căn sát đáy để 11 bệ cúp luôn đứng ngang bằng nhau
  const destX = Math.floor((outSize - cropW) / 2);
  const destY = outSize - cropH - 2;
  outCtx.drawImage(canvas, minX, minY, cropW, cropH, destX, destY, cropW, cropH);

  return outCanvas.toDataURL();
}

async function prepareAll11Trophies(): Promise<string[]> {
  if (cachedTrophyDataURLs) return cachedTrophyDataURLs;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const [img1, img2] = await Promise.all([
      loadImage('/assets/ui/trophies-part1.webp'),
      loadImage('/assets/ui/trophies-part2.webp'),
    ]);

    const result: string[] = [];

    // 1. Ảnh 1: Cắt theo ranh giới ĐO THẬT trên ảnh (cột pixel) — không chia đều 6 phần
    //    vì các cúp có cánh rộng lệch tâm, chia đều sẽ cụt cánh cúp Đồng Cánh / Bạc / Vàng.
    const w1 = img1.width;
    const h1 = img1.height;
    const slices1 = [
      [0, 0.168],     // 0: Lao Công
      [0.168, 0.337], // 1: Thực Tập Sinh
      [0.337, 0.476], // 2: Nhân Viên Mới
      [0.476, 0.653], // 3: Nhân Viên Chính Thức
      [0.653, 0.813], // 4: Tổ Trưởng
      [0.813, 1.0],   // 5: Trưởng Phòng
    ];

    for (const [startRatio, endRatio] of slices1) {
      const sx = Math.floor(w1 * startRatio);
      const sw = Math.floor(w1 * (endRatio - startRatio));
      result.push(extractCellWithFloodFill(img1, sx, 0, sw, h1));
    }

    // 2. Ảnh 2: Cắt đúng tọa độ 5 cúp sau (bỏ khoảng trống ở giữa ảnh)
    //    Ba mốc đã chỉnh nhẹ theo số đo pixel thật để không cụt đầu cánh / lẫn viền lửa.
    const w2 = img2.width;
    const h2 = img2.height;
    const slices2 = [
      [0, 0.198],     // 6: Phó Giám Đốc
      [0.198, 0.39],  // 7: Giám Đốc
      [0.405, 0.605], // 8: Tổng Giám Đốc
      [0.605, 0.791], // 9: Chủ Tịch
      [0.791, 1.0],   // 10: TRÙM
    ];

    for (const [startRatio, endRatio] of slices2) {
      const sx = Math.floor(w2 * startRatio);
      const sw = Math.floor(w2 * (endRatio - startRatio));
      result.push(extractCellWithFloodFill(img2, sx, 0, sw, h2));
    }

    cachedTrophyDataURLs = result;
    return result;
  })();

  return loadingPromise;
}

/* ============================================================================
   COMPONENT HIỂN THỊ 1 CÚP THEO BẬC RANK (0 -> 10)
   ============================================================================ */
interface RankTrophy11Props {
  tierIndex: number; // 0 đến 10
  size?: number;     // Kích thước px (mặc định 88px)
  showTitle?: boolean;
}

export const RankTrophy11: React.FC<RankTrophy11Props> = ({
  tierIndex,
  size = 88,
  showTitle = true,
}) => {
  const [sprites, setSprites] = useState<string[] | null>(cachedTrophyDataURLs);
  const safeIndex = Math.max(0, Math.min(10, tierIndex));
  const tier = RANK_TIERS_11[safeIndex];

  useEffect(() => {
    if (!sprites) {
      prepareAll11Trophies().then(setSprites).catch(console.error);
    }
  }, [sprites]);

  return (
    <div className="pixel-ui-root inline-flex flex-col items-center select-none">
      <div
        className="flex items-end justify-center"
        style={{ width: `${size}px`, height: `${size}px` }}
      >
        {sprites ? (
          <img
            src={sprites[safeIndex]}
            alt={tier.nameVi}
            draggable={false}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              imageRendering: 'pixelated',
            }}
          />
        ) : (
          <div className="w-10 h-10 bg-[#25203B] border border-[#4A436B] animate-pulse" />
        )}
      </div>

      {showTitle && (
        <span
          className="mt-1 text-[9px] font-bold uppercase tracking-wide text-center leading-tight w-full break-words"
          style={{
            color: tier.color,
            textShadow: '0 1px 0 #090810',
            maxWidth: `${size + 20}px`,
          }}
        >
          {tier.nameVi}
        </span>
      )}
    </div>
  );
};

/* ============================================================================
   COMPONENT HIỂN THỊ CẢ BẢNG 11 BẬC RANK (Dùng trong Modal Arena)
   Xếp từ CAO xuống THẤP: cúp cao nhất ở trên cùng, Lao Công ở cuối bảng.
   ============================================================================ */
export const RankLadder11ModalContent: React.FC<{ currentTierIndex: number }> = ({
  currentTierIndex,
}) => {
  const currentRef = useRef<HTMLDivElement>(null);

  // Mở bảng là cuộn tới hàng cúp hiện tại của người chơi (cúp cao hơn nằm phía trên)
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center' });
  }, []);

  return (
    <div className="flex flex-col gap-1.5 max-h-[62vh] overflow-y-auto pr-1">
      {[...RANK_TIERS_11].reverse().map((tier) => {
        const isCurrent = tier.id === currentTierIndex;
        return (
          <div
            key={tier.id}
            ref={isCurrent ? currentRef : undefined}
            className={`flex items-center gap-3 p-2 border-2 ${
              isCurrent
                ? 'bg-[#2B2447] border-[#FCE38A] shadow-[inset_0_0_8px_rgba(252,227,138,0.3)]'
                : 'border-transparent'
            }`}
          >
            <RankTrophy11 tierIndex={tier.id} size={56} showTitle={false} />
            <span
              className="text-xs font-bold uppercase tracking-wide"
              style={{ color: tier.color, textShadow: '0 1px 0 #090810' }}
            >
              {tier.nameVi}
            </span>
          </div>
        );
      })}
    </div>
  );
};
