# SPEC HỆ THỐNG ĐỊCH — Văn Phòng Idle (Office Idle War)

> Đội 7 (thiết kế hệ thống địch) — bản spec để đội lập trình áp dụng trực tiếp.
> Yêu cầu gốc của Chu (16:02, 1/12/2026): "nếu đã vậy phải thiết kế cả địch nữa, cũng có hệ thống và bài bản như quân ta" — địch có hệ thống đầy đủ như nhân vật người chơi: vai trò, chỉ số, chiêu, nội tại, điểm yếu, đội hình đợt, trùm có giai đoạn.
> Số liệu khớp `balance.md` (công thức tăng trưởng, vàng, XP, độ khó), `characters.md` (chỉ số quân ta, stack, chiêu), `names-en.md` (tên địch EN, không chữ "the").

---

## 1. PHE ĐỊCH — TỔNG QUAN

Phe địch là **cơ quan thuế/kiểm toán** tấn công công ty theo từng đợt (Tax Wave). Địch vào từ mép lãnh địa, đi qua khoảng trống giữa các bàn/vách ngăn, **phá từng bàn một rồi mới tới sếp**. Địch có vai trò, nội tại, chiêu có hồi chiêu và điểm yếu như quân người chơi — người chơi thắng bằng cách bố trí đội hình + khắc chế đúng loại địch, không chỉ bằng chỉ số.

### 1.1. Quy ước chỉ số địch

- **Máu (HP)**: máu địch ở cấp địch 1; tăng theo cấp người chơi `L` (mục 6).
- **Phá bàn/giây (Desk DPS)**: sát thương địch gây lên bàn mỗi giây khi đứng cạnh bàn (đánh 1 đòn/giây).
- **Sát thương lên nhân vật (Char DPS)**: sát thương/giây địch gây lên nhân vật khi nhân vật chặn đường hoặc bị hút đòn (mục 1.3).
- **Tốc độ**: ô/giây.
- **Giáp %**: giảm sát thương nhận từ đòn thường (đòn cường hóa và chiêu của quân ta gây đủ sát thương, trừ khi ghi khác).
- **Vàng rơi**: tính theo công thức vàng của `balance.md` mục 4.3 (mục 6.2 file này).
- **Điểm đợt (Wave Point)**: chi phí ngân sách khi xếp đội hình địch (mục 4).

### 1.2. Mười hai vai trò địch + trùm

Mỗi loại địch có 1 "mánh" (gimmick) riêng buộc người chơi đổi cách khắc chế, học triết lý thiết kế địch của PvZ2 (chỉ học triết lý, không copy zombie/tên/hình của PvZ). Bóng dáng + đồ mang theo nhận diện ngay loại địch từ xa; giáp/khiên của địch hỏng dần 3 bậc theo máu.

| # | Tên EN | Vai trò địch | Mánh riêng | Xuất hiện | Điểm đợt |
|---|---|---|---|---|---|
| 1 | **Tax Collector** | Cận chiến phá bàn cơ bản | Dồn nhóm phá bàn nhanh dần | Lv1 | 1 |
| 2 | **Tax Sprinter** | Nhanh, nhắm sếp | Kháng làm chậm 50% | Lv3 | 1,2 |
| 3 | **Armored Auditor** | Đỡ đòn địch, giáp 2 lớp | Giáp nứt 3 bậc rồi vỡ, lộ điểm yếu | Lv4 | 2,5 |
| 4 | **Morale Officer** | Trợ thủ địch | Hồi máu + tăng tốc phá bàn cho địch quanh | Lv5 | 2,5 |
| 5 | **Paper Shield Auditor** | Khiên giấy chắn đạn | Khiên chặn vật ném; vỡ khiên nổi điên chạy gấp đôi | Lv5 | 2,5 |
| 6 | **Form Sniper** | Tầm xa ném biểu mẫu | Giảm tốc độ đánh của nhân vật ta | Lv5 | 2 |
| 7 | **Desk Wrecker** | Phá bàn hạng nặng | Đòn lan + ném Mini Sprinter qua bàn | Lv6 | 4 |
| 8 | **Red Tape Binder** | Pháp sư địch | Trói nhân vật 3 giây, khóa đánh | Lv7 | 2,5 |
| 9 | **Tax Drone** | Bay trên cao | Chỉ tầm xa đánh trúng, bay qua bàn tới sếp | Lv7 | 2,5 |
| 10 | **Shadow Auditor** | Lén lút | Tàng hình + nhảy vọt qua bàn đầu | Lv8 | 2 |
| 11 | **Tunnel Auditor** | Đào hầm | Chui lên cách sếp 2 ô, Tank tuần mới phát hiện | Lv9 | 3 |
| 12 | **Mirror Auditor** | Phản đạn | Phản vật ném của Shooter về nhân vật bắn | Lv10 | 3 |
| — | **Chief Tax Inspector** (+ 3 trùm xoay vòng) | Trùm, 3 giai đoạn | Ra lệnh / gọi quân + khiên / nổi giận đập diện rộng | Lv5, đợt bội số 5 | Đợt trùm |

### 1.3. Chọn mục tiêu và hút đòn của Đỡ Đòn ta

- **Mặc định**: địch đi theo đường trống ngắn nhất tới **bàn gần nhất** trên đường đi; phá xong bàn mới đi tiếp; không còn bàn chặn thì tới **bàn sếp**.
- **Tax Sprinter / Shadow Auditor**: ưu tiên chạy thẳng tới sếp nếu đường trống; chỉ dừng phá bàn khi bàn chắn kín lối đi.
- **Form Sniper**: đứng cách mục tiêu 4 ô, ném biểu mẫu vào **nhân vật yếu máu nhất trong tầm** (ưu tiên Trợ Thủ/Pháp Sư/Xạ Thủ); không tự phá bàn trừ khi không còn nhân vật trong tầm.
- **Morale Officer / Red Tape Binder**: đi sau đội hình địch 1–2 ô, không tự lao lên phá bàn khi còn địch đồng minh phía trước.
- **Hút đòn (taunt) của Đỡ Đòn ta**: địch trong bán kính **2 ô** quanh Đỡ Đòn ta phải quay sang đánh Đỡ Đòn (gây Char DPS lên Đỡ Đòn thay vì phá bàn). Chiêu khiên của Đỡ Đòn mở rộng bán kính hút đòn lên 3 ô trong thời gian chiêu.
  - Ngoại lệ: **Shadow Auditor** đang tàng hình bỏ qua hút đòn cho tới khi bị lộ (mục 2.8); **Form Sniper** ở ngoài 2 ô bỏ qua hút đòn, Đỡ Đòn phải tiến vào trong 2 ô mới hút được.
  - Địch bị hút đòn vẫn nhận đủ hiệu ứng làm chậm/trói/choáng như thường.
- **Nhân vật chặn đường**: địch cận chiến bị nhân vật ta đứng trong 1 ô trên đường đi thì dừng lại đánh nhân vật đó (Char DPS) cho tới khi nhân vật gục hoặc địch bị hút đòn/đẩy lùi.

---

## 2. CHI TIẾT TỪNG LOẠI ĐỊCH

Chỉ số gốc cấp địch 1. Tăng trưởng theo cấp người chơi ở mục 6. Máu gốc Tax Collector = 45 (đợt đầu tiên dùng 40, mục 9.1).

### 2.1. Tax Collector — cận chiến cơ bản

- **Hình dáng pixel**: áo sơ mi xám, cà vạt đen, cầm cặp hồ sơ nâu; đi bộ đều, đập cặp vào bàn.
- **Chỉ số gốc**: Máu 45 · Phá bàn 6/giây · Char DPS 4 · Tốc độ 0,9 ô/giây · Giáp 0% · Vàng ×1,0 · Điểm đợt 1.
- **Hành vi**: đi tới bàn gần nhất, đứng cạnh đập bàn 1 đòn/giây.
- **Nội tại — Paperwork Grind**: mỗi Tax Collector khác đang phá cùng một bàn cộng +5% phá bàn cho cả nhóm tại bàn đó, tối đa +20%.
- **Chiêu — Stamp Slam** (hồi chiêu 8 giây): đòn phá bàn tiếp theo gây ×2 sát thương lên bàn. Báo trước: giơ con dấu đỏ lên 0,6 giây.
- **Điểm yếu**: máu thấp, không giáp — mọi vai trò ta đều xử lý tốt; Pháp Sư diện rộng diệt theo nhóm nhanh nhất.
- **Khắc chế**: không cần khắc chế riêng; đừng để 4+ con dồn vào một bàn (nội tại cộng dồn) — Đấu Sĩ/Pháp Sư quét nhóm.

