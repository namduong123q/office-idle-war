# Arena 3D — lớp render Three.js (Chu chốt 4/12/2026)

## Phân công 2D/3D
- **Arena dùng nhân vật 3D** (cần nhiều góc trên bàn lục giác).
- **Thủ thành chính (Chiến Dịch + phòng) dùng 2D + hiệu ứng chiều sâu** (1 góc nhìn: parallax, bóng theo độ sâu, ánh sáng đèn, sương mờ lớp xa, xếp lớp độ sâu).
- Hai lớp render cùng tồn tại: 2D PixiJS cho thủ thành, 3D Three.js cho Arena.

## LUẬT CỨNG — nhận diện nhân vật 3D (Chu chốt 4/12/2026)
Nhân vật 3D phải là **100% nhân vật chuẩn của game**:
- Cùng nhận diện, trang phục, đạo cụ, tỉ lệ như bản 2D chuẩn của chính nhân vật đó.
- Không thêm thắt, không biến hóa làm sai lệch đáng kể, không bịa thêm nhân vật.
- Khác biệt duy nhất giữa hai bản: 2D hay 3D.
- Khi dựng mô hình 3D: **đối chiếu từng nhân vật với tranh 2D chuẩn của chính nó, đặt cạnh nhau so sánh** (mặt, tóc/mũ, trang phục, màu, đạo cụ, tỉ lệ đầu/thân). Lệch nhận diện là làm lại, không chấp nhận "gần giống".
- Nguồn chuẩn 2D: `gemini-pack/<slug>/` (portrait + full-body) và thẻ hồ sơ v3 `char-sheets/v3/`. Tỉ lệ đầu/thân lấy theo tranh chuẩn từng nhân vật — không áp một tỉ lệ chibi chung cho mọi nhân vật nếu tranh chuẩn khác.

## Nguyên tắc đồ họa nhân vật (Chu sửa 4/12/2026 — áp cho cả 2D thủ thành lẫn Arena 3D)
- Dùng **đồ họa vẽ/render phủ lên khung xương** — không dùng ảnh tạo sẵn dán phủ lên.
- Dựa vào ảnh demo/chuẩn (CHUAN-PHONG-CACH, nhân vật mẫu) mà tạo đồ họa hợp lý phủ từng chi tiết: trang phục là lớp đồ họa biến dạng theo xương, có **tạo khối, lồi lõm, ánh sáng, bóng cel**.
- **Khớp cầu được che bằng khối trang phục render thật** (tay áo phủ qua khuỷu, ống quần phủ qua gối) — không lộ bóng khớp, không dán ảnh phẳng.
- Hai mẫu ma nơ canh hiện tại (khớp lộ bóng vàng) phải làm lại theo chuẩn này: khung xương giữ nguyên, lớp phủ đồ họa mới có khối + sáng tối che kín khớp ở mọi góc xoay.
- **Kiểm chứng**: phóng to khớp ở nhiều góc xoay — không lộ khớp, khối sáng tối đọc rõ.

## Kỹ thuật (từ prototype research-animation/3d-characters/prototype/)
- Phôi ma nơ canh Quaternius UAL (CC0), một rig dùng chung, thư viện animation dùng chung.
- Mặt vẽ tay trên mặt trụ elip ôm đầu (MeshBasicMaterial để mực luôn đen rõ), biểu cảm đổi theo trạng thái (bình thường/quyết tâm/đau/choáng/ngã + chớp mắt).
- Đạo cụ gắn xương (mũ, huy hiệu, vũ khí/đạo cụ theo tranh chuẩn).
- MeshToonMaterial gradient 3 dải + viền mực inverted-hull: viền đen đậm, sạch, mượt — không run, không gai (chuẩn nét Chu chốt 3/12).
- Bàn lục giác 3D, camera chéo từ trên; logic Arena (arenaSim) giữ nguyên, chỉ thay lớp vẽ.
- Số sát thương: sprite chữ/overlay; màu theo luật cũ (vàng trên địch, đỏ trên nhân viên, crit cam + ★).

## Xoay hướng nhân vật (Chu trình bày 4/12/2026 — nguyên tắc chung)
- **Nguyên tắc chung**: hướng mặt nhân vật 3D trong Arena **luôn do trạng thái trận quyết định** — đang tiến tới mục tiêu nào, đang bị đẩy lùi hướng nào, đổi mục tiêu, né tránh vòng ra sau lưng địch, dự bị vào sân quay về phía giao tranh, chiêu xoay tròn, bị kéo/hất văng, tàn cuộc mọi tổ hợp còn lại. Hệ thống xoay là **cơ chế chung**: nhân vật luôn xoay mượt về hướng hành động hiện tại; **không có hướng cố định theo phe hay theo vị trí xuất phát**.
- Nhân vật di chuyển tự do trên bàn lục giác; hướng mặt = hướng di chuyển/mục tiêu hiện tại, xoay liên tục được mọi góc.
- Mặc định đầu trận: quân ta quay lưng về phía người chơi, nhìn về phía địch; quân địch nhìn về phía ta.
- Ví dụ Chu đưa (một trường hợp của nguyên tắc, không phải toàn bộ yêu cầu): 2 sát thủ 2 bên bay xuống cuối sân đối diện; khi cả đội chết hết còn mỗi 2 con đó, chúng phải hướng vào nhau và hướng vào giữa bàn cờ — con đã ở sân đối phương muốn về giữa bàn phải tự đặt mình vào chuyển động đi lên như một đấu sĩ quân địch đầu trận, nhìn đối thủ chính diện.
- Hiệu ứng chiêu có động tác xoay tròn phải **xoay được thật trong 3D**.
- **Kiểm chứng bắt buộc bằng nhiều tình huống khác nhau** (ngoài ví dụ sát thủ): đổi mục tiêu giữa trận; bị hất văng rồi đứng dậy quay lại; dự bị vào sân quay về phía giao tranh; chiêu xoay tròn; tàn cuộc 2 sát thủ đối đầu 2 đầu sân tự xoay mặt vào nhau tiến về giữa bàn. Quay GIF từng tình huống.

## Cổng kiểm chứng từng nhân vật 3D
1. Ảnh đặt cạnh: tranh 2D chuẩn (portrait + full-body) | mô hình 3D (trước + nghiêng) cùng cỡ hiển thị.
2. Soi từng điểm: mặt (mắt/mũi/miệng), tóc/mũ, trang phục + màu, đạo cụ, tỉ lệ.
3. GIF đi/đánh/trúng/choáng/ngã ở cỡ Arena thật.
4. FPS + draw calls trên cảnh Arena đầy (ghi rõ SwiftShader không đại diện GPU điện thoại; đo máy thật trước khi chốt phát hành).
