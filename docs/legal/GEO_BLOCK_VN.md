# Cơ chế chặn lãnh thổ Việt Nam — Office Idle War

Tài liệu này là đặc tả pháp lý + kỹ thuật cho cơ chế chặn người chơi tại
Việt Nam, để game phát hành ở thị trường nước ngoài mà không cung cấp
dịch vụ trò chơi điện tử vào Việt Nam. Đọc kèm: `server/geoGuard.ts`
(máy quyết định), `server/geoGuardExpress.ts` (middleware),
`src/utils/regionGate.ts` (phía client), `scripts/test-geo-guard.ts`
(test ma trận quyết định).

## 1. Quyết định đã chốt

- Game thuộc loại **G1** theo Nghị định 147/2024/NĐ-CP. Nhà phát triển
  là cá nhân người Việt Nam (indie), **không xin giấy phép G1 tại Việt
  Nam** ở giai đoạn này.
- Game **không được cung cấp cho người sử dụng tại Việt Nam**, kể cả
  xuyên biên giới — đúng điều kiện mà Nghị định 147 đặt ra cho việc
  cung cấp game vào VN (phải có doanh nghiệp VN + giấy phép).
- **Bản tiếng Việt vẫn giữ.** Tiếng Việt là 1 trong 9 ngôn ngữ của game
  (en, vi, es, pt, ja, ko, … trong `src/utils/i18n.ts`), phục vụ cộng
  đồng người Việt sinh sống ở nước ngoài. Ngôn ngữ không phải tiêu chí
  chặn — xem mục 2.

## 2. Nguyên tắc pháp lý cốt lõi: chặn theo LÃNH THỔ, không theo NGƯỜI

Cơ chế này chỉ trả lời một câu hỏi: *"lần truy cập này có xuất phát từ
lãnh thổ Việt Nam hay không?"* Nó không hỏi người chơi là ai, quốc
tịch gì, nói tiếng gì.

- Người Việt sống ở Mỹ, có tài khoản Play Mỹ, IP Mỹ, thanh toán Mỹ →
  **được chơi**, kể cả khi chọn giao diện tiếng Việt.
- Người nước ngoài đang ở Việt Nam, IP VN → **bị chặn** như mọi truy
  cập từ VN.

Đây là cách chặn đứng vững nhất vì nó khớp đúng bản chất quy định:
Nghị định 147 quản lý việc *cung cấp dịch vụ cho người sử dụng tại
Việt Nam* — yếu tố lãnh thổ nơi dịch vụ được tiêu thụ, không phải
quốc tịch của người tiêu thụ hay của nhà phát triển.

## 3. Bốn lớp chặn (phòng thủ theo chiều sâu)

Không lớp nào đứng một mình là đủ; bốn lớp chồng nhau để một lớp bị
vượt (ví dụ VPN qua được lớp IP) thì lớp sau vẫn giữ.

### Lớp 1 — Cửa hàng (Google Play)
- Play Console → Production → Countries/regions: **bỏ chọn Việt Nam**.
- Không phát tán APK/link tải trực tiếp ngoài store (sideload phá lớp
  này hoàn toàn).
- Internal Testing không bị áp chặn quốc gia của Google — kênh này chỉ
  dành cho tester được mời (tối đa 100), không phải phát hành công
  chúng, và là kênh để nhà phát triển tự kiểm thử.

### Lớp 2 — Biên mạng (Cloudflare, trước khi tới server)
Chặn IP VN ngay ở edge, rẻ và sớm nhất. WAF custom rule:

```
(ip.geoip.country eq "VN") and not (http.request.uri.path contains "/api/region/check")
```
Action: Block. (Đường `/api/region/check` được chừa để client nhận
được phản hồi "blocked" có cấu trúc và hiện thông báo tử tế thay vì
lỗi mạng; mọi route online còn lại bị chặn cứng.)

Tương đương nginx (nếu không dùng Cloudflare):
```nginx
geo $blocked_vn { default 0; VN 1; }   # cần GeoIP2 country database
location /api/ { if ($blocked_vn) { return 451; } }
```

### Lớp 3 — Server game (máy quyết định `geoGuard.ts`)
Middleware `requireAllowedRegion` gắn vào MỌI route online: đăng
nhập, ghép trận, chat, bảng xếp hạng, thanh toán. Quyết định dựa trên
nhiều tín hiệu (mục 4), không chỉ IP. Client không tự quyết — chỉ
server mới thấy IP thật và tự quét quốc gia của IP đó (header
`CF-IPCountry` từ edge tin cậy, hoặc tự tra GeoIP khi không có
header). Client còn tự quét lại định kỳ 5 phút/lần và mỗi khi mạng
kết nối lại (`startRegionMonitor`) để bắt trường hợp đổi mạng/di
chuyển giữa phiên chơi.