### 2.2. Tax Sprinter — nhanh, nhắm sếp

- **Hình dáng pixel**: áo thể thao đỏ, giày chạy trắng, đeo số báo danh; chạy nghiêng người, vệt gió sau chân.
- **Chỉ số gốc**: Máu 32 (×0,7) · Phá bàn 4,8/giây (×0,8) · Char DPS 3 · Tốc độ 1,45 ô/giây (×1,6) · Giáp 0% · Vàng ×1,3 · Điểm đợt 1,2 · Xuất hiện Lv3.
- **Hành vi**: chạy thẳng tới sếp theo đường trống ngắn nhất; chỉ phá bàn khi bị chặn kín lối.
- **Nội tại — Light Feet**: thời gian bị làm chậm giảm 50%; không bị đẩy lùi quá 0,5 ô.
- **Chiêu — Sprint Burst** (hồi chiêu 10 giây): tăng 60% tốc độ trong 2 giây. Báo trước: cúi người lấy đà 0,5 giây, vệt gió đậm lên.
- **Điểm yếu**: máu rất thấp; vẫn chết nhanh trước Xạ Thủ/Sát Thủ dù kháng làm chậm một nửa.
- **Khắc chế**: Đỡ Đòn đứng chặn lối vào (hút đòn khi Sprinter lọt vào 2 ô); Xạ Thủ bắn đón đầu; pet Pepper cắn làm chậm (vẫn hiệu quả 50%).

### 2.3. Armored Auditor — đỡ đòn địch

- **Hình dáng pixel**: giáp làm từ bìa hồ sơ dày chồng lớp, mũ bảo hiểm vàng, cầm khiên bìa cứng; đi chậm, bước nặng.
- **Chỉ số gốc**: Máu 99 (×2,2) · Phá bàn 7,2/giây (×1,2) · Char DPS 5 · Tốc độ 0,72 ô/giây (×0,8) · **Giáp 25%** (giảm sát thương đòn thường) · Vàng ×1,6 · Điểm đợt 2,5 · Xuất hiện Lv4.
- **Hành vi**: đi đầu đội hình, phá bàn gần nhất; địch khác đi sau được che chắn một phần (đòn diện rộng của ta vẫn trúng đủ).
- **Nội tại — Thick Files (giáp 2 lớp)**: lớp giáp bìa hồ sơ hấp thụ trước, giảm 25% sát thương từ đòn thường; đòn cường hóa (đầy stack) và chiêu gây đủ 100% sát thương. Giáp hỏng dần theo máu còn lại, 3 bậc nhìn thấy rõ: **100–66% máu**: giáp nguyên vẹn (giảm 25%); **66–33%**: giáp nứt (giảm 15%, vết nứt + giấy rơi); **dưới 33%**: giáp vỡ rơi xuống (giảm 0%, lộ điểm yếu — nhận thêm 20% sát thương từ mọi nguồn, tốc độ +15% vì nhẹ người). Bậc giáp hiện trên thanh máu địch bằng biểu tượng khiên nứt dần.
- **Chiêu — Paper Shield** (hồi chiêu 12 giây): dựng khiên giấy hấp thụ sát thương bằng 20% máu tối đa trong 4 giây. Báo trước: giơ khiên lên 0,8 giây, viền khiên nhấp nháy.
- **Điểm yếu**: **đòn cường hóa + chiêu** xuyên giáp hoàn toàn; chậm nên dễ bị Pháp Sư làm chậm diện rộng.
- **Khắc chế**: để nhân vật tích đủ 5 stack rồi tung đòn cường hóa vào Armored Auditor; chiêu Pháp Sư/Đấu Sĩ dồn vào nó; Sát Thủ **Decisive Stroke** (Final Stroke) giảm 30% giáp địch 4 giây là khắc chế cứng.

### 2.4. Morale Officer — trợ thủ địch

- **Hình dáng pixel**: áo vest xanh lá, cầm loa phóng thanh + cờ nhỏ; đứng sau đội hình, thỉnh thoảng giơ loa.
- **Chỉ số gốc**: Máu 60 (×1,33) · Phá bàn 3/giây (×0,5) · Char DPS 2 · Tốc độ 0,85 ô/giây · Giáp 0% · Vàng ×2,5 · Điểm đợt 2,5 · Xuất hiện Lv5.
- **Hành vi**: đi sau địch đồng minh 1–2 ô; không tự phá bàn khi còn đồng minh phía trước; địch đồng minh chết hết mới tự phá bàn.
- **Nội tại — Team Spirit**: hào quang bán kính 3 ô: địch đồng minh +10% tốc độ phá bàn; hồi 5 máu/giây (×1,12^(L−1)) cho địch đồng minh yếu máu nhất trong hào quang.
- **Chiêu — Megaphone Rally** (hồi chiêu 12 giây): địch đồng minh bán kính 3 ô +25% tốc độ phá bàn trong 4 giây và hồi 3% máu tối đa. Báo trước: giơ loa + vòng sóng âm 1 giây.
- **Điểm yếu**: máu thấp, không giáp, đứng sau nên Sát Thủ lướt qua hàng trước giết được; giết Morale Officer là mất cả hào quang lẫn hồi máu.
- **Khắc chế**: **ưu tiên giết trước** — Sát Thủ lướt tới địch yếu máu nhất, Xạ Thủ bắn xuyên hàng (Piercing Printout/Paper Sniper), Pháp Sư nổ diện rộng trúng cả hàng sau.

### 2.5. Form Sniper — tầm xa địch

- **Hình dáng pixel**: áo khoác dài xám, kính ngắm 1 mắt, ôm chồng biểu mẫu cuộn như ống tên; đứng yên ném biểu mẫu vòng cung.
- **Chỉ số gốc**: Máu 55 (×1,22) · Phá bàn 2/giây (chỉ khi không còn nhân vật trong tầm) · Char DPS 7 (ném biểu mẫu, tầm 4 ô, 0,7 đòn/giây) · Tốc độ 0,8 ô/giây · Giáp 0% · Vàng ×1,8 · Điểm đợt 2 · Xuất hiện Lv5.
- **Hành vi**: giữ khoảng cách 4 ô với nhân vật ta, ném biểu mẫu vào nhân vật yếu máu nhất trong tầm (ưu tiên Trợ Thủ/Pháp Sư/Xạ Thủ); bị Đỡ Đòn ta tiến vào 2 ô thì bỏ chạy lùi 1 ô rồi ném tiếp.
- **Nội tại — Sharp Forms**: biểu mẫu trúng nhân vật làm nhân vật đó giảm 10% tốc độ đánh trong 2 giây, cộng dồn tối đa 3 lần (−30%).
- **Chiêu — Form Volley** (hồi chiêu 11 giây): ném 3 biểu mẫu vào 3 nhân vật ngẫu nhiên trong tầm, mỗi phát gây sát thương bằng 1,5 đòn thường + giảm 30% tốc độ đánh 3 giây. Báo trước: giơ chồng biểu mẫu lên 0,8 giây, 3 vệt ngắm mờ hiện trên mục tiêu.
- **Điểm yếu**: máu thấp, không phá bàn đáng kể; bị Đỡ Đòn áp sát là mất lợi thế tầm xa.
- **Khắc chế**: Đỡ Đòn đi tuần áp sát hút đòn; Sát Thủ lướt giết; Trợ Thủ ta hồi máu bù sát thương biểu mẫu; bố trí Trợ Thủ/Pháp Sư vòng trong (Safe Inner Ring) để ngoài tầm 4 ô của Form Sniper đứng ở mép.

### 2.6. Desk Wrecker — phá bàn hạng nặng

