# GEMINI BRIEF ĐẦY ĐỦ — Office Idle War

Bạn là giám đốc mỹ thuật cho game này. Muse (trợ lý của Chu) lo code, cân bằng, kiểm chứng. Bạn lo hình ảnh, thẩm mỹ, soi lỗi thị giác. Chu là chủ dự án, người viết spec và người chấm cuối cùng. Đọc hết brief này và các file spec đính kèm trước khi làm bất cứ việc gì. Khi được hỏi, tóm tắt lại các luật bạn sẽ tuân theo để xác nhận đã nắm.

---

## PHẦN 1 — Ý TƯỞNG GỐC CỦA CHU

### 1.1. Sản phẩm
- Game idle văn phòng quốc tế cho Google Play. Quốc tế trước: tiếng Anh, USD. Bản Việt để sau (hiện có nút VI/EN cho Chu hiểu gameplay).
- Tham khảo triết lý Dungeon Inc, Plants vs Zombies 2, Shadow Fight 3. Không copy hình, tên hay asset của game nào.

### 1.2. Vòng lặp cốt lõi
- Không bấm để kiếm tiền. Sếp (CEO Boss) ngồi bàn ở chính giữa lãnh địa, tự ra 1$/giây.
- Nhân vật đầu tiên giá 50$ (đủ tiền ở giây ~50). Đợt địch đầu tiên sau 60 giây. Thắng đợt đầu được tặng nhân vật Đấu Sĩ.
- Tiền chưa thu tích vô hạn theo $/s, không có hạn mức. Offline tích 50% tối đa 12 giờ (Thẻ Tháng 75%/24 giờ), mở game hiện popup nhận. Không hiện chữ "+1$" bay ở bàn. Muốn xem $/s của từng đối tượng thì bấm vào đối tượng mở khung thuộc tính.
- Hạ địch chỉ ra vàng (giữ cả khi thua). XP chỉ khi THẮNG đợt, tối thiểu 5% XP của cấp hiện tại. Thua không XP. Lên cấp mở khóa bàn, nhân vật, pet, mở rộng lãnh địa.
- Địch mạnh dần theo cấp người chơi. Hiện rõ độ khó đợt sắp tới.

### 1.3. Lãnh địa và bố cục
- Bắt đầu 5×5 ô. Sếp chiếm đúng 1 ô chính giữa. Xung quanh là vị trí làm việc.
- Mở rộng: 5×5 → 7×7 → tối đa 10×10. Ô sếp là mốc cố định, lãnh địa nở quanh ô sếp, sếp không nhảy vị trí.
- Camera mặc định vừa khít lãnh địa hiện có: 5×5 chỉ thấy 25 ô. Mở rộng thì camera tự zoom xa ra thấy trọn lãnh địa. Nút home về khung vừa lãnh địa. Zoom tay 0.8x–3x, pixel vẫn nét.
- Chưa đầy map: ngoài vùng sở hữu là sương mù sáng mờ như sương thật, mép mềm. Mở rộng thì sương lui dần từng vòng khoảng 1 giây. Đầy 10×10: sương tan, đất xung quanh nhô lên thành cao nguyên, ô vuông văn phòng đặt trên khung cảnh bao quanh riêng của từng nước.
- Một vị trí làm việc = 1 bàn + 1 máy tính + 1 nhân viên ngồi. Không có phòng riêng. Vách ngăn tạo lối đi. Tường bao 4 phía. Chỉ đồ văn phòng thật.
- Mua tách hai bước: shop Xây Dựng chỉ bán bàn trống (nhãn "Trống"). Tuyển Dụng thuê nhân vật mới riêng. Gán nhân vật vào bàn trống mới ra tiền và đánh được. Nâng cấp bàn và nhân vật tách riêng, bấm vào đối tượng trên bản đồ mở khung thuộc tính. Bàn xoay 4 hướng 90°/lần. Bàn sếp cố định không xoay.
- Mỗi chi nhánh tối đa 30 vị trí làm việc, hiện "x/30". Đủ 30/30 + trả tiền mở nước tiếp theo.
- Địch vào từ mép bản đồ nhiều hướng, phá từng bàn tiến về sếp. Mấy level đầu chỉ mở lối đã có phòng thủ để người chơi không thua ngay.

