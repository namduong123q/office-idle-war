# SPEC NHÂN VẬT — Văn Phòng Idle (Office Idle War)

> Đội 1 (thiết kế nhân vật) — bản spec để đội lập trình áp dụng trực tiếp.
> Bối cảnh đã chốt: idle văn phòng isometric pixel art; sếp ngồi bàn trung tâm ra $1/s; người chơi mua bàn trống rồi tuyển nhân vật gán vào bàn; nhân vật ngồi bàn ra tiền $/s, khi có đợt thuế xâm nhập thì đứng dậy đánh theo vai trò; địch phá từng bàn rồi mới tới sếp. Nhân vật là nhân vật riêng biệt (tham khảo triết lý thiết kế của Dungeon Inc, KHÔNG copy tên/hình của họ). Chức vụ văn phòng chỉ là dòng phụ trong hồ sơ. Bấm vào nhân vật trên map mở khung thuộc tính và nâng cấp tại đó; Tuyển Dụng là thêm nhân vật mới, không phải lên cấp.

---

## 1. QUY ƯỚC CHUNG

### 1.1. Chỉ số
- **Máu (HP)**: máu của nhân vật khi đánh nhau. Nhân vật hết máu thì gục tại bàn (ngừng đánh + ngừng ra tiền) đến hết đợt; hết đợt hồi đầy máu.
- **Sát thương (ATK)**: sát thương mỗi đòn đánh thường.
- **Tầm đánh**: tính bằng ô (tile) trên lãnh địa. Cận chiến = 1 ô.
- **Tốc độ đánh**: số đòn/giây.
- **Chí mạng**: % cơ hội đòn thường gây ×1.8 sát thương.
- **$/s**: tiền ra mỗi giây khi nhân vật ngồi bàn làm việc (chưa tính nội tại/cộng hưởng).
- **Giá mua**: tiền thuê nhân vật trong Tuyển Dụng (mỗi lần thuê là 1 nhân vật mới, cấp 1).
- **Level mở khóa**: cấp người chơi tối thiểu để nhân vật xuất hiện trong Tuyển Dụng.

### 1.2. Tăng trưởng theo cấp nhân vật (áp dụng mọi nhân vật)
Mỗi lần lên cấp nhân vật (nâng cấp bằng cách bấm vào nhân vật trên map):

| Chỉ số | Tăng mỗi cấp |
|---|---|
| Máu | +12% máu gốc (cộng dồn tuyến tính theo gốc) |
| Sát thương | +10% sát thương gốc |
| $/s | +8% $/s gốc |
| Chí mạng | +0,3% (trần 60%) |
| Tốc độ đánh | +1% (trần +25% ở cấp 25) |
| Chiêu | sát thương/hồi máu của chiêu +15% mỗi cấp chiêu (chiêu lên cấp cùng nhân vật) |

Công thức: `chỉ_số(cấp) = gốc × (1 + tỉ_lệ × (cấp − 1))` cho máu/sát thương/$/s.
Giá nâng cấp nhân vật: `giá_gốc × 0,6 × cấp_hiện_tại` (làm tròn lên bội số 5). Nâng cấp bàn tách riêng (spec bàn, không thuộc file này).

### 1.3. Mana và chiêu
- Thanh mana 0–100. Mana tích từ: đòn thường trúng địch (+8 mana/đòn), bị đánh trúng (+5 mana/đòn nhận), hồi chậm khi đang đánh (+2 mana/giây).
- Đủ 100 mana → tự động dùng chiêu, tiêu hết mana, hiện tên chiêu + hiệu ứng. Hết đợt mana về 0.
- Sát thương chiêu ghi theo cấp chiêu 1; mỗi cấp nhân vật tăng thêm +15% (tuyến tính theo gốc).

### 1.4. Stack đánh thường (khung chung, chi tiết từng vai trò ở mục 3)
- Đòn thường trúng địch: +1 stack, tối đa 5 stack. Mỗi stack: +6% sát thương đòn thường và +10% tốc độ tích mana.
- Đủ 5 stack: đòn thường tiếp theo là **ĐÒN CƯỜNG HÓA** (sát thương ×2, hiệu ứng riêng), tiêu hết stack.
- Stack hết hạn: mỗi stack mất sau 4 giây không đánh trúng địch (hết hạn lần lượt). Hết đợt: xóa hết stack.
- Trợ Thủ: stack theo lần hồi máu/buff trúng đồng đội. Đỡ Đòn: cộng thêm stack khi chặn đòn.

### 1.5. Nội tại
- Mỗi nhân vật có 1–2 nội tại, luôn hoạt động, áp dụng cả kinh tế lẫn đánh nhau (ưu tiên nội tại kép).
- Nội tại lên bậc ở **cấp 5** (bậc 2) và **cấp 10** (bậc 3). Số liệu trong spec ghi dạng `bậc1 → bậc2 → bậc3`.
- Trần an toàn: tổng bonus $/s từ nội tại + cộng hưởng tối đa +120% mỗi nhân vật; tổng giảm giá nâng cấp tối đa −30%.

### 1.6. Mở khóa đầu game
- Nhân vật đầu tiên: **Văn Đức (Đỡ Đòn)** — giá **$50**, mở khóa cấp 1 (sếp ra $1/s, đủ tiền ở giây 50, đợt thuế đầu ở giây 60).
- Thắng đợt thuế đầu: tặng miễn phí **Tuấn Kiệt (Đấu Sĩ)** cấp 1.

