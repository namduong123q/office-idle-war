# CODE-MAP — bản đồ module (tự sinh, đừng sửa tay)

Sinh bằng `npm run audit`. Kiến trúc và quy ước: [../ARCHITECTURE.md](../ARCHITECTURE.md).

## Sức khỏe kiến trúc

- File nguồn: 75
- File mồ côi (không ai import, trừ entry/preview): không có
- Import không giải quyết được: không có
- Vòng lặp import: không có
- Vi phạm phân lớp: không có

## File lớn nhất (ứng viên tách file)

| File | Dòng |
|---|---|
| `src/utils/i18n.ts` | 7731 |
| `src/App.tsx` | 4234 |
| `src/canvas/BattleCanvas.tsx` | 2711 |
| `src/canvas/roomsRenderer.ts` | 1550 |
| `src/canvas/pixelSprites.ts` | 1503 |
| `src/components/ShopModal.tsx` | 1049 |
| `src/utils/balance.ts` | 1004 |
| `src/components/ChunkyUI.tsx` | 951 |
| `src/components/ArenaScreen.tsx` | 909 |
| `src/utils/arenaSim.ts` | 904 |
| `src/data/heroesExtra.ts` | 825 |
| `src/canvas/vfx.ts` | 728 |
| `src/canvas/pixi/PixiRooms.tsx` | 691 |
| `src/components/BattleScreen.tsx` | 656 |
| `src/canvas/puppet.ts` | 645 |

## Module được import nhiều nhất

| Module | Số file import |
|---|---|
| `src/types/game.ts` | 51 |
| `src/utils/i18n.ts` | 27 |
| `src/data/heroes.ts` | 23 |
| `src/components/ChunkyUI.tsx` | 20 |
| `src/utils/balance.ts` | 16 |
| `src/utils/sound.ts` | 14 |
| `src/canvas/rig/types.ts` | 13 |
| `src/canvas/artManifest.ts` | 11 |
| `src/data/enemies.ts` | 10 |
| `src/components/RichText.tsx` | 10 |
| `src/data/rooms.ts` | 9 |
| `src/data/countries.ts` | 8 |
| `src/utils/passives.ts` | 7 |
| `src/data/arena.ts` | 7 |
| `src/components/VipFrames.tsx` | 6 |

## Lớp dữ liệu (src/data)

| File | Dòng | Được import | Import |
|---|---|---|---|
| `src/data/arena.ts` | 489 | 7 | 4 |
| `src/data/combatStats.ts` | 349 | 4 | 1 |
| `src/data/countries.ts` | 205 | 8 | 1 |
| `src/data/descriptions.ts` | 284 | 5 | 3 |
| `src/data/enemies.ts` | 318 | 10 | 1 |
| `src/data/heroNames.ts` | 106 | 1 | 1 |
| `src/data/heroStats.ts` | 98 | 1 | 0 |
| `src/data/heroes.ts` | 602 | 23 | 4 |
| `src/data/heroesExtra.ts` | 825 | 1 | 1 |
| `src/data/rooms.ts` | 269 | 9 | 1 |
| `src/data/secretary.ts` | 65 | 1 | 0 |
| `src/data/shop.ts` | 328 | 4 | 1 |
| `src/data/skills.ts` | 214 | 2 | 1 |
| `src/data/stages.ts` | 191 | 3 | 7 |

## Lớp logic (src/utils)

| File | Dòng | Được import | Import |
|---|---|---|---|
| `src/utils/arenaBot.ts` | 196 | 2 | 4 |
| `src/utils/arenaSim.ts` | 904 | 3 | 5 |
| `src/utils/balance.ts` | 1004 | 16 | 5 |
| `src/utils/combat.ts` | 196 | 5 | 1 |
| `src/utils/i18n.ts` | 7731 | 27 | 2 |
| `src/utils/passives.ts` | 217 | 7 | 4 |
| `src/utils/sound.ts` | 176 | 14 | 0 |

## Lớp vẽ (src/canvas)

