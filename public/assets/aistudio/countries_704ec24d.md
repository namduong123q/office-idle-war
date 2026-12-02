# SPEC TIẾN ĐỘ THEO QUỐC GIA — Văn Phòng Idle (Office Idle War)

> Đội 8 (tiến độ theo quốc gia) — bản spec để đội lập trình áp dụng trực tiếp.
> Yêu cầu gốc của Chu (16:06, 1/12/2026): "không được tung hết bài tẩy ra mà phải theo tiến độ, còn mở rất nhiều công ty mà, cứ mỗi công ty ở từng nước thì thiết kế từng địch và từng quân ta theo đất nước đó, nên chọn những nước đặc trưng"
> Số liệu khớp `balance.md` (khung số liệu chuẩn), `characters.md` (cơ chế nhân vật), `names-en.md` (quy ước tên EN, không chữ "the"), `enemies.md` (hệ địch PvZ2), `pixel-art.md` (màu/sprite/chi nhánh), `desks-zoom.md` (bàn chi tiết + zoom).

---

## 0. TÓM TẮT ĐIỀU HÀNH

- Game có **7 công ty** mở theo thứ tự: **Global Office (công ty chung, khởi đầu) → Việt Nam → Mỹ → Nhật Bản → Trung Quốc → Hàn Quốc → Brazil**. Công ty đầu tiên là văn phòng chung nhất, phổ biến nhất quốc tế: nhân vật mặc đồ công sở chuẩn (vest, sơ mi, cà vạt, váy công sở), không gian hiện đại trung tính, địch là cơ quan thuế chung chung. Việt Nam là nước đặc trưng đầu tiên mở sau Global Office, có quân ta + địch theo nét Việt rõ ràng. Mỗi công ty sau là 1 "thế giới" kiểu PvZ2: quân ta, địch, trùm, cơ chế riêng và không gian riêng theo đất nước đó.
- **Không tung hết bài tẩy**: mỗi công ty chỉ mở dần nhân vật/địch theo cấp công ty (LLv1–15), địch mới giới thiệu từng loại một kèm thẻ giới thiệu + mở trang Almanac, trùm xuất hiện mỗi 5 đợt. Dàn 18 nhân vật hiện tại (Magma Fist, Inkjet Lady, Iron Gate...) thuộc Global Office với đồ công sở chuẩn quốc tế, mở dần LLv1–14; các nước sau mỗi nước có dàn 8 nhân vật đặc trưng riêng.
- **Phân hạng sức mạnh**: mọi nhân vật xếp bậc **Rare → Epic → Legendary → Heroic** (tăng dần; mục 2.6). Bậc cao mạnh hơn hẳn (hệ số chỉ số ×1,0/×1,25/×1,6/×2,2), mở muộn hơn (Rare LLv1–3, Epic LLv4–7, Legendary LLv8–12, Heroic LLv13+); mỗi nước đủ 4 bậc với 1 nhân vật Heroic chủ lực; mỗi nhân vật có điểm **Power** hiển thị.
- Mở nước mới khi công ty hiện tại **đầy 30/30 vị trí** + đủ tiền mua chi nhánh (giá theo mục 2.4). Mỗi công ty có tiền/bàn/đội riêng, chuyển đổi được; cấp toàn cục tiếp tục tăng.
- Độ khó nối tiếp bằng hệ số quốc gia (CTF): địch, quân ta, bàn và giá cả cùng nhân theo CTF nên nhịp chơi mỗi nước giống nhau nhưng số liệu lớn dần — nước mới không dễ oan, không khó oan.

---

## 1. NGUYÊN TẮC TIẾN ĐỘ — KHÔNG TUNG HẾT BÀI TẨY

1. **Mỗi quốc gia là 1 thế giới riêng** (như PvZ2: mỗi thế giới có cây/zombie/cơ chế riêng). Sang nước mới là học lại nhịp mới: địch mới, quân mới, cơ chế mới — nhưng giữ nguyên luật cốt lõi (mua bàn → tuyển người → thủ đợt thuế → thắng đợt nhận XP/vàng).
2. **Mở khóa theo cấp công ty (LLv)**: trong 1 công ty, nhân vật mở ở LLv1–15, địch mới xuất hiện từng loại một ở LLv1/3/4/5/6/7/8/9/10, trùm ở đợt bội số 5 từ LLv5. Không đợt nào giới thiệu 2 loại địch mới cùng lúc.
3. **Giới thiệu có hướng dẫn**: địch mới lần đầu xuất hiện có thẻ "New enemy: …" + mở trang Almanac (theo `enemies.md` mục 7); nhân vật mới mở khóa có thẻ "New hero" trong Tuyển Dụng. Người chơi luôn biết cái mới sắp tới nhờ hộp đợt thuế xem trước đội hình địch.
4. **Mục tiêu ngắn hạn 1–2 cấp có cái mới**: cứ 1–2 LLv là mở 1 nhân vật hoặc 1 loại địch hoặc 1 pet/trang bị bàn. Mục tiêu dài hạn: đầy 30 vị trí → mở nước mới.
5. **Đội riêng từng công ty**: nhân vật của nước này không chuyển sang nước khác (mỗi công ty tuyển đội của nước đó). Kiến thức (Almanac), danh hiệu sưu tập và cấp toàn cục là chung. Arena dùng base + đội của công ty đang chọn làm đội hình phòng thủ.
6. **Địch cũ vẫn xuất hiện ở nước sau dưới dạng biến thể nước đó** (cùng mánh, khác hình/tên/cơ chế phụ), để người chơi dùng lại kiến thức khắc chế nhưng vẫn phải thích nghi cơ chế riêng của nước.

---

## 2. KHUNG SỐ LIỆU CHUNG

### 2.1. Cấp: LLv (cấp công ty) và cấp toàn cục

- **LLv (Local Level)**: cấp của từng công ty, 1–15. XP thắng đợt trong công ty nào cộng vào LLv của công ty đó. XP cần: `XPcần(LLv) = round(100 × 1.28^(LLv−1))` (như `balance.md`). XP thắng đợt: công thức `balance.md` mục 4.2, thay `L` bằng **EL** (mục 2.2), vẫn đảm bảo tối thiểu 5% XP cấp; thua đợt 0 XP.
- **Cấp toàn cục (GL)**: `GL = max over các công ty (15 × chỉ_số_công_ty + LLv)` với chỉ_số_công_ty: Global Office 0, Việt Nam 1, Mỹ 2, Nhật 3, Trung 4, Hàn 5, Brazil 6. GL hiển thị trên HUD chính, dùng cho Arena/Bot Battle ghép trận.
- Sau LLv15: công ty vào **Mastery** — mỗi lần thắng đợt trùm ở LLv15 nhận 1 sao Mastery (tối đa 5 sao/công ty), mỗi sao +2% vàng đợt ở công ty đó (trần +10%), không mở thêm nhân vật.

### 2.2. Cấp địch (EL) và hệ số quốc gia (CTF)

Mỗi công ty có **độ lệch cấp địch (offset)**: Global Office 0 · Việt Nam 10 · Mỹ 20 · Nhật 30 · Trung 40 · Hàn 50 · Brazil 60.

```
EL (cấp địch)        = offset + LLv
CTF (hệ số quốc gia) = 1.16^offset
Hệ số bàn (CTF_d)    = 1.12^offset
```

| Công ty | Global Office | Việt Nam | Mỹ | Nhật Bản | Trung Quốc | Hàn Quốc | Brazil |
|---|---|---|---|---|---|---|---|
| Offset | 0 | 10 | 20 | 30 | 40 | 50 | 60 |
| CTF | 1 | 4,4 | 19,5 | 86 | 380 | 1.677 | 7.400 |
| CTF_d | 1 | 3,1 | 9,6 | 30 | 93 | 289 | 899 |

- Mọi công thức địch của `enemies.md`/`balance.md` dùng **EL** thay cho `L`: máu địch `45 × hệ_số_loại × 1.16^(EL−1)`, phá bàn `6 × hệ_số × 1.12^(EL−1)`, số địch `min(40, 4 + floor(1.2 × (LLv−1)))` (số lượng theo LLv, không theo EL, để đợt đầu mỗi nước vẫn ít địch), vàng `6 × 1.15^(EL−1) × hệ_số_loại`.
- **Chỉ số nhân vật** trong spec này ghi ở dạng **gốc Global-equivalent** (khung `balance.md` mục 3.2); khi vào game nhân với **CTF** của nước đó: `HP/ATK/$/s thực = gốc × CTF`. Tăng trưởng theo cấp nhân vật giữ nguyên `balance.md`: máu ×1.12^(Lv−1), sát thương ×1.11^(Lv−1), $/s ×1.10^(Lv−1), chí mạng +0,5%/cấp (trần 60%), cấp nhân vật tối đa 20. Sếp mỗi công ty ra `1 × CTF` $/s.
- **Bàn**: máu bàn `round(120 × CTF_d × 1.45^(b−1))`; hệ số $/s theo cấp bàn ×1,00→×1,72 như `balance.md`. Giá bàn/nâng cấp/tuyển/nâng nhân vật: công thức `balance.md` nhân thêm **CTF**. Giá gốc nhân vật trong spec này ghi ở dạng Global-equivalent; giá thực = `round(giá_gốc × hệ_số_giá_bậc × CTF × 1.16^(số nhân vật đang có trong công ty))` (hệ số giá bậc ở mục 2.6).
- **Trần nội tại/cộng hưởng**: giữ trần cứng `balance.md` mục 7.1 ($/s +60%, sát thương +50%, chí mạng 60%, vàng +40%, giảm giá −25%, giảm sát thương nhận 60%). Nội tại lên bậc ở cấp nhân vật 5 và 10; số liệu nội tại trong spec ghi **bậc 1**, bậc 2 = ×1,6, bậc 3 = ×2,6 (làm tròn, vẫn chịu trần).

### 2.3. Chỉ số gốc theo vai trò (khung balance.md)

| Vai trò | Máu | ATK | Tốc độ đánh | Tầm | $/s | Chí mạng |
|---|---|---|---|---|---|---|
| Fighter | 140 | 14 | 1,25/s | 1 | 3,0 | 10% |
| Shooter | 90 | 11 | 1,43/s | 4 | 3,4 | 15% |
| Mage | 80 | 18 (lan 60% bán kính 1 ô) | 0,71/s | 3,5 | 3,8 | 10% |
| Support | 100 | 6 (+hồi 8 máu/s) | 1,0/s | 3 | 3,2 | 5% |
| Tank | 320 | 9 | 1,0/s | 1 (đi tuần) | 2,2 | 5% |
| Assassin | 95 | 16 | 1,82/s | 1 (lướt) | 3,6 | 30% |

Nhân vật từng nước lệch ±15% quanh chỉ số gốc vai trò (ghi cụ thể trong bảng từng nước). Mana/stack/đòn cường hóa theo `characters.md` mục 1.3–1.4 và `enemies.md`: mana +8/đòn trúng, +5/đòn bị đánh, +2/giây khi đánh; stack tối đa 5, mỗi stack +6% sát thương thường +10% tốc độ tích mana, đủ 5 stack đòn thường kế là đòn cường hóa ×2 (Assassin ×2,5 chắc chắn chí mạng; Support cường hóa = hồi diện rộng; Tank cộng stack khi chặn đòn).

### 2.4. Mở công ty nước mới

| Mở công ty | Điều kiện | Giá (trả bằng tiền công ty hiện tại) |
|---|---|---|
| Việt Nam | Global Office đầy 30/30 vị trí | $50.000 |
| Mỹ | Việt Nam đầy 30/30 vị trí | $220.000 (50.000 × 4,4) |
| Nhật Bản | Mỹ đầy 30/30 vị trí | $975.000 (50.000 × 19,5) |
| Trung Quốc | Nhật đầy 30/30 vị trí | $4.300.000 (50.000 × 86) |
| Hàn Quốc | Trung đầy 30/30 vị trí | $19.000.000 (50.000 × 380) |
| Brazil | Hàn đầy 30/30 vị trí | $83.900.000 (50.000 × 1.677) |

