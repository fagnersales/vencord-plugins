#!/usr/bin/env bash
# Symlink every plugin in this repo into a Vencord checkout's userplugins dir.
# Usage: ./install.sh [path-to-Vencord]   (default: ~/Vencord)
set -euo pipefail

VENCORD="${1:-$HOME/Vencord}"
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST="$VENCORD/src/userplugins"

if [ ! -d "$DEST" ]; then
    echo "Vencord userplugins dir not found: $DEST"
    echo "Usage: ./install.sh [path-to-Vencord]"
    exit 1
fi

for d in "$SRC"/*/; do
    name="$(basename "$d")"
    # Only plugin folders — a plugin has an index entry point. Skips docs/ etc.
    if [ ! -e "${d}index.ts" ] && [ ! -e "${d}index.tsx" ]; then
        echo "skipped $name (no index — not a plugin)"
        continue
    fi
    ln -sfn "$d" "$DEST/$name"
    echo "linked  $name"
done

echo
echo "Done. Build Vencord and deploy its dist — see README.md / deploy.sh."
