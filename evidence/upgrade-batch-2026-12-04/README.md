# Bằng chứng sửa nút nâng cấp ×1/×10/MAX (4/12/2026)

Lỗi: `roomBatchUpgradePlan` chỉ kiểm tra tiền khi batch = MAX — ×1/×10 luôn mua đủ
số cấp bất kể tiền (hoặc khóa cứng cả nút khi không đủ tiền cho cả 10 cấp), và phòng
ở cấp 50 vẫn mua thêm 1 cấp lên 51.

Đã sửa đúng nghĩa Chu chốt:
- ×1 nâng đúng 1 cấp; ×10 nâng tối đa 10 cấp, đủ tiền bao nhiêu nâng bấy nhiêu;
  MAX nâng hết số cấp tiền cho phép, dừng ở trần cấp phòng 50.
- Giá hiển thị = tổng cộng dồn giá từng cấp (`roomUpgradeCost` từng cấp, gồm
  discount + hệ số nước). Nút hiện cấp đích trước khi bấm (vd "Cấp 8 → 12 (+4)").
- Không đủ tiền cho cấp kế: nút mờ + lý do "Thiếu $X" đúng số tiền thiếu.
- Nâng cấp nhân vật là từng cấp một (không có batch): giữ nguyên, bổ sung cấp đích
  "Cấp 8 → 9" + lý do khi bị khóa (thiếu mảnh/thiếu tiền/cấp tối đa) ở Roster +
  khung chi tiết nhân vật; bẫy phòng cũng hiện cấp đích + số tiền thiếu.

## Kiểm chứng

- `scripts/test-room-upgrade.ts` (chạy trong `npm test` / `npm run check`): 9 ca số,
  gồm đủ 5 ca bắt buộc — xem `test-log.txt`.
- `scripts/shot-room-upgrade.mjs`: chụp 915×412 + khẳng định DOM từng trạng thái,
  gồm bấm thật ×10 (phòng 8→12, tiền 232→60, trừ đúng $172).
- `npm run check` xanh (tsc + smoke + tuning + room-upgrade + audit + build).

## Ảnh (915×412, phòng Bảo Vệ cấp 8)

| File | Trạng thái |
|---|---|
| `01-x1.png` / `01-x1-bar.png` | ×1, tiền $5.000: nút $34, Cấp 8 → 9 (+1) |
| `02-x10-partial.png` / `-bar` | ×10, tiền $232 (đủ 4 cấp): nút $172, Cấp 8 → 12 (+4) |
| `03-x10-after-buy.png` / `-bar` | Sau khi bấm ×10: phòng cấp 12, còn $60, nút mờ "Thiếu $1" |
| `04-max.png` / `-bar` | MAX, tiền $500: nút $483, Cấp 8 → 16 (+8) |
| `05-insufficient.png` / `-bar` | Tiền $20: nút mờ $34, Cấp 8 → 9, lý do "Thiếu $14" |
| `06-hero-levelup.png` | Nhân vật Cổng Thép cấp 8: Cấp 8 → 9, 8 mảnh, $466, "Thiếu $366" |