Công thức chung: `GiáChiNhánh = round(50.000 × CTF_công_ty_hiện_tại)`. Công ty mới bắt đầu: sếp ra `1 × CTF` $/s, tiền $0, lãnh địa 5×5, đợt thuế đầu sau 60 giây (nhịp khởi đầu giống Global Office để người chơi làm quen địch nước mới), Tank đầu tiên giá `50 × CTF` mua được ở giây 50, thắng đợt đầu tặng Fighter của nước đó. Mỗi chi nhánh đã mở cộng +5% $/s toàn cục (tối đa +15%, theo `balance.md`).

### 2.5. Thống nhất xung đột giữa các spec cũ

- Chỉ số nhân vật VN: lấy khung `balance.md` (Tank 320 máu, $/s 2,2 — khớp mô phỏng 60 giây), không lấy số lệch của `characters.md` (260 máu). Chiêu/nội tại/stack giữ theo `characters.md` + `names-en.md`.
- Giá tuyển: dùng công thức `balance.md` (`giá_gốc × 1.16^(số nhân vật đang có)`, nhân thêm CTF); bỏ quy tắc bản sao ×1,5 của `characters.md` (hệ số 1,16 đã làm bản sao đắt dần). Tên bản sao thêm hậu tố số, đổi tên được.
- Trần nội tại: dùng trần `balance.md` (+60% $/s), không dùng trần +120% của `characters.md`.

### 2.6. Phân hạng sức mạnh: Rare → Epic → Legendary → Heroic

Mọi nhân vật (và pet) có 1 bậc sức mạnh. Bậc quyết định khung màu, hệ số chỉ số, hệ số giá và khoảng cấp mở khóa trong công ty đó:

| Bậc | Khung | Hệ số chỉ số | Hệ số giá tuyển | Mở khóa (LLv trong công ty) |
|---|---|---|---|---|
| **Rare** | Xanh dương | ×1,0 | ×1 | LLv1–3 |
| **Epic** | Tím | ×1,25 | ×1,5 | LLv4–7 |
| **Legendary** | Cam/vàng | ×1,6 | ×2,5 | LLv8–12 |
| **Heroic** | Đỏ ánh kim | ×2,2 | ×4 | LLv13+ |

Quy tắc áp dụng:

- **Chỉ số trong bảng từng nước là chỉ số gốc trước bậc.** Chỉ số thực cấp 1 = `chỉ số bảng × hệ số bậc × CTF` (áp cho HP, ATK, $/s, hồi máu/s; tốc độ đánh và chí mạng giữ nguyên như bảng). Sau đó tăng trưởng theo cấp nhân vật như `balance.md` (máu ×1.12^(Lv−1) v.v.). Ví dụ: Coffee Storm (Heroic) HP 88 → 194, ATK 27 → 59,4 ở Global Office cấp 1.
- **Giá tuyển thực tế** = `round(giá gốc bảng × hệ số giá bậc × CTF × 1.16^(số nhân vật đang có trong công ty))`. Giá nâng cấp nhân vật nhân thêm hệ số giá bậc (bậc cao nâng cấp đắt hơn).
- **Mỗi nước đủ 4 bậc, đúng 1 nhân vật Heroic chủ lực** (Global Office có 2 Heroic vì dàn 18 nhân vật). Bố cục chuẩn nước đặc trưng: Rare = Tank + Fighter (tặng đợt đầu) + Shooter + Support; Epic = Mage + Assassin; Legendary = ace 1 (LLv9–10); Heroic = ace 2 (LLv13).
- **Điểm Power** (hiển thị trên thẻ Tuyển Dụng, khung thuộc tính và bảng Đội):

```
Power_gốc = round( (HP×0,5 + ATK×TốcĐộĐánh×10 + $/s×20 + ChíMạng%×3 + HồiMáu/s×4) × hệ số bậc )
Power     = round( Power_gốc × 1.12^(cấp nhân vật −1) × CTF )
```

  Power_gốc ghi trong bảng từng nước (cấp 1, trước CTF). **Tổng Power đội** = tổng Power mọi nhân vật đang ngồi bàn + pet ×0,5. Hộp xem trước đợt thuế hiển thị Tổng Power đội so với **Power đợt địch** = `round(Σ (máu địch ×0,5 + phá bàn/giây ×8))` để người chơi cảm nhận độ khó bằng con số (vẫn giữ nhãn Nhẹ/Vừa/Khó/Rất khó của `enemies.md`).
- **Hiển thị bậc**: viền khung thẻ Tuyển Dụng + viền khung thuộc tính + chấm màu cạnh tên trong bảng Đội theo màu bậc; sprite nhân vật Legendary/Heroic thêm hiệu ứng hào quang nhẹ cùng màu bậc khi đứng ở base (không che chỉ số). Pet cũng có bậc (khung màu + hệ số chỉ số/giá như nhân vật).
- Bậc **không** thay đổi khi nâng cấp nhân vật; nội tại lên bậc 2/3 ở cấp nhân vật 5/10 như cũ, vẫn chịu trần `balance.md`.

---

## 3. BẢY CÔNG TY — THỨ TỰ MỞ VÀ LÝ DO CHỌN

| # | Công ty | Offset / CTF | Lý do chọn (đặc trưng + thị trường) | Cơ chế riêng |
|---|---|---|---|---|
| 1 | **Global Office** | 0 / 1 | Công ty khởi đầu chung nhất, phổ biến nhất quốc tế: văn phòng hiện đại trung tính, đồ công sở chuẩn — người chơi nước nào cũng hiểu ngay | **Coffee Break** — mỗi 30 giây mọi nhân vật đang đánh +10 mana (dạy hệ mana) |
| 2 | **Việt Nam** | 10 / 4,4 | Nước của Chu, nước đặc trưng đầu tiên: phin cà phê, áo dài, xe máy, nón lá, đèn lồng Hội An | **Motorbike Rush Hour** — địch xe máy zigzag, còi xe tăng tốc theo đợt |
| 3 | **Mỹ** | 20 / 19,5 | Thị trường game lớn nhất; IRS, Wall Street, drone, bóng chày — nhận diện toàn cầu | **Air Superiority** — địch bay + nhảy dù nhiều, Shooter/Mage lên giá |
| 4 | **Nhật Bản** | 30 / 86 | Văn hóa game/anime mạnh nhất châu Á; robot, samurai, kaiju, sumo | **Synchronized Precision** — địch robot kháng làm chậm, đánh đồng loạt theo nhịp |
| 5 | **Trung Quốc** | 40 / 380 | Thị trường khổng lồ; rồng, pháo, đèn lồng, trà, Vạn Lý Trường Thành | **Burn** — địch đốt bàn cháy theo thời gian, Support dập lửa |
| 6 | **Hàn Quốc** | 50 / 1.677 | K-pop + esports + công nghệ; thị trường mobile hàng đầu | **Hack & Lock** — địch hacker khóa màn hình bàn, Support giải khóa |
| 7 | **Brazil** | 60 / 7.400 | Đại diện Nam Mỹ; carnival, bóng đá, cà phê, rừng nhiệt đới — màu sắc rực nhất | **Samba Beat** — địch tăng tốc theo nhịp trống, phải canh thời điểm tung chiêu |

Dự phòng mở rộng sau Brazil (công ty 8–9, chưa làm): **Ai Cập** (kim tự tháp, xác ướp địch đào hầm cát, bọ hung) và **Ấn Độ** (Holi màu sắc, gia vị cay, voi địch). Brazil được chọn trước Ai Cập/Ấn Độ vì cơ chế nhịp trống + bóng đá + cà phê cho gameplay khác biệt rõ nhất và phủ thị trường Nam Mỹ mà các nước đầu chưa có.

Global Office có **18 nhân vật** (3/vai trò, dàn hiện tại) mở dần LLv1–14. Mỗi nước đặc trưng (Việt Nam → Brazil): **8 nhân vật** (6 core phủ đủ 6 vai trò + ace Legendary LLv9–10 + ace Heroic LLv13), **6 loại địch + 1 trùm** (3 giai đoạn), **1 pet nước**, 1 cơ chế riêng.

---

## 4. GLOBAL OFFICE — CÔNG TY KHỞI ĐẦU CHUNG (offset 0, CTF 1)

Công ty văn phòng chung nhất, phổ biến nhất quốc tế: nhân vật mặc **đồ công sở chuẩn** (vest, sơ mi, cà vạt, váy công sở, giày tây), văn phòng hiện đại trung tính (kính, navy/be, màn hình số liệu), địch là cơ quan thuế chung chung. Không chi tiết văn hóa riêng của nước nào — đây là nơi người chơi học toàn bộ luật cốt lõi trước khi sang các nước đặc trưng.

**Cơ chế riêng — Coffee Break:** mỗi 30 giây (mana chỉ tích trong đợt đánh) mọi nhân vật đang đánh +10 mana, hiện biểu tượng cốc cà phê + chữ "+10 mana". Cơ chế dạy người chơi giá trị của chiêu mà không phá cân bằng (tối đa +20 mana/đợt 60 giây đánh nhau).

### 4.1. Quân ta Global Office — 18 nhân vật (dàn hiện tại, đồ công sở chuẩn)

Chỉ số theo khung mục 2.3 (đã hiệu chỉnh khớp mô phỏng 60 giây của `balance.md`), ghi ở dạng gốc trước bậc — chỉ số thực = bảng × hệ số bậc (mục 2.6); giá thực = giá gốc × hệ số giá bậc ×1,16^(đã có). Chiêu/nội tại/cường hóa giữ nguyên `names-en.md`; bảng dưới ghi tóm tắt để lập trình tra nhanh.

