#!/usr/bin/env bash
# Build Vencord and copy its dist into the installed (Windows-side) Vencord.
# Tuned for a WSL + Windows-Discord setup; override the paths via env vars.
#
#   VENCORD       Vencord source checkout      (default: ~/Vencord)
#   APPDATA_DIST  installed Vencord dist dir   (default: the WSL maintainer's path)
set -euo pipefail

VENCORD="${VENCORD:-$HOME/Vencord}"
APPDATA_DIST="${APPDATA_DIST:-/mnt/c/Users/fsfag/AppData/Roaming/Vencord/dist}"

[ -d "$VENCORD" ]      || { echo "Vencord checkout not found: $VENCORD"; exit 1; }
[ -d "$APPDATA_DIST" ] || { echo "Installed Vencord dist not found: $APPDATA_DIST"; exit 1; }

echo "Building Vencord ($VENCORD) ..."
( cd "$VENCORD" && pnpm build )

cp "$VENCORD"/dist/patcher.js*   "$VENCORD"/dist/preload.js* \
   "$VENCORD"/dist/renderer.css* "$VENCORD"/dist/renderer.js* "$APPDATA_DIST"/
echo "Deployed dist -> $APPDATA_DIST"
echo "Reload Discord: Ctrl+R  (or POST /reload on the discord-mcp-bridge)."
