import React, { useEffect, useState } from 'react';

/* ============================================================================
   SHEET BUTTONS — dán mặt nút XANH (OK) / ĐỎ (CANCEL) từ sheet UI vào game
   bằng ĐÚNG phép đã dùng cho cúp (RankTrophy11): cắt từ 1 dải sheet +
   tách nền navy bằng flood-fill từ biên ngay trong trình duyệt + cache
   toàn cục. Khác cúp ở 2 điểm (đều do ĐO THẬT trên sheet này):
   1) Nền của sheet UI tối hơn nền sheet cúp: đo tại góc = RGB(18,18,30)
      (sheet cúp là (28,32,69)), nên cận dưới của kênh B trong isNavyBg
      phải hạ từ 30 xuống 18 — giữ 30 thì 89% nền không qua được phép test
      và flood-fill đứng ngay từ biên. Mọi tham số còn lại giữ nguyên.
   2) Chữ OK / CANCEL cháy sẵn trong mặt nút: sau khi tách nền, phủ vùng
      chữ bằng gradient mặt nút lấy từ chính nút đó (hàng sạch ngay trên
      và ngay dưới vùng chữ, làm mượt ngang 7px rồi nội suy dọc theo từng
      cột) — mặt nút sạch để game render nhãn thật đè lên.
   Số đo trên sheet gốc 1024x682 (PIL, quét pixel):
   - Nút OK:     x 270-338, y 573-620 (69x48)
   - Nút CANCEL: x 354-444, y 573-620 (91x48)
   - Khoảng trống sạch giữa 2 nút: x 340-353 (không pixel đặc nào)
   Dải nguồn đã lưu ở public/assets/ui/ui-buttons-strip.webp =
   sheet x 262-451, y 565-627 (190x63, lề 8px quanh cả 2 nút).
   Mốc cắt giữa 2 nút lấy giữa khoảng trống: x sheet 346 -> tỉ lệ 84/190.
   Vùng chữ cháy (lõi trắng + viền tối, tọa độ trong từng ô cắt):
   - OK:     x 28-56,  y 19-38 (ô xanh rộng 84)
   - CANCEL: x 19-88,  y 19-38 (ô đỏ rộng 106)
   GHÉP 3 KHÚC (9-slice ngang, cùng kỹ thuật khung bảng panel_frame):
   mặt gốc tỉ lệ ~1,44:1 (xanh) bị <img> phủ trọn nút dài tới 7,1:1 kéo
   phình hai đầu bạc như điếu xì gà. Đo trên chính ảnh đã tách + crop sát
   (quét chiều cao cột pixel đặc theo từng cột x):
   - Xanh (crop 69x48): vành cong trái chiếm x 0-8 (chiều cao cột tăng
     31->48), mặt phẳng tuyệt đối (cao đủ 48) từ x 9 tới 53, vành cong
     phải từ x 54. -> Mốc cắt: trái 14, phải 49 (đều nằm trong mặt
     phẳng, chừa 5px mặt phẳng ôm vào mỗi đầu; khúc giữa x 14-48 cao
     đủ 48 ở mọi cột).
   - Đỏ (crop 91x49): vành cong trái x 0-8, mặt phẳng (cao 48-49) từ
     x 9 tới 80, vành cong phải từ x 81. -> Mốc cắt: trái 14, phải 76
     (khúc giữa x 14-75 phẳng ở mọi cột).
   Render: đầu trái/phải giữ nguyên tỉ lệ gốc (cao = chiều cao nút,
   rộng tự suy theo tỉ lệ ảnh), khúc giữa flex-1 kéo ngang tự do —
   gradient dọc của mặt nút kéo ngang là liền mạch, vành bạc ở hai
   đầu không bao giờ bị kéo nữa.
   ============================================================================ */

export interface SheetButtonFaceSlices {
  left: string;
  mid: string;
  right: string;
}

export interface SheetButtonFaces {
  green: SheetButtonFaceSlices;
  red: SheetButtonFaceSlices;
}

/** Mốc cắt 3 khúc đo thật trên ảnh đã tách (tọa độ trong ảnh crop sát). */
const FACE_CUTS: Record<'green' | 'red', { left: number; right: number }> = {
  green: { left: 14, right: 49 },
  red: { left: 14, right: 76 },
};

// Cache toàn cục để chỉ tách nền 1 lần duy nhất cho toàn bộ game
let cachedFaces: SheetButtonFaces | null = null;
let loadingPromise: Promise<SheetButtonFaces> | null = null;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