| Nhân vật (tên thật) | Vai trò | Bậc | HP/ATK/Tốc độ/$/s/Crit | Power gốc | Giá gốc | LLv | Chiêu | Nội tại (bậc 1) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Iron Gate** (Vic) | Tank | Rare | 320/9/1,0/2,2/5% | 309 | $50 | 1 | Gate Shield: hút địch 3 ô đánh mình 4s, địch chạm khiên nhận 120% ATK | Gate Watch: hạ địch +20% vàng; giảm 10% sát thương nhận |
| **Magma Fist** (Kai) | Fighter | Rare | 140/14/1,25/3,0/10% | 335 | Miễn phí (thắng đợt đầu) | 1 | Eruption Rush: lao đấm 180% ATK + đẩy lùi 1 ô | Burning Drive: +15% $/s; khi đánh +10% tốc độ đánh |
| **Inkjet Lady** (Lena) | Shooter | Rare | 90/11/1,43/3,4/15% | 315 | $120 | 2 | Print Barrage: 5 tờ giấy ×120% ATK | Deal Closer: +12% $/s; 15% in thêm tờ phụ 50% ATK |
| **Warm Heart** (Tina) | Support | Rare | 100/6/1,0/3,2/5% (hồi 8/s) | 221 | $250 | 3 | Full Benefits: hồi 60 máu bán kính 3 ô +20% tốc độ đánh 5s | Team Care: đồng đội 2 ô hồi 1,5 máu/s khi đánh; bàn kề +8% $/s |
| **Iron Stapler** (Bruno) | Fighter | Epic | 155/13/1,15/3,1/8% | 391 | $450 | 4 | Binder Slam: 160% ATK diện 1 ô + choáng 1s | Heavy Hands: bàn mình +20% máu bàn; 10% choáng địch 0,5s |
| **Ledger Witch** (Hazel) | Mage | Epic | 80/18/0,71/3,8/10% | 342 | $700 | 5 | Ledger Blast: 220% ATK bán kính 2 ô + chậm 30% 3s | Golden Ledger: giảm giá nâng cấp 5%; chiêu thêm sát thương = 2% vàng đang có (tối đa +60%) |
| **Silent Blade** (Nash) | Assassin | Epic | 95/16/1,82/3,6/30% | 626 | $900 | 6 | Weakpoint Dash: 240% ATK chắc chắn chí mạng vào địch yếu máu nhất 4 ô | Finisher: +25% sát thương lên địch dưới 30% máu; hạ địch hồi 6 mana |
| **Timber Wall** (Boris) | Tank | Epic | 380/10/0,9/2,4/6% | 432 | $1.000 | 6 | Plank Slam: 170% ATK diện 1,5 ô + đẩy lùi 1 ô | Living Wall: bàn 2 ô quanh +25% máu bàn; chặn đòn hồi 3 máu |
| **Color Rain** (Pippa) | Shooter | Epic | 88/12/1,35/3,6/18% | 415 | $1.500 | 6 | Pencil Rain: 200% ATK bán kính 2 ô | Brand Aura: bàn kề +8% $/s; đòn thường làm chậm địch 10% 2s |
| **Tea Lady** (Daisy) | Support | Epic | 110/7/0,95/3,4/6% (hồi 10/s) | 309 | $2.200 | 7 | Calming Brew: địch 3 ô chậm 50% 4s, đồng đội hồi 45 | Soothing Aura: địch 3 ô quanh giảm 8% tốc độ phá bàn; thắng đợt +10% vàng thưởng |
| **Ink Painter** (Iris) | Mage | Legendary | 76/20/0,65/4,0/12% | 454 | $3.200 | 8 | Color Flood: 190% ATK bán kính 2,5 ô + địch giảm 25% phá bàn 4s | Muse Spark: đòn trúng hồi 4 mana cho đồng đội gần nhất; +10% $/s |
| **Neon Scissors** (Gabe) | Assassin | Legendary | 92/17/1,9/3,9/32% | 869 | $4.500 | 9 | Scissor Vortex: 3 nhát ×80% ATK diện 1 ô | Fast Hands: tốc độ đánh +8%; +10% $/s |
| **Cold Ruler** (Silas) | Fighter | Legendary | 135/19/1,3/3,6/16% | 695 | $6.500 | 9 | Triple Measure: 3 nhát ×90% ATK vào địch mạnh nhất 2 ô | Cold Calculation: chí mạng +8%; hạ địch +10% vàng |
| **Steel Umbrella** (Walter) | Tank | Legendary | 400/12/0,8/2,8/7% | 597 | $9.000 | 10 | Umbrella Aegis: vùng khiên 2 ô 5s, đồng đội+bàn giảm 50% sát thương nhận, địch trong vùng nhận 100% ATK/giây | Old Guardian: toàn công ty +5% $/s; máu dưới 30% giảm thêm 20% sát thương nhận |
| **Violet Shot** (Vera) | Shooter | Legendary | 92/17/1,3/4,2/24% | 677 | $12.000 | 10 | Paper Sniper: phát bắn xuyên mọi địch đường thẳng, 280% ATK, chắc chắn chí mạng | Apex Aim: +20% sát thương lên địch trên 70% máu; thắng đợt +8% vàng thưởng |
| **Bright Mentor** (Anna) | Support | Legendary | 110/10/0,85/4,0/9% (hồi 16/s) | 498 | $16.000 | 11 | Inspiring Lecture: đồng đội 4 ô +30% sát thương, +20% tốc độ đánh 6s, hồi 80 | Mentor Light: đồng đội 2 ô cộng stack nhanh +10%; thuê nhân vật mới giảm 5% giá |
| **Coffee Storm** (Jasmine) | Mage | Heroic | 88/27/0,62/4,8/16% | 782 | $22.000 | 13 | Espresso Vortex: bão cà phê 300% ATK bán kính 3 ô + hút địch về tâm 1 ô | Zen Brew: hồi mana +25%; dùng chiêu hồi máu bản thân = 15% sát thương chiêu |
| **Final Stroke** (Noah) | Assassin | Heroic | 96/23/1,85/4,1/40% | 1.486 | $30.000 | 14 | Decisive Stroke: sau lưng địch máu cao nhất 5 ô, 320% ATK + giảm 30% giáp địch 4s | Keen Eye: chí mạng +10%; chí mạng hạ địch +15% vàng |

Trang phục Global Office: vest/sơ mi/cà vạt/váy công sở chuẩn quốc tế cho cả 18 nhân vật (màu vai trò theo `pixel-art.md` giữ nguyên, phụ kiện trung tính: thẻ nhân viên, cặp tài liệu, tai nghe). Tên thật trong hồ sơ giữ nguyên `names-en.md`.

**Pet Global Office** (giữ nguyên `names-en.md`): Pepper (chó, **Rare**, $300, LLv3), Biscuit (mèo, **Epic**, $500, LLv4), Pico (vẹt, **Legendary**, $1.800, LLv7), Atlas (rùa, **Heroic**, $4.000, LLv10). Pet mua ở công ty nào ở công ty đó; chỉ số pet nhân CTF của công ty mua.

### 4.2. Địch Global Office — 12 loại trong `enemies.md`, mở dần theo LLv

| LLv | Địch mới | Mánh | Khắc chế |
|---|---|---|---|
| 1 | Tax Collector | Dồn nhóm phá bàn | Mage diện rộng |
| 3 | Tax Sprinter | Nhanh nhắm sếp, kháng chậm 50% | Tank chặn lối, Shooter |
| 4 | Armored Auditor | Giáp 2 lớp nứt 3 bậc | Đòn cường hóa + chiêu xuyên giáp |
| 5 | Morale Officer, Paper Shield Auditor, **Chief Tax Inspector (trùm)** | Hồi máu địch / khiên giấy vỡ nổi điên | Assassin giết Morale trước; Fighter/Mage xuyên khiên |
| 6 | Desk Wrecker + Tinh Anh | Đập lan + ném Mini Sprinter | Tank hút đòn + làm chậm |
| 7 | Red Tape Binder, Tax Drone | Trói 3s / bay trên cao | Assassin giết Binder; Shooter bắn Drone |
| 8 | Shadow Auditor | Tàng hình + nhảy qua bàn | Tank tuần vòng trong, Mage diện rộng |
| 9 | Tunnel Auditor | Đào hầm chui cách sếp 2 ô | Tank phát hiện, Mage nổ ụ đất |
| 10 | Mirror Auditor | Phản vật ném | Fighter/Assassin/Mage |
| 11–12 | Trùm xoay vòng (Grand Auditor, Revenue Marshal, Penalty Director) | 3 giai đoạn | Đội đủ 6 vai trò |

Chỉ số/chiêu/nội tại/điểm đợt/ngân sách đợt/độ khó: nguyên văn `enemies.md` (EL = LLv ở Global Office). Tuyến phòng thủ cuối Emergency Shredder 4 phía như `enemies.md` mục 10. Các nước sau dùng lại các mánh này dưới dạng biến thể đặc trưng + cơ chế riêng (mục 5–10).

### 4.3. Không gian Global Office

Văn phòng hiện đại trung tính quốc tế: sàn be/kem `#E4D5B8`, tường kính cyan + gờ navy, màn hình số liệu tường sau, bàn trắng/xám chuẩn, ghế công thái học đen, máy pha cà phê máy (không phin), bảng trắng, máy in, tủ hồ sơ; bàn sếp có **biểu tượng địa cầu** thay cờ quốc gia. Trang phục: vest, sơ mi, cà vạt, váy công sở, thẻ nhân viên đeo cổ. Đồ bàn theo `desks-zoom.md` (12 món/vai trò + 2 món cá nhân), toàn bộ là đồ văn phòng phổ biến toàn cầu.

---

## 5. VIỆT NAM — NƯỚC ĐẶC TRƯNG ĐẦU TIÊN (offset 10, CTF 4,4 · CTF_d 3,1)

**Mở khóa:** Global Office đầy 30/30 + $50.000. Việt Nam là nước của Chu nên mở đầu tiên trong các nước đặc trưng, với nét Việt rõ ràng không lẫn Global Office: phin cà phê, áo dài, xe máy, nón lá, đèn lồng Hội An, rối nước, trâu vàng.

**Cơ chế riêng — Motorbike Rush Hour:** địch xe máy (Motorbike Auditor) chạy zigzag đổi làn mỗi 2 giây, nhận giảm 20% sát thương từ đòn thường dạng vật ném khi đang zigzag (cận chiến + diện rộng gây đủ). Tại giây 20 và 40 của mỗi đợt, tiếng còi xe vang (báo trước 1 giây): mọi Motorbike Auditor +50% tốc độ trong 2 giây. Người chơi khắc chế bằng Tank hút đòn chặn làn + Mage nổ diện rộng tại điểm zigzag tụ lại.

### 5.1. Quân ta Việt Nam — 6 core + 2 ace

Chỉ số ghi dạng gốc Global-equivalent (nhân hệ số bậc mục 2.6 rồi ×4,4 khi vào game), giá thực = giá gốc × hệ số giá bậc ×4,4 ×1,16^(đã có).

| Nhân vật (tên thật) | Vai trò | Bậc | HP/ATK/Tốc độ/$/s/Crit | Power gốc | Giá gốc | LLv | Vũ khí / hình dáng | Chiêu | Nội tại (bậc 1) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Bamboo Wall** (Đức) | Tank | Rare | 340/9/1,0/2,3/5% | 321 | $50 | 1 | Khiên tre + nón lá; sơ mi, khăn rằn | Bamboo Barricade: dựng hàng tre 3 ô chặn địch 4s, địch chạm tre nhận 100% ATK/giây + chậm 20% | Village Guard: hạ địch +20% vàng; bàn 2 ô quanh +20% máu bàn |
| **Bamboo Strike** (Tuấn) | Fighter | Rare | 146/15/1,3/3,1/12% | 366 | Miễn phí (thắng đợt đầu) | 1 | Gậy tre võ thuật; áo bà ba cách tân | Bamboo Cyclone: xoay gậy 200% ATK diện 1,5 ô + đẩy lùi 1 ô | Village Spirit: +15% $/s; đòn thứ 3 liên tiếp vào cùng địch +35% sát thương |
| **Lotus Fan** (Linh) | Shooter | Rare | 88/12/1,45/3,6/17% | 341 | $150 | 2 | Quạt sen + cánh sen giấy; áo dài hồng | Lotus Petal Storm: 7 cánh sen ×105% ATK, địch trúng chậm 15% 2s | Graceful Trade: +12% $/s; đòn thường 20% nảy sang địch thứ hai 50% ATK |
| **Phin Lady** (Mai) | Support | Rare | 102/6/1,0/3,4/6% (hồi 9/s) | 233 | $300 | 3 | Phin cà phê + ly đá; áo dài xanh | Phin Drip Heal: hồi 70 máu bán kính 3 ô + đồng đội +20 mana | Morning Coffee: đồng đội 2 ô hồi mana +15%; bàn kề +8% $/s |
| **Lantern Witch** (Thảo) | Mage | Epic | 76/20/0,7/4,1/12% | 370 | $800 | 5 | Đèn lồng Hội An phát sáng; áo dài vàng | Lantern Festival: đèn lồng nổ 240% ATK bán kính 2,5 ô, địch bị lóa giảm 20% tốc độ đánh 3s | Festival Light: hồi mana +20%; chiêu để lại ánh đèn 3s, địch trong vùng nhận +10% sát thương |
| **Bamboo Dart** (Huy) | Assassin | Epic | 92/17/1,9/3,8/34% | 684 | $1.000 | 6 | Phi tiêu tre; áo đen, khăn bịt mặt | Silent Dart: lướt tới địch yếu máu nhất 4 ô, 260% ATK chắc chắn chí mạng + địch trúng độc tre 3s (10% ATK/giây) | Night Market: +30% sát thương lên địch bị làm chậm; hạ địch +12% vàng |
| **Golden Buffalo** (Sơn) | Fighter ace | Legendary | 165/20/1,2/3,9/16% | 718 | $8.000 | 10 | Trâu vàng húc + chuông đồng; áo nâu vàng | Buffalo Charge: lao húc xuyên hàng 3 ô, 260% ATK + choáng 1s | Harvest Gold: +18% $/s; hạ địch 15% cơ hội rơi thêm vàng +20% |
| **Water Dragon** (Hà) | Mage ace | Heroic | 86/26/0,62/4,7/15% | 755 | $20.000 | 13 | Rối nước rồng bay quanh; áo dài xanh ngọc | Water Dragon Dance: rồng nước 310% ATK bán kính 3 ô, địch bị cuốn chậm 40% 3s | River Blessing: hồi mana +25%; chiêu hồi máu bàn yếu nhất = 20% sát thương chiêu |