---

## 2. SÁU VAI TRÒ — CHỈ SỐ GỐC THEO VAI TRÒ

| Vai trò | Vai trò trong trận | Máu gốc | ATK gốc | Tầm | Tốc độ đánh | Chí mạng gốc | $/s gốc |
|---|---|---|---|---|---|---|---|
| Đấu Sĩ | Cận chiến cân bằng, lao đánh | 120 | 14 | 1 | 1,0/s | 10% | 2,2 |
| Xạ Thủ | Tầm xa, đứng tại bàn ném | 70 | 11 | 4 | 0,9/s | 15% | 2,6 |
| Pháp Sư | Sát thương diện rộng, làm chậm | 65 | 18 | 3 | 0,6/s | 10% | 3,0 |
| Trợ Thủ | Hồi máu, buff, làm chậm địch | 85 | 6 | 3 | 0,8/s | 5% | 2,8 |
| Đỡ Đòn | Máu cao, hút đòn, đi tuần | 260 | 9 | 1 | 0,7/s | 5% | 1,8 |
| Sát Thủ | Nhanh, chí mạng cao, kết liễu | 80 | 16 | 1 (lướt) | 1,4/s | 30% | 2,4 |

Mỗi nhân vật trong vai trò lệch nhẹ quanh chỉ số gốc (ghi cụ thể ở mục 4).

---

## 3. CƠ CHẾ STACK RIÊNG TỪNG VAI TRÒ

| Vai trò | Cách cộng stack | Đòn cường hóa khi đủ 5 stack |
|---|---|---|
| Đấu Sĩ | +1 mỗi đòn thường trúng địch | "Chém Xoay": chém vòng tròn gây ×2 sát thương lên mọi địch trong 1 ô quanh mình, đẩy lùi nhẹ |
| Xạ Thủ | +1 mỗi vật ném trúng địch | "Mũi Tên Giấy": 1 phát ném xuyên qua mọi địch trên đường bay, ×2 sát thương mỗi địch |
| Pháp Sư | +1 mỗi đòn thường trúng địch (đòn diện rộng trúng nhiều địch vẫn +1) | "Bùng Nổ Mực": vụ nổ bán kính 2 ô, ×2 sát thương + làm chậm địch 40% trong 3 giây |
| Trợ Thủ | +1 mỗi lần hồi máu/buff trúng đồng đội (đòn thường trúng địch +1 nhưng trần stack từ đánh thường là 2) | "Hồi Máu Diện Rộng": hồi máu cho mọi đồng đội + bàn trong bán kính 3 ô, gấp đôi lượng hồi thường |
| Đỡ Đòn | +1 mỗi đòn thường trúng địch, +1 mỗi lần chặn được đòn của địch | "Khiên Phản Đòn": gây ×2 sát thương lên địch đang đánh mình + tạo khiên bằng 20% máu tối đa trong 5 giây |
| Sát Thủ | +1 mỗi đòn thường trúng địch, đòn chí mạng cộng 2 stack | "Đòn Kết Liễu": lướt tới địch yếu máu nhất trong 4 ô, gây ×2,5 sát thương, chắc chắn chí mạng |

---

## 4. DANH SÁCH 18 NHÂN VẬT

### 4.1. ĐẤU SĨ

#### 4.1.1. Tuấn Kiệt — EN: Kevin
- **Vai trò:** Đấu Sĩ · **Chức vụ phụ:** Phòng Kinh Doanh
- **Hình dáng pixel:** thanh niên tóc đen dựng, áo sơ mi xanh dương xắn tay, cầm bàn phím như kiếm; điểm nhận diện: cà vạt đỏ bay khi lao đánh.
- **Tính cách:** máu lửa, việc gì cũng xông vào trước.
- **Chỉ số cấp 1:** Máu 120 · ATK 14 · Tầm 1 · Tốc độ đánh 1,0/s · Chí mạng 10% · $/s 2,2 · **Giá: tặng miễn phí khi thắng đợt đầu** · Mở khóa: cấp 1
- **Chiêu — "Lao Chém Bàn Phím":** lao tới địch gần nhất trong 3 ô, chém gây 180% ATK và đẩy lùi địch 1 ô. Sát thương chiêu cấp 1: 25.
- **Nội tại — "Cuồng Việc":** khi ngồi bàn +15% → 25% → 40% $/s; khi đánh nhau +10% → 15% → 25% tốc độ đánh.

#### 4.1.2. Minh Quân — EN: Marcus
- **Vai trò:** Đấu Sĩ · **Chức vụ phụ:** Phòng Kỹ Thuật
- **Hình dáng pixel:** người đậm, tóc húi cua, áo polo xám, cầm dập ghim cỡ lớn như búa; điểm nhận diện: kính bảo hộ trên trán.
- **Tính cách:** ít nói, sửa gì cũng nhanh, đánh cũng chắc tay.
- **Chỉ số cấp 1:** Máu 135 · ATK 13 · Tầm 1 · Tốc độ đánh 0,95/s · Chí mạng 8% · $/s 2,3 · Giá $450 · Mở khóa: cấp 4
- **Chiêu — "Đập Gập Hồ Sơ":** đập mạnh xuống đất gây 160% ATK diện rộng 1 ô quanh mình, địch bị choáng 1 giây. Sát thương chiêu cấp 1: 21.
- **Nội tại — "Tay Nghề Cứng":** bàn của mình +20% → 35% → 55% máu bàn; đòn thường có 10% → 15% → 22% cơ hội làm địch choáng 0,5 giây.

