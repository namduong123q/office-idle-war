# Credits — third-party assets & techniques

## Fonts (public/fonts/)
- **SVN-SchoolBackyard** — display/title font.
- **SVN-Retron2000** — small/body text + battle numbers (replaced
  SVN-DeliveryNote as the primary body face on 3 Dec 2026; DeliveryNote
  remains as fallback).
- **SVN-DeliveryNote**, SVN-Norse, SVN-Jabana — earlier faces, fallback only.
- ⚠️ LICENSE CHECK PENDING: commercial-use licenses for SVN-SchoolBackyard,
  SVN-Retron2000 and SVN-DeliveryNote must be verified (or replaced with
  licensed faces) before Google Play release.

## Particle textures (public/vfx/)
- **Kenney Particle Pack** by Kenney (kenney.nl) — CC0 1.0 (public domain).
  Used textures: spark_01, magic_01, smoke_01, star_01, circle_01, flare_01,
  slash_01, light_01 (tinted at runtime). License: public/vfx/KENNEY-LICENSE.txt

## Techniques (mechanisms re-implemented in our own code, no files copied)
- pixelfx (patch-gg/pixelfx, MIT) — acting structure: anticipation → hit-stop → recovery.
- Juicee (Kelpekk/Juicee, MIT) — game-feel recipes: trauma-based shake, squash & stretch, damage numbers.
- Proton (drawcall/Proton, MIT) — emitter/particle-pool structure.
- CodeManu Free Pixel Effects (CC0) and OGA Free VFX Pack (CC0) — timing references
  for hit/shield/heal effects (redrawn in code in our hand-drawn style).

## Noted for a later manual download (itch.io, not integrated yet)
- PVFX Foundry (nerijs, CC0) — https://nerijs.itch.io/pvfx-foundry
- Mameya Burst: Cute VFX Lite — https://mameya-type.itch.io/mameya-burst