**Pet Việt Nam — Vang (chó vàng, Epic):** tốc độ 2,5 ô/s, sát thương 9, máu 100 (×CTF), $600 gốc, LLv4. Nội tại **Loyal Bark**: mỗi 12 giây sủa: địch 2 ô quanh chậm 20% 2s; cắn Motorbike Auditor gây thêm 40% sát thương.

### 5.2. Địch Việt Nam — đoàn kiểm tra phố phường

Chỉ số: hệ số so với Tax Collector gốc (máu 45 · phá bàn 6/giây · Char DPS 4 · tốc độ 0,9). Máu thực = `45 × hệ_số_máu × 1.16^(EL−1)`, EL = 10 + LLv.

| Địch | Vai trò/mánh | Hệ số máu/phá bàn/tốc độ | Vàng × | LLv | Nội tại + chiêu (hồi chiêu) | Điểm yếu / khắc chế |
|---|---|---|---|---|---|---|
| **Street Auditor** | Cơ bản phá bàn | 1,0 / 1,0 / 0,92 | 1,0 | 1 | Dồn nhóm +5% phá bàn/con cùng bàn (tối đa +20%); Stamp Slam ×2 (8s) | Mage diện rộng |
| **Motorbike Auditor** | Nhanh zigzag nhắm sếp | 0,7 / 0,8 / 1,5 | 1,4 | 3 | Zigzag đổi làn mỗi 2s: giảm 20% sát thương vật ném đơn khi zigzag; Rush Hour giây 20/40: +50% tốc độ 2s | Tank hút đòn chặn làn; Mage diện rộng; Vang cắn +40% |
| **Bamboo Auditor** | Giáp tre 2 lớp | 2,4 / 1,2 / 0,72 | 1,8 | 4 | Giáp tre giảm 25% đòn thường, nứt 3 bậc; vỡ giáp nhận +20% sát thương | Cường hóa + chiêu xuyên giáp |
| **Conical Auditor** | Nón lá khiên, vỡ nón nổi điên | 1,7 / 1,0 / 0,82 | 1,9 | 5 | Nón lá phía trước chắn 100% vật ném (máu nón 40% máu tối đa); nón vỡ: tốc độ ×1,8 trong 5s | Cận chiến/Mage xuyên nón; làm chậm lúc nổi điên |
| **Lantern Auditor** | Bay đèn lồng | 1,1 / 0,9* / 1,05 | 2,2 | 7 | Bay: chỉ tầm xa đánh trúng; hào quang đèn: địch mặt đất dưới đèn +10% tốc độ | Shooter/Mage; giết Lantern trước |
| **Water Puppet Auditor** | Rối nước tách đôi | 1,6 / 0,9 / 0,85 | 2,6 | 9 | Chết thì tách thành 2 Mini Puppet (máu 25% gốc, phá bàn 3/giây, vàng ×0,5) | Mage diện rộng diệt cả cụm; Assassin giết rối lớn từ xa |

\* Lantern Auditor phá bàn sếp khi hạ xuống.

**Trùm Việt Nam — Saigon Commissioner** (đợt bội số 5 từ LLv5): máu gốc 680 (×1.16^(EL−1)), phá bàn 22/giây gốc. Giai đoạn 1 (100–70%): mỗi 10s còi xe gọi 2 Motorbike Auditor. Giai đoạn 2 (70–40%): khiên nón lá 20% máu + gọi 2 Lantern Auditor mỗi 14s. Giai đoạn 3 (<40%): **Buffalo Charge** — lao húc diện rộng 3 giây phá bàn + 50% bàn kề mỗi 8s, đẩy lùi nhân vật 1 ô. Thưởng vàng + rương như trùm Global.

### 5.3. Không gian Việt Nam

Sàn gạch bông be + thảm đỏ/vàng, gờ xanh lá đậm, đèn lồng Hội An treo góc, tranh phố cổ pixel trên tường sau, xe máy mini dựng góc phòng (trang trí), nón lá treo tường; bàn có phin cà phê, ly trà đá, bánh mì mini (Support/Fighter), quạt sen; cờ Việt Nam nhỏ trên bàn sếp (đỏ, sao vàng 3×3). Trang phục: áo dài cách tân (Shooter/Support/Mage nữ), sơ mi + nón lá (Tank), áo bà ba cách tân (Fighter). Sếp cà vạt đỏ, ghim sao vàng nhỏ.

---

## 6. MỸ — CÔNG TY 3 (offset 20, CTF 19,5 · CTF_d 9,6)

**Mở khóa:** Việt Nam đầy 30/30 + $220.000. **Cơ chế riêng — Air Superiority:** địch bay và nhảy dù chiếm tỉ trọng cao; từ LLv5 mỗi đợt có ít nhất 1 nhóm bay/nhảy dù. Shooter/Mage ở vòng trong là bắt buộc; Tank vẫn hút đòn địch mặt đất như thường.

### 6.1. Quân ta Mỹ — 6 core + 2 ace

Chỉ số ghi dạng gốc Global-equivalent (nhân hệ số bậc mục 2.6 rồi ×19,5 khi vào game), giá thực = giá gốc × hệ số giá bậc ×19,5 ×1,16^(đã có).

| Nhân vật (tên thật) | Vai trò | Bậc | HP/ATK/Tốc độ/$/s/Crit | Power gốc | Giá gốc | LLv | Vũ khí / hình dáng | Chiêu | Nội tại (bậc 1) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Star Shield** (Hank) | Tank | Rare | 330/9/1,0/2,3/5% | 316 | $50 | 1 | Khiên sao + gậy bóng chày ngắn; mũ lưỡi trai, áo khoác bóng chày | Star Wall: khiên = 50% máu tối đa, hút địch 3 ô 4s, gây 150% ATK quanh mình | Home Guard: hạ địch +20% vàng; đồng đội 2 ô giảm 8% sát thương nhận |
| **Home Run** (Mike) | Fighter | Rare | 145/15/1,2/3,1/12% | 350 | Miễn phí (thắng đợt đầu) | 1 | Gậy bóng chày; áo số 7, mũ ngược | Grand Slam: vung gậy 200% ATK diện 1 ô, địch bị đánh bay lùi 2 ô | Crowd Favorite: +15% $/s; hạ địch hồi 5 mana |
| **Dollar Rain** (Chloe) | Shooter | Rare | 88/12/1,4/3,7/16% | 334 | $150 | 2 | Ném tiền giấy + thẻ tín dụng; vest Wall Street, kính râm | Money Storm: 6 tờ tiền ×110% ATK vào địch trong tầm | Bull Market: +14% $/s; đòn chí mạng +10% vàng từ địch đó |
| **Cheer Captain** (Bella) | Support | Rare | 102/6/1,0/3,4/6% (hồi 9/s) | 233 | $300 | 3 | Bông cổ vũ + loa nhỏ; đồng phục cổ vũ | Pep Rally: đồng đội 3 ô hồi 65 máu +25% tốc độ đánh 5s | Team Spirit US: đồng đội 2 ô +8% tốc độ đánh; bàn kề +8% $/s |
| **Silicon Spark** (Leo) | Mage | Epic | 78/19/0,7/4,0/11% | 356 | $800 | 5 | Laptop phát điện, chip bay quanh; hoodie tech | Circuit Surge: nổ điện 230% ATK bán kính 2 ô + choáng địch bay 2s (rơi xuống đất) | Overclock: hồi mana +20%; chiêu gây thêm 30% sát thương lên địch bay |
| **Shadow Broker** (Vince) | Assassin | Epic | 92/17/1,85/3,7/31% | 659 | $1.000 | 6 | Cặp tài liệu lưỡi dao; vest đen, kính đen | Hostile Takeover: lướt tới địch yếu máu nhất 4 ô, 250% ATK chắc chắn chí mạng | Insider Info: +25% sát thương lên địch bị làm chậm/trói; hạ địch +12% vàng |
| **Bull Rush** (Buck) | Fighter ace | Legendary | 150/20/1,25/3,7/15% | 710 | $7.500 | 9 | Mũ sừng bò + cặp tài liệu; vest Wall Street | Bull Charge: lao húc xuyên hàng 3 ô, 240% ATK + đẩy lùi 2 ô + choáng 0,5s | Bull Market Rush: +18% $/s; đòn lao đầu tiên vào mỗi địch +40% sát thương |
| **Liberty Bell** (Grace) | Tank ace | Heroic | 420/11/0,85/2,7/6% | 826 | $9.000 | 13 | Chuông lớn làm khiên, gõ chuông sóng âm; váy chuông đồng | Bell Toll: sóng âm 180% ATK bán kính 2 ô + địch choáng 1,5s, khiên đồng đội 15% máu 4s | Freedom Ring: toàn công ty +6% $/s; khi dùng chiêu, địch bay bị kéo xuống đất 3s |

**Pet Mỹ — Liberty (đại bàng, Legendary):** bay, tốc độ 3,2 ô/s, sát thương 7, máu 60 (×CTF), $600 gốc, LLv4. Nội tại **Eagle Eye**: tấn công địch bay trước, địch bay nhận +25% sát thương từ Liberty; địch mặt đất bị Liberty đánh trúng giảm 10% tốc độ 2s.

### 6.2. Địch Mỹ — IRS

Chỉ số: hệ số so với Tax Collector gốc (máu 45 · phá bàn 6/giây · Char DPS 4 · tốc độ 0,9). Máu thực = `45 × hệ_số_máu × 1.16^(EL−1)`, EL = 10 + LLv.

| Địch | Vai trò/mánh | Hệ số máu/phá bàn/tốc độ | Vàng × | LLv | Nội tại + chiêu (hồi chiêu) | Điểm yếu / khắc chế |
|---|---|---|---|---|---|---|
| **IRS Agent** | Cơ bản phá bàn | 1,0 / 1,0 / 0,9 | 1,0 | 1 | Paperwork Grind như Collector; Stamp Slam ×2 (8s) | Mage diện rộng |
| **Express Auditor** | Nhanh nhắm sếp | 0,7 / 0,8 / 1,5 | 1,3 | 3 | Kháng chậm 50%; Sprint Burst +60% tốc độ 2s (10s) | Tank chặn lối, Shooter |
| **Armored Agent** | Giáp 2 lớp | 2,2 / 1,2 / 0,72 | 1,6 | 4 | Giáp giảm 25% đòn thường, nứt 3 bậc; Paper Shield 20% máu (12s) | Cường hóa + chiêu xuyên giáp |
| **Drone Swarm** | Bay theo cặp | 0,55 / 0,7* / 1,25 | 1,4 | 5 | Bay cao: chỉ tầm xa đánh trúng; ra theo cặp 2 con cùng điểm đợt 3 | Shooter/Mage; Silicon Spark choáng rơi |
| **Subpoena Sniper** | Tầm xa ném trát | 1,2 / 0,33 / 0,8 | 1,8 | 6 | Trát trúng giảm 10% tốc độ đánh 2s (cộng dồn 3); Form Volley (11s) | Tank áp sát, Assassin |
| **Parachute Auditor** | Nhảy dù sau hàng bàn | 1,3 / 1,0 / 0,85 | 2,2 | 8 | Nhảy dù từ mép trên, đáp cách sếp 3 ô; khi đáp choáng nhân vật kề 0,5s | Shooter canh vòng trong; Tank vòng trong hút đòn |

\* Drone Swarm phá bàn sếp 0,7×6 = 4,2/giây mỗi con khi đã hạ xuống.

**Trùm Mỹ — IRS Commissioner** (đợt bội số 5 từ LLv5): máu gốc 650 (×1,16^(EL−1)), phá bàn 22/giây gốc. Giai đoạn 1 (100–70%): ra lệnh +20% tốc độ phá bàn địch 4 ô mỗi 5s. Giai đoạn 2 (70–40%): gọi 4 Drone Swarm mỗi 12s + khiên 15% máu. Giai đoạn 3 (<40%): **Seize Assets** — đập bàn diện rộng 3 giây phá bàn + 50% bàn kề mỗi 8s, tốc độ +20%. Thưởng: vàng `120 × 1.15^(EL−1)` + rương chắc chắn.

### 6.3. Không gian Mỹ

