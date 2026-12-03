# ARCHITECTURE — Office Idle War

Tài liệu này là bản đồ để sửa lỗi, thêm nội dung và khôi phục nhanh. Đọc trước khi sửa code.
Bản đồ module chi tiết (tự sinh): [docs/CODE-MAP.md](docs/CODE-MAP.md) — chạy `npm run audit` để cập nhật.
Khôi phục về mốc cũ: [docs/RECOVERY.md](docs/RECOVERY.md). Nhật ký thay đổi: [CHANGELOG.md](CHANGELOG.md).

## Nguyên tắc cốt lõi

1. **Một nguồn sự thật cho mỗi con số.** Chỉ số nhân vật/địch nằm ở `src/data/combatStats.ts`; công thức kinh tế/chiến đấu ở `src/utils/balance.ts` + `src/utils/combat.ts`. Mọi con số hiển thị cho người chơi (mô tả chiêu, giá, bảo hiểm bóc thẻ) phải sinh từ cùng hằng số đó — không gõ lại số ở giao diện. Kiểm tra: `python3 scripts/check-text-numbers.py`.
2. **Lớp dưới không biết lớp trên.** `src/data` và `src/utils` không import `src/components` hay `src/canvas`. Lớp vẽ (`src/canvas`) không import giao diện. `npm run audit -- --check` chặn vi phạm mới.
3. **Xóa hẳn dữ liệu đã bị thay thế** (luật Chu, tới khi phát hành chính thức): sprite/code/spec cũ bị bản mới thay thì xóa khỏi cây hiện tại sau khi kiểm chứng bản mới đang chạy. Lịch sử Git là đường khôi phục duy nhất — không giữ thư mục "lưu trữ".
4. **Mọi thay đổi phải qua cổng kiểm chứng**: `npm run check` xanh (kiểu + test logic + build) trước khi đẩy lên GitHub. Kiểm chứng hình ảnh ở điện thoại xoay ngang 915×412: `npm run verify:screens`.

## Các lớp

| Lớp | Thư mục | Trách nhiệm | Không được làm |
|---|---|---|---|
| Kiểu dữ liệu | `src/types/game.ts` | Mọi interface dùng chung (GameState, HeroDef, RoomDef...) | Chứa logic |
| Dữ liệu tĩnh | `src/data/` | Nhân vật, địch, phòng, nước, màn, shop, chiêu, mô tả, tên 9 ngôn ngữ | Import giao diện/vẽ |
| Logic | `src/utils/` | `balance.ts` (kinh tế, XP, bóc thẻ, bán công ty), `combat.ts` (sát thương, nhắm mục tiêu), `arenaSim.ts`/`arenaBot.ts`, `passives.ts`, `i18n.ts`, `sound.ts` | Vẽ, giữ trạng thái React |
| Vẽ | `src/canvas/` | Thủ thành 2D (PixiJS ở `canvas/pixi/`, Canvas2D dự phòng), rig nhân vật (`canvas/rig/`), hiệu ứng (`vfx.ts`), dàn cảnh (`staging.ts`) | Đọc/ghi save trực tiếp |
| Giao diện | `src/components/` + `src/App.tsx` | Màn hình, modal, HUD; `App.tsx` giữ GameState và điều phối | Tự tính lại số cân bằng (gọi `balance.ts`) |

### Vẽ: hai đường, một nhân vật
- **Thủ thành (phòng + Chiến Dịch): 2D một góc nhìn + hiệu ứng chiều sâu.** Đường chính PixiJS (`src/canvas/pixi/`), Canvas2D (`BattleCanvas.tsx`, `roomsRenderer.ts`) là dự phòng khi Pixi chưa sẵn sàng.
- **Arena: nhân vật 3D** (nhiều góc trên bàn lục giác). Nhân vật 3D phải là 100% nhân vật chuẩn của game — cùng nhận diện/trang phục/đạo cụ/tỉ lệ như bản 2D, chỉ khác 2D hay 3D.
- Nhân vật 2D vẽ theo thứ tự: rig 8 hướng (`canvas/rig/`) → puppet (`puppet.ts`) → sprite tĩnh (`artManifest.ts` + `public/sprites/`). Thiếu hình thì `pixelSprites.ts` vẽ khối dự phòng — không bao giờ để hộp đen/trắng.
- `artManifest.ts` là điểm nối duy nhất giữa id game và thư mục sprite: thêm hình mới chỉ cần một dòng ở đó.

### Lưu trữ
- Save nằm trong `localStorage`, khóa và migration ở `src/App.tsx` (các khối `// --- ... migration ---`). Thêm trường mới vào GameState: thêm giá trị mặc định + migration, và thêm ca kiểm tra vào `scripts/smoke-save.ts`.
- Save hỏng phải rơi về ván mới, không được sập game (đã có test).

## Quy ước đặt tên

