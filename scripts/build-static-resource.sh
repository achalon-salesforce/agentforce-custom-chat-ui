#!/usr/bin/env bash
# Bundle src/ into a Static Resource zip the SFDX deploy will pick up.
# Run from project root: ./scripts/build-static-resource.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/src"
OUT_DIR="$ROOT/force-app/main/default/staticresources/SmartTeachSupportUI"

mkdir -p "$OUT_DIR"

# Copy source files into the static resource folder.
# SFDX's --legacy zips folder-format static resources automatically on deploy.
cp "$SRC"/*.js  "$OUT_DIR/"
cp "$SRC"/*.css "$OUT_DIR/"
# Brand assets
for ext in jpg jpeg png svg; do
  for f in "$SRC"/*."$ext"; do
    [ -e "$f" ] && cp "$f" "$OUT_DIR/"
  done
done

# Also produce a single-file bundle for environments that prefer one resource.
# All files are wrapped in one IIFE so consts/lets are scoped together (no
# leaking to global, no cross-file collisions when LWS strict-mode parses it).
BUNDLE="$OUT_DIR/smartteach-support.bundle.js"
{
  echo "// Auto-generated bundle -- do not edit. Source lives in src/."
  echo "(function () {"
  echo "'use strict';"
  for f in api.js launcher.js drawer.js thread.js input.js index.js; do
    echo ""
    echo "// ---- $f ----"
    # Strip ES module import/export so it loads as a plain script in Experience Cloud.
    sed -E '/^import /d; s/^export (default )?(async )?(function|const|let|var|class) /\2\3 /; s/^export \{[^}]*\};?$//' "$SRC/$f"
  done
  echo "})();"
} > "$BUNDLE"

echo "Built:"
ls -la "$OUT_DIR"
