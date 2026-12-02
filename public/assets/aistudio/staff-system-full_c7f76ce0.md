# HỆ THỐNG NHÂN VIÊN TOÀN DIỆN — Office Idle War (Chu yêu cầu 2026-12-02 00:23)

Nguồn gốc: specs/characters.md (18 anh hùng Global chi tiết), specs/countries.md (66 nhân vật 7 nước), specs/enemies.md (hệ địch gương), bài học Dungeon Inc (nhân viên từ rương, trùng nâng cấp, vai trò Sản Xuất/Hy Sinh/Chiến Đấu, 1 nhân viên + 1 bẫy mỗi phòng).

## 1. Tổng quan
- 66 nhân viên (heroes) thuộc 7 chi nhánh/quốc gia: Global 18, Việt Nam 8, Mỹ 8, Nhật 8, Trung Quốc 8, Hàn Quốc 8, Brazil 8.
- Mỗi nhân viên thuộc 1 trong 6 vai trò chiến đấu + 1 vai trò phòng (Sản Xuất / Chiến Đấu / Hy Sinh).
- Nhân viên dùng chung cho: phòng (đi lại, tạo tiền, phòng thủ), Phiêu Lưu (chọn đội + sắp chỗ), Arena/Bot.

## 2. Sáu vai trò chiến đấu
- Đấu Sĩ (Fighter): cận chiến, cân bằng máu/sát thương, chiêu diện nhỏ quanh mình.
- Xạ Thủ (Shooter): tầm xa ném tài liệu, sát thương đơn cao, yếu cận chiến.
- Pháp Sư (Mage): sát thương diện rộng, chiêu mạnh, máu thấp, mana nhanh.
- Trợ Thủ (Support): hồi máu, buff tốc độ/sát thương, làm chậm địch.
- Đỡ Đòn (Tank): máu cao, hút đòn (taunt), đi tuần giữa phòng, chặn địch.
- Sát Thủ (Assassin): nhanh, chí mạng cao, lướt tới địch yếu máu nhất.

## 3. Vai trò phòng (học Dungeon Inc)
- Sản Xuất (Producer): tăng % thu nhập phòng + tăng tốc chu kỳ phòng.
- Chiến Đấu (Fighter): sát thương phòng thủ cao.
- Hy Sinh (Sacrifice): ngã xuống trả tiền mặt + buff tạm cho phòng.
- Mỗi phòng tối ưu: nhân viên + 1 bẫy phòng thủ (máy hủy tài liệu, cổng an ninh, chuông báo cháy... nâng cấp riêng).

## 4. Chỉ số mỗi nhân viên
- Máu (HP), Sát thương (ATK), Tầm đánh (Range), Tốc độ đánh (Atk Speed), Tốc độ chạy (Move Speed), Chí mạng % (cap 60%), Thu nhập $/s đóng góp phòng, Power (điểm sức mạnh tổng hợp), Cấp (tối đa 20), Sao (tối đa 5, +8% chỉ số/sao).
- Tăng trưởng theo cấp: HP ×1.12, ATK ×1.11, $/s ×1.10 mỗi cấp.

## 5. Phân hạng hiếm (rarity)
- Rare ×1.0 (28 nhân vật), Epic ×1.25 (18), Legendary ×1.6 (12), Heroic ×2.2 (8).
- Mở dần theo cấp người chơi: Rare Lv1–3, Epic 4–7, Legendary 8–12, Heroic 13+.
- Thẻ nhân vật: khung màu theo hạng, thẻ sở hữu phát sáng vàng, thẻ khóa xám + điều kiện mở.

