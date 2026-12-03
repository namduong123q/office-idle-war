# RECOVERY — quay lui về mốc ổn định

Nguyên tắc: lịch sử Git là đường khôi phục duy nhất. Không giữ thư mục sao lưu trong repo;
mốc tốt được gắn thẻ `stable-YYYY-MM-DD`.

## Xem các mốc

```bash
# qua GitHub web: repo -> Tags
# hoặc API: GET /repos/namduong123q/office-idle-war/tags
```

Mốc hiện có:
- `stable-2026-12-04` — sau đợt hệ thống hóa code (kiến trúc + kiểm thử + dọn code chết).

## Quay lui khi bản mới lỗi

1. Xác định mốc tốt gần nhất (tag) và commit lỗi trên `main`.
2. Tạo commit quay lui trên `main` bằng cây của mốc tốt (không xóa lịch sử):
   - Kéo cây của tag về thư mục sạch, chạy `npm run check` xác nhận xanh.
   - Đẩy cây đó lên `main` bằng delta-push với thông điệp `revert: quay lui ve stable-YYYY-MM-DD (ly do)`.
   - Cách này giữ nguyên mọi commit cũ trong lịch sử; bản lỗi vẫn tra được khi cần sửa tiếp.
3. Dựng lại bản chơi thử từ cây đã quay lui (mục dưới) và kiểm chứng ảnh trước khi báo cáo.

Không dùng force-push xóa lịch sử: mất đường tra cứu lỗi và làm lệch cây AI Studio.

## Dựng lại bản chơi thử từ mã nguồn

```bash
npm ci --legacy-peer-deps   # cài đúng khóa phụ thuộc
npm run check               # cổng kiểm chứng: kiểu + test + audit + build
npm run verify:screens      # chụp màn hình 915x412 kiểm chứng bằng mắt
# Bản chơi thử offline (mở file trực tiếp):
npx vite build --base=./    # rồi nén dist/ thành zip, kèm HUONG-DAN.txt
```

## Gắn thẻ mốc mới

Sau mỗi đợt sửa lớn đã qua `npm run check` + kiểm chứng ảnh:

```bash
# Tạo ref tag trỏ vào commit HEAD hiện tại (API):
# POST /repos/namduong123q/office-idle-war/git/refs
# { "ref": "refs/tags/stable-YYYY-MM-DD", "sha": "<HEAD sha>" }
```

Ghi mốc mới vào CHANGELOG.md và mục "Mốc hiện có" ở trên.

## Đồng bộ AI Studio (Gemini)

- GitHub `main` là nguồn chuẩn. AI Studio là cây làm việc của Gemini: kéo (Pull) từ GitHub trước khi giao việc vẽ; Gemini xong thì Push về GitHub rồi mới sửa tiếp ở phía code.
- Xung đột file: ưu tiên bản GitHub trừ phần hình Gemini vừa vẽ chưa có trên GitHub.
- Không sửa cùng một file ở cả hai phía trong cùng một lượt.