Sàn xám xanh `#D8DEE8`, gờ navy đậm, máy bán nước đỏ, thảm sao, cờ Mỹ pixel tường sau; nhân vật mũ lưỡi trai/áo khoác bóng chày, bàn có cốc cà phê lớn, bóng chày mini, bảng ticker chứng khoán trên màn hình Shooter/Mage. Sếp cà vạt sọc.

---

## 7. NHẬT BẢN — CÔNG TY 4 (offset 30, CTF 86 · CTF_d 30)

**Mở khóa:** Mỹ đầy 30/30 + $975.000. **Cơ chế riêng — Synchronized Precision:** địch Nhật tấn công đồng loạt theo nhịp: mỗi 5 giây, mọi địch Nhật đang phá bàn/đánh nhân vật đồng loạt ra đòn cùng lúc (nhấp nháy cảnh báo 0,5 giây trước nhịp). Địch robot kháng làm chậm 70% nhưng nhận thêm 30% sát thương từ Mage. Người chơi khắc chế bằng chiêu diện rộng canh nhịp + Tank hút đòn trước nhịp đồng loạt.

### 7.1. Quân ta Nhật Bản — 6 core + 2 ace

Chỉ số ghi dạng gốc Global-equivalent (nhân hệ số bậc mục 2.6 rồi ×86 khi vào game), giá thực = giá gốc × hệ số giá bậc ×86 ×1,16^(đã có).

| Nhân vật (tên thật) | Vai trò | Bậc | HP/ATK/Tốc độ/$/s/Crit | Power gốc | Giá gốc | LLv | Vũ khí / hình dáng | Chiêu | Nội tại (bậc 1) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Sumo Wall** (Daichi) | Tank | Rare | 380/10/0,85/2,4/5% | 338 | $50 | 1 | Tay sumo + khiên gỗ; mawashi văn phòng, khăn hachimaki | Sumo Stamp: dậm đất 170% ATK bán kính 1,5 ô + địch choáng 1s, khiên mình 20% máu 4s | Ring Guard: bàn 2 ô quanh +25% máu bàn; chặn đòn hồi 3 máu |
| **Ronin Slash** (Kenji) | Fighter | Rare | 142/15/1,3/3,0/13% | 365 | Miễn phí (thắng đợt đầu) | 1 | Katana + bàn phím; áo vest, tóc buộc | Iaido Draw: rút kiếm chém xuyên hàng 2 ô, 200% ATK mọi địch trên đường | Bushido: +15% $/s; đòn đầu tiên vào mỗi địch +30% sát thương |
| **Paper Shuriken** (Yuki) | Shooter | Rare | 86/12/1,5/3,5/17% | 344 | $150 | 2 | Shuriken giấy origami; đồng phục học đường văn phòng, nơ lớn | Origami Storm: 7 shuriken ×100% ATK vào địch ngẫu nhiên trong tầm, nảy sang địch kề 50% | Precision Fold: đòn thường 20% nảy sang địch thứ hai 50% ATK; +10% $/s |
| **Shrine Bell** (Aiko) | Support | Rare | 98/6/1,05/3,3/6% (hồi 9/s) | 232 | $300 | 3 | Chuông đền + bùa giấy; trang phục miko cách tân | Blessing Bell: hồi 70 máu bán kính 3 ô + xóa làm chậm/trói cho đồng đội | Sacred Ground: đồng đội 2 ô giảm 10% thời gian bị trói/làm chậm; bàn kề +8% $/s |
| **Petal Storm** (Sakura) | Mage | Epic | 74/20/0,7/4,1/12% | 369 | $800 | 5 | Quạt giấy + cánh hoa phép; kimono cách tân hồng | Sakura Tempest: bão cánh hoa 240% ATK bán kính 2,5 ô + chậm 35% 3s | Petal Dance: hồi mana +20%; chiêu gây thêm 25% sát thương lên địch robot |
| **Paper Ninja** (Ren) | Assassin | Epic | 90/17/1,9/3,7/33% | 676 | $1.000 | 6 | Kunai giấy + máy fax mini; đồ đen, khăn che mặt | Fax Vanish: biến mất, xuất hiện sau lưng địch máu cao nhất 5 ô, 280% ATK | Silent Step: +30% sát thương khi địch chưa phát hiện mình (đòn đầu); hạ địch hồi 6 mana |
| **Castle Wall** (Takeshi) | Tank ace | Legendary | 430/11/0,85/2,8/6% | 612 | $9.500 | 10 | Khiên thành đá Nhật + giáo; giáp samurai cách tân | Castle Gate: dựng cổng thành 3 ô chặn địch 5s, địch chạm cổng nhận 120% ATK/giây | Stone Foundation: bàn 2 ô quanh +30% máu bàn; giảm 15% sát thương nhận |
| **Moonlight Blade** (Yuna) | Assassin ace | Heroic | 94/23/1,85/4,0/40% | 1.480 | $28.000 | 13 | Katana ánh trăng; kimono đen bạc | Moonlight Cut: sau lưng địch máu cao nhất 5 ô, 330% ATK + giảm 30% giáp địch 4s | Moonlit Eye: chí mạng +10%; chí mạng hạ địch +15% vàng |

**Pet Nhật — Mochi (chó Shiba):** tốc độ 2,4 ô/s, sát thương 9, máu 100 (×CTF), $700 gốc, LLv4. Nội tại **Loyal Guard**: đứng cạnh Tank ta thì Tank +15% máu tối đa trong đợt; cắn địch robot gây thêm 30% sát thương.

### 7.2. Địch Nhật Bản — đoàn kiểm tra robot + samurai

| Địch | Vai trò/mánh | Hệ số máu/phá bàn/tốc độ | Vàng × | LLv | Nội tại + chiêu (hồi chiêu) | Điểm yếu / khắc chế |
|---|---|---|---|---|---|---|
| **Salary Auditor** | Cơ bản phá bàn | 1,0 / 1,0 / 0,9 | 1,0 | 1 | Đánh theo nhịp đồng loạt 5s như mọi địch Nhật | Mage diện rộng |
| **Robot Auditor** | Robot kháng chậm | 1,5 / 1,1 / 0,8 | 1,7 | 3 | Kháng làm chậm 70%, miễn choáng ngắn (<1s); nhận +30% sát thương từ Mage | Mage khắc chế cứng |
| **Sumo Auditor** | Đỡ đòn địch, đẩy lùi | 3,2 / 1,4 / 0,6 | 2,2 | 4 | Đòn đánh đẩy nhân vật ta lùi 1 ô; chiêu Sumo Push (10s): đẩy mọi nhân vật 1 ô quanh lùi 1 ô | Shooter bắn từ xa; Tank ta giữ vị trí |
| **Ninja Auditor** | Tàng hình + nhảy bàn | 1,5 / 1,15 / 1,2 | 2,3 | 6 | Tàng hình tới khi vào 2 ô quanh Tank/pet ta; nhảy qua bàn đầu 1 lần | Tank tuần vòng trong; Mage diện rộng lộ hình |
| **Shuriken Clerk** | Tầm xa ném shuriken giấy | 1,1 / 0,33 / 0,85 | 1,9 | 7 | Ném 3 shuriken mỗi đòn (3 mục tiêu 50% ATK); chiêu Shuriken Rain (12s) 6 shuriken | Tank áp sát; Assassin |
| **Kaiju Inspector** | Khổng lồ phá bàn | 5,5 / 2,8 / 0,55 | 3,4 | 9 | Gầm mỗi 9s: nhân vật ta 2 ô quanh choáng 1s; đập bàn lan 30% | Làm chậm không hiệu quả (robot kaiju kháng chậm 50%) — dồn cường hóa + chiêu; Tank hút đòn |

**Trùm Nhật — Shogun Auditor** (đợt bội số 5 từ LLv5): máu gốc 690 (×1.16^(EL−1)), phá bàn 21/giây gốc. Giai đoạn 1: lệnh đồng loạt — nhịp đồng loạt của địch Nhật rút xuống 3 giây. Giai đoạn 2: gọi 2 Robot Auditor mỗi 12s + khiên robot 20% máu. Giai đoạn 3: **Kaiju Slam** — đập diện rộng 3 giây phá bàn + 50% bàn kề mỗi 8s, nhân vật 2 ô quanh bị đẩy lùi 1 ô. Thưởng như trùm Global Office (vàng + rương).

### 7.3. Không gian Nhật Bản

Sàn gỗ nhạt `#E8DCC8` vân ngang, gờ gỗ `#8A5A30`, rèm noren cửa phụ, máy bán hàng tự động, đồng hồ tròn; nhân vật khăn hachimaki (Fighter), nơ lớn (Support); bàn có hộp bento, trà xanh, mô hình robot nhỏ; cờ Nhật nhỏ bàn sếp (trắng, chấm đỏ). Sếp khăn tay túi áo trắng.

---

## 8. TRUNG QUỐC — CÔNG TY 5 (offset 40, CTF 380 · CTF_d 93)

**Mở khóa:** Nhật đầy 30/30 + $4.300.000. **Cơ chế riêng — Burn (cháy):** nhiều địch Trung Quốc đốt bàn: bàn bị đốt nhận sát thương cháy theo thời gian (DoT) trong 3 giây, hiện lửa pixel trên bàn. Support hồi máu cho bàn sẽ **dập lửa** ngay; bàn đang cháy không nhận thêm cháy chồng (làm mới thời gian). Người chơi phải có Support canh bàn hoặc giết địch lửa trước.

### 8.1. Quân ta Trung Quốc — 6 core + 2 ace

Chỉ số ghi dạng gốc Global-equivalent (nhân hệ số bậc mục 2.6 rồi ×380 khi vào game), giá thực = giá gốc × hệ số giá bậc ×380 ×1,16^(đã có).

| Nhân vật (tên thật) | Vai trò | Bậc | HP/ATK/Tốc độ/$/s/Crit | Power gốc | Giá gốc | LLv | Vũ khí / hình dáng | Chiêu | Nội tại (bậc 1) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Great Wall** (Wei) | Tank | Rare | 400/10/0,85/2,5/5% | 350 | $50 | 1 | Khiên gạch thành + giáo ngắn; áo cổ tàu, mũ giáp nhẹ | Wall Stand: dựng tường gạch 3 ô trước mặt 5s chặn địch đi qua, địch chạm tường nhận 100% ATK/giây | Unbreakable: bàn sau lưng (phía sếp) +30% máu bàn; giảm 12% sát thương nhận |
| **Dragon Fist** (Long) | Fighter | Rare | 148/16/1,3/3,1/13% | 383 | Miễn phí (thắng đợt đầu) | 1 | Quyền kungfu, găng rồng; áo kungfu đỏ | Dragon Uppercut: đấm rồng 210% ATK, địch bị hất lùi 2 ô + choáng 0,5s | Kung Fu Flow: mỗi đòn trúng liên tiếp +2% tốc độ đánh (tối đa +20%, mất khi 3s không trúng); +12% $/s |
| **Firecracker Shot** (Mei) | Shooter | Rare | 84/12/1,4/3,6/16% | 330 | $150 | 2 | Pháo giấy + ống pháo; sườn xám đỏ | Firecracker Volley: 6 pháo ×110% ATK, địch trúng bị cháy 2s (10% ATK/giây) | Festival Luck: hạ địch 10% rơi thêm phong bao vàng (+15% vàng địch đó); +10% $/s |
| **Jade Brewer** (Lan) | Support | Rare | 104/6/1,0/3,4/6% (hồi 10/s) | 238 | $300 | 3 | Ấm trà ngọc + chén trà; sườn xám xanh ngọc | Jade Tea Ceremony: hồi 75 máu bán kính 3 ô + dập lửa mọi bàn trong vùng | Herbal Calm: bàn 2 ô quanh giảm 30% sát thương cháy; đồng đội 2 ô hồi 2 máu/s khi đánh |
| **Dragon Ink** (Chen) | Mage | Epic | 76/21/0,68/4,2/12% | 376 | $800 | 5 | Bút lông lớn + cuộn tranh rồng; áo dài thư pháp | Ink Dragon: rồng mực 250% ATK bán kính 2,5 ô, địch bị mực làm chậm 30% 3s | Calligraphy Flow: hồi mana +25%; chiêu để lại vệt mực 3s, địch đứng trên vệt nhận 15% ATK/giây |
| **Silk Shadow** (Xiu) | Assassin | Epic | 88/18/1,9/3,8/34% | 705 | $1.000 | 6 | Dải lụa lưỡi dao; áo đen viền vàng | Silk Assassination: lướt tới địch yếu máu nhất 4 ô, 260% ATK chắc chắn chí mạng, địch bị trói lụa 1s | Silent Silk: +30% sát thương lên địch đang cháy/bị làm chậm; hạ địch hồi 6 mana |
| **Lotus Healer** (Lian) | Support ace | Heroic | 112/10/0,9/4,1/9% (hồi 16/s) | 702 | $16.000 | 13 | Hoa sen ngọc + ấm trà; sườn xám sen | Lotus Bloom: hồi 90 máu bán kính 4 ô + dập lửa mọi bàn trong vùng +20% tốc độ đánh 5s | Pure Lotus: đồng đội 2 ô cộng stack nhanh +10%; thuê nhân vật mới giảm 5% giá |
| **Jade Dragon** (Yu) | Mage ace | Legendary | 88/26/0,6/4,6/15% | 539 | $18.000 | 11 | Ngọc rồng bay quanh; áo hoàng bào cách tân | Jade Tempest: bão ngọc 300% ATK bán kính 3 ô + địch bị hút về tâm 1 ô, bàn đồng đội trong vùng được khiên 10% máu bàn | Dragon Fortune: thắng đợt +12% vàng thưởng; chiêu hồi 5% máu tối đa cho bàn yếu nhất |

