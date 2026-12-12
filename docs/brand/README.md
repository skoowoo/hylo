# Hylo logos

`manifest.json` is the source of truth for logo IDs, names, palettes and static asset geometry. The supported choices are `classic` and `chromatic` (default). Logo selection is independent of the UI theme. The Chromatic palette uses the approved A scheme: progressively softer pink-to-gold rear cards and a pink, gold, violet and cyan foreground. macOS, iOS app icons and in-app artwork use the same card dimensions, positions and corner radii relative to the 204-unit tile. iOS only removes the outer padding and tile rounding for system masking.

Run `node scripts/brand.mjs` from the Hylo repository root. Requires `rsvg-convert`, macOS `iconutil` and `ffmpeg`. It generates macOS assets and, when the separate native checkout exists at `ios/`, iOS assets. Use `--mac-only` or `--ios-only` to limit the output. The iOS wrapper `node ios/scripts/appicon.mjs` delegates to this generator; the parent Hylo checkout is required for regeneration, but not for building the iOS app from its committed outputs.

| Output | Purpose |
| --- | --- |
| `classic.svg`, `chromatic.svg` | Generated vector previews |
| `desktop-tauri/ui/brand.js`, `internal/server/view/assets/shared_brand.js` | Identical generated palettes, previews and selection runtime |
| `desktop-tauri/ui/logo.png` | Default public branding, including share cards |
| `desktop-tauri/src-tauri/icons/icon.png` | Tauri's default embedded window icon |
| `desktop-tauri/src-tauri/icons/icon.icns`, `classic.icns` | macOS default package icon and selectable runtime Dock icons; ICNS contains all required sizes |
| `ios/Hylo/Assets.xcassets/AppIcon.appiconset`, `AppIconClassic.appiconset` | Opaque 1024px primary and alternate iOS icons |
| `ios/Hylo/Design/Theme+Brand.swift` | Generated native palettes and stable variant IDs |

The generator maintains four PNGs and two ICNS files across macOS and native iOS. Windows, Linux, Android and duplicate Tauri iOS icon sets are not generated. The existing browser-extension icons remain separate, fixed default branding.

Desktop settings persist the selection locally and apply it to in-app artwork and the running app's Dock tile. The selection is restored after Tauri initializes its development icon. Finder, installer and public sharing artwork retain the default identity. iOS uses the system alternate-icon API; app artwork updates only after the system reports a successful change. The installed system icon is authoritative once the iOS scene becomes active; it is not read during App initialization.

The animated stack keeps the original paths, positions, easing and timing. Its fills come from the selected palette. Paints are ordered linear/radial gradient layers with normalized coordinates, color-stop locations and opacity. The SVG generator and generated SwiftUI Canvas renderer use those same definitions; composite cards are clipped once to their shared rounded shape. The iOS system launch screen uses only `Theme.ground`; it cannot read the user's selection before app code runs. The app supplies the chosen mark and its original assembly animation after launch.

Run `npm --prefix editor run build` after changing the default desktop PNG so share-card bundles embed the new image. Use `node --test scripts/brand.test.mjs` for generation and selection-state checks. Rebuild/reinstall apps to refresh installed assets; ignored release packages, published store artwork and historical screenshots are not rewritten.