#### 4.1.3. Đức Huy — EN: Dylan
- **Vai trò:** Đấu Sĩ · **Chức vụ phụ:** Phòng Dự Án
- **Hình dáng pixel:** cao gầy, tóc nâu dài buộc sau, áo vest đen, cầm thước kẻ kim loại như kiếm dài; điểm nhận diện: khăn quàng cam.
- **Tính cách:** lạnh lùng, tính toán từng nước đi.
- **Chỉ số cấp 1:** Máu 110 · ATK 17 · Tầm 1 · Tốc độ đánh 1,05/s · Chí mạng 14% · $/s 2,5 · Giá $6.500 · Mở khóa: cấp 9
- **Chiêu — "Tam Kiếm Thước":** chém 3 nhát liên tiếp vào địch mạnh nhất trong 2 ô, mỗi nhát 90% ATK. Sát thương chiêu cấp 1: 15/nhát (tổng 46).
- **Nội tại — "Đầu Lạnh":** chí mạng +8% → 12% → 18%; hạ địch được +10% → 18% → 28% vàng.

### 4.2. XẠ THỦ

#### 4.2.1. Minh Anh — EN: Mia
- **Vai trò:** Xạ Thủ · **Chức vụ phụ:** Phòng Sales
- **Hình dáng pixel:** tóc đen dài buộc đuôi ngựa, áo blouse trắng, ném tài liệu/máy bay giấy; điểm nhận diện: nơ đỏ trên tóc.
- **Tính cách:** nhanh nhẹn, nói chuyện với khách là chốt đơn.
- **Chỉ số cấp 1:** Máu 70 · ATK 11 · Tầm 4 · Tốc độ đánh 0,9/s · Chí mạng 15% · $/s 2,6 · Giá $120 · Mở khóa: cấp 2
- **Chiêu — "Loạt Tài Liệu":** ném 5 tài liệu vào tối đa 5 địch trong tầm, mỗi phát 120% ATK. Sát thương chiêu cấp 1: 13/phát.
- **Nội tại — "Chốt Đơn Nhanh":** +12% → 20% → 32% $/s; đòn thường trúng địch có 15% → 22% → 30% cơ hội ném thêm 1 tài liệu phụ (50% ATK).

#### 4.2.2. Thảo Linh — EN: Lily
- **Vai trò:** Xạ Thủ · **Chức vụ phụ:** Phòng Marketing
- **Hình dáng pixel:** tóc vàng ngắn, áo hoodie hồng, ném bút chì màu như phi tiêu; điểm nhận diện: tai nghe hồng đeo cổ.
- **Tính cách:** sáng tạo, nghĩ chiêu trò quảng cáo nhanh hơn nghĩ deadline.
- **Chỉ số cấp 1:** Máu 68 · ATK 12 · Tầm 4 · Tốc độ đánh 0,85/s · Chí mạng 18% · $/s 2,8 · Giá $1.500 · Mở khóa: cấp 6
- **Chiêu — "Mưa Bút Màu":** mưa bút chì xuống vùng bán kính 2 ô quanh địch đông nhất, gây 200% ATK cho mọi địch trong vùng. Sát thương chiêu cấp 1: 24.
- **Nội tại — "Hào Quang Thương Hiệu":** bàn kề bên (1 ô) +8% → 13% → 20% $/s; đòn thường làm địch chậm 10% → 15% → 22% trong 2 giây.

#### 4.2.3. Khánh Vy — EN: Kylie
- **Vai trò:** Xạ Thủ · **Chức vụ phụ:** Phòng Truyền Thông
- **Hình dáng pixel:** tóc tím dài, áo khoác đen, cầm súng bắn ghim giấy; điểm nhận diện: kính râm trên đầu, khuyên tai bạc.
- **Tính cách:** ngầu, ít cười, bắn là trúng.
- **Chỉ số cấp 1:** Máu 75 · ATK 15 · Tầm 5 · Tốc độ đánh 0,8/s · Chí mạng 22% · $/s 3,1 · Giá $12.000 · Mở khóa: cấp 11
- **Chiêu — "Phát Bắn Xuyên Tường":** 1 phát bắn xuyên qua mọi địch trên đường thẳng trong tầm, gây 280% ATK, chắc chắn chí mạng. Sát thương chiêu cấp 1: 42.
- **Nội tại — "Săn Mục Tiêu":** sát thương lên địch còn trên 70% máu +20% → 30% → 45%; thắng đợt +8% → 14% → 22% vàng thưởng đợt.

### 4.3. PHÁP SƯ