- **Hình dáng pixel**: to khỏe, áo ba lỗ cam, cầm búa phá lớn + thùng hồ sơ trên lưng; bước đi rung nhẹ mặt đất.
- **Chỉ số gốc**: Máu 203 (×4,5) · Phá bàn 15/giây (×2,5) · Char DPS 8 · Tốc độ 0,59 ô/giây (×0,65) · Giáp 10% · Vàng ×3,0 · Điểm đợt 4 · Xuất hiện Lv6.
- **Hành vi**: đi thẳng tới bàn gần nhất (ưu tiên bàn có nhân vật ngồi), đập bàn bằng búa; bị hút đòn bởi Đỡ Đòn ta như địch thường.
- **Nội tại — Heavy Hammer**: đòn phá bàn lan 30% sát thương sang bàn kề bên (1 ô).
- **Chiêu — Desk Smash** (hồi chiêu 9 giây): đập mạnh gây sát thương phá bàn bằng 2,5 giây phá thường trong 1 đòn + lan 30% sang bàn kề. Báo trước: giơ búa lên cao 1 giây, bóng búa hiện trên bàn mục tiêu.
- **Chiêu phụ — Throw Sprinter** (hồi chiêu 15 giây, tối đa 2 lần/đợt): khi bị bàn có nhân vật chặn hoặc máu dưới 50%, Desk Wrecker nhấc 1 **Mini Sprinter** (Tax Sprinter nhỏ: máu 20 ×1,16^(L−1), tốc độ 1,6 ô/giây, phá bàn 3/giây, vàng ×0,6) ném qua hàng bàn, rơi xuống cách bàn 2 ô phía trong rồi chạy thẳng tới sếp. Báo trước: Desk Wrecker cúi nhấc Mini Sprinter lên vai 0,8 giây. Mini Sprinter bị Đỡ Đòn hút đòn như thường khi rơi vào bán kính 2 ô.
- **Điểm yếu**: rất chậm; bị làm chậm/trói là mất nhiều thời gian tiếp cận bàn; máu cao nhưng không có giáp dày như Armored Auditor.
- **Khắc chế**: Pháp Sư/Trợ Thủ làm chậm liên tục; Đỡ Đòn hút đòn giữ nó xa bàn; nâng cấp máu bàn (bàn Lv5 530 máu trụ được ~13 giây trước Desk Wrecker Lv10 nếu không ai chặn — phải có Đỡ Đòn); tránh đặt 2 bàn sát nhau trước mặt Desk Wrecker (đòn lan).

### 2.7. Red Tape Binder — pháp sư địch

- **Hình dáng pixel**: áo choàng giấy đỏ sẫm, cầm cuộn băng keo đỏ + kéo; rải vệt băng đỏ dưới chân khi đi.
- **Chỉ số gốc**: Máu 65 (×1,44) · Phá bàn 3/giây (×0,5) · Char DPS 3 · Tốc độ 0,8 ô/giây · Giáp 0% · Vàng ×2,4 · Điểm đợt 2,5 · Xuất hiện Lv7.
- **Hành vi**: đi sau đội hình địch, giữ khoảng cách 3–4 ô với nhân vật ta; ưu tiên trói nhân vật đang có mana cao nhất hoặc đang đủ 5 stack.
- **Nội tại — Bureaucracy**: nhân vật ta trong bán kính 3 ô tích mana chậm hơn 30%.
- **Chiêu — Red Tape Bind** (hồi chiêu 13 giây): trói 1 nhân vật ta trong tầm 4 ô trong 3 giây — nhân vật không đánh được, stack đóng băng (không rớt, không cộng), mana vẫn tích từ bị đánh trúng. Báo trước: cuộn băng đỏ bay vòng quanh mục tiêu 1 giây trước khi trói chặt. Nhân vật bị trói 2 lần liên tiếp trong 1 đợt thì lần trói thứ hai chỉ còn 1,5 giây (kháng trói tăng dần, tránh khóa cứng 1 nhân vật cả đợt).
- **Điểm yếu**: máu thấp; chiêu trói có báo trước 1 giây và hồi chiêu dài 13 giây.
- **Khắc chế**: Sát Thủ ưu tiên giết Binder ngay khi nó xuất hiện; Trợ Thủ ta (Tea Lady — Calming Brew không giải trói, nhưng hồi máu bù thời gian mất đánh); bố trí 2 nhân vật chủ lực cách nhau >4 ô để Binder chỉ trói được 1 người; giết Binder trong lúc nó đang báo trước chiêu thì chiêu bị hủy.

### 2.8. Shadow Auditor — lén lút

- **Hình dáng pixel**: áo đen trùm đầu, mặt mờ, chỉ thấy mắt sáng; khi tàng hình chỉ còn bóng mờ trên sàn.
- **Chỉ số gốc**: Máu 70 (×1,56) · Phá bàn 7/giây · Char DPS 5 · Tốc độ 1,17 ô/giây (×1,3) · Giáp 0% · Vàng ×2,2 · Điểm đợt 2 · Xuất hiện Lv8.
- **Hành vi**: tàng hình khi vào sân; tới bàn đầu tiên thì **nhảy vọt qua bàn** (vault: lấy đà + nhảy qua bàn trong 0,7 giây, hiện hình thoáng qua lúc nhảy) rồi tàng hình tiếp, nhắm thẳng sếp; chỉ phá bàn khi bị lộ hoặc đường tới sếp bị chặn kín. Nhảy qua bàn chỉ dùng 1 lần mỗi con.
- **Nội tại — Unnoticed**: tàng hình (không bị chọn làm mục tiêu, bỏ qua hút đòn) cho tới khi: vào trong 2 ô quanh Đỡ Đòn ta, bị trúng đòn diện rộng, hoặc bắt đầu phá bàn/đánh nhân vật. Bị lộ thì hiện hình đầy đủ và bị hút đòn như thường.
- **Chiêu — Vanish** (hồi chiêu 14 giây, chỉ dùng khi đã bị lộ và máu dưới 50%): tàng hình lại 2 giây, đòn phá bàn tiếp theo ×2. Báo trước: khói đen bốc lên 0,5 giây.
- **Điểm yếu**: bị lộ ngay khi Đỡ Đòn ta đứng gần; đòn diện rộng của Pháp Sư trúng cả khi tàng hình và làm lộ hình.
- **Khắc chế**: Đỡ Đòn đi tuần vòng trong quanh sếp (bán kính lộ 2 ô); Pháp Sư nổ diện rộng ở lối vào; pet Pepper/Atlas đứng gần sếp làm lộ Shadow Auditor khi nó vào trong 2 ô quanh pet (pet coi như Đỡ Đòn cho mục đích lộ hình).

---

### 2.9. Paper Shield Auditor — khiên giấy chắn đạn, vỡ khiên nổi điên (mới, PvZ2)

- **Hình dáng pixel**: áo khoác nâu, cầm khiên giấy lớn che hết mặt trước, mặt đỏ dần khi khiên nứt; khiên nứt 3 bậc theo máu khiên.
- **Chỉ số gốc**: Máu 80 (×1,78) · Phá bàn 6/giây · Char DPS 4 · Tốc độ 0,8 ô/giây (nổi điên: 1,6) · Giáp 0% (khiên riêng, xem nội tại) · Vàng ×1,7 · Điểm đợt 2,5 · Xuất hiện Lv5.
- **Hành vi**: đi thẳng tới bàn gần nhất, luôn quay khiên về phía nhân vật ta đang bắn mình.
- **Nội tại — Paper Shield**: khiên giấy phía trước có máu riêng = 40% máu tối đa; khiên **chặn 100% vật ném** (đòn thường + đòn cường hóa dạng vật ném của Xạ Thủ) từ phía trước; đòn cận chiến (Đấu Sĩ/Đỡ Đòn/Sát Thủ) và sát thương diện rộng (Pháp Sư) bỏ qua khiên. Khiên nứt 3 bậc (nguyên → nứt → sắp vỡ) theo máu khiên.
- **Chiêu — Rage Rush** (kích hoạt khi khiên vỡ, 1 lần): nổi điên — tốc độ ×2, phá bàn +50%, mặt đỏ, chạy thẳng tới bàn gần nhất; hết nổi điên sau 6 giây (tốc độ/phá bàn về thường, khiên không hồi lại).
- **Điểm yếu**: cận chiến + diện rộng xuyên khiên; khi nổi điên chạy nhanh nhưng máu không tăng — làm chậm lúc này hiệu quả nhất.
- **Khắc chế**: Đấu Sĩ/Đỡ Đòn chặn đánh cận chiến; Pháp Sư nổ diện rộng; Xạ Thủ chỉ bắn khi Paper Shield Auditor quay lưng (đang phá bàn hướng khác) hoặc dùng chiêu xuyên (Paper Sniper xuyên qua khiên gây 50% sát thương).