### Lớp 4 — Tài khoản & thanh toán (kiểm tra lại theo thời gian)
- Khi người chơi đổi phương thức thanh toán, đổi số điện thoại, hoặc
  đăng nhập từ IP của một quốc gia khác hẳn quốc gia đăng ký: chạy lại
  `evaluateRegionAccess`. Tín hiệu mạnh VN xuất hiện lúc này → khóa
  tính năng online ngay; tín hiệu chưa rõ → hệ thống tự xác minh lại
  bằng tín hiệu máy, không hỏi người chơi.
- Google Play Billing / App Store tự từ chối giao dịch khi quốc gia
  tài khoản là VN vì game không phân phối tại VN (lớp 1) — lớp 4 là
  lưới dự phòng cho các kênh thanh toán khác.

## 4. Ma trận tín hiệu

**Toàn bộ tín hiệu dưới đây do PHẦN MỀM TỰ QUÉT/TỰ ĐỌC** — server tự
tra quốc gia của IP kết nối (header từ edge tin cậy hoặc tự tra cơ sở
dữ liệu GeoIP theo IP socket thật), app tự đọc thông số nhà mạng/SIM/
múi giờ/locale từ thiết bị, hệ thống tự đối chiếu quốc gia tài khoản
store và thanh toán qua API. **Không có bất kỳ tín hiệu nào do người
chơi tự khai báo nơi ở** — game không hỏi "bạn có ở Việt Nam không",
và lời tự khai không có giá trị chứng minh nên không được dùng ở bất
kỳ bước nào.

**Tín hiệu mạnh — có bất kỳ một cái nào là CHẶN (HTTP 451):**
| Tín hiệu | Nguồn (phần mềm tự đọc) | Mã lý do |
|---|---|---|
| Quốc gia IP = VN | Server tự quét: CF-IPCountry / tự tra GeoIP theo IP thật | `ip_country_vn` |
| Quốc gia nhà mạng HIỆN TẠI = VN | App tự đọc nhà mạng thiết bị đang bắt sóng (Android `getNetworkCountryIso`) | `network_country_vn` |
| Quốc gia tài khoản store = VN | Google Play / App Store API | `store_country_vn` |
| Quốc gia thanh toán = VN | Hồ sơ thanh toán | `payment_country_vn` |
| SĐT đăng ký +84 | Chỉ tính sau khi đã xác thực OTP — là thông tin hệ thống kiểm chứng được, không phải lời khai | `phone_country_vn` |

Tín hiệu nhà mạng hiện tại là lớp bắt được cả trường hợp IP bị che
bởi VPN: máy đang bắt sóng nhà mạng Việt Nam thì vị trí thực là Việt
Nam, phần mềm tự đọc được mà không cần hỏi ai.

**Tín hiệu yếu — chỉ cộng điểm rủi ro, KHÔNG bao giờ tự chặn:**
| Tín hiệu | Điểm |
|---|---|
| Quốc gia SIM (nơi cấp SIM) = VN | +1 |
| Múi giờ thiết bị Asia/Saigon | +1 |
| Locale thiết bị vi-* | +1 |

SIM chỉ là tín hiệu yếu vì người Việt ở nước ngoài hoàn toàn có thể
giữ SIM Việt trong máy — test số 11 khóa cứng việc này (SIM VN đơn
độc, IP/store Mỹ → vẫn được chơi).

Đạt ngưỡng (mặc định 2 điểm) hoặc **không xác định được lãnh thổ** →
trạng thái `verify`: tính năng online bị khóa tạm trong lúc **hệ
thống tự xác minh lại** bằng các tín hiệu máy (quét lại IP, đối chiếu
quốc gia store qua API, đọc lại quốc gia nhà mạng). Người chơi không
phải làm gì, không bị hỏi gì; khi tín hiệu máy chưa kết luận được
lãnh thổ ngoài VN thì online tiếp tục khóa. Đây là điểm cân bằng quan
trọng: người Việt ở nước ngoài giữ múi giờ/locale/SIM quê nhà (rất
phổ biến) không bị *cấm*, chỉ phải chờ hệ thống tự kiểm chứng xong.

**Không phải tín hiệu:** ngôn ngữ đã chọn trong game, quốc tịch, họ
tên, và mọi lời tự khai của người chơi. Test số 2, 3 và 11 trong
`scripts/test-geo-guard.ts` khóa cứng hành vi này — sửa code làm các
test đó đỏ là sửa sai nguyên tắc pháp lý.

## 5. Whitelist nhà phát triển (ngoại lệ duy nhất)