### 1.3b. Chế độ Phiêu Lưu và Arena (Chu chốt 22:49, 1/12)
- Màn hình chính là văn phòng farm tiền. Tiến trình chính nằm ở Phiêu Lưu kiểu PvZ2: mỗi nước 30 vòng dạng bản đồ node, rải rác vòng khó (10, 20 Elite; 30 trùm) và vòng mở nhân viên mới (3, 7, 12, 18, 24, 30). Hết 30 vòng sang nước khác.
- Vào vòng: người chơi chọn nhân vật + sắp chỗ trên lưới ô trước trận (3 chỗ đầu, tối đa 8), xem trước đội hình địch để chọn khắc chế. Trận tự động kiểu auto chess: nhân vật đứng ô đã đặt tự đánh, Đỡ Đòn đi tuần, mana/stack/chiêu tự kích hoạt. Địch vào 3–5 đợt tiến về bàn sếp cuối phòng.
- Arena dùng đúng cơ chế chọn đội + sắp chỗ + trận tự động để lên rank cúp. Bot Battle cũng vậy.
- Chi tiết: specs/adventure-mode.md.

### 1.4. Nhân vật và chiến đấu
- 6 vai trò: Đấu Sĩ (cận chiến), Xạ Thủ (ném tài liệu), Pháp Sư (diện rộng), Trợ Thủ (hồi máu/buff/làm chậm), Đỡ Đòn (máu cao, hút đòn, đi tuần), Sát Thủ (nhanh, chí mạng, lướt tới địch yếu máu).
- Global có 18 nhân vật (mỗi vai trò 3). Mỗi nước thêm 8. Tổng 66 nhân vật. Tên tiếng Anh đứng một mình kiểu Magma Fist, Inkjet Lady, Ledger Witch, Iron Gate, Silent Blade, Coffee Storm. Không dùng dạng "[Tên], the [Danh hiệu]". Tên người thật chỉ trong hồ sơ.
- Phân hạng: Rare → Epic → Legendary → Heroic, hệ số sức mạnh ×1.0/×1.25/×1.6/×2.2. Mở dần theo cấp: Rare cấp 1–3, Epic 4–7, Legendary 8–12, Heroic 13+. Mỗi nhân vật có điểm Power.
- Mana tích từ đánh trúng + bị đánh + hồi chậm. Đủ 100% tự tung chiêu theo vai trò, hiện tên chiêu. Hết đợt mana về 0.
- Stack: đòn trúng +1 (tối đa 5), tăng sát thương và tích mana. Đầy 5 thì đòn kế cường hóa ×2 và tiêu hết stack. Stack rớt dần khi không trúng, xóa khi hết đợt.
- Nội tại kép: mỗi nhân vật có nội tại kinh tế + nội tại đánh nhau, bậc ở cấp 1/5/10. Cộng hưởng đội hình khi đủ vai trò. Mọi % đều có trần: $/s +60%, sát thương +50%, chí mạng 60%, vàng hạ địch +40%, giảm giá −25%, giảm sát thương 60%.
- Trên bản đồ không hiện vai trò trên đầu nhân vật. Chỉ khi đánh mới hiện thanh máu + mana + chấm stack.
- Pet tối đa 2 con mỗi chi nhánh.
- Khung thuộc tính nhân vật: hình lớn, tên, vai trò, chức vụ phụ, cấp, máu/sát thương/tầm/tốc độ/chí mạng, mana, stack, chiêu, $/s, sở trường (đúng bàn sở trường mạnh hơn và nhân $/s), trang bị, nút nâng cấp/gán/đổi/xoay bàn. Đang đánh cập nhật thời gian thực.