### 2.10. Tax Drone — bay trên cao (mới, PvZ2)

- **Hình dáng pixel**: drone 4 cánh quạt, camera đỏ, kẹp biểu mẫu phạt dưới bụng; bay cao hơn bàn, bóng đổ nhỏ dưới sàn.
- **Chỉ số gốc**: Máu 50 (×1,11) · Phá bàn sếp 8/giây (chỉ khi tới bàn sếp) · Char DPS 4 (tia phạt điện, tầm 2 ô, chỉ khi đã hạ xuống) · Tốc độ bay 1,1 ô/giây · Giáp 0% · Vàng ×2,0 · Điểm đợt 2,5 · Xuất hiện Lv7.
- **Hành vi**: bay qua mọi bàn/vách ngăn thẳng tới bàn sếp; tới vòng bàn sếp thì hạ thấp và thả biểu mẫu phạt phá bàn sếp 8/giây. Khi đang bay cao: **chỉ Xạ Thủ, Pháp Sư, Trợ Thủ (đòn tầm xa) và pet Pico (vẹt bay) đánh trúng**; Đấu Sĩ/Đỡ Đòn/Sát Thủ cận chiến không với tới. Bị làm chậm 40% trở lên thì hạ độ cao 3 giây (cận chiến đánh được).
- **Nội tại — High Flight**: miễn nhiễm hút đòn của Đỡ Đòn khi đang bay cao; nhận thêm 20% sát thương từ Xạ Thủ.
- **Chiêu — Fine Drop** (hồi chiêu 10 giây, chỉ khi đã hạ xuống gần bàn sếp): thả 3 biểu mẫu phạt xuống bàn sếp + 2 bàn kề, mỗi tờ gây sát thương bằng 2 giây phá bàn. Báo trước: drone rung + đèn đỏ nhấp nháy 0,8 giây.
- **Điểm yếu**: máu thấp; Xạ Thủ khắc chế cứng (+20% sát thương); làm chậm mạnh kéo nó xuống tầm cận chiến.
- **Khắc chế**: Xạ Thủ vòng trong canh sếp; Pháp Sư làm chậm diện rộng; pet Pico đuổi theo cắn; tuyến phòng thủ cuối (mục 10) cứu khi drone lọt qua.

### 2.11. Tunnel Auditor — đào hầm (mới, PvZ2)

- **Hình dáng pixel**: mũ bảo hộ có đèn, cầm xẻng; khi đào hầm chỉ thấy ụ đất di chuyển + vệt đất nứt trên sàn.
- **Chỉ số gốc**: Máu 90 (×2,0) · Phá bàn 7/giây · Char DPS 5 · Tốc độ đào 1,2 ô/giây (dưới đất), trên mặt đất 0,85 · Giáp 0% · Vàng ×2,3 · Điểm đợt 3 · Xuất hiện Lv9.
- **Hành vi**: đào hầm từ mép lãnh địa, ụ đất chạy thẳng về phía sếp, **chui lên cách bàn sếp 2 ô** rồi phá bàn từ trong ra. Khi đang đào: không bị chọn làm mục tiêu bởi đòn thường/vật ném; **Đỡ Đòn ta trong bán kính 2 ô quanh ụ đất phát hiện và ép chui lên sớm** (chui lên ngay tại vị trí đó, choáng 1 giây); sát thương diện rộng của Pháp Sư trúng ụ đất gây 50% sát thương và ép chui lên.
- **Nội tại — Deep Dig**: khi đào hầm miễn nhiễm làm chậm/trói; chui lên có 1 giây đào đất (chưa đánh được) — cửa sổ để quân ta dồn sát thương.
- **Chiêu — Cave-In** (hồi chiêu 16 giây, chỉ khi đã chui lên): đào sập đất dưới 1 bàn kề bên, bàn đó nhận sát thương bằng 3 giây phá bàn + nhân vật ngồi bàn bị choáng 1 giây. Báo trước: mặt đất dưới bàn nứt + rung 1 giây.
- **Điểm yếu**: bị Đỡ Đòn tuần tra phát hiện sớm; lúc chui lên đứng yên 1 giây.
- **Khắc chế**: Đỡ Đòn đi tuần vòng trong quanh sếp; Pháp Sư nổ diện rộng lên ụ đất; Sát Thủ canh sẵn vị trí chui lên (cách sếp 2 ô) kết liễu.

### 2.12. Mirror Auditor — phản đạn (mới, PvZ2)

- **Hình dáng pixel**: áo choàng bạc, cầm gương lớn 2 tay che mặt trước; gương lóe sáng khi phản đạn.
- **Chỉ số gốc**: Máu 85 (×1,89) · Phá bàn 5/giây · Char DPS 4 · Tốc độ 0,85 ô/giây · Giáp 0% · Vàng ×2,6 · Điểm đợt 3 · Xuất hiện Lv10.
- **Hành vi**: đi tới bàn gần nhất; luôn quay gương về phía Xạ Thủ ta gần nhất đang bắn mình.
- **Nội tại — Mirror Reflect**: phản vật ném **đòn thường** của Xạ Thủ trở lại nhân vật bắn: nhân vật đó nhận sát thương bằng 50% sát thương phát bắn. Đòn cường hóa xuyên và chiêu của Xạ Thủ không bị phản (gây đủ sát thương). Cận chiến và phép diện rộng không bị phản.
- **Chiêu — Mirror Flash** (hồi chiêu 12 giây): lóe gương làm nhân vật ta trong bán kính 3 ô phía trước bị lóa, giảm 30% tốc độ đánh trong 3 giây. Báo trước: gương sáng dần 0,8 giây.
- **Điểm yếu**: Đấu Sĩ/Sát Thủ cận chiến và Pháp Sư diện rộng khắc chế cứng; gương chỉ phản đòn thường của Xạ Thủ.
- **Khắc chế**: ngừng dùng Xạ Thủ bắn Mirror Auditor (chuyển mục tiêu bằng cách bố trí Xạ Thủ bắn hàng khác); Đấu Sĩ lao đánh; Pháp Sư nổ diện rộng; Xạ Thủ dành đòn cường hóa/chiêu cho nó.

### 2.13. Bảng mở khóa địch theo level (tổng hợp)

| Level | Địch mới xuất hiện | Ghi chú giới thiệu |
|---|---|---|
| 1 | Tax Collector | Đợt đầu 4 con máu 40 |
| 3 | Tax Sprinter | Giới thiệu địch nhanh |
| 4 | Armored Auditor | Giới thiệu giáp 2 lớp |
| 5 | Morale Officer, Paper Shield Auditor, **Chief Tax Inspector (trùm)** | Đợt trùm đầu tiên ở đợt 5 |
| 6 | Desk Wrecker, địch Tinh Anh (Elite) | Giới thiệu phá bàn hạng nặng |
| 7 | Red Tape Binder, Tax Drone | Giới thiệu trói + bay |
| 8 | Shadow Auditor | Giới thiệu nhảy bàn + tàng hình |
| 9 | Tunnel Auditor | Giới thiệu đào hầm |
| 10 | Mirror Auditor | Giới thiệu phản đạn |
| 11+ | Không loại mới — tăng tỉ lệ Tinh Anh, đội hình phức tạp hơn, trùm xoay vòng | |

Mỗi loại địch mới xuất hiện **từng loại một** kèm thẻ giới thiệu (mục 7.2), không dồn nhiều loại mới trong cùng một đợt.

---

## 3. BẢNG KHẮC CHẾ VAI TRÒ TA ↔ ĐỊCH

