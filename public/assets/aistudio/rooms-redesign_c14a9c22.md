# Cải tổ cấu trúc: phòng ngang kiểu Dungeon Inc (Chu chốt 2026-12-02 00:15)

Chu: "cải tổ không làm như này nữa, tao sẽ chuyển về làm tầng y hệt dungeon inc, khác là khung ngang thôi, không phải là tầng mà là phòng, vuốt ngang sẽ chuyển phòng như ý, từng phòng sẽ được thiết kế cụ thể nhưng bố cục chung phòng đầu tiên sẽ là phòng bảo vệ, tiếp theo là lễ tân,..... cho đến phòng sau cùng là giám đốc, đi từ ông bảo vệ chứ không phải đi từ giám đốc nữa... không cần set cho t tiền với cấp các thứ nữa, để t chơi từ đầu"

## Cấu trúc mới (thay lưới lãnh địa 5x5/7x7/10x10 + sếp trung tâm)
- Game là một dãy PHÒNG xếp ngang như các tầng Dungeon Inc nhưng khung ngang (landscape). Vuốt ngang (swipe/drag) hoặc nút mũi tên để chuyển phòng; camera trượt ngang mượt giữa các phòng.
- Thứ tự phòng từ đầu đến cuối: 1 Bảo Vệ → 2 Lễ Tân → 3 Văn Thư → 4 Kế Toán → 5 Nhân Sự → 6 Kinh Doanh → 7 Kỹ Thuật (IT) → 8 Marketing → 9 Phòng Họp → 10 Phó Giám Đốc → 11 Giám Đốc (phòng cuối). Người chơi bắt đầu ở phòng Bảo Vệ, mở dần từng phòng về phía Giám Đốc (không còn bắt đầu từ giám đốc).
- Mỗi phòng thiết kế cụ thể riêng: chủ đề nội thất, nhân viên đặc trưng, mức thu nhập riêng, số vị trí làm việc riêng. Phòng sau giàu hơn, mạnh hơn phòng trước.
- XÓA HỆ THỐNG BÀN LÀM VIỆC (Chu làm rõ 00:16, 2/12): không còn mua bàn/gán bàn/vị trí bàn. Nhân vật ĐI LẠI tự do trong phòng (đi tuần, làm việc di chuyển giữa các điểm trong phòng), tạo tiền $/s theo nhân viên của phòng; tuyển nhân viên vào phòng, nâng cấp nhân viên bằng cách bấm vào nhân vật. Bàn ghế chỉ còn là đồ trang trí phòng. Tiền tích không hạn mức, nút thu tiền, offline 50% tối đa 12h (giữ).
- Địch thanh tra thuế vào từ phía phòng Bảo Vệ (mép trái), ĐÁNH TỪNG PHÒNG một: vào phòng thì nhân viên phòng đó lao vào đánh (mana/chiêu/stack giữ nguyên), hạ hết nhân viên phòng mới qua phòng kế; thua khi phòng Giám Đốc bị phá (giám đốc bị hạ). Đợt thuế mạnh dần theo tiến trình. Nhân viên ngã xuống hồi sinh sau đợt (hoặc hồi máu theo thời gian).
- Chế độ Phiêu Lưu (30 vòng/nước, chọn đội + sắp chỗ + trận tự động) và Arena/Bot giữ nguyên như đã chốt; nhân viên mở khóa dùng chung.
- CHƠI TỪ ĐẦU: mặc định ván mới tiền 0, cấp 1, chỉ mở phòng Bảo Vệ — BỎ mặc định test 1 tỷ/cấp 100 (chế độ test trong Cài Đặt vẫn giữ làm tùy chọn tắt mặc định).
- Phong cách: dark fantasy gai góc kiểu Dungeon Inc (specs/dungeon-inc-dark-style.md) — phòng tối, khung góc nhọn, chữ góc cạnh; mỗi phòng một tông sáng riêng như các tầng Dungeon Inc.
- Mở phòng mới: đủ vị trí phòng hiện tại + trả tiền mở phòng kế (giá tăng dần); mở phòng có hiệu ứng trượt camera tới phòng mới.
