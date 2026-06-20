#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/android"

./gradlew assembleRelease --no-daemon

APK_SRC="$ROOT/android/app/build/outputs/apk/release/app-release.apk"
APK_DEST="$ROOT/dist/Music-release.apk"

mkdir -p "$ROOT/dist"
cp "$APK_SRC" "$APK_DEST"

echo ""
echo "APK ready: $APK_DEST"
echo "Transfer to your phone and install (enable Install from unknown sources)."