| Địch | Khắc chế mạnh nhất | Khắc chế phụ | Yếu thế trước địch này |
|---|---|---|---|
| Tax Collector | Pháp Sư (diện rộng quét nhóm) | Đấu Sĩ, Xạ Thủ | — |
| Tax Sprinter | Đỡ Đòn chặn lối + hút đòn | Xạ Thủ, pet Pepper | Trợ Thủ/Pháp Sư vòng trong bị áp sát |
| Armored Auditor | Đòn cường hóa + chiêu (xuyên giáp) | Final Stroke giảm giáp, Pháp Sư làm chậm | Xạ Thủ đánh thường thuần (bị giảm 25%) |
| Morale Officer | Sát Thủ lướt giết trước | Xạ Thủ bắn xuyên, Pháp Sư diện rộng | Đội chỉ đánh hàng trước (địch được hồi máu mãi) |
| Form Sniper | Đỡ Đòn áp sát hút đòn | Sát Thủ, Trợ Thủ hồi máu bù | Trợ Thủ/Pháp Sư máu thấp đứng vòng ngoài |
| Desk Wrecker | Đỡ Đòn hút đòn + làm chậm | Nâng cấp máu bàn, Pháp Sư | Bàn đặt sát nhau (đòn lan), đội không có Đỡ Đòn |
| Red Tape Binder | Sát Thủ giết ngay khi xuất hiện | Bố trí 2 chủ lực cách nhau >4 ô | Đội dựa vào 1 nhân vật chủ lực duy nhất |
| Shadow Auditor | Đỡ Đòn tuần vòng trong | Pháp Sư diện rộng, pet gần sếp | Đội không có Đỡ Đòn/pet canh sếp |
| Chief Tax Inspector | Đội đủ 6 vai trò + Đỡ Đòn hút đòn | Trợ Thủ hồi máu, Sát Thủ diệt địch gọi thêm | Đội thiếu Trợ Thủ (không trụ giai đoạn 3) |

Nguyên tắc chung: **giết Morale Officer và Red Tape Binder trước, giữ Đỡ Đòn sống để hút đòn, dành đòn cường hóa/chiêu cho Armored Auditor và trùm**.

## 4. HỆ THỐNG ĐỢT (WAVE) — NHỊP PvZ2

### 4.1. Ngân sách điểm đợt

```
SốĐịchTốiĐa(L) = min(40, 4 + floor(1.2 × (L − 1)))          [balance.md]
NgânSáchĐợt(L) = min( round(5 × 1.22^(L−1)), SốĐịchTốiĐa(L) × 4 )
```

| L | 1 | 3 | 5 | 7 | 10 | 15 | 20 | 30 |
|---|---|---|---|---|---|---|---|---|
| Ngân sách điểm | 5* | 7 | 11 | 16 | 30 | 68 | 104 | 160 |
| Số địch tối đa | 4 | 6 | 8 | 11 | 14 | 20 | 26 | 40 |

\* Đợt đầu tiên cố định 4 Tax Collector máu 40 (không dùng ngân sách).

Cách tiêu ngân sách: chọn đội hình (mục 4.2) rồi mua địch theo điểm đợt từng loại (mục 1.2 + 2.9–2.12: Paper Shield Auditor 2,5 · Tax Drone 2,5 · Tunnel Auditor 3 · Mirror Auditor 3 · Mini Sprinter không tính điểm, là chiêu của Desk Wrecker). Quy tắc phối đội:

- Hàng trước (Collector/Armored/Paper Shield/Wrecker) tối đa 55% ngân sách.
- Địch hỗ trợ/phá rối (Morale/Binder/Sniper) tối đa 25% ngân sách, mỗi loại tối đa 2 con/đợt (Lv15+: 3 con).
- Địch đặc biệt (Sprinter/Shadow/Drone/Tunnel/Mirror) tối đa 30% ngân sách.
- Ít nhất 30% ngân sách là Tax Collector ở Lv≤6 để người chơi mới học nhịp; giảm dần còn 15% ở Lv15+.

### 4.2. Đội hình đợt (formation)

| Đội hình | Mô tả | Từ level |
|---|---|---|
| **Line** (hàng ngang) | Địch vào 1 phía, dàn hàng ngang phá bàn cùng lúc | 1 |
| **Spearhead** (mũi nhọn) | Armored/Paper Shield đi đầu, Sniper/Morale/Binder đứng sau 2 ô | 5 |
| **Pincer** (gọng kìm) | Chia 2 phía đối diện, 1 phía chính dồn 60% ngân sách | 5 |
| **Escort** (hộ tống) | Morale/Binder ở giữa, Armored + Collector vây quanh bảo vệ | 7 |
| **Air Raid** (không kích) | Tax Drone bay kèm hàng mặt đất phá bàn | 7 |
| **Tunnel Ambush** (phục kích hầm) | Hàng mặt đất đánh lạc hướng 1 phía, Tunnel Auditor đào vào phía còn lại | 9 |
| **Boss Wave** (đợt trùm) | Trùm + đội hộ tống nhỏ, ngân sách phụ = 60% ngân sách thường | 5 (đợt bội số 5) |

### 4.3. Nhịp ra địch — cờ đợt, Huge Wave, Final Wave

- Thanh tiến trình đợt ở trên cùng màn hình, có **cờ đợt** tại mốc 1/3 và cuối đợt.
- Địch ra theo **nhóm 2–4 con, cách nhau 4 giây** (Lv15+: cách nhau 3 giây).
- **Huge Wave** (mốc cờ 1/3): ra một lần 40% ngân sách còn lại, banner "Huge Wave!" + tiếng loa địch.
- **Final Wave** (cuối đợt): ra toàn bộ ngân sách còn lại + tăng cơ hội Tinh Anh gấp đôi, banner "Final Wave!".
- Đợt trùm: trùm ra ở nhóm thứ 2; Huge Wave của đợt trùm là nhóm hộ tống; Final Wave là trùm gọi thêm địch (mục 5).

### 4.4. Hướng tấn công

- Lv1–4 hoặc khi người chơi chưa bố trí vòng quanh sếp: địch chỉ vào từ phía đã có phòng thủ (phía có Đỡ Đòn tuần hoặc bàn có nhân vật).
- Từ Lv5 và khi đã có vòng bố trí: tối đa 4 phía, 1 phía chính dồn dập (≥50% ngân sách), các phía phụ ra nhóm nhỏ.
- Tax Drone/Tunnel Auditor luôn vào từ phía có ít Xạ Thủ/Đỡ Đòn nhất nếu phía đó vẫn có phòng thủ cơ bản (địch "khôn" dần theo level, nhưng không vào phía trống hoàn toàn ở Lv<10 để tránh thua oan).

### 4.5. Đợt đặc biệt

- **Đợt trùm**: mỗi đợt bội số 5 (đợt 5, 10, 15...) có trùm (mục 5), từ Lv5.
- **Golden Wave** (đợt vàng): 5% cơ hội mỗi đợt thường từ Lv3 (không áp dụng đợt trùm): mọi địch nhuộm vàng, vàng rơi ×3, thắng đợt chắc chắn có rương; máu địch ×1,2. Banner vàng "Golden Wave!".
- **Đợt gọi sớm**: người chơi bấm gọi đợt sớm được +10% vàng đợt đó nếu thắng (balance.md).

### 4.6. Xem trước đợt (chuẩn bị khắc chế)

Trước mỗi đợt, hộp đợt thuế hiện **bản xem trước đội hình địch sắp tới**: biểu tượng từng loại địch + số lượng, cấp địch, độ khó (Nhẹ/Vừa/Khó/Rất khó theo công thức R của balance.md), và **gợi ý khắc chế 1 dòng** (ví dụ: "Có Tax Drone — cần Shooter/Mage canh sếp"). Người chơi có thời gian giữa 2 đợt (150 giây) để đổi vị trí bàn/nhân vật theo gợi ý — tương đương chọn hạt giống của PvZ2.

---

## 5. TRÙM — CHIEF TAX INSPECTOR VÀ 3 TRÙM XOAY VÒNG

### 5.1. Chỉ số trùm gốc

| Trùm | Máu gốc | Phá bàn | Char DPS | Tốc độ | Vàng | Điểm nhấn riêng |
|---|---|---|---|---|---|---|
| **Chief Tax Inspector** | 600 | 20/giây | 10 | 0,75 | $120 ×1,15^(L−1) + rương | Ra lệnh tăng tốc phá bàn (cân bằng) |
| **Grand Auditor** | 750 | 18/giây | 10 | 0,7 | như trên | Khiên giai đoạn 2 dày gấp đôi (30% máu) |
| **Revenue Marshal** | 550 | 24/giây | 12 | 0,85 | như trên | Giai đoạn 3 đập bàn nhanh hơn 25% |
| **Penalty Director** | 650 | 20/giây | 10 | 0,75 | như trên | Gọi thêm địch nhanh hơn (9 giây/lần) |