- File component: PascalCase (`ShopModal.tsx`). File logic/dữ liệu: camelCase (`balance.ts`, `heroStats.ts`).
- Id nhân vật/địch/phòng: snake_case (`gate_keeper`, `tax_officer`). Thư mục sprite: kebab-case (`gate-keeper`).
- Hằng số cân bằng: UPPER_SNAKE_CASE, khai báo ở đầu file logic sở hữu nó (vd `PITY_LEGENDARY_HARD` trong `balance.ts`), giao diện import về dùng.
- Khóa i18n: camelCase theo màn hình (`legendaryGuaranteedIn`). Tên hiển thị nhân vật chỉ là tên đặc trưng 9 ngôn ngữ ở `heroNames.ts` — không dùng tên riêng người thật.

## Thêm nội dung mới

### Nhân vật mới
1. Thêm định nghĩa vào `src/data/heroes.ts` (hoặc `heroesExtra.ts`): id, vai trò, hạng, phòng chuyên môn, chỉ số gốc.
2. Thêm 13 chỉ số + chiêu + nội tại vào `src/data/combatStats.ts` và `src/data/skills.ts`; mô tả sinh từ `descriptions.ts` (số lấy từ hằng số, không gõ tay).
3. Thêm tên 9 ngôn ngữ vào `src/data/heroNames.ts`.
4. Thả sprite vào `public/sprites/<kebab-id>/` (11 hình 1024×1200 nền trong suốt) và thêm một dòng vào `HERO_SPRITE_FOLDER` trong `artManifest.ts`. Chưa có hình thì nhân vật tự dùng khối dự phòng.
5. Chạy `npm run check` + `npm run verify:screens`, mở xem ảnh trận có nhân vật mới.

### Phòng mới
1. Thêm `RoomDef` vào `src/data/rooms.ts` (thứ tự trong mảng = thứ tự xâm nhập Chiến Dịch).
2. Vẽ phông phòng trong `src/canvas/pixi/roomArt.ts` (và `roomsRenderer.ts` cho đường Canvas2D dự phòng).
3. Thêm tên/mô tả i18n; kiểm tra trần 3 nhân viên/phòng không bị phá (`ROOM_STAFF_CAP`).

### Chiêu mới
1. Khai báo hiệu ứng trong `skills.ts` với hằng số số học đặt tên rõ ràng.
2. Mô tả trong `descriptions.ts` dùng markup màu số (`{dmg:}`, `{heal:}`, `{magic:}`, `{shield:}`, `{buff:}`, `{debuff:}`) và số sinh từ hằng số.
3. Hiệu ứng hình trong `src/canvas/vfx.ts` theo quy ước: đánh thường = cung chém trắng (hạng cao màu riêng), số sát thương vàng trên địch/đỏ trên nhân viên, hồi máu = dấu cộng xanh quanh ngực, choáng = mắt xoáy + vòng sao.

## Sửa lỗi thường gặp

| Triệu chứng | Nơi xem trước |
|---|---|
| Nhân vật trắng/đen mất hình | `artManifest.ts` (thiếu thư mục sprite), lớp chớp trúng đòn trong `BattleCanvas.tsx`/`puppet.ts`, nạp rig trước trận |
| Số hiển thị lệch số thật | Chạy `python3 scripts/check-text-numbers.py`; sửa chữ theo code, không sửa code theo chữ |
| Địch đứng im/kẹt | `staging.ts` (ô giao tranh, làn luồn), vòng tách đội hình trong `BattleCanvas.tsx` |
| Save cũ lỗi sau cập nhật | Khối migration trong `App.tsx`; thêm ca vào `scripts/smoke-save.ts` |
| Tiền/XP ra sai nhịp | `balance.ts` (một nguồn), mô phỏng bằng `npm run sim` |
| Chữ nhỏ khó đọc | Biến `--font-body` trong `index.css` (SVN-Retron 2000), cỡ chữ phụ ở `ChunkyUI.tsx` |

## Kiểm chứng

```bash
npm run check          # tsc + test logic + audit kiến trúc + build — cổng bắt buộc trước khi đẩy
npm test               # test logic/kinh tế/lưu trữ
npm run audit          # sinh lại docs/CODE-MAP.md
npm run verify:screens # chụp các màn chính ở 915×412 vào shots-verify/
npm run sim            # mô phỏng cân bằng F2P
```

## Điểm nóng đã biết (kế hoạch tách file)

- `src/App.tsx` (~4.600 dòng): giữ toàn bộ GameState + migration + điều phối màn hình. Hướng tách: `state/save.ts` (nạp/lưu/migration), `state/actions.ts` (hành động kinh tế), `App.tsx` chỉ còn khung màn hình. Tách từng bước nhỏ, mỗi bước `npm run check` xanh.
- `src/canvas/BattleCanvas.tsx` (~3.000 dòng): mô phỏng trận + vẽ Canvas2D + dàn cảnh. Khi đường Pixi hoàn thiện, phần vẽ Canvas2D thu hẹp thành dự phòng; mô phỏng trận tách sang `canvas/battleSim.ts` dùng chung cho cả hai đường vẽ.
- `src/utils/i18n.ts` (~13.000 dòng): bảng chữ 9 ngôn ngữ. Tách theo ngôn ngữ khi thêm ngôn ngữ mới; giữ nguyên 6 hàm xuất khẩu công khai (`getRoleName`, `getRoomRoleName`, `getRarityName`, `getCountryName`, `getHeroLocalized`, `getEnemyLocalized`).