#### 4.3.1. Thu Hằng — EN: Hannah
- **Vai trò:** Pháp Sư · **Chức vụ phụ:** Phòng Kế Toán
- **Hình dáng pixel:** tóc nâu búi cao, áo len tím, cầm máy tính bỏ túi phát sáng như quyền trượng; điểm nhận diện: vòng sáng số liệu bay quanh tay khi niệm phép.
- **Tính cách:** tỉ mỉ, sai một số là biết ngay.
- **Chỉ số cấp 1:** Máu 65 · ATK 18 (diện rộng bán kính 1 ô) · Tầm 3 · Tốc độ đánh 0,6/s · Chí mạng 10% · $/s 3,0 · Giá $700 · Mở khóa: cấp 5
- **Chiêu — "Nổ Sổ Sách":** nổ số liệu diện rộng bán kính 2 ô, gây 220% ATK + làm chậm địch 30% trong 3 giây. Sát thương chiêu cấp 1: 40.
- **Nội tại — "Kế Toán Trưởng":** giảm giá nâng cấp bàn/nhân vật của công ty 5% → 9% → 14% (trần −30% toàn công ty); chiêu gây thêm sát thương bằng 2% → 3% → 5% lượng vàng đang có, tối đa +60% sát thương chiêu.

#### 4.3.2. Phương Thảo — EN: Sophia
- **Vai trò:** Pháp Sư · **Chức vụ phụ:** Phòng Thiết Kế
- **Hình dáng pixel:** tóc xanh lá dài, áo thun trắng in hình, cầm bảng vẽ phát sáng; điểm nhận diện: vệt màu cầu vồng theo sau phép.
- **Tính cách:** mơ mộng, vẽ gì cũng thành phép.
- **Chỉ số cấp 1:** Máu 62 · ATK 20 (diện rộng bán kính 1 ô) · Tầm 3 · Tốc độ đánh 0,55/s · Chí mạng 12% · $/s 3,2 · Giá $3.200 · Mở khóa: cấp 8
- **Chiêu — "Vệt Màu Loang":** loang màu diện rộng bán kính 2,5 ô, gây 190% ATK + địch trúng phép bị giảm 25% sát thương phá bàn trong 4 giây. Sát thương chiêu cấp 1: 38.
- **Nội tại — "Cảm Hứng":** mỗi đòn thường trúng địch hồi 4 → 6 → 9 mana thêm cho đồng đội gần nhất; ngồi bàn +10% → 16% → 26% $/s.

#### 4.3.3. Ngọc Trâm — EN: Jasmine
- **Vai trò:** Pháp Sư · **Chức vụ phụ:** Phòng Nghiên Cứu
- **Hình dáng pixel:** tóc đen dài thẳng, áo dài cách tân xanh ngọc, cầm cốc cà phê bốc khói tím; điểm nhận diện: khói phép hình ngôi sao.
- **Tính cách:** trầm tĩnh, càng nguy cấp càng tỉnh.
- **Chỉ số cấp 1:** Máu 72 · ATK 24 (diện rộng bán kính 1,5 ô) · Tầm 3 · Tốc độ đánh 0,5/s · Chí mạng 14% · $/s 3,6 · Giá $22.000 · Mở khóa: cấp 13
- **Chiêu — "Bão Cà Phê":** bão cà phê diện rộng bán kính 3 ô, gây 260% ATK + địch bị hút về tâm bão 1 ô. Sát thương chiêu cấp 1: 62.
- **Nội tại — "Tĩnh Tâm":** hồi mana +25% → 40% → 60%; khi dùng chiêu, hồi máu cho bản thân bằng 15% → 22% → 32% sát thương chiêu gây ra.

### 4.4. TRỢ THỦ

#### 4.4.1. Thanh Tâm — EN: Tina
- **Vai trò:** Trợ Thủ · **Chức vụ phụ:** Phòng Nhân Sự
- **Hình dáng pixel:** tóc đen ngắn ngang vai, áo cardigan vàng, cầm hộp sơ cứu mini; điểm nhận diện: huy hiệu trái tim xanh trên ngực.
- **Tính cách:** ấm áp, ai ốm cũng biết trước.
- **Chỉ số cấp 1:** Máu 85 · ATK 6 · Hồi máu đòn thường: 10/lần · Tầm 3 · Tốc độ đánh 0,8/s · Chí mạng 5% · $/s 2,8 · Giá $250 · Mở khóa: cấp 3
- **Chiêu — "Phúc Lợi Toàn Diện":** hồi máu cho mọi đồng đội + bàn trong bán kính 3 ô: 60 máu cấp 1 (+15% mỗi cấp), kèm +20% tốc độ đánh trong 5 giây.
- **Nội tại — "Chăm Sóc Đội":** đồng đội trong 2 ô hồi 1,5 → 2,5 → 4 máu/giây khi đánh nhau; +8% → 13% → 20% $/s cho bàn kề bên.

#### 4.4.2. Mỹ Duyên — EN: Daisy
- **Vai trò:** Trợ Thủ · **Chức vụ phụ:** Phòng Hành Chính
- **Hình dáng pixel:** tóc nâu xoăn, váy hoa nhỏ, cầm bình trà thảo mộc; điểm nhận diện: hơi trà xanh bay khi hồi máu.
- **Tính cách:** dịu dàng, pha trà là cả phòng yên.
- **Chỉ số cấp 1:** Máu 90 · ATK 7 · Hồi máu đòn thường: 12/lần · Tầm 3 · Tốc độ đánh 0,75/s · Chí mạng 6% · $/s 3,0 · Giá $2.200 · Mở khóa: cấp 7
- **Chiêu — "Trà An Thần":** địch trong bán kính 3 ô bị chậm 50% trong 4 giây, đồng đội trong vùng hồi 45 máu cấp 1.
- **Nội tại — "Không Khí Dễ Chịu":** địch trong 3 ô quanh mình giảm 8% → 13% → 20% tốc độ phá bàn; thắng đợt hồi thêm 10% → 16% → 25% vàng thưởng đợt.

