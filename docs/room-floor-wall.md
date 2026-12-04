# Sàn / Tường — chuẩn đặt vật thể (Chu chốt 4/12/2026)

"Xem lại chỗ nào là SÀN, chỗ nào là TƯỜNG mà đặt vật thể cho chuẩn."
Tài liệu này là nguồn sự thật cho mọi vật thể trong 8 phòng + cổng +
cảnh trận Chiến Dịch. Chuẩn nét giữ nguyên: viền đen đậm, sạch, mượt.

## Hai hệ tọa độ sân khấu

### A. Màn phòng (PixiRooms + roomArt, Canvas2D roomsRenderer dự phòng)

Phòng 460×310 (`ROOM_W`×`ROOM_H` trong `src/canvas/roomsRenderer.ts`).

| Vùng | y | Ghi chú |
|---|---|---|
| TƯỜNG | 0 – 166 | `WALL_H = 166` (roomArt). Biển hiệu, bảng, màn hình treo, đèn treo, cửa sổ nằm trọn trong vùng này |
| Đường chân tường | 166 | Mép trên của sàn; ngưỡng cửa/thân nhà chạm tại đây |
| SÀN | 166 – 310 | Mặt phẳng đứng. Đế vật thể sàn phải nằm trong vùng này |
| Làn chân sau nhất | 201.5 | `roomFloorY(0.06)` = 196 + 0.06×92 |
| Làn chân trước nhất | 282.5 | `roomFloorY(0.94)` = 196 + 0.94×92 |
| Đường chuẩn cũ | 268 | `STAGE_BASELINE_Y` (làn sâu 0.78) — chỉ còn dùng cho bẫy |

Chân nhân vật: `roomFloorY(depth) = 196 + clamp(depth, .06, .94) × 92`
(`ROOM_FLOOR_BACK_Y=196`, `ROOM_FLOOR_SPAN=92`). Làn vẽ dẫn:
0.16→210.7, 0.36→229.1, 0.56→247.5, 0.76→265.9.

**Luật lớp vẽ quan trọng:** đồ nội thất tĩnh vẽ SAU lưng nhân vật
(actor layer nằm trên room art). Vì vậy nội thất sàn phải có đế ở
**làn sau** (y đế ≈ 206, sâu ≈ 0.11) — nhân vật ở mọi làn (chân ≥
201.5) đều đứng TRƯỚC nội thất, không bao giờ bị "đứng trên bàn".
Ngoại lệ: bẫy là thiết bị sàn ở làn trước (đế 268) nhưng thấp
(36px, đỉnh 232) để nhân vật làn sau (chân ≤ 210) không chồng lên.

### B. Màn trận Chiến Dịch (PixiBattle + roomBackdrop)

Sân 960×440 (`STAGE_W`×`STAGE_H` trong `src/canvas/pixi/roomBackdrop.ts`).

| Vùng | y | Ghi chú |
|---|---|---|
| TƯỜNG | 0 – 228 | `FLOOR_TOP = 228`. Biển phòng, cửa IN/OUT, đèn tường, bảng/poster/màn hình treo |
| SÀN | 228 – 440 | Mặt phẳng đứng |
| Làn chân sau nhất | 260.9 | `floorY(0.06)` = 250 + 0.06×182 |
| Làn chân trước nhất | 421.1 | `floorY(0.94)` |
| Đường chuẩn | 350 | `BASELINE_Y` (sâu ≈ 0.55) — đế bàn Sếp |

Chân nhân vật: `floorY(depth, 250, 182)` (`FLOOR_BACK_Y=250`,
`FLOOR_SPAN=182`, `src/canvas/staging.ts`). Làn địch
`ENEMY_LANES = [0.12, 0.38, 0.62, 0.86]` → chân y =
271.8 / 319.2 / 362.8 / 406.5.

Nội thất phông trận vẽ sau lưng đơn vị → đế nội thất đặt tại
**làn sau y = 261** (trừ bàn Sếp ở làn giữa 350, là mục tiêu bị
đánh nên đơn vị đứng quanh nó). Đồ tường vẽ ở lớp `wallLayer`
(parallax trễ), đồ sàn ở lớp `floorLayer`.

## Luật đặt vật thể

1. **Vật thể SÀN** (bàn, ghế, tủ, cây, két, máy hủy giấy, bẫy,
   thùng, máy nước, giá sách, rack máy chủ, quầy): đế chạm đúng
   mặt sàn tại làn của nó + **bóng tiếp xúc elip** dưới đế
   (elip đôi: lớp mờ rộng + lớp đậm hẹp, tâm tại đế +2..3px).
   Không lơ lửng, không treo lên tường, không chìm dưới sàn.
2. **Vật thể TƯỜNG** (biển hiệu, bảng thông báo, camera, đồng hồ,
   poster, cửa sổ, đèn treo, màn hình treo): nằm trọn trong vùng
   tường, có điểm treo/gắn đọc được (giá đỡ, tay treo, khung sát
   tường). Không rơi xuống sàn, không lơ lửng ngoài tường.