| File | Dòng | Được import | Import |
|---|---|---|---|
| `src/canvas/ArenaBattleCanvas.tsx` | 358 | 2 | 8 |
| `src/canvas/BattleCanvas.tsx` | 2711 | 1 | 17 |
| `src/canvas/artManifest.ts` | 192 | 11 | 0 |
| `src/canvas/isoMath.ts` | 27 | 1 | 0 |
| `src/canvas/pixelSprites.ts` | 1503 | 3 | 2 |
| `src/canvas/pixi/CharacterView.ts` | 341 | 1 | 3 |
| `src/canvas/pixi/PixiApp.ts` | 130 | 2 | 0 |
| `src/canvas/pixi/PixiRooms.tsx` | 691 | 1 | 11 |
| `src/canvas/pixi/atlas.ts` | 98 | 2 | 1 |
| `src/canvas/pixi/bitmapFont.ts` | 57 | 2 | 0 |
| `src/canvas/pixi/roomArt.ts` | 557 | 1 | 3 |
| `src/canvas/puppet.ts` | 645 | 3 | 1 |
| `src/canvas/rig/animations.ts` | 442 | 4 | 4 |
| `src/canvas/rig/directions.ts` | 147 | 2 | 3 |
| `src/canvas/rig/expressions.ts` | 86 | 4 | 2 |
| `src/canvas/rig/frontAnimations.ts` | 342 | 1 | 3 |
| `src/canvas/rig/index.ts` | 166 | 4 | 10 |
| `src/canvas/rig/movement.ts` | 291 | 2 | 4 |
| `src/canvas/rig/poseUtil.ts` | 115 | 5 | 1 |
| `src/canvas/rig/preview-expr.ts` | 114 | 0 | 2 |
| `src/canvas/rig/preview.ts` | 108 | 0 | 3 |
| `src/canvas/rig/preview360.ts` | 167 | 0 | 1 |
| `src/canvas/rig/renderer.ts` | 352 | 3 | 4 |
| `src/canvas/rig/types.ts` | 144 | 13 | 0 |
| `src/canvas/roomsRenderer.ts` | 1550 | 4 | 9 |
| `src/canvas/staging.ts` | 236 | 2 | 0 |
| `src/canvas/vfx.ts` | 728 | 1 | 0 |

## Lớp giao diện (src/components + App)

| File | Dòng | Được import | Import |
|---|---|---|---|
| `src/components/AlmanacModal.tsx` | 286 | 1 | 12 |
| `src/components/ArenaChat.tsx` | 149 | 1 | 4 |
| `src/components/ArenaModal.tsx` | 29 | 1 | 4 |
| `src/components/ArenaScreen.tsx` | 909 | 2 | 15 |
| `src/components/ArenaTeamBuilder.tsx` | 392 | 1 | 9 |
| `src/components/AuditModal.tsx` | 228 | 1 | 7 |
| `src/components/AvatarPicker.tsx` | 271 | 2 | 4 |
| `src/components/BattleScreen.tsx` | 656 | 1 | 14 |
| `src/components/CampaignModal.tsx` | 317 | 1 | 8 |
| `src/components/ChunkyUI.tsx` | 951 | 20 | 4 |
| `src/components/CompanyModal.tsx` | 400 | 1 | 9 |
| `src/components/EntryFlow.tsx` | 403 | 1 | 5 |
| `src/components/RankBadge.tsx` | 85 | 1 | 3 |
| `src/components/RichText.tsx` | 54 | 10 | 0 |
| `src/components/RoomsViewport.tsx` | 428 | 1 | 10 |
| `src/components/RosterModal.tsx` | 466 | 2 | 11 |
| `src/components/SecretaryGuide.tsx` | 98 | 1 | 5 |
| `src/components/SettingsModal.tsx` | 275 | 1 | 5 |
| `src/components/ShardIcon.tsx` | 86 | 1 | 5 |
| `src/components/ShopModal.tsx` | 1049 | 1 | 10 |
| `src/components/StaffInspectorModal.tsx` | 573 | 1 | 10 |
| `src/components/VipFrames.tsx` | 249 | 6 | 0 |
| `src/components/WarningBoardModal.tsx` | 115 | 1 | 7 |
| `src/components/WheelModal.tsx` | 145 | 1 | 5 |
| `src/App.tsx` | 4234 | 1 | 34 |

## Kiểu dữ liệu (src/types)

| File | Dòng | Được import | Import |
|---|---|---|---|
| `src/types/game.ts` | 560 | 51 | 0 |
