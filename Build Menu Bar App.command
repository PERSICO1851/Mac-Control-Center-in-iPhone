#!/bin/zsh
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
APP="$ROOT/MacControlCenter.app"
APP_VERSION="$(/usr/bin/awk -F '"' '/"version"/ {print $4; exit}' "$ROOT/package.json")"
CONTENTS="$APP/Contents"
RES="$CONTENTS/Resources"
SRC="$ROOT/menubar/StatusApp.swift"
ICONSET="$ROOT/.build/MacControlCenter.iconset"

APP_PIDS=$(/bin/ps -axo pid=,command= | /usr/bin/awk -v target="$APP/Contents/MacOS/MacControlCenter" '$2 == target {print $1}')
SERVER_PIDS=$(/bin/ps -axo pid=,command= | /usr/bin/awk -v marker="$APP/Contents/Resources/Server/server.js" '$2 ~ /node$/ && index($0, marker) {print $1}')
for pid in $APP_PIDS $SERVER_PIDS; do
  /bin/kill -TERM "$pid" >/dev/null 2>&1 || true
done
if [[ -n "$APP_PIDS$SERVER_PIDS" ]]; then /bin/sleep 1; fi
if ! command -v swiftc >/dev/null 2>&1; then
  osascript -e 'display alert "Xcode Command Line Tools non trovati" message "Apri Terminale ed esegui xcode-select --install, poi riprova."'
  exit 1
fi
rm -rf "$APP"
rm -rf "$ICONSET"
mkdir -p "$CONTENTS/MacOS" "$RES/Server" "$ROOT/.build"
swift -module-cache-path "${TMPDIR:-/private/tmp}/mcc-swift-module-cache" "$ROOT/scripts/make-icon.swift" "$ICONSET"
cp "$ROOT/.build/AppIcon.icns" "$RES/AppIcon.icns"
cp "$ICONSET/icon_512x512.png" "$ROOT/public/icon-512.png"
/usr/bin/sips -z 192 192 "$ROOT/public/icon-512.png" --out "$ROOT/public/icon-192.png" >/dev/null
cp "$ROOT/server.js" "$ROOT/config.js" "$ROOT/package.json" "$RES/Server/"
cp -R "$ROOT/public" "$RES/Server/public"
SWIFT_CACHE="${TMPDIR:-/private/tmp}/mcc-swift-module-cache"
swiftc -parse-as-library -O -target arm64-apple-macos13.0 -module-cache-path "$SWIFT_CACHE" -framework AppKit "$SRC" -o "$ROOT/.build/MacControlCenter-arm64"
swiftc -parse-as-library -O -target x86_64-apple-macos13.0 -module-cache-path "$SWIFT_CACHE" -framework AppKit "$SRC" -o "$ROOT/.build/MacControlCenter-x86_64"
/usr/bin/lipo -create "$ROOT/.build/MacControlCenter-arm64" "$ROOT/.build/MacControlCenter-x86_64" -output "$CONTENTS/MacOS/MacControlCenter"
cat > "$CONTENTS/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleDevelopmentRegion</key><string>it</string>
<key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
<key>CFBundleName</key><string>Mac Control Center</string>
<key>CFBundleDisplayName</key><string>Mac Control Center</string>
<key>CFBundleIdentifier</key><string>com.persico.mac-control-center</string>
<key>CFBundleExecutable</key><string>MacControlCenter</string>
<key>CFBundleIconFile</key><string>AppIcon</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>__APP_VERSION__</string>
<key>CFBundleVersion</key><string>__APP_VERSION__</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSPrincipalClass</key><string>NSApplication</string>
<key>NSAppleEventsUsageDescription</key><string>Mac Control Center uses System Events to lock, sleep, restart, and shut down this Mac when you request it.</string>
<key>LSUIElement</key><true/>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
/usr/bin/sed -i '' "s/__APP_VERSION__/$APP_VERSION/g" "$CONTENTS/Info.plist"
/usr/bin/xattr -c -r "$APP"
/usr/bin/xattr -d com.apple.FinderInfo "$APP" 2>/dev/null || true
/usr/bin/xattr -d 'com.apple.fileprovider.fpfs#P' "$APP" 2>/dev/null || true
/usr/bin/codesign --force --deep --sign - "$APP" >/dev/null
mkdir -p "$ROOT/release"
/usr/bin/ditto -c -k --sequesterRsrc --keepParent "$APP" "$ROOT/release/Mac-Control-Center-$APP_VERSION-macOS.zip"
print "Archivio pronto per GitHub Releases: $ROOT/release/Mac-Control-Center-$APP_VERSION-macOS.zip"
if open "$APP"; then
  print "Mac Control Center avviato: $APP"
else
  print "Bundle compilato. Per aprirlo, fai clic destro su MacControlCenter.app e scegli Apri."
fi
