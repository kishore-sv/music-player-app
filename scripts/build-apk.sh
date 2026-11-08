#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

require_network() {
  local url="$1"
  local name="$2"
  if ! curl -sfI --max-time 15 "$url" >/dev/null; then
    echo ""
    echo "Cannot reach $name ($url)."
    echo "Gradle needs internet to download Android dependencies (Maven Central, Google)."
    echo ""
    echo "On your Mac, try:"
    echo "  • Turn Wi‑Fi off and on, or switch networks"
    echo "  • Disable VPN / proxy if one is active"
    echo "  • System Settings → Network → DNS → add 8.8.8.8 or 1.1.1.1"
    echo "  • Then run: bun run build:apk"
  echo ""
    exit 1
  fi
}

echo "Syncing Android project (icons, manifest, plugins)…"
npx expo prebuild --platform android

echo "Checking network for Gradle…"
require_network "https://repo.maven.apache.org/maven2/" "Maven Central"
require_network "https://dl.google.com/dl/android/maven2/" "Google Maven"

cd "$ROOT/android"
./gradlew assembleRelease --no-daemon

APK_SRC="$ROOT/android/app/build/outputs/apk/release/app-release.apk"
APK_DEST="$ROOT/dist/Music-release.apk"

mkdir -p "$ROOT/dist"
cp "$APK_SRC" "$APK_DEST"

echo ""
echo "APK ready: $APK_DEST"
echo "Transfer to your phone and install (enable Install from unknown sources)."