3. **Chân nhân vật** chạm sàn ở mọi làn: điểm neo chân =
   `floorY(depth)` của sân tương ứng, bóng elip tại điểm chân.
   Nhân vật làn sau đứng cao hơn trên màn hình nhưng chân vẫn trên
   mặt sàn của làn đó. Nhịp thở khi đứng yên không được nhấc chân
   (thở bằng giãn thân từ điểm chân); chỉ bước đi mới nhấc nhẹ.
   Vật bay (drone) là ngoại lệ có chủ đích: thân cao hơn mặt sàn,
   bóng nhỏ/mờ tại điểm chân của làn.
4. Vật đặt trên vật khác (máy tính trên bàn, xu trên bàn Sếp,
   vương miện trên kệ) phải chạm mặt đỡ, không hở khe.

## Kiểm kê từng phòng

### Màn phòng (roomArt.ts) — dùng chung mọi phòng trong nhà

| Vật thể | Loại | Đế / điểm treo (y) |
|---|---|---|
| Bảng tên phòng | Tường | 2 – 22 |
| Biển hài hước | Tường | tâm 56 (cổng: 140, dưới hàng cửa sổ) |
| Màn hình dữ liệu teal (Global) | Tường | 32 – 87, x 330 – 440 (tránh biển) |
| Đèn treo (Global) | Trần/tường | dây 0 – 24, bóng tâm 24 |
| Tủ locker | Sàn | đế 206 |
| Máy nước | Sàn | đế 206 |
| Bàn + màn hình để bàn | Sàn | đế bàn 206; màn hình chạm mặt bàn 172 |
| Bẫy phòng | Sàn | đế 268, đỉnh 232, x 68 – 122 |
| Đèn lồng đá (Nhật) | Sàn | đế 206 |

Signature theo phòng: Bảo Vệ — màn hình giám sát treo tường
86 – 128 (có giá đỡ); Kỹ Thuật/Marketing — màn hình biểu đồ treo
78 – 126 (có giá đỡ); Phó Giám Đốc — ghế Sếp 92 – 158, bàn lớn
146 – 206 (đế sàn làn sau), xu chạm mặt bàn 146.

Cổng (ngoài trời): trời 0 – 166, mặt tiền nhà 34 – 166 (chân nhà
chạm đường chân tường), cửa chính đáy 166, vỉa hè 166 – 292, mặt
đường 292 – 310. Cột camera đế 202, cột chắn đế 202 (làn sau vỉa
hè), tay chắn gắn trên cột. Bẫy camera cổng dùng chung hộp bẫy
(đế 268 trên vỉa hè). Không nhân vật ở cổng.

### Màn trận (roomBackdrop.ts)

Chung: biển phòng 34 – 96 (tường); cửa IN/OUT 110 – 228 (ngưỡng
chạm chân tường 228); đèn tường: giá 100 – 126, bóng tâm 92;
bàn Sếp phòng cuối đế 350 (làn giữa), vương miện chạm mặt bàn
256, xu chạm 256; máy hủy giấy đế 260 tại x 792; thảm đỏ là decal
sàn 268 – 294 (phẳng trên sàn).

| Phòng | Tường | Sàn (đế 261 trừ ghi chú) |
|---|---|---|
| Bảo Vệ | 3 màn hình 108 – 164 + giá đỡ | bàn điều khiển đế 261 |
| Lễ Tân | — | quầy đế 261, 2 chậu cây đế 261 |
| Kế Toán | khung bàn tính 116 – 176 | 2 giá sách đế 261 |
| Nhân Sự | bảng thông báo 104 – 208 | máy nước đế 261 |
| Kinh Doanh | bảng trắng 100 – 196 | 3 bàn + máy tính đế 261 |
| Kỹ Thuật | — | 2 rack máy chủ đế 261 |
| Marketing | 3 poster 102 – 206 | — |
| Phó Giám Đốc | cửa sổ 56 – 196, kệ cúp 150/196 + giá đỡ, vương miện chạm kệ | thảm decal |

## Lỗi đã sửa trong đợt rà soát 4/12/2026

Xem CHANGELOG/commit liên quan. Tóm tắt: bàn Sếp màn phòng treo
trên tường (đáy 174 < làn chân sau 196) → đế 206; nội thất màn
phòng đế 268 (làn trước) gây "đứng trên bàn" → đế 206 + bóng;
hộp bẫy đè tủ locker + đáy 274 lệch làn → x 68, đế 268, cao 36 +
bóng; biển tường đè màn hình dữ liệu → dời màn hình sang x 330;
cột camera/cột chắn cổng thiếu bóng, đế lệch làn → 202 + bóng;
phòng khóa lệch đường sàn 262 → 166; trận: giá sách/rack lơ lửng
6px trên chân tường → đế 261; quầy/cây/máy nước/bàn đế dính chân
tường 228 → 261 + bóng; vương miện kệ cúp hở 6.5px, vương miện
bàn Sếp hở 14px → chạm mặt đỡ; máy hủy giấy lơ lửng trên đường
sàn → đế 260 + bóng; bóng thú cưng nhấc theo nhịp nhảy → bóng cố
định mặt sàn; nhịp thở nhấc chân → thở từ điểm chân; rig Canvas2D
dự phòng vẽ chân tại đường chuẩn bất kể làn → theo `feetY` + bóng.