#### 4.4.3. Hoài An — EN: Anna
- **Vai trò:** Trợ Thủ · **Chức vụ phụ:** Phòng Đào Tạo
- **Hình dáng pixel:** tóc bạc trắng ngắn (nhuộm), áo blazer trắng, cầm sách hướng dẫn phát sáng; điểm nhận diện: vòng hào quang sách bay quanh người.
- **Tính cách:** kiên nhẫn, dạy ai cũng hiểu.
- **Chỉ số cấp 1:** Máu 95 · ATK 9 · Hồi máu đòn thường: 16/lần · Tầm 4 · Tốc độ đánh 0,8/s · Chí mạng 8% · $/s 3,4 · Giá $16.000 · Mở khóa: cấp 12
- **Chiêu — "Bài Giảng Truyền Cảm Hứng":** mọi đồng đội trong bán kính 4 ô: +30% sát thương và +20% tốc độ đánh trong 6 giây, hồi 80 máu cấp 1.
- **Nội tại — "Người Thầy":** đồng đội trong 2 ô nhận +10% → 16% → 25% kinh nghiệm stack (cộng stack nhanh hơn); nhân vật mới thuê giảm giá 5% → 8% → 12%.

### 4.5. ĐỠ ĐÒN (kiêm đi tuần)

> Nhân vật Đỡ Đòn không ngồi bàn cố định: đi tuần quanh công ty, có địch thì chạy tới chặn đánh, vẫn ra $/s như đang làm việc và nhận thưởng vàng khi hạ địch (thưởng hạ địch của Đỡ Đòn: +30% vàng so với nhân vật khác). Mỗi công ty tối đa 3 Đỡ Đòn đi tuần cùng lúc; Đỡ Đòn thứ 4 trở đi ngồi bàn như nhân vật thường nhưng vẫn giữ vai trò Đỡ Đòn khi đánh.

#### 4.5.1. Văn Đức — EN: Victor
- **Vai trò:** Đỡ Đòn · **Chức vụ phụ:** Phòng An Ninh
- **Hình dáng pixel:** to cao, tóc đen ngắn, đồng phục bảo vệ xanh navy, cầm khiên mica + dùi cui; điểm nhận diện: mũ bảo vệ có viền vàng.
- **Tính cách:** nghiêm túc, gác cổng là không ai qua mặt được.
- **Chỉ số cấp 1:** Máu 260 · ATK 9 · Tầm 1 · Tốc độ đánh 0,7/s · Chí mạng 5% · $/s 1,8 · **Giá $50** · Mở khóa: cấp 1
- **Chiêu — "Khiên Chắn Cửa":** dựng khiên hút mọi địch trong 3 ô đánh vào mình trong 4 giây, gây 120% ATK cho địch chạm khiên. Sát thương chiêu cấp 1: 11.
- **Nội tại — "Gác Cổng":** hạ địch +20% → 32% → 48% vàng thưởng; giảm 10% → 16% → 25% sát thương nhận từ địch.

#### 4.5.2. Quốc Bảo — EN: Brian
- **Vai trò:** Đỡ Đòn · **Chức vụ phụ:** Phòng Vận Hành
- **Hình dáng pixel:** cơ bắp, đầu trọc, áo ba lỗ đen khoác áo bảo hộ cam, cầm tấm ván gỗ như khiên; điểm nhận diện: hình xăm số "09" trên tay.
- **Tính cách:** hiền khô ngoài giờ, vào trận là tường thành.
- **Chỉ số cấp 1:** Máu 310 · ATK 10 · Tầm 1 · Tốc độ đánh 0,65/s · Chí mạng 6% · $/s 2,0 · Giá $1.000 · Mở khóa: cấp 6
- **Chiêu — "Đập Ván Chấn Động":** đập ván xuống đất gây 170% ATK diện rộng 1,5 ô + địch bị đẩy lùi 1 ô. Sát thương chiêu cấp 1: 17.
- **Nội tại — "Tường Thành":** bàn trong 2 ô quanh mình +25% → 40% → 60% máu bàn; mỗi lần chặn đòn hồi 3 → 5 → 8 máu.

#### 4.5.3. Thành Đạt — EN: Daniel
- **Vai trò:** Đỡ Đòn · **Chức vụ phụ:** Phòng Quản Lý Tòa Nhà
- **Hình dáng pixel:** người lớn tuổi tóc hoa râm, vest nâu, cầm ô lớn bọc thép như khiên; điểm nhận diện: gậy chống kiêm vũ khí.
- **Tính cách:** điềm đạm, tòa nhà này là nhà của ông.
- **Chỉ số cấp 1:** Máu 360 · ATK 12 · Tầm 1 · Tốc độ đánh 0,6/s · Chí mạng 7% · $/s 2,3 · Giá $9.000 · Mở khóa: cấp 10
- **Chiêu — "Ô Thép Che Trời":** che ô tạo vùng khiên bán kính 2 ô trong 5 giây: đồng đội + bàn trong vùng giảm 50% sát thương nhận, địch trong vùng nhận 100% ATK mỗi giây. Sát thương chiêu cấp 1: 12/giây.
- **Nội tại — "Chủ Nhà":** toàn công ty +5% → 8% → 13% $/s; khi máu dưới 30%, giáp tăng thêm 20% → 30% → 45% giảm sát thương.