**Pet Trung Quốc — Bao (gấu trúc):** tốc độ 1,6 ô/s, sát thương 11, máu 200 (×CTF), $900 gốc, LLv4. Nội tại **Panda Guard**: ngồi chắn trước bàn máu thấp nhất, hút địch đánh vào mình; bàn kề +25% máu bàn; miễn sát thương cháy.

### 8.2. Địch Trung Quốc — đoàn kiểm tra rồng + pháo

| Địch | Vai trò/mánh | Hệ số máu/phá bàn/tốc độ | Vàng × | LLv | Nội tại + chiêu (hồi chiêu) | Điểm yếu / khắc chế |
|---|---|---|---|---|---|---|
| **Ledger Clerk** | Cơ bản phá bàn | 1,0 / 1,0 / 0,9 | 1,0 | 1 | Dồn nhóm +5% phá bàn/con cùng bàn (tối đa +20%) | Mage diện rộng |
| **Firecracker Runner** | Nhanh, nổ khi chết | 0,65 / 0,8 / 1,55 | 1,4 | 3 | Chết thì nổ: bàn/nhân vật 1 ô quanh nhận sát thương = 2 giây phá bàn + cháy 2s | Giết từ xa (Shooter); Tank hút đòn giữ xa bàn |
| **Jade Guardian** | Giáp ngọc chắn trước | 2,6 / 1,2 / 0,7 | 1,9 | 4 | Khiên ngọc phía trước chặn 100% vật ném, máu khiên 35% máu tối đa; cận chiến/diện rộng xuyên khiên | Fighter/Mage; Shooter bắn sau lưng |
| **Dragon Auditor** | Phun lửa đốt bàn | 2,0 / 1,3 / 0,75 | 2,4 | 6 | Phun lửa tầm 2 ô: bàn mục tiêu cháy 3s (50% phá bàn/giây); chiêu Fire Breath (10s) phun 3 ô thẳng | Support dập lửa; Assassin giết trước |
| **Scroll Binder** | Trói bằng cuộn giấy | 1,4 / 0,5 / 0,8 | 2,5 | 7 | Trói 1 nhân vật 3s (13s, báo trước 1s); nhân vật 3 ô quanh tích mana chậm 30% | Assassin giết ngay; 2 chủ lực cách nhau >4 ô |
| **Lantern Drone** | Bay, đèn lồng buff | 1,1 / 0,9* / 1,05 | 2,2 | 8 | Bay: chỉ tầm xa đánh trúng; hào quang đèn: địch mặt đất dưới đèn +10% tốc độ | Shooter/Mage; giết Drone trước để mất buff |

\* Lantern Drone phá bàn sếp khi hạ xuống.

**Trùm Trung Quốc — Emperor Auditor** (đợt bội số 5 từ LLv5): máu gốc 720 (×1.16^(EL−1)), phá bàn 22/giây gốc. Giai đoạn 1: mỗi 5s phun lửa đốt 1 bàn ngẫu nhiên trong tầm 3 ô. Giai đoạn 2: gọi 2 Lantern Drone mỗi 12s + khiên ngọc 20% máu. Giai đoạn 3: **Dragon Wrath** — rồng lửa quét diện rộng: mọi bàn trong 2 ô quanh trùm cháy 3s + nhận 3 giây phá bàn mỗi 8s. Thưởng vàng + rương như trùm Global Office.

### 8.3. Không gian Trung Quốc

Sàn kem ấm `#EAD9B8`, gờ đỏ sẫm `#8A2A2A` vạch vàng, đèn lồng đỏ treo góc (trang trí, không cây), tranh chữ pixel trang trí (không ghi chữ thật); nhân vật áo cổ tàu nút thắt; bàn có ấm trà, phong bao đỏ, bàn tính; cờ Trung Quốc nhỏ bàn sếp. Sếp ghim cài áo vàng.

---

## 9. HÀN QUỐC — CÔNG TY 6 (offset 50, CTF 1.677 · CTF_d 289)

**Mở khóa:** Trung Quốc đầy 30/30 + $19.000.000. **Cơ chế riêng — Hack & Lock:** địch hacker khóa màn hình bàn: nhân vật ngồi bàn bị khóa ngừng ra tiền + ngừng đánh 4 giây (màn hình nhiễu sóng pixel). Support dùng chiêu hồi máu lên bàn bị khóa sẽ **giải khóa ngay**; Tank hút đòn vẫn hoạt động khi bàn kề bị khóa. Người chơi phải giữ Support sống và đặt Support gần các bàn chủ lực.

### 9.1. Quân ta Hàn Quốc — 6 core + 2 ace

Chỉ số ghi dạng gốc Global-equivalent (nhân hệ số bậc mục 2.6 rồi ×1.677 khi vào game), giá thực = giá gốc × hệ số giá bậc ×1.677 ×1,16^(đã có).

| Nhân vật (tên thật) | Vai trò | Bậc | HP/ATK/Tốc độ/$/s/Crit | Power gốc | Giá gốc | LLv | Vũ khí / hình dáng | Chiêu | Nội tại (bậc 1) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Turtle Ship** (Jun) | Tank | Rare | 410/10/0,85/2,6/6% | 360 | $50 | 1 | Khiên thuyền rùa + mái chèo; giáp hanbok cách tân | Turtle Ram: lao khiên 190% ATK + đẩy lùi 2 ô, khiên mình 25% máu 4s | Iron Hull: giảm 15% sát thương nhận; bàn 2 ô quanh miễn khóa màn hình lần đầu mỗi đợt |
| **Tiger Kick** (Min) | Fighter | Rare | 146/16/1,35/3,2/14% | 395 | Miễn phí (thắng đợt đầu) | 1 | Đá taekwondo + găng tay; dobok văn phòng, đai đen | Tornado Kick: đá xoáy 220% ATK diện 1 ô, địch bị đá văng 1 ô | Tiger Spirit: +15% $/s; đòn thứ 3 liên tiếp vào cùng địch +40% sát thương |
| **Neon Idol** (Hana) | Shooter | Rare | 86/12/1,45/3,8/18% | 347 | $150 | 2 | Lightstick + micro ném sóng âm; trang phục idol neon | Encore Shot: 6 sóng âm ×115% ATK, địch trúng giảm 10% tốc độ đánh 2s | Fan Power: mỗi đồng đội trong 3 ô +2% $/s cho mình (tối đa +12%); đòn thường 15% nảy sang địch thứ hai |
| **Heart Signal** (Jiwoo) | Support | Rare | 100/6/1,05/3,5/6% (hồi 10/s) | 241 | $300 | 3 | Trái tim phát sáng + quạt; hanbok hồng | Heart Wave: hồi 70 máu bán kính 3 ô + giải khóa mọi bàn trong vùng | Fan Chant: đồng đội 2 ô +8% tốc độ đánh; bàn bị khóa trong 3 ô được giải khóa nhanh hơn 50% |
| **Kimchi Storm** (Seo) | Mage | Epic | 76/21/0,7/4,3/12% | 384 | $800 | 5 | Hũ kimchi phát sáng + đũa phép; tạp dề bếp cách tân | Spicy Tempest: bão kimchi 250% ATK bán kính 2,5 ô, địch cay mắt chậm 35% 3s + nhận 15% ATK/giây cháy cay 2s | Fermentation: hồi mana +20%; địch bị chậm nhận thêm 15% sát thương từ đồng đội |
| **Phantom Keys** (Dae) | Assassin | Epic | 90/18/1,95/3,9/35% | 724 | $1.000 | 6 | Bàn phím cơ song kiếm; áo esports, tai nghe LED | APM Rush: lướt chém 5 nhát ×70% ATK vào địch yếu máu nhất 4 ô trong 1 giây | Pro Reflex: chí mạng +8%; hạ địch giảm hồi chiêu... (mana hồi 8) |
| **Neon Sniper** (Sora) | Shooter ace | Legendary | 92/17/1,35/4,3/25% | 698 | $12.500 | 10 | Súng neon bắn tia sáng; trang phục idol tím neon | Neon Pierce: phát bắn xuyên mọi địch đường thẳng, 290% ATK, chắc chắn chí mạng | Spotlight Aim: +22% sát thương lên địch trên 70% máu; thắng đợt +8% vàng thưởng |
| **Seoul Shadow** (Rin) | Assassin ace | Heroic | 94/23/1,85/4,1/40% | 1.484 | $15.000 | 13 | Dao neon + mặt nạ; đồ đen neon tím | Neon Execution: biến mất, chém sau lưng địch máu cao nhất 5 ô, 330% ATK + địch bị khóa chiêu 3s | Shadow Protocol: đòn đầu tiên vào mỗi địch chắc chắn chí mạng; +12% $/s |

**Pet Hàn Quốc — Horang (hổ con):** tốc độ 2,5 ô/s, sát thương 10, máu 110 (×CTF), $800 gốc, LLv4. Nội tại **Tiger Roar**: mỗi 12 giây gầm: địch 2 ô quanh chậm 25% 2s; cắn địch hacker gây thêm 40% sát thương.

### 9.2. Địch Hàn Quốc — NTS + hacker

| Địch | Vai trò/mánh | Hệ số máu/phá bàn/tốc độ | Vàng × | LLv | Nội tại + chiêu (hồi chiêu) | Điểm yếu / khắc chế |
|---|---|---|---|---|---|---|
| **NTS Agent** | Cơ bản phá bàn | 1,0 / 1,0 / 0,92 | 1,0 | 1 | Dồn nhóm +5% phá bàn/con cùng bàn | Mage diện rộng |
| **Esport Sprinter** | Nhanh, lướt ngắn | 0,7 / 0,8 / 1,5 | 1,4 | 3 | Mỗi 6s lướt 1 ô về phía sếp; kháng chậm 40% | Tank chặn lối; Shooter |
| **Hacker Auditor** | Khóa màn hình bàn | 1,3 / 0,4 / 0,85 | 2,6 | 5 | Chiêu Screen Lock (12s, báo trước 1s sóng nhiễu): khóa 1 bàn trong 4 ô 4 giây (nhân vật ngừng ra tiền + ngừng đánh); nội tại: bàn bị khóa nhận thêm 20% sát thương phá bàn | Support giải khóa; Assassin giết trước |
| **Stream Sniper** | Tầm xa đánh dấu | 1,15 / 0,33 / 0,82 | 2,0 | 6 | Đánh dấu nhân vật yếu máu nhất: nhân vật bị đánh dấu nhận +20% sát thương 4s; chiêu Live Snipe (11s) bắn 3 mục tiêu | Tank áp sát; Support hồi máu mục tiêu bị dấu |
| **Kimchi Bomber** | Nổ cay | 1,6 / 1,1 / 0,8 | 2,3 | 8 | Chết/nổ chủ động khi tới bàn: mây cay 1,5 ô: nhân vật ta giảm 30% tốc độ đánh 3s + bàn nhận 2 giây phá bàn | Giết từ xa; Tank hút đòn giữ xa bàn |
| **Robot Dancer** | Hỗ trợ nhịp | 1,8 / 0,6 / 0,9 | 2,5 | 9 | Mỗi 8s nhảy nhịp: địch 3 ô quanh +20% tốc độ 2s + hồi 3% máu tối đa | Assassin/Mage diện rộng giết trước |