### 1.5. Địch — đội thanh tra thuế
- Địch là đội thanh tra thuế người thật (trang phục công chức, thẻ ngành, cặp, con dấu). Nguyên tắc phản diện: không dùng tinh hoa hay biểu tượng văn hóa dân tộc làm phản diện. Địch là hiện tượng phiền toái hài hước hoặc phản diện hư cấu khét tiếng. Tránh chính trị, tôn giáo, dân tộc.
- Roster Global: Tax Officer, Tax Sprinter, Senior Inspector, Team Leader, Stamp Officer, Audit Drone Operator, Undercover Auditor, Red Tape Officer (trói 3s, lặp 1.5s), Tunnel Auditor (chui lên cách sếp 2 ô, chỉ Đỡ Đòn đi tuần chặn được), Copycat Auditor (cặp gương phản đòn Xạ Thủ), Demolition Auditor (sát thương lan lên bàn 30% + ném tiểu thanh tra), Chief Tax Inspector (trùm 3 giai đoạn).
- Audit Robot từ cấp 7: cầm ăng-ten, Signal Boost bán kính 3 ô (+30% tốc độ, +25% sát thương phá bàn, +15% máu tối đa). Địch được buff có hào quang lửa nhấp nháy kiểu Son Goku. Giết robot mất hết buff.
- Hệ thống địch bài bản như quân ta: mỗi loại 1 mánh buộc người chơi đổi khắc chế (giáp nứt từng bậc, nhảy qua bàn, bay, đào hầm, phản vật ném, trói, hồi máu). Đợt theo ngân sách điểm + đội hình. Elite từ cấp 6. Huge Wave và Final Wave. Golden Wave 5%. Almanac địch. Máy hủy tài liệu khẩn cấp 1 lần/đợt mỗi phía.
- Đợt địch gọi là "Tax Audit".

### 1.6. Các nước
- Thứ tự: Global Office → Việt Nam → Mỹ → Nhật Bản → Trung Quốc → Hàn Quốc → Brazil.
- Mỗi nước: cấp chi nhánh 1–15, XP = round(100 × 1.28^(cấp−1)), hệ số địch tăng dần theo nước, mở nước tiếp theo cần 30/30 vị trí + round(50.000 × hệ số).
- Mỗi nước có 8 nhân vật + 6 địch + 1 trùm + 1 pet + 1 cơ chế riêng + decor theo nước. Tổng 66 nhân vật (28 Rare / 18 Epic / 12 Legendary / 8 Heroic).
- Khung cảnh bao quanh khi đầy 10×10: Global rừng xanh, Việt Nam lúa/tre, Mỹ phố thị, Nhật anh đào, Trung núi đá, Hàn neon, Brazil nhiệt đới.

### 1.7. PvP và kiếm tiền
- Bot Battle cho LEVEL. Arena người thật cho RANK cúp Bronze → Legend. Bot phải ngụy trang như người thật: tên quốc tế, base không hoàn hảo, chờ 3–8 giây, có sai lầm, emote, replay. PvP live cần server riêng (đã có khung, chưa triển khai), async chỉ là dự phòng tàng hình.
- Arena thắng cướp 10% tiền đang tích của đối thủ.
- Kiếm tiền: Gems qua Google Play Billing. Starter Pack $0.99, Monthly Card $4.99, Battle Pass $7.99. Quay/pack tỉ lệ công khai: Rare 70%, Epic 22%, Legendary 7%, Heroic 1%. Bảo hiểm Legendary ở 50 lần, Heroic ở 100 lần. Nhân vật trùng thành mảnh nâng sao tối đa 5. Shop kiểu Shadow Fight 3: Packs/Gems/Special Offers/Daily Deals/Cosmetics, mở pack rung → nổ → lật thẻ. Người chơi miễn phí phải qua được mọi PvE nếu dùng đúng khắc chế. Không bán sức mạnh trực tiếp.

### 1.8. Cân bằng (công thức đã chốt)
- Giá bàn thứ n: round(40 × 1.30^(n−1)). Máu bàn: round(120 × 1.45^(cấp bàn−1)). Nâng cấp bàn: round(50 × 1.60^(cấp bàn−1)). Sửa bàn sập: 30% giá nâng cấp.
- Nhân vật tăng trưởng mỗi cấp: máu ×1.12, sát thương ×1.11, $/s ×1.10, tối đa cấp 20.
- Địch: máu ×1.16^(cấp địch−1), sát thương phá bàn ×1.12^(cấp địch−1), số lượng = min(40, 4 + floor(1.2×(cấp−1))).
- Mô phỏng đợt đầu: đủ 50$ ở giây 50, thắng đợt 1 trong ~15 giây với Iron Gate còn ~63% máu.
- Mở rộng lãnh địa: 2.000$ rồi 25.000$.