interface CoverRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Phủ vùng chữ cháy bằng gradient mặt nút của chính nút đó:
 * lấy hàng pixel sạch ngay trên (y0-1) và ngay dưới (y1+1) vùng chữ,
 * làm mượt mỗi hàng theo chiều ngang (trung bình trượt bán kính 3px để
 * xóa nhiễu nén JPEG), rồi nội suy tuyến tính theo chiều dọc cho từng
 * cột. Mặt nút là gradient dọc gần đều nên vùng phủ hòa vào mặt nút.
 */
function coverBurnedText(
  data: Uint8ClampedArray,
  w: number,
  rect: CoverRect
): void {
  const { x0, y0, x1, y1 } = rect;
  const top = y0 - 1;
  const bot = y1 + 1;
  const cols = x1 - x0 + 1;

  const sampleRow = (y: number): number[][] => {
    const raw: number[][] = [];
    for (let x = x0; x <= x1; x++) {
      const idx = (y * w + x) * 4;
      raw.push([data[idx], data[idx + 1], data[idx + 2]]);
    }
    // Làm mượt ngang: trung bình trượt cửa sổ 7px, kẹp biên
    const smooth: number[][] = [];
    for (let i = 0; i < cols; i++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let k = -3; k <= 3; k++) {
        const j = Math.max(0, Math.min(cols - 1, i + k));
        r += raw[j][0]; g += raw[j][1]; b += raw[j][2]; n++;
      }
      smooth.push([r / n, g / n, b / n]);
    }
    return smooth;
  };

  const topRow = sampleRow(top);
  const botRow = sampleRow(bot);

  for (let i = 0; i < cols; i++) {
    const x = x0 + i;
    for (let y = y0; y <= y1; y++) {
      const t = (y - top) / (bot - top);
      const idx = (y * w + x) * 4;
      data[idx] = topRow[i][0] * (1 - t) + botRow[i][0] * t;
      data[idx + 1] = topRow[i][1] * (1 - t) + botRow[i][1] * t;
      data[idx + 2] = topRow[i][2] * (1 - t) + botRow[i][2] * t;
      data[idx + 3] = 255;
    }
  }
}

/**
 * Tách nền navy bằng thuật toán loang từ biên ngoài (Edge Flood-Fill) —
 * cùng phép với RankTrophy11, chỉ khác cận dưới kênh B (18 thay vì 30)
 * vì nền sheet UI đo thật là RGB(18,18,30), tối hơn nền sheet cúp.
 * Sau khi loang: chỉ giữ thành phần đặc lớn nhất (bỏ tia lửa lạc vẽ
 * quanh nút trên sheet), phủ chữ cháy, rồi crop theo khung bao thật.
 */
function extractButtonWithFloodFill(
  img: HTMLImageElement,
  sx: number,
  sw: number,
  coverRect: CoverRect,
  cuts: { left: number; right: number }
): SheetButtonFaceSlices {
  const sh = img.height;
  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, sx, 0, sw, sh, 0, 0, sw, sh);

  const imgData = ctx.getImageData(0, 0, sw, sh);
  const data = imgData.data;
  const visited = new Uint8Array(sw * sh);
  const stack: number[] = [];

  // Kiểm tra pixel có thuộc màu nền navy đậm của sheet UI hay không
  // (đo thật tại góc sheet: (18,18,30) +- nhiễu JPEG)
  const isNavyBg = (idx: number) => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    return r < 48 && g < 48 && b >= 18 && b < 95 && Math.abs(r - g) < 16;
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

  // Chỉ giữ thành phần đặc lớn nhất (chính là nút) — gạt tia lửa lạc
  const label = new Int32Array(sw * sh).fill(-1);
  let bestLabel = -1;
  let bestSize = 0;
  let curLabel = 0;
  for (let start = 0; start < sw * sh; start++) {
    if (data[start * 4 + 3] === 0 || label[start] !== -1) continue;
    let size = 0;
    const q: number[] = [start];
    label[start] = curLabel;
    while (q.length > 0) {
      const pos = q.pop()!;
      size++;
      const x = pos % sw;
      const y = (pos - x) / sw;
      if (x > 0 && data[(pos - 1) * 4 + 3] > 0 && label[pos - 1] === -1) { label[pos - 1] = curLabel; q.push(pos - 1); }
      if (x < sw - 1 && data[(pos + 1) * 4 + 3] > 0 && label[pos + 1] === -1) { label[pos + 1] = curLabel; q.push(pos + 1); }
      if (y > 0 && data[(pos - sw) * 4 + 3] > 0 && label[pos - sw] === -1) { label[pos - sw] = curLabel; q.push(pos - sw); }
      if (y < sh - 1 && data[(pos + sw) * 4 + 3] > 0 && label[pos + sw] === -1) { label[pos + sw] = curLabel; q.push(pos + sw); }
    }
    if (size > bestSize) { bestSize = size; bestLabel = curLabel; }
    curLabel++;
  }
  if (bestLabel >= 0 && curLabel > 1) {
    for (let pos = 0; pos < sw * sh; pos++) {
      if (data[pos * 4 + 3] > 0 && label[pos] !== bestLabel) data[pos * 4 + 3] = 0;
    }
  }

  // Phủ vùng chữ cháy OK / CANCEL bằng gradient mặt nút
  coverBurnedText(data, sw, coverRect);

  ctx.putImageData(imgData, 0, 0);

  // Tìm khung bao thật của nút sau khi xóa nền để crop sát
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

  if (maxX <= minX || maxY <= minY) {
    const full = canvas.toDataURL();
    return { left: full, mid: full, right: full };
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = cropW;
  outCanvas.height = cropH;
  const outCtx = outCanvas.getContext('2d')!;
  outCtx.imageSmoothingEnabled = false;
  outCtx.drawImage(canvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);

  // Cắt 3 khúc ngang theo mốc đo thật (xem FACE_CUTS): hai đầu giữ
  // nguyên tỉ lệ, khúc giữa kéo ngang tự do khi render.
  const slice = (x0: number, x1: number): string => {
    const w = Math.max(1, x1 - x0);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = cropH;
    const cx = c.getContext('2d')!;
    cx.imageSmoothingEnabled = false;
    cx.drawImage(outCanvas, x0, 0, w, cropH, 0, 0, w, cropH);
    return c.toDataURL();
  };
  const leftCut = Math.max(1, Math.min(cuts.left, cropW - 2));
  const rightCut = Math.max(leftCut + 1, Math.min(cuts.right, cropW - 1));
  return {
    left: slice(0, leftCut),
    mid: slice(leftCut, rightCut),
    right: slice(rightCut, cropW),
  };
}

