# CHANGELOG

Mỗi đợt sửa ghi một mục: ngày, gồm gì, mốc khôi phục (tag) nếu có.
Mốc ổn định được gắn thẻ `stable-YYYY-MM-DD` trên GitHub — xem [docs/RECOVERY.md](docs/RECOVERY.md).

## 2026-12-04 — Kéo sàn sát khung dưới

- Sàn mọi phòng + cổng + cảnh trận kéo xuống sát cạnh dưới khung hình, bỏ hẳn dải trống dưới mép sàn: màn phòng một mặt sàn liên tục 166–310 (ván giãn dần tới đáy khung, phào chân tường 166), làn độ sâu giãn 92→106 (chân trước 282.5→295.6), bẫy đế 279; cổng vỉa hè sâu tới 298, mặt đường mỏng sát đáy 298–310.
- Trận Chiến Dịch: làn giãn 182→196 (chân trước 421.1→434.2), đế nội thất làn sau 262, bàn Sếp làn giữa 358 (vương miện/xu chạm mặt bàn 264), máy hủy giấy đế 262.
- Sân neo đáy canvas (bottom-anchored) ở PixiRooms/PixiBattle + Canvas2D dự phòng — sàn chạm đáy khung ở mọi tỉ lệ màn hình, không còn dải letterbox tối dưới sàn. Canvas2D đồng bộ toàn bộ số đo + bóng tiếp xúc (kèm sửa nội thất trận Canvas2D đế dính chân tường 228 → 262).
- Chuẩn số đo mới ghi tại `docs/room-floor-wall.md`.

## 2026-12-04 — Hệ thống hóa code

- Thêm `ARCHITECTURE.md` (bản đồ lớp, quy ước, cách thêm nhân vật/phòng/chiêu) và `docs/CODE-MAP.md` tự sinh bằng `npm run audit`.
- Một lệnh kiểm chứng toàn diện: `npm run check` (kiểu + test logic/lưu trữ/cân bằng + audit kiến trúc + build). Thêm `scripts/test-tuning.ts` khóa các bất biến cân bằng (bảo hiểm bóc thẻ đúng thẻ đã công bố, đường XP tăng dần, hệ số nước ×1.5^n một nguồn, mana riêng từng nhân vật).
- Chuẩn hóa ảnh kiểm chứng 915×412: `npm run verify:screens`.
- Hằng số bảo hiểm bóc thẻ gom một nguồn (`PITY_*` trong `balance.ts`); giao diện Shop đọc từ đó thay vì gõ lại 50/80. Hệ số nước `countryFactor` một nguồn trong `countries.ts`.
- Phá vòng lặp import rig (`CLIP_HIT_FRAME` chuyển sang `rig/types.ts`).
- Sửa `package-lock` không cài được sạch (`npm ci` lỗi xung đột esbuild/vite): nâng esbuild lên ^0.28.2, khóa lại.
- Xóa hẳn dữ liệu đã bị thay thế: `src/canvas/facing.ts`, `src/canvas/pixelVfx.ts`, `src/components/AdventureModal.tsx` (không còn nơi nào dùng), `sim-balance.mjs` + `test-logic.mjs` (đường esbuild dist-test cũ, thay bằng `scripts/*.ts` chạy tsx), `PIXEL_STYLE_GUIDE.md` (kỷ nguyên pixel, thay bằng chuẩn tranh Dungeon trong ARCHITECTURE.md).
- Gắn thẻ mốc ổn định `stable-2026-12-04`.

## Trước 2026-12-04

Lịch sử chi tiết nằm trong các commit GitHub (repo `namduong123q/office-idle-war`). Các mốc lớn: Chiến Dịch theo phòng, Arena TFT, đồ họa PixiJS, rig ma nơ canh + biểu cảm, âm thanh, biểu tượng hóa giao diện, phông chữ SVN-Retron cho chữ phụ.