### 4.6. SÁT THỦ

#### 4.6.1. Hoàng Nam — EN: Nathan
- **Vai trò:** Sát Thủ · **Chức vụ phụ:** Phòng Kiểm Toán Nội Bộ
- **Hình dáng pixel:** gầy nhanh, tóc đen vuốt ngược, áo sơ mi đen, cầm dao rọc giấy; điểm nhận diện: vệt mờ đen khi lướt.
- **Tính cách:** lặng lẽ, xuất hiện là xong việc.
- **Chỉ số cấp 1:** Máu 80 · ATK 16 · Tầm 1 (lướt tới địch trong 3 ô) · Tốc độ đánh 1,4/s · Chí mạng 30% · $/s 2,4 · Giá $900 · Mở khóa: cấp 6
- **Chiêu — "Lướt Chém Yếu Điểm":** lướt tới địch yếu máu nhất trong 4 ô, chém gây 240% ATK chắc chắn chí mạng. Sát thương chiêu cấp 1: 38.
- **Nội tại — "Kết Liễu":** sát thương lên địch dưới 30% máu +25% → 40% → 60%; hạ địch hồi 6 → 9 → 14 mana.

#### 4.6.2. Gia Bảo — EN: Gabriel
- **Vai trò:** Sát Thủ · **Chức vụ phụ:** Phòng Công Nghệ
- **Hình dáng pixel:** tóc xanh dương, áo hoodie đen, cầm kéo cắt giấy đôi như song đao; điểm nhận diện: tai nghe gaming phát sáng cyan.
- **Tính cách:** mê tốc độ, gõ phím nhanh như chém.
- **Chỉ số cấp 1:** Máu 78 · ATK 17 · Tầm 1 (lướt 3 ô) · Tốc độ đánh 1,5/s · Chí mạng 32% · $/s 2,7 · Giá $4.500 · Mở khóa: cấp 9
- **Chiêu — "Song Kéo Xoáy":** xoáy kéo gây 3 nhát mỗi nhát 80% ATK lên địch quanh mình 1 ô, mỗi nhát có cơ hội chí mạng riêng. Sát thương chiêu cấp 1: 14/nhát.
- **Nội tại — "Tay Nhanh Hơn Não":** tốc độ đánh +8% → 13% → 20%; ngồi bàn +10% → 16% → 25% $/s (gõ phím nhanh ra tiền nhanh).

#### 4.6.3. Nhật Minh — EN: Noah
- **Vai trò:** Sát Thủ · **Chức vụ phụ:** Phòng Điều Tra
- **Hình dáng pixel:** tóc trắng ngắn, áo khoác dài xám, cầm bút bi kim loại như dao găm; điểm nhận diện: mắt một bên đeo kính lúp.
- **Tính cách:** quan sát kỹ, ra tay một lần là đủ.
- **Chỉ số cấp 1:** Máu 88 · ATK 21 · Tầm 1 (lướt 4 ô) · Tốc độ đánh 1,35/s · Chí mạng 38% · $/s 3,0 · Giá $30.000 · Mở khóa: cấp 14
- **Chiêu — "Một Nhát Định Đoạt":** biến mất 0,5 giây rồi xuất hiện sau lưng địch máu cao nhất trong 5 ô, gây 320% ATK + địch bị giảm 30% giáp trong 4 giây. Sát thương chiêu cấp 1: 67.
- **Nội tại — "Đọc Vị":** chí mạng +10% → 15% → 22%; đòn chí mạng hạ địch được +15% → 24% → 36% vàng.

---

## 5. BẢNG MỞ KHÓA TỔNG HỢP (18 nhân vật)

| # | Nhân vật | Vai trò | Giá | Level mở khóa |
|---|---|---|---|---|
| 1 | Văn Đức (Victor) | Đỡ Đòn | $50 | 1 |
| 2 | Tuấn Kiệt (Kevin) | Đấu Sĩ | Miễn phí (thắng đợt đầu) | 1 |
| 3 | Minh Anh (Mia) | Xạ Thủ | $120 | 2 |
| 4 | Thanh Tâm (Tina) | Trợ Thủ | $250 | 3 |
| 5 | Minh Quân (Marcus) | Đấu Sĩ | $450 | 4 |
| 6 | Thu Hằng (Hannah) | Pháp Sư | $700 | 5 |
| 7 | Hoàng Nam (Nathan) | Sát Thủ | $900 | 6 |
| 8 | Quốc Bảo (Brian) | Đỡ Đòn | $1.000 | 6 |
| 9 | Thảo Linh (Lily) | Xạ Thủ | $1.500 | 6 |
| 10 | Mỹ Duyên (Daisy) | Trợ Thủ | $2.200 | 7 |
| 11 | Phương Thảo (Sophia) | Pháp Sư | $3.200 | 8 |
| 12 | Gia Bảo (Gabriel) | Sát Thủ | $4.500 | 9 |
| 13 | Đức Huy (Dylan) | Đấu Sĩ | $6.500 | 9 |
| 14 | Thành Đạt (Daniel) | Đỡ Đòn | $9.000 | 10 |
| 15 | Khánh Vy (Kylie) | Xạ Thủ | $12.000 | 11 |
| 16 | Hoài An (Anna) | Trợ Thủ | $16.000 | 12 |
| 17 | Ngọc Trâm (Jasmine) | Pháp Sư | $22.000 | 13 |
| 18 | Nhật Minh (Noah) | Sát Thủ | $30.000 | 14 |