Trùm xoay vòng theo thứ tự trên mỗi đợt trùm; tên trùm hiện trên thanh máu trùm lớn ở trên cùng màn hình. Máu/phá bàn trùm tăng theo công thức mục 6 như địch thường.

### 5.2. Ba giai đoạn (theo % máu còn lại)

- **Giai đoạn 1 (100–70%) — Ra lệnh**: mỗi 5 giây thổi loa: địch đồng minh bán kính 4 ô +20% tốc độ phá bàn trong 4 giây. Trùm phá bàn bình thường. Báo trước: giơ loa 0,8 giây.
- **Giai đoạn 2 (70–40%) — Cố thủ + gọi quân**: dựng khiên giấy hấp thụ 15% máu tối đa (Grand Auditor: 30%); mỗi 12 giây gọi thêm 3 Tax Collector từ mép gần nhất (tối đa 6 con gọi thêm đang sống). Báo trước: giơ cờ lệnh 1 giây, cổng mép nhấp nháy.
- **Giai đoạn 3 (dưới 40%) — Nổi giận**: tốc độ phá bàn +50%, mỗi 8 giây **đập bàn diện rộng**: gây sát thương bằng 3 giây phá bàn lên bàn mục tiêu + 50% lên bàn kề; tốc độ di chuyển +20%. Báo trước: giơ búa/loa lên cao 1,2 giây, vòng đỏ hiện dưới bàn mục tiêu.
- Chuyển giai đoạn: trùm gầm + vòng sóng đẩy lùi nhân vật ta trong 1 ô (không gây sát thương), thanh máu trùm đổi màu (xanh → vàng → đỏ).

### 5.3. Thưởng trùm

- Vàng trùm: `round(120 × 1,15^(L−1))` (Đỡ Đòn hạ ×1,25 như thường).
- Rương: hạ trùm chắc chắn rơi rương (rương = 3× thưởng thắng đợt).
- XP đợt trùm tính như đợt thường (tối thiểu 5% XP cấp), hệ số độ khó của đợt trùm tính theo R thực tế.

---

## 6. CẤP ĐỊCH, TINH ANH VÀ CÔNG THỨC TĂNG TRƯỞNG

### 6.1. Công thức (khớp balance.md)

```
MáuĐịch(L)      = round(MáuGốcLoại × 1.16^(L−1))
PháBàn(L)       = PháBànGốcLoại × 1.12^(L−1)
CharDPS(L)      = CharDPSGốcLoại × 1.12^(L−1)
TốcĐộ(L)        = TốcĐộGốcLoại × min(1.35, 1 + 0.015×(L−1))
HồiMáuMorale(L) = 5 × 1.12^(L−1)  máu/giây
```

Máu gốc từng loại = 45 × hệ số máu loại (Collector ×1,0 · Sprinter ×0,7 · Armored ×2,2 · Morale ×1,33 · Sniper ×1,22 · Wrecker ×4,5 · Binder ×1,44 · Shadow ×1,56 · Paper Shield ×1,78 · Drone ×1,11 · Tunnel ×2,0 · Mirror ×1,89 · Trùm: bảng mục 5.1). Phá bàn gốc = 6 × hệ số phá bàn loại (Collector 1,0 · Sprinter 0,8 · Armored 1,2 · Morale 0,5 · Sniper 0,33 · Wrecker 2,5 · Binder 0,5 · Shadow 1,17 · Paper Shield 1,0 · Drone 1,33 (chỉ bàn sếp) · Tunnel 1,17 · Mirror 0,83).

### 6.2. Vàng rơi

```
VàngHạĐịch = round(6 × 1.15^(L−1) × HệSốVàngLoại)   [Đỡ Đòn ta hạ: ×1,25]
HệSốVàng: Collector 1,0 · Sprinter 1,3 · Armored 1,6 · Paper Shield 1,7 · Sniper 1,8
          Drone 2,0 · Shadow 2,2 · Tunnel 2,3 · Binder 2,4 · Morale 2,5 · Mirror 2,6 · Wrecker 3,0
          Mini Sprinter 0,6 · Tinh Anh ×5 · Golden Wave ×3 · Trùm: mục 5.3
```

### 6.3. Tinh Anh (Elite)

- Từ Lv6: mỗi địch thường (không phải trùm) có 10% cơ hội thành Tinh Anh, tối đa 2 con/đợt (Lv15+: 3 con); Final Wave cơ hội gấp đôi.
- Tinh Anh: kích thước ×1,25, viền vàng, **máu ×3, vàng ×5**, điểm đợt ×3, thêm 1 nội tại phụ ngẫu nhiên trong bể: **Thick Skin** (giảm 15% mọi sát thương nhận), **Swift Steps** (tốc độ +20%), **Loud Voice** (địch kề 2 ô +10% phá bàn), **Paper Armor** (khiên 10% máu tối đa, vỡ không nổi điên).
- Tinh Anh hiện biểu tượng sao vàng trên thanh máu; khung thông tin địch ghi rõ nội tại phụ.

### 6.4. Độ khó hiển thị

Giữ công thức R của balance.md: `R = TổngMáuHiệuDụngĐịch / (DPSĐộiHiệuDụng × 25)`. Máu hiệu dụng tính thêm: Armored Auditor máu ÷0,75 (giáp 25% giai đoạn đầu; dùng hệ số 0,85 trung bình cả trận vì giáp vỡ dần), Paper Shield Auditor cộng máu khiên, Mirror Auditor cộng 20% máu hiệu dụng nếu đội ta có Xạ Thủ (phản đạn), Morale Officer cộng lượng hồi máu dự kiến (hồi/giây × 10 giây), trùm cộng máu khiên giai đoạn 2 + địch gọi thêm dự kiến (6 Collector).

---

## 7. KHUNG THÔNG TIN ĐỊCH, ALMANAC VÀ THẺ GIỚI THIỆU

### 7.1. Khung thông tin địch (bấm vào địch trên map)

Hiện: hình pixel lớn · tên EN · vai trò địch (ví dụ "Tank — giáp 2 lớp") · cấp địch · máu hiện tại/tối đa · phá bàn/giây · Char DPS · tốc độ · giáp % · nội tại (tên + mô tả) · chiêu (tên, mô tả, **hồi chiêu còn lại** đếm ngược) · **điểm yếu** (1 dòng) · vàng rơi · trạng thái (đang bị làm chậm/trói/tàng hình/nổi điên...). Khung cập nhật máu/hồi chiêu theo thời gian thực khi đang mở; nút đóng X hoặc bấm ra ngoài.

### 7.2. Almanac địch (sổ tay trong game)

- Mỗi loại địch 1 trang: hình pixel lớn, tên EN, **độ cứng (toughness)**: Low / Medium / High / Very High, đặc điểm đặc biệt (gimmick), điểm yếu, gợi ý khắc chế (vai trò ta nên dùng), level xuất hiện, vàng rơi.
- Trang chỉ mở khi người chơi **gặp địch đó lần đầu**; chưa gặp hiện bóng đen + "???".
- Độ cứng: Collector Low · Sprinter Low · Sniper Low · Morale Medium · Binder Medium · Shadow Medium · Drone Medium · Paper Shield High · Mirror High · Tunnel High · Armored High · Wrecker Very High · Trùm Very High.

### 7.3. Thẻ giới thiệu địch mới

- Lần đầu 1 loại địch xuất hiện trong đợt sắp tới: trước đợt hiện thẻ **"New enemy: Tax Drone"** kèm hình + 1 dòng đặc điểm + 1 dòng khắc chế (ví dụ: "Bay trên cao — Shooter/Mage mới đánh trúng"). Người chơi bấm "Đã hiểu" mới bắt đầu đếm ngược đợt.
- Xem trước đợt (mục 4.6) luôn hiện loại địch mới bằng biểu tượng nhấp nháy.

---

## 8. ANIMATION ĐỊCH (khớp tinh thần animation.md)