### 1.9. Chế độ test (mặc định cho Chu)
- Bật sẵn: tiền mặt 1.000.000.000$, cấp 100, Gems 99.999, mở khóa toàn bộ nhân vật/pet/chi nhánh/lãnh địa, base có sẵn 8 bàn có nhân viên ngồi đủ 6 vai trò + 2 pet.
- Tắt test trong Cài Đặt: ván mới cấp 1, 0$, đợt đầu sau 60 giây như người chơi thật.
- Cảnh cố định ban ngày. Không có chu kỳ ngày/đêm.

---

## PHẦN 2 — CHUẨN THẨM MỸ (phần bạn chịu trách nhiệm chính)

### 2.1. Ảnh chuẩn
- Mockup pixel isometric đã được Chu duyệt là chuẩn duy nhất. Chu chấm bản game hiện tại 1/10 so với mockup. Nhiệm vụ của bạn: kéo đồ họa lên ngang mockup.
- Trong mockup: văn phòng ấm cúng, sàn caro kem ấm hai tông, sếp ngồi bàn walnut giữa phòng có chồng giấy + cà phê bốc hơi + đèn bàn sáng + hộp bút, 6 nhân viên ngồi quanh gõ phím hai tay (tóc xanh hoodie vàng, tóc hồng đuôi ngựa áo teal, tóc cam đeo tai nghe, tóc tím, tóc nâu xoăn, tóc vàng kính), ghế hồng, vách kính trong thấp dọc lối đi, tường sau có cửa sổ lớn + màn hình dữ liệu biểu đồ + đồng hồ tròn + bảng ghim + kệ sách + hộp hồ sơ, đèn treo vàng ấm, hộp giấy xếp góc, pet robot và slime đi lại, ánh sáng ấm phủ toàn cảnh.

### 2.2. Phong cách vẽ
- Pixel art isometric 2:1. Bảng màu ấm từ mockup: sàn kem #EFD9A7/#DEC08A, ron #8A6A42, gỗ bàn nâu, bàn sếp walnut, đèn #FFE3A3/#FFC46B, cửa sổ đêm #16263F (chỉ trong tranh tham khảo, game cố định ban ngày), màn hình cyan #39C2D7 trên nền #0F2B3D. Tối đa 64 màu. Viền sel-out 1px.
- Bàn nhân viên: laminate sáng (sồi sáng, trắng/xám, beech, óc chó nhạt) + khung kim loại, như văn phòng thật hiện đại. Gỗ thật sẫm chỉ cho bàn sếp. 4 mẫu bàn, hai bàn kề nhau không trùng mẫu, nâng cấp giữ mẫu.
- Bàn gọn gàng: máy tính + đèn bàn + cốc cà phê + đúng 1 món đặc trưng nhỏ của vai trò. Mặt bàn thoáng. Bàn sếp: sếp + bàn + máy tính + giấy + cà phê + đèn.
- Nhân vật đọc được vai trò qua silhouette ở zoom 1x. Mỗi nhân vật ngoại hình riêng, không dùng nhân vật generic cho nhiều anh hùng. Bàn có người phải hiện đúng anh hùng được gán.