## 6. Chiêu thức & nội tại
- Mana: tích từ đánh trúng + bị đánh + hồi chậm; đủ 100% tự tung chiêu riêng theo vai trò (hiện tên chiêu + hiệu ứng vòng), hết đợt về 0.
- Stack: đòn trúng +1 (tối đa 5) tăng sát thương + tích mana; đầy 5 thì đòn kế cường hóa ×2 tiêu hết stack; rớt dần khi không trúng.
- Nội tại kép: 1 nội tại kinh tế (tăng $/s, giảm giá, tăng vàng hạ địch...) + 1 nội tại chiến đấu, bậc mở ở cấp 1/5/10; cộng hưởng đội hình khi đủ vai trò; mọi % có trần cứng ($/s +60%, sát thương +50%, chí mạng 60%, vàng hạ địch +40%, giảm giá −25%, giảm sát thương 60%).

## 7. Thu thập & nâng cấp
- Nguồn: rương thanh tra (thắng đợt), rương chìa khóa, gacha shop (tỉ lệ công khai Rare 70/Epic 22/Legendary 7/Heroic 1%, bảo hiểm Legendary 50 / Heroic 100), vòng mở nhân vật Phiêu Lưu (3/7/12/18/24/30), sự kiện.
- Trùng nhân vật → mảnh nâng sao (tối đa 5 sao) + XP nhân vật.
- Nâng cấp nhân viên: tiền mặt theo cấp, bấm vào nhân vật mở khung thuộc tính (hình lớn, tên, vai trò, cấp, sao, chỉ số đầy đủ, chiêu, nội tại, trang bị, nút nâng cấp/đổi phòng).
- Trang bị: 3 ô (vũ khí văn phòng, phụ kiện, huy hiệu) tăng chỉ số, rơi từ rương/trùm.

## 8. Phòng & nhân viên đặc trưng
- Mỗi phòng có nhân viên đặc trưng theo chủ đề (Bảo Vệ: Đỡ Đòn/Đấu Sĩ; Lễ Tân: Trợ Thủ; Kế Toán: Sản Xuất; IT: Pháp Sư; Kinh Doanh: Xạ Thủ; Giám Đốc: anh hùng mạnh nhất + giám đốc NPC).
- Nhân viên đúng phòng sở trường: +25% hiệu quả (thu nhập + chiến đấu).
- Số nhân viên tối đa mỗi phòng tăng theo cấp phòng; phòng sau chứa nhân viên mạnh hơn.

## 9. Danh sách 18 nhân viên Global (chi tiết đầy đủ trong characters.md)
Iron Gate (Tank), Magma Fist (Fighter), Inkjet Lady (Shooter), Ledger Witch (Mage), Silent Blade (Assassin), Coffee Storm (Support), + 12 nhân viên còn lại với chỉ số/chiêu/nội tại riêng. Tên hiển thị tiếng Anh đứng một mình (không dạng "[Tên], the [Danh hiệu]"); tên người thật chỉ trong hồ sơ.
6 nước còn lại mỗi nước 8 nhân viên theo chủ đề nước (countries.md) + cơ chế riêng từng nước.

## 10. Địch gương (hệ thống nhân viên phía địch)
- Đội thanh tra thuế có hệ thống bài bản như quân ta: vai trò, chiêu có telegraph, nội tại, khắc chế từng loại (giáp nứt từng bậc, nhảy qua, bay, đào hầm, phản vật ném, trói, hồi máu), robot ăng-ten buff hào quang lửa, trùm 3 giai đoạn. Chi tiết: enemies.md. Almanac địch hiển thị điểm yếu.

## 11. Giao diện nhân viên
- Thư viện (Almanac): lưới thẻ 66 nhân viên, lọc vai trò/hạng/nước; sở hữu sáng màu, chưa có bóng tối + khóa + điều kiện mở; bấm thẻ xem hồ sơ đầy đủ.
- Khung thuộc tính khi bấm nhân vật trong phòng/trận: chỉ số cập nhật thời gian thực khi đang đánh.
- Màn hình chọn đội Phiêu Lưu/Arena: thẻ nhân viên kéo-thả vào ô, hiện Power đội, gợi ý khắc chế địch.