Nguyên tắc chung: mọi chiêu có **báo trước 0,5–1,2 giây** (động tác + hiệu ứng) để người chơi phản ứng; trúng đòn chớp sáng + giật lùi; bị làm chậm có lớp phủ xanh + bước chậm rõ; bị trói có băng đỏ quấn; ngã chết + vàng nổ bay về HUD; giáp/khiên hỏng 3 bậc theo máu (nguyên → nứt → vỡ).

| Địch | Đi | Phá bàn / đánh | Tung chiêu (báo trước) | Đặc biệt |
|---|---|---|---|---|
| Tax Collector | Bước đều, cặp hồ sơ đung đưa | Đập cặp 1 nhịp/giây, giấy bay | Giơ con dấu đỏ 0,6s → Stamp Slam | Nhiều con cùng bàn: giấy bay dày hơn |
| Tax Sprinter | Chạy nghiêng, vệt gió | Đập nhanh 2 nhịp ngắn | Cúi lấy đà 0,5s → Sprint Burst vệt gió đậm | Bị làm chậm: vệt gió mỏng đi |
| Armored Auditor | Bước nặng, giáp rung | Đập khiên bìa vào bàn | Giơ khiên 0,8s → Paper Shield hiện | Giáp nứt 3 bậc, vỡ thì giấy giáp rơi + tăng tốc |
| Morale Officer | Đi sau đội, vẫy cờ | Vẫy cờ cổ vũ (không đập bàn khi còn đồng minh) | Giơ loa + sóng âm 1s → Megaphone Rally | Hào quang xanh lá mờ bán kính 3 ô |
| Form Sniper | Đi ngắn rồi đứng yên ngắm | Ném biểu mẫu vòng cung, vệt giấy | Giơ chồng biểu mẫu 0,8s, vệt ngắm mờ → Form Volley | Bị áp sát: nhảy lùi 1 ô |
| Desk Wrecker | Bước rung đất | Vung búa 2 nhịp (giơ cao → đập) | Giơ búa 1s, bóng búa trên bàn → Desk Smash; cúi nhấc Mini Sprinter 0,8s → ném vòng cung | Bàn kề rung theo đòn lan |
| Red Tape Binder | Lướt đi, vệt băng đỏ dưới chân | Quăng băng đỏ ngắn | Băng đỏ bay vòng mục tiêu 1s → trói chặt, nhân vật bị quấn băng | Nhân vật bị trói rung lắc, băng đứt dần khi sắp hết |
| Shadow Auditor | Bóng mờ trượt trên sàn | Hiện hình khi phá bàn, chém cặp hồ sơ | Khói đen 0,5s → Vanish | Nhảy vọt qua bàn: lấy đà + nhảy 0,7s, hiện hình thoáng qua |
| Paper Shield Auditor | Đi sau khiên, khiên che mặt trước | Đập khiên vào bàn | Khiên vỡ: mặt đỏ + gầm → Rage Rush chạy nhanh | Khiên nứt 3 bậc; vật ném trúng khiên tóe giấy vụn |
| Tax Drone | Bay lắc nhẹ, cánh quạt mờ | Hạ thấp thả biểu mẫu phạt | Đèn đỏ nhấp nháy 0,8s → Fine Drop | Bị làm chậm mạnh: hạ độ cao, cánh quạt chậm |
| Tunnel Auditor | Ụ đất di chuyển, đất nứt | Chui lên đào đất 1s rồi đập xẻng | Đất dưới bàn nứt + rung 1s → Cave-In | Bị Đỡ Đòn phát hiện: chui lên choáng, sao bay quanh đầu |
| Mirror Auditor | Đi sau gương, gương lóe sáng | Đập gương vào bàn | Gương sáng dần 0,8s → Mirror Flash | Vật ném bị phản: biểu mẫu bay ngược lại nhân vật bắn |
| Trùm | Bước uy quyền, loa/cờ trên tay | Đập loa/búa vào bàn | Giơ loa/cờ/búa 0,8–1,2s theo giai đoạn | Chuyển giai đoạn: gầm + sóng đẩy lùi + thanh máu đổi màu |

---

## 9. KIỂM CHỨNG CÂN BẰNG (mô phỏng bằng số)

Chỉ số quân ta theo balance.md (DPS hiệu dụng đã gồm stack/chiêu/chí mạng ×1,3). Máu bàn: Lv1 120 · Lv3 252 · Lv5 530.

### 9.1. Lv1 — đợt đầu: 4 Tax Collector máu 40

- Đội ta: Iron Gate Lv1 (máu 320, DPS ~10 gồm stack, giảm 30% sát thương nhận).
- Tổng máu địch: 4 × 40 = 160 → diệt sạch trong ~15–16 giây.
- Sát thương địch lên Iron Gate: Collector Char DPS 4, tối đa 2 con chạm được cùng lúc, giảm 30% → ~5,6/giây trong ~15 giây ≈ 84–118 sát thương → Iron Gate còn ~63% máu. **Thắng, chưa cần chiêu** (khớp balance.md mục 1).
- Sau thắng: vàng hạ địch 4 × 6 × 1,25 = $30 + thưởng đợt $30 + thu nhập lúc đánh ≈ $141 tổng → mua Bàn 1 ($40), nhận Magma Fist miễn phí.

### 9.2. Lv5 — đợt có Armored Auditor + Morale Officer

- Đội hình địch (ngân sách 12 điểm): 4 Tax Collector + 2 Armored Auditor + 1 Morale Officer.
- Máu địch Lv5 (×1,16⁴ = 1,81): Collector 81 · Armored 179 (hiệu dụng ÷0,85 ≈ 211) · Morale 109. Tổng hiệu dụng ≈ 4×81 + 2×211 + 109 = **855**.
- Đội ta (balance.md Lv5): Iron Gate 5, Magma Fist 5, Inkjet Lady 4, Warm Heart 3, Ledger Witch 3 — DPS hiệu dụng ~119.
- **Chơi đúng khắc chế** (giết Morale Officer trước trong ~3 giây bằng Inkjet Lady + Ledger Witch, dành đòn cường hóa cho Armored Auditor): thời gian diệt sạch ≈ 855/119 ≈ 7,2 giây + di chuyển ≈ **9–10 giây**. Phá bàn: Armored 11,3/giây, hào quang Morale +10% → 12,5/giây; Iron Gate hút đòn 2 Armored, bàn Lv3 (252 máu) chỉ chịu Collector lẻ tẻ ≈ 40–60 sát thương → **thắng sạch, không mất bàn**.
- **Chơi sai khắc chế** (bắn thường vào Armored Auditor, bỏ qua Morale Officer): giáp giảm 25% đòn thường + Morale hồi ~7,9 máu/giây + rally +25% phá bàn → thời gian diệt kéo lên ~14–16 giây; nếu Iron Gate đứng sai phía, 2 Armored + 2 Collector phá 1 bàn Lv3 với ~31/giây → **bàn sập ở giây ~8**, đợt vẫn thắng nhưng mất bàn + tốn tiền sửa; nếu đội cũng thiếu Pháp Sư (không có đòn cường hóa diện rộng), bàn thứ hai sập và Iron Gate gục → **thua đợt**. Đúng ý đồ: khắc chế quyết định kết quả.

### 9.3. Lv10 — đợt trùm Chief Tax Inspector