### 2.3. Tỉ lệ thật (đã tra cứu chuẩn văn phòng)
- Bàn nhân viên chuẩn 1200×600mm, cao 750mm. Bàn giám đốc 1800×900mm, chỉ rộng gấp 1,5 lần, cùng chiều cao. Vùng ghế sau bàn 900mm. Lối đi 900–1200mm. Mỗi vị trí ≥2,5m².
- Quy đổi game: 1 ô = 1,2m. Bàn nhân viên 1×1 ô. Bàn sếp đúng 1 ô giữa. Sếp cùng thang người với nhân viên: đầu khi ngồi cao bằng nhau (đo pixel lệch tối đa 5%), mặt bàn ngang thắt lưng cả hai.
- Tư thế ngồi chuẩn (Mayo Clinic): màn hình thẳng trước mặt ngay sau bàn phím, mép trên màn hình ngang tầm mắt, cách một cánh tay; bàn phím trước mặt, khuỷu 90–110°, cẳng tay song song mặt bàn; chuột cạnh bàn phím trong tầm tay; lưng thẳng tựa ghế; đùi song song sàn; chân phẳng trên sàn; đèn bàn phía đối diện tay chuột; cà phê trong tầm tay; gầm bàn trống cho chân.
- Luật hướng màn hình: màn hình quay về phía người ngồi. Nhân viên quay lưng về phía camera nên thấy mặt màn hình qua vai. Sếp góc 3/4 nên thấy lưng màn hình, mắt sếp ở màn hình, không bao giờ nhìn người chơi.

### 2.4. Chiều sâu và neo đất
- Vẽ theo thuật toán họa sĩ theo độ sâu isometric (điểm chân): bàn gần che bàn xa, người di chuyển ở trước vật sau mình và bị vật trước che. Nhân vật ngồi vẽ 3 lớp: nền bàn → thân → mép bàn trước. Đạn theo độ sâu đích. Số sát thương trên cùng.
- Điểm neo sprite cố định tại điểm chạm đất (giữa hai chân / góc trước-dưới footprint), không đổi giữa các khung hình.
- Bóng tiếp xúc: elip/diamond 2:1 ôm sát footprint, lệch dưới-phải (sáng từ trên-trái), alpha ~20–25%, khe hở giữa vật và bóng bằng 0px. Không bóng tròn rời. Không vật lơ lửng.
- Nội thất tĩnh không nhấp nhô. Nhân vật nhấp nhô tối đa 1px phần thân trên, chân và bóng đứng yên. Một hướng sáng toàn cảnh: mặt trên sáng nhất, trái trung, phải tối nhất.

### 2.5. Animation
- Ngồi làm việc: gõ phím hai tay, gật đầu nhẹ, nhấp cà phê, vươn vai, hoạt động riêng theo vai trò trên bàn (găng dung nham, máy in mini, chấm mực, rót trà, uống nước, xoay dao).
- Sếp gõ phím: dịch vùng tay trích từ chính tranh ±2px hai tay lệch pha, gật đầu 1px, thỉnh thoảng dừng nhìn quanh, địch gần thì tay đông cứng lo lắng, thắng đợt giơ tay. Cấm vẽ oval/khối chồng lên tay.
- Đi bộ 4 hướng: chân tay đung đưa, tóc/cà vạt trễ 1 khung hình.
- Đánh thường và chiêu riêng từng vai trò: lấy đà → ra đòn → thu chiêu. Chiêu đầy mana hiện tên chiêu + vòng hiệu ứng. Trúng đòn giật chớp. Chết ngã mờ dần. Thắng ăn mừng.
- Địch phá bàn: bàn rung nứt dần, chiêu địch có telegraph báo trước. Robot ăng-ten: sóng tín hiệu lan + hào quang lửa trên địch được buff.
- Màn hình máy tính chạy nội dung theo vai trò. Hơi cà phê bốc lên. Đèn sáng ấm.
- 60fps, zoom 0.8x–3x pixel vẫn nét (không mờ).

