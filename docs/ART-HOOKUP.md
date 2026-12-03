# ART HOOKUP — điểm lắp art cho Gemini

Code đã sẵn sàng nhận art thật. Mọi điểm vẽ đều thử sprite trước, thiếu file
thì tự rơi về placeholder procedural (`pixelSprites.ts`) — lắp art vào là
chạy, không cần sửa code.

## 1. Manifest trung tâm

`src/canvas/artManifest.ts` là nơi duy nhất map hero/enemy/pet → thư mục sprite
và chọn tư thế theo trạng thái mô phỏng:

- `HERO_SPRITE_FOLDER`: heroId → thư mục trong `public/sprites/`
- `ENEMY_SPRITE_FOLDER`: enemyType → thư mục
- `PET_SPRITE_FOLDER`: petId → thư mục (hiện chỉ `biscuit → office-cat`)
- `selectPose(state)`: chọn tư thế từ trạng thái sim
  (dying → `death-2`, knockedOut → `death-1`, stunned → `stunned`,
  casting → `skill-start`/`skill-end`, attacking → `attack-start`/`attack-end`,
  arena → `arena-turned-180`, còn lại → `office-facing-left`)
- `drawSprite(ctx, path, x, baselineY, targetHeightPx, flip, alpha)`:
  neo theo bàn chân (feet anchor), tự cache ảnh, trả `false` nếu file
  chưa có/lỗi để nơi gọi vẽ placeholder.
- `preloadSprites()`: nạp trước toàn bộ pose của các thư mục đã map.

## 2. Chuẩn file sprite (bộ hiện tại: 253 ảnh, 23 nhân vật)

- Đường dẫn: `public/sprites/<folder>/<pose>.webp`
- 11 pose mỗi nhân vật: `portrait`, `full-body`, `office-facing-left`,
  `arena-turned-180`, `attack-start`, `attack-end`, `skill-start`,
  `skill-end`, `stunned`, `death-1`, `death-2`
- Canvas 1024×1200, nền trong suốt, nhân vật cao ~1000px,
  **mốc bàn chân y = 1160/1200** (`SPRITE_FEET_Y = 1160`, `SPRITE_CANVAS_H = 1200`).
  Art mới phải giữ đúng mốc này để chân chạm sàn.

## 3. Các điểm vẽ (draw sites)

| Nơi | File | Chiều cao đích | Ghi chú |
|---|---|---|---|
| Nhân viên trong phòng | `src/canvas/roomsRenderer.ts` | 110px | Baseline phòng `STAGE_BASELINE_Y = 268`; lật ngang khi `dir === 1`; thanh HP/mana/stack vẽ chồng lên trên |
| Địch trong phòng | `src/canvas/roomsRenderer.ts` | 104px (trùm 138px, Elite ×1.25 + viền vàng) | Luôn `flip = true` (địch đi từ trái sang); tàng hình alpha 0.35 |
| Pet trong phòng | `src/canvas/roomsRenderer.ts` | 54px | Đi dạo ở phòng Lễ Tân; pose `full-body` |
| Hero trong trận | `src/canvas/BattleCanvas.tsx` | 128px | Sân phẳng 960×540, baseline y = 440; đội người chơi quay phải (pose `arena-turned-180` nguyên trạng), đội đối thủ lật ngang |
| Địch trong trận | `src/canvas/BattleCanvas.tsx` | 120px (Elite 140, trùm 168) | Pose `office-facing-left` lật ngang |
| Pet trong trận | `src/canvas/BattleCanvas.tsx` | 64px | Pose `full-body` |
| Chân dung thẻ nhân vật | `src/components/ChunkyUI.tsx` (`HeroPixelPortrait`) | theo `size` | Dùng `portrait.webp`; giữ khung hạng R xanh/E cam/L vàng/H đỏ + huy hiệu khiên R/E/L/H |
| Chân dung địch (Almanac) | `src/components/AlmanacModal.tsx` (`EnemyPortrait`) | theo khung | `portrait.webp`; địch chưa gặp hiện bóng mờ + "?" |
| Thư ký hướng dẫn | `src/components/SecretaryGuide.tsx` | 64px | `/secretary/pose-<pose>.webp`, pose ∈ greeting/explaining/teaching/warning/celebrating; thiếu file → emoji 👩‍💼 |
| Huy hiệu rank Arena | `src/components/RankBadge.tsx` | 44px | `/rank-icons/rank-01.png` … `rank-10.png`; thiếu file → emoji theo bậc (Chu đã tạm dừng vẽ rank icon) |

## 4. Map heroId → thư mục (chương 1, đã nối)

Trực tiếp: `iron_gate → iron-gate`, `warm_heart → warm-heart`,
`ledger_witch → ledger-witch`, `gate_keeper → gate-keeper`.
Suy luận theo vai trò/đặc trưng (Gemini xác nhận lại khi lắp):
`pixel_oracle → code-wizard`, `iron_stapler → stamp-master`,
`steel_umbrella → truong-ve-si`, `color_rain → viral-queen`,
`cold_ruler → strategist`, `tea_lady → team-spirit`,
`aegis_director → shadow-executive`, `magma_fist → deal-closer`,
`silent_blade → telesales`.

Lệch vai trò cần Gemini/Chu chốt: `steel_umbrella` (code Tank, art Fighter H),
`color_rain` (code Marksman, art Assassin), `tea_lady` (code Support, art
Team Spirit), `stamp_officer` (art bắn mực tầm xa, code khiên chặn đạn),
`audit_drone` (art người + drone, code đơn vị bay).

## 5. Art còn thiếu (chưa có thư mục — code tự dùng placeholder)

- Địch: `team_leader`, `red_tape_officer`, `tunnel_auditor`, `copycat_auditor`
- Hero ngoài chương 1: toàn bộ hero các nước (US/RU/CN/IN/JP/VN/KR/BR/ZA) và
  các hero Global còn lại (`inkjet_lady`, `timber_wall`, `neon_scissors`,
  `violet_shot`, `bright_mentor`, `coffee_storm`) — thêm thư mục + 1 dòng vào
  `HERO_SPRITE_FOLDER` là xong.
- Pet: mọi pet trừ `biscuit` (office-cat).
- Phông phòng Giám Đốc / bàn Sếp: hiện vẽ procedural trong `BattleCanvas`
  (bàn + thanh máu bàn) và `drawBossDesk` trong `pixelSprites.ts` — chờ art
  phông nền phòng Sếp theo từng nước.
- Rank icons: `/rank-icons/rank-XX.png` (tạm dừng theo Chu).
- Pose thư ký: `/secretary/pose-*.webp` (5 pose).

## 6. Quy ước hướng mặt (bắt buộc)

- Phòng văn phòng: nhân viên quay **trái** đón địch từ trái
  (`office-facing-left` nguyên trạng; code lật khi nhân vật quay phải).
- Arena/Chiến Dịch: đội người chơi ở trái quay **phải** — dùng pose
  `arena-turned-180` (xoay 180° thật, không gương lật để giữ thuận tay);
  đội đối thủ lật ngang pose đó.
- Địch luôn đi từ phải sang trái trong trận, từ trái sang phải trong phòng.

## 7. Kiểm tra sau khi lắp art

1. Thả file vào `public/sprites/<folder>/` đúng tên pose.
2. `npx tsc --noEmit && npx vite build` — phải xanh.
3. Mở game: phòng Bảo Vệ (Iron Gate), mở Shop xem thẻ, vào Chiến Dịch
   màn 1 — chân nhân vật phải chạm baseline, không lơ lửng/lún sàn.