Giá thuê lần 2 trở đi của cùng một nhân vật (thuê thêm bản sao — nhân vật mới riêng biệt, cấp 1): giá × 1,5 mỗi bản sao đã sở hữu (làm tròn lên bội số 10). Bản sao nhận hậu tố tên khi hiển thị trong đội (ví dụ "Minh Anh 2") nhưng giữ nguyên hình/chiêu/nội tại; người chơi đổi tên hiển thị được trong khung thuộc tính.

---

## 6. CỘNG HƯỞNG ĐỘI HÌNH

Cộng hưởng kích hoạt khi điều kiện thỏa trong cùng một công ty (nhân vật đang được gán bàn hoặc đi tuần). Bonus $/s và bonus đánh nhau cộng dồn với nội tại, chịu trần ở mục 1.5.

| # | Cộng hưởng | Điều kiện | Bonus kinh tế | Bonus đánh nhau |
|---|---|---|---|---|
| 1 | Đồng Đội Cùng Nghề | 2+ nhân vật cùng vai trò | +6% $/s cho nhân vật vai trò đó | +6% sát thương cho nhân vật vai trò đó |
| 2 | Bộ Ba Hoàn Hảo | 3 nhân vật cùng vai trò | +12% $/s (thay mức mục 1) | +12% sát thương, +5% tốc độ đánh |
| 3 | Lá Chắn & Hậu Phương | Có ít nhất 1 Đỡ Đòn + 1 Trợ Thủ | +5% $/s toàn công ty | Đỡ Đòn +20% máu; Trợ Thủ hồi máu +20% |
| 4 | Hỏa Lực Yểm Trợ | Có Xạ Thủ + Pháp Sư | +5% $/s cho Xạ Thủ/Pháp Sư | Xạ Thủ +1 tầm đánh; Pháp Sư chiêu +15% sát thương |
| 5 | Song Sát | Có Đấu Sĩ + Sát Thủ | Hạ địch +10% vàng | Đấu Sĩ/Sát Thủ +8% chí mạng |
| 6 | Đội Hình Đầy Đủ | Đủ cả 6 vai trò | +10% $/s toàn công ty | Toàn đội +10% sát thương, +10% máu |
| 7 | Kề Vai Sát Cánh | Nhân vật ngồi bàn kề (1 ô) với nhân vật có hào quang $/s (Thảo Linh, Thanh Tâm) | Nhận hào quang của nhân vật kề (đã ghi ở nội tại) | Nhân vật kề nhau +5% tốc độ tích mana |
| 8 | Vòng Trong An Toàn | Xạ Thủ/Pháp Sư/Trợ Thủ ngồi trong vòng trong (cách sếp ≤2 ô), Đỡ Đòn/Đấu Sĩ ở vòng ngoài | +4% $/s cho nhân vật vòng trong | Nhân vật vòng trong giảm 15% sát thương nhận |

Hiển thị: bảng Đội liệt kê cộng hưởng đang kích hoạt + bonus; khung thuộc tính của nhân vật ghi phần bonus cộng hưởng đang nhận (tách khỏi $/s gốc và nội tại).

---

## 7. PET

Pet chạy tự do khắp công ty, hỗ trợ đánh nhau, không ngồi bàn, không ra $/s trực tiếp (trừ nội tại ghi rõ). Mỗi công ty tối đa 2 pet cùng lúc. Pet lên cấp bằng cách bấm vào pet trên map (giá nâng cấp = giá gốc × 0,5 × cấp hiện tại; mỗi cấp: máu +12%, sát thương +10%, tốc độ +2%).

| Pet | EN | Tốc độ (ô/giây) | Sát thương | Máu | Phòng thủ (giảm sát thương nhận) | Giá | Level mở khóa |
|---|---|---|---|---|---|---|---|
| Mực (chó) | Rocky | 2,2 | 8 | 90 | 0% | $300 | 3 |
| Bánh Quy (mèo) | Biscuit | 2,6 | 6 | 70 | 0% | $500 | 4 |
| Vẹt Xanh (vẹt) | Pico | 3,0 (bay, qua được bàn) | 5 | 55 | 10% (khó trúng) | $1.800 | 7 |
| Rùa Vàng (rùa) | Tank | 1,2 | 12 | 220 | 30% | $4.000 | 10 |

