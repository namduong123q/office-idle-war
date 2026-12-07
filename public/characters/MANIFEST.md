# MANIFEST — 15 nhân vật animation v3 (Office Idle War)

Nguồn: Drive folder game `1EzmbE1FR9d0_n2tzM4Qwok8c9rQolBKi` — zip `office-idle-war-15-characters-animations-v3.zip` (102.691.409 byte, 05:38 07/12/2026) + `preview-15-nhan-vat-animation-v3.png` + `THIET-KE-ANIMATION-15-NHAN-VAT.md`.
Xử lý xong lượt canh 05:41 (bị ngắt) → hoàn tất 06:12 07/12/2026 trên máy local. KHÔNG đẩy GitHub.
Mỗi nhân vật: 5 sheet 3072×512 (6 frame 512×512: attack/hurt/stun/celebrate/intro) + avatar.png 256×256 (intro f5) + anchor.json (cell 512, cx 256, baseY 452, displayH 150) + sprite.png. Tốc độ: attack 90ms, hurt 80ms, stun 140ms, celebrate 120ms, intro 130ms.

## Sẵn sàng gắn: 13/15

| # | Nhân vật | Động tác | Ghi chú |
|---|---|---|---|
| 01 | Kế Toán Mắt Thâm | 5/5 đạt | |
| 02 | IT Hoodie Ma | 5/5 đạt | |
| 03 | Trưởng Phòng Sừng Nhỏ | 5/5 đạt | |
| 04 | Lễ Tân Cười Cố Định | 5/5 đạt | |
| 05 | Sales Điện Thoại Lửa | 5/5 đạt | Đã xóa nhãn chữ ở f0 cả 5 động tác (xem dưới) |
| 07 | Giám Đốc Pháp Sư | 5/5 đạt | |
| 08 | Ma Máy In | 5/5 đạt | |
| 10 | Cà Phê Necromancer | 5/5 đạt | Đã xóa bóng nhãn xanh ở stun f3, intro f5 |
| 11 | Hồ Sơ Tử Thần | 5/5 đạt | Avatar đã cắt lại (bản cũ: avatar_v1.png) |
| 12 | Drone Kiểm Toán | 5/5 đạt | |
| 13 | Mèo Chủ Tịch | 5/5 đạt | Còn 1 chấm xanh li ti ở ngực (không đáng kể) |
| 14 | Slime Mực | 5/5 đạt | |
| 15 | Đồng Hồ Giờ Tử | 5/5 đạt | |

## Cần bên đồ họa gửi lại: 2 nhân vật

| # | Nhân vật | Cần gửi lại | Lý do (đã xác nhận bằng mắt + đo số) |
|---|---|---|---|
| 06 | Bảo Vệ Đèn Pin | attack f2 (1 frame) | 2 hình bảo vệ đặc trong 1 frame, hình trái bị cắt ở mép trái ô — lỗi ảnh gốc, không tự sửa được |
| 09 | Ghế Xoay Quỷ | stun f1–f4, celebrate f1–f3, intro f1–f3 | Nhân vật lệch hẳn sang phải, chỉ còn lát mỏng/nửa người trong ô — lỗi ảnh gốc, KHÔNG tự vẽ lại. attack + hurt của #09 vẫn đạt |

## Đã sửa local ở lượt này (không cần gửi lại)
- **#05** — xóa nhãn chữ tiếng Việt ở frame f0 cả 5 động tác: "ĐÁNH" (hurt), "THƯƠNG" (stun), "CHOÁNG" (celebrate) ở góc trên-trái + bóng chữ ở dải dưới (attack, hurt, celebrate, intro). Đã kiểm lại bằng mắt (composite đúng alpha) — sạch.
- **#10** — xóa bóng nhãn xanh lá ở stun f3 + intro f5. Đã kiểm lại — sạch (chỉ còn 1 vệt mờ rất nhỏ ở stun f3).
- **#11** — avatar cắt lại từ intro f5, cửa sổ (37,80,293,336), hai mắt nguyên vẹn (bản cũ cắt nửa mắt trái).

## Đính chính so với process-report-v3.json
Báo cáo v3 ghi #05, #06, #10 đều "đạt" — SAI ở 3 điểm trên (nhãn #05/#10, nhân đôi hình #06 attack f2). File này (MANIFEST.md) + INVENTORY.md là căn cứ mới nhất. process-report-v3.json giữ nguyên làm tài liệu gốc của lượt trước, không sửa.

## Đường dẫn
- Nhân vật: `~/workspace/game-assets/characters/char-01/` … `char-15/` (mỗi thư mục: attack.png, hurt.png, stun.png, celebrate.png, intro.png, avatar.png, anchor.json, sprite.png)
- Nguồn Drive đã tải: `~/workspace/game-assets/drive-input/office-idle-war-15-characters-animations-v3.zip`, `preview-15-nhan-vat-animation-v3.png`, `THIET-KE-ANIMATION-15-NHAN-VAT.md`
- Sổ Drive: `~/workspace/game-assets/drive-input/INVENTORY.md` (mục cập nhật 05:38–06:12 07/12)