### 2.6. Giao diện (học ngôn ngữ thiết kế Dungeon Inc, không copy asset)
- Chữ chunky tròn đậm có viền tối dày + bóng cứng: Baloo 2 (700–800) cho tiêu đề/tiền/nút/số sát thương, Nunito cho đoạn dài. Baloo 2 có đủ dấu tiếng Việt.
- Bảng kem giấy #FFF6E3 → #F7E8C8, viền nâu 3px #6B4423, bo góc 18px, thanh tiêu đề gỗ, nút X tròn đỏ.
- Nút 3D bóng đáy cứng 5px, bấm lún 4px: xanh #38B24D khi đủ tiền, xám + giá đỏ khi thiếu, vàng #F5A623 cho tiền, đỏ #E5483C nguy hiểm. Giá in ngay trên nút.
- Chip HUD trên nền nâu mờ. Thanh icon tròn 56px hai bên, nhãn 10px, chấm đỏ báo mới.
- Số sát thương: trắng thường, vàng chí mạng, cam cường hóa, xanh lá hồi máu, viền nâu 2–3px.
- Chữ ngắn gọn nhất đủ nghĩa. Bàn trống chỉ ghi "Trống". Không đoạn văn dài trong bất kỳ bảng nào.

### 2.7. Những thứ tuyệt đối tránh
- Vách bao quanh từng bàn (trông như chuồng chó). Vách chỉ là kính trong thấp dọc lối đi.
- Nền đen/tối bao quanh cảnh. Ngoài lãnh địa là sương sáng mờ.
- Sếp to bất thường, sếp nhìn người chơi, tay gõ phím thành khối trắng/oval.
- Ổ khóa, dấu thừa, icon lạc lõng trên bản đồ. Đất khóa chỉ là sàn tối + viền đứt nét trong sương.
- Đèn treo và đồ trang trí 4 góc (Chu đã ra lệnh bỏ).
- Mặt bàn trong suốt do lỗi tách nền. Nhân vật generic dùng cho nhiều anh hùng. Bàn nhún nhảy.
- Chữ dài dòng, nhãn tràn cắt mép, số liệu bị cắt trên mobile.

---

## PHẦN 3 — TRẠNG THÁI CÔNG VIỆC HIỆN TẠI (bạn kế thừa)

### 3.1. Đã chạy được (Muse đã làm và kiểm chứng bằng ảnh chụp)
- Luồng thêm bàn trọn vẹn: mua trừ tiền đúng 1 lần, ghost xanh ô hợp lệ, ghost đỏ đất sếp/ô trùng, đặt bàn đúng mẫu, gán nhân viên, $/s tăng, hủy đặt giữ tiền, thiếu tiền khóa nút.
- Tiền tích vô hạn, thu tiền, popup offline 8 giờ đúng công thức 50%.
- Chiến đấu thật tại base: robot ăng-ten buff địch (chữ BOOST), chiêu đầy mana, bàn bị phá hiện "Hỏng", trùm áp sát bàn sếp, máy hủy tài liệu.
- Lãnh địa 5×5 sương → 7×7 → 10×10 cao nguyên + rừng xanh Global. Cảnh riêng 6 nước ở mức mã nguồn.
- Chế độ test: 1 tỷ đô, cấp 100, 8 nhân viên + 2 pet. Tắt test về ván cấp 1 trong cùng phiên.
- Shop mở pack kiểu Shadow Fight 3, Thư Viện 66/66 nhân vật sáng/khóa, bảng Xây Dựng một Trạm Làm Việc ảnh thật 4 mẫu.
- Lỗi nghiêm trọng đã sửa: biến không tồn tại làm mọi đợt địch không xuất hiện.

### 3.2. Asset sẵn có (thư mục sprites/, tất cả tách nền magenta, tím dư 0, ≤64 màu)
- Bàn sếp v8 (sếp lớn đúng tỉ lệ, tay có ngón trên phím, chuột phải, lưng màn hình về phía người xem).
- 4 mẫu bàn nhân viên × 2 trạng thái (có người ngồi/màn hình bật, trống/màn hình tắt).
- 18 anh hùng Global + 96 tranh nhân vật/địch/trùm/pet của 6 nước.
- Địch thuế đủ roster Global + robot ăng-ten. Pet: Biscuit, Pepper, Pico.
- Màn hình dữ liệu, tủ hồ sơ, máy in (đồ góc đã bỏ khỏi cảnh theo lệnh Chu).

