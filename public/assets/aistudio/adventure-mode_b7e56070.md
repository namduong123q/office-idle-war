# Chế độ Phiêu Lưu + Arena (Chu chốt 22:49, 1/12/2026)

## Cấu trúc tổng thể
- **Màn hình chính = văn phòng farm tiền**: sếp + bàn + nhân viên ngồi làm việc ra $/s, thu tiền, nâng cấp, mở rộng lãnh địa. Đây là nơi idle, không phải nơi đánh nhau chính nữa.
- **Phiêu Lưu (Adventure)**: bản đồ từng nước kiểu PvZ2. Mỗi nước có **30 vòng** (stage). Trong 30 vòng có rải rác vòng khó và rải rác vòng mở nhân viên mới. Hết 30 vòng nước này thì sang nước khác.
- **Arena**: dùng đúng cơ chế đánh của Phiêu Lưu để lên rank cúp.

## Vòng lặp Phiêu Lưu
1. Chọn nước → bản đồ 30 vòng dạng đường đi (node nối nhau), vòng đã qua sáng, vòng hiện tại nhấp nháy, vòng khóa tối. Vòng khó có biểu tượng riêng (đầu lâu/cờ), vòng mở nhân viên mới có biểu tượng nhân vật.
2. Bấm vòng → màn hình **chọn đội + sắp chỗ**: người chơi chọn nhân vật từ bộ sưu tập đã mở, đặt vào các ô trên lưới văn phòng của vòng đó (số ô đặt tăng dần theo tiến trình: bắt đầu 3 chỗ, mở thêm ở các vòng mốc, tối đa 8). Xem trước đội hình địch của vòng (loại địch, số lượng, độ khó) để chọn khắc chế.
3. Bấm "Đánh" → trận tự động (auto chess): nhân vật đứng yên tại ô đã đặt (Đỡ Đòn đi tuần quanh vị trí), tự đánh địch trong tầm, mana đầy tự tung chiêu, stack hoạt động như spec cũ. Người chơi không điều khiển trực tiếp trong trận, chỉ xem; có nút tốc độ x1/x2 và nút đầu hàng.
4. Địch vào từ các cạnh bản đồ theo đợt (mỗi vòng 3–5 đợt, vòng khó có Elite/trùm), tiến về bàn sếp ở cuối phòng. Nhân vật chặn đánh. Thua khi bàn sếp bị phá hoặc toàn đội ngã. Thắng khi diệt hết các đợt.
5. Thắng vòng: nhận vàng + XP, mở vòng kế. Vòng mốc mở nhân vật mới (gợi ý rải rác: vòng 3, 7, 12, 18, 24, 30 mở 6 trong 8 nhân vật của nước; 2 nhân vật còn lại mở qua cấp/gacha như cũ). Vòng 10, 20 là vòng khó Elite; vòng 30 là trùm của nước.
6. Thua: được thử lại ngay, đổi đội hình/sắp chỗ khác. Không phạt tiền.

## Arena (cùng cơ chế)
- Chọn đội + sắp chỗ như Phiêu Lưu, đối thủ là đội của người chơi khác (bot ngụy trang như người thật theo spec cũ).
- Hai đội đặt ở hai nửa sân, tự đánh. Thắng được cúp lên rank Bronze → Legend, cướp 10% tiền đang tích của đối thủ như spec cũ.
- Bot Battle giữ vai trò luyện cấp: cũng dùng màn hình chọn đội + sắp chỗ, địch là đội bot theo cấp.

## Quan hệ với màn hình chính
- Tiền farm ở văn phòng dùng để nâng cấp nhân vật/bàn, mở vòng khó cần đội mạnh hơn → quay về farm/nâng cấp rồi đánh tiếp (vòng lặp PvZ2: farm ở nhà, đánh ở bản đồ).
- Nhân vật mở ở Phiêu Lưu dùng được ngay ở văn phòng (gán vào bàn ra tiền) và ngược lại.
- Đợt thanh tra thuế ngẫu nhiên ở màn hình chính: giữ ở mức nhẹ (sự kiện thỉnh thoảng, nhân viên đang ngồi tự đánh như hiện tại) hoặc bỏ hẳn — mặc định giữ nhẹ để văn phòng sống, nhưng tiến trình chính nằm ở Phiêu Lưu.

## Kỹ thuật tái dùng
- Engine chiến đấu hiện tại (mana, stack, chiêu, robot buff, phá bàn) tái dùng nguyên vẹn; thay lớp điều khiển: thay vì nhân viên ngồi bàn tự đánh tại base, đội hình do người chơi chọn + đặt ô trước trận.
- Lưới đặt quân: dùng lưới ô isometric hiện tại của lãnh địa nước đó; ô đặt hợp lệ sáng lên khi kéo nhân vật.
- Cân bằng: sức mạnh địch theo vòng (vòng 1 yếu nhất, vòng 30 trùm), hệ số nước tăng dần như spec countries.md.