async function prepareSheetButtons(): Promise<SheetButtonFaces> {
  if (cachedFaces) return cachedFaces;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const img = await loadImage('/assets/ui/ui-buttons-strip.webp');
    const w = img.width;

    // Mốc cắt đo thật: giữa khoảng trống sạch x 340-353 trên sheet gốc
    // -> trong dải nguồn (bắt đầu ở x=262) là điểm 84 trên tổng 190.
    const splitX = Math.floor(w * (84 / 190));

    const green = extractButtonWithFloodFill(img, 0, splitX, { x0: 28, y0: 19, x1: 56, y1: 38 }, FACE_CUTS.green);
    const red = extractButtonWithFloodFill(img, splitX, w - splitX, { x0: 19, y0: 19, x1: 88, y1: 38 }, FACE_CUTS.red);

    cachedFaces = { green, red };
    return cachedFaces;
  })();

  return loadingPromise;
}

/* ============================================================================
   HOOK + COMPONENT MẶT NÚT
   ============================================================================ */
export function useSheetButtonFaces(): SheetButtonFaces | null {
  const [faces, setFaces] = useState<SheetButtonFaces | null>(cachedFaces);

  useEffect(() => {
    if (!faces) {
      prepareSheetButtons().then(setFaces).catch(console.error);
    }
  }, [faces]);

  return faces;
}

/**
 * Lớp ảnh mặt nút phủ trọn khung nút (đặt absolute inset-0 trong nút),
 * ghép 3 khúc ngang kiểu 9-slice: hai đầu giữ nguyên tỉ lệ gốc (chiều
 * cao = chiều cao nút, chiều rộng tự suy theo tỉ lệ ảnh từng đầu),
 * khúc giữa mặt phẳng kéo ngang tự do — nút dài tới đâu vành bạc hai
 * đầu cũng không phình.
 */
export const SheetButtonFace: React.FC<{ variant: 'green' | 'red' }> = ({ variant }) => {
  const faces = useSheetButtonFaces();
  if (!faces) return null;
  const slices = faces[variant];
  const capCls = 'h-full w-auto shrink-0 pointer-events-none select-none';
  const imgStyle = { imageRendering: 'pixelated' as const };
  return (
    <span className="absolute inset-0 flex pointer-events-none select-none" aria-hidden>
      <img src={slices.left} alt="" draggable={false} className={capCls} style={imgStyle} />
      <img
        src={slices.mid}
        alt=""
        draggable={false}
        className="h-full flex-1 min-w-0 pointer-events-none select-none"
        style={imgStyle}
      />
      <img src={slices.right} alt="" draggable={false} className={capCls} style={imgStyle} />
    </span>
  );
};
