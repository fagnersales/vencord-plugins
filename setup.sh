#!/usr/bin/env bash
# One-shot installer for the vencord-plugins suite — for people who are NOT
# developers. It clones Vencord, copies these plugins in, builds, and patches
# Discord. The only things you need installed first are Node.js and git.
#
# Run it with ONE line (note: bash <(...), not curl | bash — inject needs a
# real terminal to ask which Discord to patch):
#
#   bash <(curl -fsSL https://raw.githubusercontent.com/fagnersales/vencord-plugins/main/setup.sh)
#
# WSL note: this patches a Discord installed on the SAME OS. If you run WSL but
# Discord lives on Windows, install on the Windows side instead (Git Bash).
set -euo pipefail

PLUGINS_REPO="https://github.com/fagnersales/vencord-plugins.git"
VENCORD_REPO="https://github.com/Vendicated/Vencord.git"
VENCORD="${VENCORD:-$HOME/Vencord}"
PLUGINS="${PLUGINS:-$HOME/vencord-plugins}"

say() { printf '\033[1;36m==>\033[0m %s\n' "$1"; }
die() { printf '\033[1;31mERROR:\033[0m %s\n' "$1" >&2; exit 1; }

# --- prerequisites -----------------------------------------------------------
command -v git  >/dev/null || die "git is not installed. Get it: https://git-scm.com/downloads"
command -v node >/dev/null || die "Node.js is not installed. Get the LTS build: https://nodejs.org/"

# pnpm is rarely pre-installed. Node ships `corepack`, which can run pnpm with
# no global install. Resolve a working pnpm command into the PNPM array.
PNPM=(pnpm)
if ! command -v pnpm >/dev/null; then
    if command -v corepack >/dev/null && corepack enable 2>/dev/null && command -v pnpm >/dev/null; then
        say "Enabled pnpm via corepack"
    elif command -v corepack >/dev/null; then
        say "Running pnpm through corepack"
        PNPM=(corepack pnpm)
    elif command -v npx >/dev/null; then
        say "Running pnpm through npx (one-time download)"
        PNPM=(npx --yes pnpm)
    else
        die "Could not find or bootstrap pnpm. Install it: npm install -g pnpm"
    fi
fi

# --- get the sources ---------------------------------------------------------
clone_or_update() {
    local url="$1" dir="$2" branch="main"
    if [ -d "$dir/.git" ]; then
        say "Updating $(basename "$dir")"
        git -C "$dir" fetch --depth 1 origin "$branch"
        git -C "$dir" reset --hard "origin/$branch"
    elif [ -e "$dir" ]; then
        die "$dir already exists but is not a git checkout. Move or delete it, then retry."
    else
        say "Cloning $(basename "$dir") into $dir"
        git clone --depth 1 --branch "$branch" "$url" "$dir"
    fi
}

clone_or_update "$VENCORD_REPO" "$VENCORD"
clone_or_update "$PLUGINS_REPO" "$PLUGINS"

# --- copy the plugins into Vencord -------------------------------------------
# Copy (not symlink) so Vencord's @utils / @webpack aliases resolve with no
# patching of Vencord itself. Re-running is a full refresh: every plugin this
# script copied before is cleared first, so a plugin renamed or dropped
# upstream cannot linger and break the build. Dev symlinks (from install.sh)
# are left untouched.
DEST="$VENCORD/src/userplugins"
mkdir -p "$DEST"
say "Refreshing plugins in Vencord"
for old in "$DEST"/*/; do
    [ -e "$old" ] || continue          # empty dir -> glob stayed literal
    [ -L "${old%/}" ] && continue      # keep dev symlinks
    rm -rf "${old%/}"
done
for d in "$PLUGINS"/*/; do
    name="$(basename "$d")"
    # Only real plugin folders — a plugin has an index entry point. This skips
    # docs/ and any other non-plugin directory that would break the build.
    if [ ! -e "${d}index.ts" ] && [ ! -e "${d}index.tsx" ]; then
        echo "  skipped $name (not a plugin)"
        continue
    fi
    cp -r "${d%/}" "$DEST/$name"
    echo "  copied $name"
done

# --- build + inject ----------------------------------------------------------
say "Installing Vencord dependencies (first run is slow — a few minutes)"
( cd "$VENCORD" && "${PNPM[@]}" install )

say "Building Vencord with the plugins"
( cd "$VENCORD" && "${PNPM[@]}" build )

say "Patching Discord — pick your Discord install when it asks"
( cd "$VENCORD" && "${PNPM[@]}" inject )

cat <<'EOF'

All set. Last steps inside Discord:
  1. Fully quit and reopen Discord.
  2. Settings -> Plugins -> turn on the ones you want
     (every plugin from this suite is listed there).
  3. Press Ctrl+R to reload.

Re-run this same command any time to update: it pulls the latest plugins,
drops any that were removed, rebuilds, and re-injects.
EOF