**Trùm Hàn Quốc — Seoul Commissioner** (đợt bội số 5 từ LLv5): máu gốc 680 (×1.16^(EL−1)), phá bàn 23/giây gốc. Giai đoạn 1: mỗi 10s khóa 1 bàn ngẫu nhiên 4s. Giai đoạn 2: gọi 2 Hacker Auditor mỗi 14s + khiên màn hình 18% máu. Giai đoạn 3: **Overclock** — khóa 2 bàn cùng lúc mỗi 10s, đập bàn diện rộng 3 giây phá bàn + 50% bàn kề mỗi 8s. Thưởng vàng + rương như trùm Global Office.

### 9.3. Không gian Hàn Quốc

Sàn gỗ sáng + thảm neon tím/xanh, biển hiệu neon pixel trên tường sau (hình khối, không chữ thật), máy tính RGB; nhân vật phụ kiện idol/esports (tai nghe LED, lightstick); bàn có mì ly, bàn phím cơ RGB, gấu bông nhỏ; cờ Hàn Quốc nhỏ bàn sếp (trắng, vòng tròn đỏ-xanh). Sếp ghim cài áo hình hổ nhỏ.

---

## 10. BRAZIL — CÔNG TY 7 (offset 60, CTF 7.400 · CTF_d 899)

**Mở khóa:** Hàn Quốc đầy 30/30 + $83.900.000. **Cơ chế riêng — Samba Beat:** trống samba gõ nhịp mỗi 4 giây (tiếng trống + vòng nhịp hiện trên sàn): tại nhịp trống, mọi địch Brazil tăng 40% tốc độ trong 1 giây và đòn phá bàn trúng nhịp gây thêm 25% sát thương. Người chơi canh tung chiêu diện rộng ngay trước nhịp trống để diệt nhóm địch đang dồn lên; làm chậm địch đúng nhịp là hiệu quả nhất.

### 10.1. Quân ta Brazil — 6 core + 2 ace

Chỉ số ghi dạng gốc Global-equivalent (nhân hệ số bậc mục 2.6 rồi ×7.400 khi vào game), giá thực = giá gốc × hệ số giá bậc ×7.400 ×1,16^(đã có).

| Nhân vật (tên thật) | Vai trò | Bậc | HP/ATK/Tốc độ/$/s/Crit | Power gốc | Giá gốc | LLv | Vũ khí / hình dáng | Chiêu | Nội tại (bậc 1) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Rio Guardian** (Rafa) | Tank | Rare | 420/11/0,85/2,7/6% | 376 | $50 | 1 | Khiên trống samba + dùi trống; áo vàng-xanh | Samba Wall: dựng khiên trống, hút địch 3 ô 4s, địch chạm khiên bị chậm 20% 2s | Carnival Guard: bàn 2 ô quanh +25% máu bàn; tại nhịp trống, giảm thêm 10% sát thương nhận |
| **Capoeira Kick** (Lucas) | Fighter | Rare | 150/16/1,35/3,2/14% | 397 | Miễn phí (thắng đợt đầu) | 1 | Đá capoeira xoay; quần trắng, dây corda | Capoeira Spin: đá xoay 210% ATK diện 1,5 ô, địch bị đá lùi 1 ô | Rhythm Fighter: đòn trúng đúng nhịp trống +50% sát thương; +12% $/s |
| **Golden Boot** (Ney) | Shooter | Rare | 88/13/1,4/3,8/18% | 356 | $150 | 2 | Đá bóng vào địch; áo đấu vàng số 10 | Bicycle Kick: sút bóng nảy qua tối đa 4 địch, mỗi địch 120% ATK, bóng nảy giảm 20%/lần | Top Scorer: hạ địch +15% vàng; đòn thường 20% nảy sang địch thứ hai |
| **Samba Heart** (Gabi) | Support | Rare | 102/6/1,05/3,5/6% (hồi 10/s) | 242 | $300 | 3 | Trống nhỏ + quạt lông vũ; trang phục carnival | Samba Healing: hồi 75 máu bán kính 3 ô, đồng đội +15% tốc độ đánh tới nhịp trống kế tiếp | Carnival Joy: đồng đội 2 ô hồi 2 máu/s khi đánh; thắng đợt +10% vàng thưởng |
| **Confetti Witch** (Luna) | Mage | Epic | 78/21/0,7/4,4/13% | 391 | $800 | 5 | Pháo confetti + gậy ruy băng; váy carnival tím | Confetti Burst: nổ confetti 260% ATK bán kính 2,5 ô, địch bị lóa giảm 20% tốc độ đánh 3s | Party Magic: hồi mana +25%; chiêu để lại confetti 3s, địch trên confetti chậm 15% |
| **Jungle Blade** (Caio) | Assassin | Epic | 92/18/1,9/4,0/36% | 720 | $1.000 | 6 | Dao machete nhỏ; áo rừng xanh | Jungle Strike: lướt tới địch yếu máu nhất 4 ô, 270% ATK chắc chắn chí mạng, địch bị trói dây leo 1s | Forest Hunter: +30% sát thương lên địch bị làm chậm; hạ địch hồi 6 mana |
| **Samba Kick** (Thiago) | Fighter ace | Legendary | 160/20/1,4/3,9/18% | 787 | $12.000 | 10 | Đá bóng lửa + capoeira; áo đấu xanh | Overhead Blaze: đá bóng lửa 300% ATK diện 1,5 ô, địch cháy 2s (15% ATK/giây) | Golden Rhythm: đòn trúng nhịp trống hồi 5 mana; +15% $/s |
| **Carnival Queen** (Valentina) | Mage ace | Heroic | 86/27/0,62/4,9/16% | 784 | $21.000 | 13 | Vương miện carnival + pháo confetti vàng; váy carnival vàng | Golden Parade: bão confetti vàng 310% ATK bán kính 3 ô + hút địch về tâm 1 ô | Golden Fever: hồi mana +25%; dùng chiêu hồi máu bản thân = 15% sát thương chiêu |

**Pet Brazil — Toco (chim toucan):** bay, tốc độ 3,0 ô/s, sát thương 6, máu 60 (×CTF), $800 gốc, LLv4. Nội tại **Fruit Scout**: bay qua địch gây sát thương + địch bị chậm 15% 2s; mỗi đợt nhặt 1 lần trái cây vàng (+5% vàng đợt).

### 10.2. Địch Brazil — đoàn kiểm tra carnival

| Địch | Vai trò/mánh | Hệ số máu/phá bàn/tốc độ | Vàng × | LLv | Nội tại + chiêu (hồi chiêu) | Điểm yếu / khắc chế |
|---|---|---|---|---|---|---|
| **Carnival Clerk** | Cơ bản phá bàn | 1,0 / 1,0 / 0,92 | 1,0 | 1 | Đánh theo nhịp trống; dồn nhóm +5% phá bàn/con | Mage diện rộng canh nhịp |
| **Samba Sprinter** | Nhanh theo nhịp | 0,7 / 0,8 / 1,45 | 1,4 | 3 | Tại nhịp trống tốc độ ×2 trong 1s; kháng chậm 30% | Làm chậm đúng nhịp; Tank chặn lối |
| **Football Auditor** | Tầm xa đá bóng | 1,2 / 0,9 / 0,85 | 2,0 | 5 | Đá bóng vào bàn tầm 4 ô: bóng nảy sang bàn kề 50% sát thương; chiêu Bicycle Shot (11s) bóng nảy 3 bàn | Tank áp sát; bố trí bàn không thẳng hàng |
| **Coffee Baron** | Trợ thủ địch | 1,4 / 0,5 / 0,85 | 2,6 | 6 | Pha cà phê: địch 3 ô quanh +15% tốc độ phá bàn, hồi 4 máu/giây (×1.12^(EL−1)); chiêu Coffee Rush (12s) địch quanh +30% tốc độ 3s | Assassin giết trước |
| **Jungle Auditor** | Lén lút từ mép | 1,5 / 1,15 / 1,2 | 2,4 | 8 | Xuất hiện tàng hình ở mép bên gần nhất, nhảy qua bàn đầu; lộ hình trong 2 ô quanh Tank/pet ta | Tank tuần vòng trong; Mage diện rộng |
| **Carnival Dancer** | Nhịp trống sống | 1,9 / 0,7 / 0,9 | 2,7 | 9 | Mỗi 4s gõ nhịp riêng: địch 3 ô quanh +40% tốc độ 1s (cộng dồn với nhịp trống toàn cục tối đa +60%) | Giết trước; làm chậm diện rộng tại nhịp |

**Trùm Brazil — Carnival King** (đợt bội số 5 từ LLv5): máu gốc 760 (×1.16^(EL−1)), phá bàn 24/giây gốc. Giai đoạn 1: nhịp trống toàn cục rút xuống 3 giây. Giai đoạn 2: gọi 3 Samba Sprinter mỗi 12s + khiên confetti 20% máu. Giai đoạn 3: **Grand Parade** — confetti mù: nhân vật ta giảm 20% chí mạng 4s mỗi 10s; đập bàn diện rộng 3 giây phá bàn + 50% bàn kề mỗi 8s. Thưởng vàng + rương như trùm Global Office.

### 10.3. Không gian Brazil

Sàn đất nung ấm + thảm xanh-vàng, dây cờ carnival treo trần (cờ giấy, không cây), trống samba góc phòng; nhân vật áo đấu vàng/xanh, phụ kiện carnival; bàn có bóng mini, cốc cà phê, mặt nạ carnival; cờ Brazil nhỏ bàn sếp (xanh, hình thoi vàng). Sếp khăn tay xanh lá.

---

## 11. BẢNG TIẾN ĐỘ TỔNG — MỞ GÌ Ở CẤP NÀO

Mẫu mở khóa dùng chung mọi công ty (Global Office có thêm nhân vật ở LLv4/6/7/9/10/11 vì dàn 18). "Địch mới" = giới thiệu bằng thẻ giới thiệu + mở trang Almanac trước đợt đầu tiên loại đó xuất hiện.

| LLv | Quân ta mở (bậc) | Địch mới (mẫu chung) | Mốc khác |
|---|---|---|---|
| 1 | Tank (Rare) $50×CTF; Fighter (Rare) tặng khi thắng đợt đầu | Địch cơ bản (Tax Collector / Street Auditor / IRS Clerk / Robot Clerk / Paper Clerk / NTS Clerk / Parade Auditor) | Đợt thuế đầu ở giây 60; đếm ngược + gợi ý khi đủ tiền mua Tank |
| 2 | Shooter (Rare) | — | Mở rộng lãnh địa 7×7 khả dụng (mua bằng tiền) |
| 3 | Support (Rare) | Địch nhanh nhắm sếp | Global: pet Pepper (Rare) |
| 4 | Global: Fighter 2 (Epic) | Địch giáp 2 lớp | Pet nước (VN Vang, US Liberty... theo từng nước); Global: Biscuit (Epic) |
| 5 | Mage (Epic) | Địch hỗ trợ địch / khiên giấy (Global); **trùm nước xuất hiện đợt bội số 5** | Đợt trùm đầu tiên; Huge Wave/Final Wave rõ nét từ đây |
| 6 | Assassin (Epic); Global: Tank 2 + Shooter 2 (Epic) | Địch phá bàn nặng; địch Tinh Anh bắt đầu xuất hiện | Đội đủ 6 vai trò → cộng hưởng "Full Team" khả dụng |
| 7 | Global: Support 2 (Epic) | Địch bay / địch trói-khóa (theo nước) | Global: Pico (Legendary) |
| 8 | Global: Mage 2 (Legendary) | Địch tàng hình/nhảy qua bàn (Global); địch đặc trưng nước | Mở rộng lãnh địa 9×9 khả dụng |
| 9 | Ace Legendary (nước đặc trưng); Global: Assassin 2 + Fighter 3 (Legendary) | Địch đào hầm/đặc trưng nước | — |
| 10 | Ace Legendary (nếu chưa mở ở 9); Global: Tank 3 + Shooter 3 (Legendary) | Địch phản đạn/đặc trưng nước | Global: Atlas (Heroic) |
| 11 | Global: Support 3 (Legendary) | Trùm xoay vòng (Global) / trùm nước mạnh dần | — |
| 12 | — (nâng cấp đội, đầy 30/30 vị trí) | Địch thường mạnh theo EL | Mục tiêu dài hạn: đầy 30/30 + tiền mở nước tiếp theo |
| 13 | **Ace Heroic chủ lực** của nước; Global: Coffee Storm (Heroic) | Đợt vàng hiếm tăng tỉ lệ | — |
| 14 | Global: Final Stroke (Heroic) | — | — |
| 15 | — | Trùm ở EL cao nhất của nước | Sau LLv15: Mastery sao (mục 2.1) |