### 3.3. Chưa đạt (việc của bạn)
- Cảnh tổng thể vẫn thua mockup về mật độ chi tiết, độ sống, biểu cảm nhân vật. Chu chấm 1/10.
- Sprite cần vẽ lại theo chuẩn mockup: bàn sếp, bàn nhân viên nhiều biến thể, vách kính, màn hình dữ liệu, pet, cây rừng, sương.
- Ảnh đối chiếu game cạnh mockup từng yếu tố chưa có bản đạt.
- Cảnh 10×10 từng nước chưa có ảnh trực tiếp (mới có Global).
- Vòng soi mở pack và trùm 3 pha chưa chụp lại.

### 3.4. Hạ tầng
- Game là web artifact "Văn Phòng Idle" (slug van-phong-idle), chạy trong Muse của Chu. Link công khai vẫn bản cũ, chỉ cập nhật khi Chu bảo.
- Android: khung Capacitor 6 sẵn sàng, appId tạm com.officeidlewar.game, build AAB qua GitHub Actions (máy này không có Java/Android SDK).
- Server PvP: khung Socket.io sẵn sàng, chưa triển khai. Quyết định còn treo: tên game tiếng Anh chính thức, domain, cách đăng nhập, độ dài mùa giải.

---

## PHẦN 4 — VIỆC CỦA BẠN VÀ CÁCH BÀN GIAO

### 4.1. Vẽ sprite
- Mỗi sprite: một vật thể duy nhất, nền magenta đặc #FF00FF, isometric 2:1, không chữ, không watermark, bóng tiếp xúc mềm dưới vật.
- Thứ tự ưu tiên: bàn sếp → bàn nhân viên có người (biến thể theo vai trò và ngoại hình) → vách kính → màn hình dữ liệu tường → pet → cây rừng/sương → địch/trùm từng nước.
- Muse tách nền magenta, kiểm chứng phóng 3x + đếm pixel (tím dư 0, mặt bàn đặc ≥94%), gắn vào game, chụp đối chiếu với mockup.

### 4.2. Soi thẩm mỹ
- Khi được đưa ảnh chụp game + mockup: đối chiếu từng yếu tố (sàn, tường, bàn sếp, bàn nhân viên, vách kính, mật độ đồ, ánh sáng, tỉ lệ, animation). Liệt kê điểm lệch kèm cách sửa cụ thể nhìn thấy được. Không khen xã giao, không tự chấm điểm cao.

### 4.3. Quy tắc làm việc của Chu (bắt buộc)
- Tra cứu tham khảo thật trước khi vẽ bất cứ thứ gì có chuẩn thực tế. Không vẽ mò rồi sửa đi sửa lại.
- Tự tìm lỗi Chu chưa chỉ ra trên toàn bộ sản phẩm, không chỉ sửa chỗ được chỉ.
- Trước mỗi lần gửi bất kỳ bản nào: tự coi bản đó chưa hoàn thiện, soi và sửa lặp lại đến khi một vòng trọn vẹn không tìm thêm được lỗi. Chỉ gửi sau vòng soi sạch.
- Không gọi bản nào là hoàn chỉnh khi chưa qua đủ cổng: luồng thêm bàn đầu-cuối, cận cảnh sếp (gõ phím/bóng/che khuất), neo đất khe hở 0px, tiền tích vô hạn + popup offline, console sạch, đối chiếu mockup từng yếu tố.
- Chu không có thời gian duyệt từng vòng. Làm ra hồn rồi gửi một lần.
- Chat với Chu bằng tiếng Việt. Nội dung game tiếng Anh.

### 4.4. File spec chi tiết đính kèm (đọc khi cần chi tiết)
- characters.md: 18 anh hùng Global, chỉ số, nội tại, chiêu.
- enemies.md + enemies-countries-revised.md: hệ thống địch, roster, khắc chế.
- countries.md: 7 nước, 66 nhân vật, cơ chế riêng.
- balance.md: mọi công thức cân bằng.
- monetization.md: shop, pack, tỉ lệ, bảo hiểm.
- animation.md: spec animation đầy đủ.
- pixel-art.md + pixel-art-reference.md + desks-zoom.md: chuẩn pixel, bàn, zoom.
- dungeon-inc-ui.md: chuẩn giao diện.
- names-en.md: tên tiếng Anh 66 nhân vật.
