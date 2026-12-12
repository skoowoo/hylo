# Hylo — Chromatic Stack

Logo artwork uses a white tile in both appearance modes. UI theme colors are independent.

| Layer | Top | Bottom |
| --- | --- | --- |
| Back | `#FFAC67` | `#FF627E` |
| Middle | `#AA96FF` | `#7960E8` |
| Front | `#76D7FA` | `#4379EF` |

Gradients run vertically within each card, including the part hidden by the next card.

- `logo.svg`: desktop mark, retaining its 256-unit canvas, 204-unit tile and existing card geometry.
- `clip.svg`: extension mark, retaining its full-bleed rounded tile and smaller stack, matching the existing iOS app-icon stack.
- `desktop-tauri/ui/index.html`: animated desktop mark. Only fills change; the sheen, geometry, shadow and animation remain in place.
- The separate local `ios/` repository owns `Theme.Brand`, `LaunchSplash`, `HyloMark`, `scripts/appicon.mjs` and `scripts/launch.mjs`. Its app icon remains opaque and square for system masking; the system launch image remains a tile without cards so the assembly animation can continue it.

From the repository root, run `node scripts/brand.mjs` to regenerate desktop PNG/ICNS/ICO, Windows, Tauri mobile and extension icons. Requires `rsvg-convert` and the installed desktop Tauri CLI. Run `node ios/scripts/appicon.mjs` and `node ios/scripts/launch.mjs` for native iOS assets; the app-icon script also requires `ffmpeg`.

Run `npm --prefix editor run build` after changing the desktop PNG: share cards embed it into the tracked editor bundle.

The source SVGs and raster assets live in the repository. Generated packages in ignored `dist/` directories, installed application icons, published store artwork and historical documentation screenshots are not updated by asset generation. Rebuild/reinstall the corresponding application or extension to refresh those copies.