- Chỉ áp cho **tài khoản cá nhân cụ thể** của nhà phát triển/tester
  nội bộ (theo account ID, khai trong biến môi trường
  `DEV_WHITELIST_ACCOUNT_IDS`). Không bao giờ whitelist theo dải IP.
- Whitelist thắng tín hiệu IP/store để nhà phát triển ở VN tự chơi
  bản Internal Testing mà cải tiến game — đây là truy cập phát triển,
  không phải cung cấp dịch vụ cho công chúng VN.
- Rà soát danh sách mỗi tháng; tài khoản không còn dùng cho test phải
  bị gỡ ngay. Mọi lần whitelist được dùng đều ghi vào audit log với
  `whitelisted: true`.

## 6. Audit log — bằng chứng thiện chí

Mọi quyết định (allow / block / verify) đều ghi một bản ghi
`RegionAuditRecord`: thời gian, account ID đã băm, quyết định, mã lý
do, quốc gia IP, quốc gia store, cờ whitelist. Lưu **12 tháng**.

Mục đích: nếu cơ quan quản lý hoặc Google hỏi, nhà phát triển chứng
minh được cơ chế chặn có thật, áp dụng nhất quán, có số liệu (bao
nhiêu lượt truy cập VN đã bị chặn, vào lúc nào, vì tín hiệu nào) —
thay vì chỉ tuyên bố "tôi có chặn".

## 7. Điều khoản sử dụng (đưa vào ToS của game, hiển thị khi đăng ký)

ToS chỉ THÔNG BÁO cơ chế, không bắt người chơi tự khai hay cam kết
nơi ở — việc xác định khu vực hoàn toàn do hệ thống tự động làm.

> **EN:** "This game is not offered or available in Vietnam. Access
> regions are determined automatically by our systems from technical
> signals (including IP address, app-store account country and
> carrier network country). Accounts detected as accessing the game
> from Vietnam will be suspended, except accounts expressly
> authorised by the developer for testing."

> **VI (cho người chơi chọn tiếng Việt ở nước ngoài):** "Trò chơi này
> không được cung cấp tại Việt Nam. Khu vực truy cập được hệ thống tự
> động xác định qua các tín hiệu kỹ thuật (bao gồm địa chỉ IP, quốc
> gia của tài khoản cửa hàng ứng dụng và quốc gia của nhà mạng đang
> kết nối). Tài khoản bị hệ thống phát hiện truy cập từ Việt Nam sẽ
> bị tạm khóa, trừ tài khoản được nhà phát triển cấp phép riêng cho
> mục đích kiểm thử."

Không hướng dẫn người chơi tại VN cách vượt chặn — trong game, trên
store, trên kênh cộng đồng đều không. Hệ thống phát hiện tài khoản
thực tế truy cập từ VN (qua các tín hiệu mục 4) thì khóa theo ToS,
không thương lượng từng trường hợp.

## 8. Việc vận hành đi kèm (ngoài code)

- [ ] Play Console: bỏ VN khỏi danh sách phân phối production.
- [ ] Không quảng cáo nhắm VN (ads targeting loại VN), không cộng
      đồng/discord/page nhắm người dùng tại VN.
- [ ] Server đặt ngoài VN là được (vị trí server không phải yếu tố
      pháp lý quyết định — lãnh thổ người chơi mới quyết định).
- [ ] Thu nhập từ Google/AdMob trả về VN: kê khai thuế thu nhập cá
      nhân theo quy định VN. Chặn thị trường gỡ được giấy phép game,
      không gỡ được nghĩa vụ thuế.
- [ ] Hằng tháng: xem audit log (số lượt chặn, tài khoản verify),
      rà whitelist, kiểm tra Play Console còn đúng danh sách quốc gia.

## 9. Trạng thái tích hợp & bước tiếp theo

Repo hiện tại **chưa có server G1** (bản hiện tại là client, lưu
localStorage — xem ARCHITECTURE.md). Vì vậy cơ chế này được dựng sẵn
ở tầng module, độc lập với App.tsx:

- `server/geoGuard.ts` + `server/geoGuardExpress.ts` → chuyển vào
  server ngay khi server G1 được dựng; gắn `requireAllowedRegion`
  vào router online và `regionCheckHandler` vào `/api/region/check`.
- `src/utils/regionGate.ts` → đặt cạnh `src/utils/i18n.ts`; gọi
  `checkRegionAccess()` trước màn hình đăng nhập online; khi
  `VITE_GAME_SERVER_URL` chưa cấu hình (bản demo offline) gate tự tắt.
- Chạy `npx tsx scripts/test-geo-guard.ts` sau mỗi thay đổi — 11/11
  test phải xanh, đặc biệt test diaspora số 2, 3 và 11.