**Nội tại pet:**
- **Mực:** cắn địch làm địch chậm 25% trong 2 giây; hạ địch +10% vàng (đánh hơi tiền).
- **Bánh Quy:** ngồi gần bàn nào thì bàn đó +10% $/s (mèo chiêu tài, đổi vị trí ngồi mỗi 20 giây).
- **Vẹt Xanh:** bay qua địch gây sát thương + địch bị giảm 10% tốc độ phá bàn; thỉnh thoảng nhặt vàng rơi (+5% vàng đợt).
- **Rùa Vàng:** đứng chắn trước bàn máu thấp nhất, hút địch đánh vào mình; bàn kề bên +30% máu bàn.

**Animation pet:** chạy 4 chân/vỗ cánh, cắn có động tác lao + ngoạm, vẫy đuôi, ngồi chờ liếm lông/ngáp (mèo), rụt đầu vào mai khi bị đánh (rùa).

---

## 8. KẺ XÂM NHẬP (ĐỢT THUẾ)

Địch vào từ mép lãnh địa, đi qua khoảng trống giữa các bàn/vách ngăn, phá từng bàn một rồi mới tới sếp. Chỉ số gốc dưới đây cho cấp địch 1; mỗi cấp người chơi tăng, địch mạnh theo: máu +18%/cấp địch, sát thương phá bàn +12%/cấp địch, số lượng đợt +1 mỗi 2 cấp, tốc độ +2%/cấp (trần +40%).

| Loại địch | Hình dáng pixel | Máu gốc | Sát thương phá bàn | Tốc độ (ô/giây) | Vàng rơi khi hạ | Level bắt đầu xuất hiện |
|---|---|---|---|---|---|---|
| Nhân Viên Thuế | Áo sơ mi xám, cầm cặp hồ sơ | 60 | 6/giây lên bàn | 0,9 | $8–12 | 1 |
| Thuế Chạy Nhanh | Áo thể thao đỏ, giày chạy | 45 | 5/giây | 1,6 | $10–14 | 3 |
| Thuế Mặc Giáp | Áo giáp giấy tờ dày, mũ bảo hiểm | 150 | 8/giây | 0,7 | $16–22 | 4 |
| Thuế Phá Bàn | To khỏe, cầm búa phá | 130 | 16/giây (phá bàn nhanh gấp đôi) | 0,8 | $20–28 | 6 |
| Thuế Lén Lút | Áo đen, đi qua được 1 bàn đầu tiên không phá (nhắm sếp) | 70 | 7/giây | 1,3 | $18–24 | 8 |
| Trưởng Đoàn Thuế (trùm nhỏ) | Vest đen, kính đen, cầm loa | 600 | 20/giây; mỗi 5 giây ra lệnh tăng 20% tốc độ phá bàn cho địch quanh mình | 0,75 | $120–160 + cơ hội rương | 5 (cuối mỗi đợt bội số 5) |

**Quy tắc đợt (đã chốt, nhắc lại cho đội lập trình):**
- Đợt thuế đầu tiên ở giây 60; các đợt sau cách nhau 150 giây.
- Hạ địch chỉ ra vàng (giữ cả khi thua đợt); XP chỉ nhận khi thắng đợt, tối thiểu 5% XP của cấp hiện tại.
- Level đầu (cấp người chơi <5): địch chỉ vào từ phía đã có nhân vật phòng thủ; từ cấp 5 hoặc khi đội đã bao quanh sếp: địch vào đa hướng.
- Độ khó đợt hiển thị trước: cấp địch + mức Nhẹ/Vừa/Khó/Rất khó.

---

## 9. KHUNG THUỘC TÍNH (khi bấm vào nhân vật trên map)

Khung phải hiện đủ: hình pixel lớn · tên (VN/EN theo ngôn ngữ) · vai trò · chức vụ phụ · cấp · máu/sát thương/tầm/tốc độ đánh/chí mạng (số hiện tại sau nội tại + cộng hưởng, có dòng tách gốc) · mana + tốc độ hồi mana · cơ chế stack của vai trò · chiêu (tên, mô tả, sát thương/hồi máu hiện tại, mana cần 100) · nội tại (tên, mô tả, bậc hiện tại, mốc bậc tiếp theo) · $/s (gốc + nội tại + cộng hưởng) · sở trường vị trí (vòng trong/vòng ngoài/đi tuần) · trang bị của bàn · trạng thái · nút: Nâng cấp nhân vật (giá + chỉ số trước → sau), Nâng cấp bàn, Gán/đổi bàn, Xoay bàn. Đang đánh nhau: khung cập nhật máu/mana/stack theo thời gian thực.

## 10. ANIMATION TỐI THIỂU MỖI NHÂN VẬT

Mỗi nhân vật cần các bộ khung hình pixel: ngồi làm việc (gõ phím 2 tay, gật đầu, nhấp cà phê), đứng dậy khi có địch, di chuyển 4 hướng (chân tay đung đưa), đánh thường theo vai trò (lấy đà → ra đòn → thu chiêu), đòn cường hóa, niệm chiêu, trúng đòn (ngả người + chớp sáng), máu thấp (thở gấp), gục khi hết máu, ăn mừng khi thắng đợt, quay về bàn. Đỡ Đòn thêm: đi tuần bước đều, quay đầu tại góc, lao chặn địch. Sát Thủ thêm: lướt có vệt mờ. Chi tiết hiệu ứng chiêu/stack ghi ở mục 3 và từng nhân vật mục 4.
