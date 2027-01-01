#!/bin/bash
# Build and sign the desktop DMG from an already bundled Hylo.app.
set -euo pipefail

ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
APP="$ROOT/src-tauri/target/release/bundle/macos/Hylo.app"
OUT_DIR="$ROOT/src-tauri/target/release/bundle/dmg"
ICON="$ROOT/src-tauri/icons/icon.icns"

if [ ! -d "$APP" ]; then
  echo "Hylo.app not found at $APP" >&2
  exit 1
fi

VER=$(node -p "require('$ROOT/src-tauri/tauri.conf.json').version")
DMG_CFG=$(node -p "JSON.stringify(require('$ROOT/src-tauri/tauri.conf.json').bundle.macOS.dmg)")
WINW=$(node -p "($DMG_CFG).windowSize.width")
WINH=$(node -p "($DMG_CFG).windowSize.height")
APPX=$(node -p "($DMG_CFG).appPosition.x")
APPY=$(node -p "($DMG_CFG).appPosition.y")
DIRX=$(node -p "($DMG_CFG).applicationFolderPosition.x")
DIRY=$(node -p "($DMG_CFG).applicationFolderPosition.y")

case "$(uname -m)" in
  arm64) ARCH=aarch64 ;;
  x86_64) ARCH=x64 ;;
  *) echo "unsupported arch: $(uname -m)" >&2; exit 1 ;;
esac

DMG_NAME="Hylo_${VER}_${ARCH}.dmg"
mkdir -p "$OUT_DIR"
rm -f "$OUT_DIR/$DMG_NAME" "$ROOT/src-tauri/target/release/bundle/macos/$DMG_NAME"
rm -f "$ROOT/src-tauri/target/release/bundle/macos"/rw.*."$DMG_NAME"

(
  cd "$ROOT/src-tauri/target/release/bundle/macos"
  bash "$ROOT/scripts/bundle_dmg.sh" \
    --volname Hylo \
    --icon Hylo.app "$APPX" "$APPY" \
    --app-drop-link "$DIRX" "$DIRY" \
    --window-size "$WINW" "$WINH" \
    --hide-extension Hylo.app \
    --volicon "$ICON" \
    "$DMG_NAME" Hylo.app
)

mv "$ROOT/src-tauri/target/release/bundle/macos/$DMG_NAME" "$OUT_DIR/$DMG_NAME"

IDENTITY=$(sh "$ROOT/scripts/signing-identity.sh")
if [ "$IDENTITY" != "-" ]; then
  codesign --force --sign "$IDENTITY" --timestamp \
    --identifier "Hylo_${VER}_${ARCH}" "$OUT_DIR/$DMG_NAME"
  codesign --verify --verbose=2 "$OUT_DIR/$DMG_NAME"
fi

echo "==> $OUT_DIR/$DMG_NAME"