- Đội hình địch (ngân sách đợt trùm: trùm 12 điểm + phụ 18 điểm): Chief Tax Inspector + 4 Tax Collector + 1 Armored Auditor + 1 Desk Wrecker + 1 Morale Officer + 1 Form Sniper + 1 Tax Drone.
- Máu địch Lv10 (×1,16⁹ = 3,80): Trùm 600 × 3,80 = **2.281** (+ khiên giai đoạn 2: 342) · Collector 171 ×4 = 684 · Armored 376 (hiệu dụng ~442) · Wrecker 771 · Morale 228 · Sniper 209 · Drone 190. Tổng hiệu dụng ≈ **5.100**, cộng địch trùm gọi thêm tối đa 6 Collector (1.026) → ~6.100.
- Đội ta (balance.md Lv10): 9 nhân vật Lv6–8 đủ 6 vai trò, 9 bàn Lv5 — DPS hiệu dụng ~323 → thời gian diệt lý thuyết ~19 giây, thực tế **25–30 giây** do đổi mục tiêu + trùm chuyển giai đoạn.
- **Chơi đúng khắc chế**: Iron Gate/Timber Wall hút đòn trùm + Wrecker; Silent Blade giết Morale Officer + Form Sniper; Inkjet Lady/Violet Shot bắn Tax Drone; Ledger Witch làm chậm diện rộng; đòn cường hóa dồn vào Armored/Wrecker; Warm Heart hồi máu giữ Đỡ Đòn sống qua giai đoạn 3. Phá bàn: trùm giai đoạn 3 phá 55 × 1,5 ≈ 83/giây nhưng bị hút đòn vào Đỡ Đòn (máu ~700+, được hồi máu) → **thắng, mất tối đa 1 bàn**.
- **Chơi sai khắc chế**: bỏ qua Tax Drone → drone tới bàn sếp phá 22/giây, tuyến phòng thủ cuối phía đó kích hoạt quét sạch 1 lần; bỏ qua Morale Officer → địch hồi máu + rally khiến Wrecker phá bàn Lv5 (530 máu) trong ~9 giây; Shadow/Tunnel đợt sau lọt vào khi tuyến phòng thủ đã dùng → **thua đợt**. Đúng ý đồ: đợt trùm kiểm tra toàn bộ hệ khắc chế.

### 9.4. Kết luận cân bằng

Ba mốc đều thắng được bằng đội hình hợp lý đúng cấp, và thua/mất bàn khi bỏ qua khắc chế — địch mạnh theo cấp nhưng không thắng oan người chơi mới (Lv1–4 chỉ vào phía có phòng thủ, địch mới giới thiệu từng loại một kèm thẻ hướng dẫn).

---

## 10. TUYẾN PHÒNG THỦ CUỐI — MÁY HỦY TÀI LIỆU KHẨN CẤP (kiểu máy cắt cỏ PvZ)

- Mỗi phía công ty (4 phía) có 1 **Emergency Shredder** đặt ở vòng bàn sếp phía đó. Khi địch chạm tới vòng bàn sếp từ phía đó (Tax Drone hạ xuống bàn sếp, Shadow/Tunnel chui lên trong vòng, địch thường phá hết bàn phía đó và bước vào vòng), máy kích hoạt: **quét sạch mọi địch đang ở phía đó** (địch bị cuốn vào máy hủy tài liệu, rơi vàng bình thường), dùng 1 lần mỗi đợt cho mỗi phía.
- Trùm không bị quét chết: máy gây sát thương bằng 10% máu tối đa của trùm + quét sạch địch thường phía đó + đẩy trùm lùi 2 ô.
- Sau khi kích hoạt, máy biến mất. **Mua lại giữa các đợt** trong bảng Xây Dựng: giá `round(120 × 1,18^(L−1))` vàng mỗi phía (Lv1: $120 · Lv5: $233 · Lv10: $533 · Lv20: $2.792). Không mua lại được giữa đợt.
- Cân bằng chống lạm dụng: giá mua lại tăng theo cấp, tương đương ~1/3 vàng thưởng một đợt thắng ở cùng cấp; người chơi dựa vào máy hủy tài liệu sẽ tốn vàng sửa bàn/mua lại liên tục và vẫn thua khi 2 phía cùng bị xuyên trong 1 đợt. Đầu game 4 máy có sẵn miễn phí để người chơi mới không thua oan.
- Giao diện: máy hiện rõ ở 4 phía vòng sếp; phía đã mất máy hiện khung trống mờ + nút mua lại trong bảng Xây Dựng; kích hoạt có animation máy chạy + giấy vụn bay + banner "Emergency Shredder!".

---

## 11. BẢNG KHẮC CHẾ CỨNG/MỀM (tổng hợp, gồm địch mới)

**Khắc chế cứng** = vai trò ta gần như bắt buộc phải có để xử lý loại địch đó. **Khắc chế mềm** = hiệu quả tốt nhưng thay thế được bằng DPS/nâng cấp.

| Địch | Khắc chế cứng | Khắc chế mềm | Ghi chú |
|---|---|---|---|
| Tax Collector | — | Mage (diện rộng) | Địch nền, mọi đội đều xử lý được |
| Tax Sprinter | Tank chặn lối | Shooter, pet Pepper | Kháng làm chậm 50% |
| Armored Auditor | Đòn cường hóa + chiêu (xuyên giáp) | Final Stroke giảm giáp | Giáp vỡ dưới 33% máu → nhận +20% sát thương |
| Paper Shield Auditor | Fighter/Tank cận chiến, Mage diện rộng | Shooter bắn sau lưng | Khiên chặn vật ném phía trước; vỡ khiên nổi điên |
| Morale Officer | Assassin giết trước | Shooter xuyên hàng, Mage | Giết trước = mất hồi máu + hào quang địch |
| Form Sniper | Tank áp sát hút đòn | Assassin, Support hồi máu bù | Giữ Support/Mage vòng trong ngoài tầm 4 ô |
| Desk Wrecker | Tank hút đòn + làm chậm | Nâng cấp máu bàn, Mage | Ném Mini Sprinter qua bàn — Tank vòng trong bắt Mini |
| Red Tape Binder | Assassin giết ngay | 2 chủ lực cách nhau >4 ô | Trói có báo trước 1 giây, giết lúc báo trước hủy chiêu |
| Shadow Auditor | Tank tuần vòng trong | Mage diện rộng, pet gần sếp | Nhảy qua bàn đầu, lộ hình trong 2 ô quanh Tank/pet |
| Tax Drone | Shooter (+20% sát thương) | Mage làm chậm kéo xuống, pet Pico | Cận chiến không đánh trúng khi bay cao |
| Tunnel Auditor | Tank tuần tra phát hiện | Mage nổ ụ đất, Assassin canh điểm chui lên | Chui lên cách sếp 2 ô, đứng yên 1 giây |
| Mirror Auditor | Fighter/Assassin cận chiến, Mage | Shooter dùng cường hóa/chiêu | Phản đòn thường của Shooter về nhân vật bắn |
| Trùm (4 loại) | Đội đủ 6 vai trò + Tank hút đòn | Support hồi máu, Assassin diệt địch gọi thêm | 3 giai đoạn; tuyến phòng thủ cuối chỉ cứu 1 lần/phía |

---

## 12. TÓM TẮT CÔNG THỨC CHO LẬP TRÌNH

```
MáuĐịch(L)       = round(45 × HệSốMáuLoại × 1.16^(L−1))     [đợt đầu: Collector máu 40]
PháBàn(L)        = 6 × HệSốPháBànLoại × 1.12^(L−1)
CharDPS(L)       = CharDPSGốcLoại × 1.12^(L−1)
TốcĐộ(L)         = TốcĐộGốcLoại × min(1.35, 1 + 0.015×(L−1))
VàngHạĐịch       = round(6 × 1.15^(L−1) × HệSốVàngLoại)     [Tank ta hạ: ×1,25 · Elite ×5 · Golden ×3]
NgânSáchĐợt(L)   = min( round(5 × 1.22^(L−1)), SốĐịchTốiĐa(L) × 4 )
SốĐịchTốiĐa(L)   = min(40, 4 + floor(1.2 × (L−1)))
TrùmMáu(L)       = MáuGốcTrùm × 1.16^(L−1)                  [khiên GĐ2 = 15% máu tối đa]
GiáMuaLạiShredder = round(120 × 1.18^(L−1))  mỗi phía, chỉ mua giữa các đợt
ĐộKhó R          = TổngMáuHiệuDụngĐịch / (DPSĐộiHiệuDụng × 25)   [máu hiệu dụng: mục 6.4]
```

**Lưu ý áp dụng:** spec này thay mục 8 (Kẻ xâm nhập) của `characters.md` và bổ sung mục 5 của `balance.md`; mọi mốc đã chốt giữ nguyên: đợt đầu 4 địch máu 40 thắng bằng Iron Gate, địch mạnh theo cấp người chơi, hạ địch chỉ ra vàng, XP chỉ khi thắng đợt tối thiểu 5%. Chỉ học triết lý thiết kế địch của PvZ2 (mỗi địch một mánh, almanac, nhịp cờ đợt, tuyến phòng thủ cuối), không copy zombie/tên/hình của PvZ.