Điều kiện mở nước tiếp theo (mục 2.4): công ty hiện tại **đầy 30/30 vị trí** + trả `round(50.000 × CTF_hiện_tại)`. Không yêu cầu LLv tối thiểu để mở nước — người chơi đầy bàn sớm có thể mở nước sớm, nhưng Heroic của nước cũ vẫn cần LLv13 nên quay lại cày nước cũ vẫn có mục tiêu.

Nhịp mục tiêu: mỗi 1–2 LLv có ít nhất 1 thứ mới (nhân vật/địch/pet/mở rộng/trùm) ở mọi công ty; mục tiêu dài hạn luôn là Heroic của nước + nước tiếp theo. Không công ty nào mở quá 4 nhân vật ở LLv1–3 (giữ bài tẩy cho LLv4+).

## 12. ALMANAC + BỘ SƯU TẬP + THƯỞNG

- **Enemy Almanac theo nước**: mỗi nước 1 chương (Global 12 trang + 4 trùm; nước đặc trưng 6 trang + 1 trùm). Trang mở khi gặp địch lần đầu; trước đợt đầu tiên có địch mới, hiện thẻ giới thiệu (hình, mánh, điểm yếu, gợi ý khắc chế). Trang gồm: hình pixel lớn, độ cứng (Low/Medium/High/Very High), mánh, điểm yếu, khắc chế, LLv xuất hiện, vàng rơi.
- **Hero Album theo nước**: trang nhân vật mở khi nhân vật được mở khóa (thấy bóng mờ + điều kiện mở trước đó). Trang gồm: hình lớn, bậc (khung màu), Power gốc, vai trò, chiêu, nội tại, đồ bàn đặc trưng.
- **Thưởng sưu tập**:
  - Hoàn thành Enemy Almanac 1 nước: rương vàng = 20 × thưởng đợt ở EL hiện tại của nước đó + danh hiệu "Tax Hunter — [nước]".
  - Sưu đủ nhân vật 1 nước (Global 18/18, nước đặc trưng 8/8): +5% $/s cho công ty đó (tính vào trần +15% thưởng toàn cục cùng chi nhánh) + danh hiệu "Dream Team — [nước]".
  - Hạ trùm nước lần đầu: rương + danh hiệu "Boss Breaker — [nước]".
  - Hoàn thành Almanac cả 7 công ty: danh hiệu **"Global CEO"** + skin bàn sếp vàng (áp dụng mọi công ty, chỉ ngoại hình).
  - Sưu đủ Heroic mọi nước (8 Heroic): danh hiệu "Heroic Collector" + khung avatar đỏ ánh kim.
- Almanac/Hero Album mở từ icon sách trên rail; tiến độ sưu tập hiển thị dạng x/y từng nước.

## 13. KIỂM CHỨNG

### 13.1. Global Office chơi được từ đầu tới đầy 30 vị trí

- Giây 0–50: sếp $1/s → $50 ở giây 50 → mua Iron Gate (Rare ×1,0 nên chỉ số giữ nguyên `balance.md`: 320 máu, DPS 9). Đợt đầu giây 60: 4 Tax Collector máu 40 (EL1). Mô phỏng `balance.md` mục 8.1: Iron Gate thắng trong ~15 giây, còn ~63% máu; nhận vàng + XP 19% cấp 1 + Magma Fist miễn phí. Sau đợt: ~$141 → mua Bàn 1 ($40) đặt Magma Fist. ✓
- LLv3–7: đội Rare 4 + Epic mở dần (Iron Stapler giá thực $450×1,5=$675 ở LLv4 — thu nhập đội ~$18–25/s + vàng đợt, mua được trong 1–2 đợt). Địch LLv5 (EL5, máu ×1,81) gặp đội có Mage Ledger Witch (Epic: ATK thực 22,5) + cường hóa → thắng theo mô phỏng `enemies.md` mục 13.2. ✓
- LLv8–12: Legendary (×1,6) đối đầu EL8–12 (máu địch ×2,8–5,1): đội 10–14 người cấp 5–10 với nội tại bậc 2 + cộng hưởng đủ 6 vai trò → DPS đội ~450–700/giây, đợt EL12 (tổng máu hiệu dụng ~9.000) xử lý trong ~15–20 giây. Bàn cấp 5–6 (máu 1.300–1.900) chịu phá bàn EL12 (~21/giây × hệ số loại) hơn 60 giây — đủ thời gian giết địch trước khi mất bàn, Emergency Shredder dự phòng. ✓
- Đầy 30/30: bàn 30 giá gốc $80.615 (CTF 1); thu nhập LLv12–15 đội 20+ bàn ~$150–300/s + vàng đợt (EL13–15: ~$900–1.400/đợt thắng) → mua bàn cuối + tích $50.000 mở Việt Nam trong thời gian chơi hợp lý, không cần nhân vật nước sau (dàn Global 18 nhân vật + bản sao lấp 30 bàn). ✓
- Heroic Global: Coffee Storm giá thực $22.000×4 = $88.000 (LLv13), Final Stroke $120.000 (LLv14) — thu nhập LLv13+ đủ mua sau vài đợt; Power gốc 782/1.486 cho thấy rõ sức mạnh vượt Legendary (~500–700). ✓

### 13.2. Nước mới bắt đầu nối tiếp hợp lý

Nguyên tắc: mọi chỉ số nhân địch nhân CTF, máu bàn nhân CTF_d — tỉ lệ sức mạnh giữ nguyên như Global LLv1, chỉ con số lớn hơn.

- **Việt Nam LLv1 (EL11)**: Bamboo Wall thực: máu 340×4,4 = 1.496, DPS 9×4,4 = 39,6. Đợt đầu: 4 Street Auditor máu 40×4,4 = 176 → tổng 704 → giết trong ~18 giây. Sát thương nhân vật nhận: 4 × (4×1,12^10 ≈ 12,4) × 0,7 (trung bình 2 địch đánh Tank cùng lúc) ≈ 17/giây × 18 ≈ 313 → còn ~79% máu. Thắng thoải mái, tặng Bamboo Strike. Bàn máu 120×3,1 = 372, phá bàn địch 6×3,1 = 18,7/giây → 20 giây phá 1 bàn (bằng Global). ✓
- **Mỹ LLv1 (EL21)**: Star Shield máu 360×19,5 = 7.020, DPS 9×19,5 = 175,5. Đợt đầu 4 IRS Clerk máu 40×19,5 = 780 → tổng 3.120 → ~18 giây; sát thương nhận ~4×(4×1,12^20≈38,6)×0,7×18 ≈ 1.945 → còn ~72% máu. ✓ Cùng tỉ lệ ở Nhật/Trung/Hàn/Brazil vì CTF/CTF_d đồng bộ theo offset.
- Giá Tank đầu mỗi nước = $50×CTF, sếp ra $1×CTF/s → luôn mua được ở giây 50, đợt đầu luôn ở giây 60 — nhịp khởi đầu giống hệt Global, người chơi chỉ học địch/cơ chế mới. ✓
- Heroic nước đặc trưng (LLv13, ×2,2): ví dụ Water Dragon thực ở VN: HP 86×2,2×4,4 = 833, ATK 26×2,2×4,4 = 252 — mạnh hơn hẳn Legendary Golden Buffalo (HP 165×1,6×4,4 = 1.162, ATK 20×1,6×4,4 = 141) về sát thương diện rộng, đúng vai chủ lực cuối nước. ✓

### 13.3. Mục tiêu ngắn hạn luôn có

Theo bảng mục 11: LLv1–15 mỗi cấp đều có mở khóa mới (nhân vật/địch/pet/trùm/mở rộng) ở mọi công ty; không cấp nào trống quá 1 cấp liên tiếp. Mục tiêu dài hạn: Heroic (LLv13) + mở nước tiếp theo (30/30 + tiền) + Mastery.

## 14. CÔNG THỨC TÓM TẮT CHO LẬP TRÌNH

```
# Cấp
LLv: 1–15 mỗi công ty;  XPcần = round(100 × 1.28^(LLv−1));  GL = max(15 × chỉ_số + LLv)
EL = offset + LLv        (offset: Global 0, VN 10, Mỹ 20, Nhật 30, Trung 40, Hàn 50, Brazil 60)
CTF = 1.16^offset        CTF_d = 1.12^offset

# Nhân vật (bảng từng nước ghi gốc trước bậc, Global-equivalent)
Hệ số bậc: Rare 1,0 · Epic 1,25 · Legendary 1,6 · Heroic 2,2   (giá: 1 / 1,5 / 2,5 / 4)
HP/ATK/$/s/Hồi thực (Lv1) = gốc × hệ_số_bậc × CTF
Tăng trưởng: HP ×1.12^(Lv−1) · ATK ×1.11^(Lv−1) · $/s ×1.10^(Lv−1) · crit +0,5%/Lv (trần 60%) · Lv tối đa 20
Giá tuyển = round(giá_gốc × hệ_số_giá_bậc × CTF × 1.16^(số nhân vật đang có))
Power_gốc = round((HP×0,5 + ATK×TốcĐánh×10 + $/s×20 + Crit%×3 + Hồi/s×4) × hệ_số_bậc)
Power = round(Power_gốc × 1.12^(Lv−1) × CTF)

# Bàn / sếp / chi nhánh
Máu bàn = round(120 × CTF_d × 1.45^(cấp_bàn−1));  giá bàn/nâng cấp theo balance.md × CTF
Sếp thu nhập = 1 × CTF $/s
Giá chi nhánh = round(50.000 × CTF_hiện_tại) + điều kiện đầy 30/30 vị trí

# Địch (theo enemies.md, thay L bằng EL)
Máu địch = 45 × hệ_số_loại × 1.16^(EL−1);  phá bàn = 6 × hệ_số × 1.12^(EL−1)
Số địch/đợt = min(40, 4 + floor(1.2 × (LLv−1)));  vàng = 6 × 1.15^(EL−1) × hệ_số_vàng
Power đợt địch = round(Σ (máu ×0,5 + phá_bàn ×8))
Trùm: máu = máu_gốc_trùm × 1.16^(EL−1), đợt bội số 5 từ LLv5, 3 giai đoạn theo máu

# XP / thưởng
XP chỉ khi thắng đợt: max(ceil(5% XPcần), round((10 + kills×1,5 + tổng_máu_địch/60) × hệ_số_độ_khó))
Hệ số độ khó: Nhẹ 1,0 · Vừa 1,3 · Khó 1,7 · Rất khó 2,3
Mastery (sau LLv15): thắng đợt trùm +1 sao (tối đa 5), mỗi sao +2% vàng đợt
```

Ghi chú nguồn: dàn 18 nhân vật + 12 địch Global Office lấy từ `names-en.md` + `enemies.md`; khung số liệu từ `balance.md`; phân hạng Rare→Heroic theo yêu cầu Chu 16:14 (1/12/2026); thứ tự Global Office khởi đầu → Việt Nam đặc trưng đầu tiên theo yêu cầu Chu 16:11 (1/12/2026).
