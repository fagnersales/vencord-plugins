# vencord-plugins

Custom [Vencord](https://github.com/Vendicated/Vencord) userplugins.

Kept as a standalone repo so they survive re-cloning Vencord, and can be
shared. The plugins are **symlinked** into a Vencord checkout to build.

## Plugins

| Plugin | What it does |
|---|---|
| **ChatGrid** | Native split-view — N real Discord chats side by side, each a full native chat (real composer, emoji, attachments). `Ctrl+Shift+G` adds a pane; drag the dividers to resize; per-pane header switches or closes the channel. |
| **SlimChatInput** | Hides the emoji, sticker, GIF & gift buttons from the chat input to reclaim width; the four actions move into the `+` menu. |
| **MessageTimestamps** | Always shows timestamps on grouped messages, plus a relative-age decoration. |
| **HideDMSidebar** | Toggles the DM / private-channels panel via a button on the server bar. |
| **HideActiveNow** | Hides the "Active Now" panel on the Friends page. |
| **HideSidebarTabs** | Hides Friends / Library / Nitro / Shop / Quests in the DM sidebar; keeps Friends and Message Requests when they show a badge. |
| **DMHeaderMenu** | Collapses the 1:1 DM header toolbar (Call / Video / Pinned / Add Friends / Profile + search) into a single `⋯` dropdown that keeps Discord's own buttons. |
| **HideAkaBadge** | Removes the "AKA" pill and alias names from the DM channel header. |

## Install (one line — for everyone)

Not a developer? You only need [Node.js](https://nodejs.org/) and
[git](https://git-scm.com/downloads). Then paste this into a terminal:

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/fagnersales/vencord-plugins/main/setup.sh)
```

It clones Vencord, copies these plugins in, builds, and patches Discord — then
tells you which switches to flip in **Settings → Plugins**. Re-run the same line
any time to update. (Use `bash <(...)`, not `curl | bash` — the Discord-patching
step needs a real terminal to ask which Discord to patch.)

## Install (dev workflow)

You need a [Vencord source build](https://docs.vencord.dev/installing/) — the
installer version cannot load custom plugins.

```bash
git clone https://github.com/fagnersales/vencord-plugins.git
cd vencord-plugins
./install.sh ~/Vencord          # symlink every plugin into Vencord/src/userplugins
```

Then build Vencord and deploy its `dist/`:

```bash
./deploy.sh                     # builds Vencord + copies dist (see env vars below)
```

Enable the plugins in Vencord settings, then `Ctrl+R` in Discord.

### Building symlinked plugins

esbuild resolves symlinks to their real path, so Vencord's `@utils` / `@webpack`
aliases won't resolve for plugins symlinked in from outside the repo. One-line
fix — in `Vencord/scripts/build/common.mjs`, inside `commonOpts`, add:

```js
tsconfig: resolve("tsconfig.json"),
```

(Prefer not to patch Vencord? Just **copy** the plugin folders into
`Vencord/src/userplugins/` instead of symlinking.)

## Scripts

- `setup.sh` — one-shot installer for non-developers: clones Vencord + these
  plugins, copies (not symlinks, so no Vencord patch), builds, and injects.
- `install.sh [vencord-path]` — symlink all plugins into a Vencord checkout
  (default `~/Vencord`).
- `deploy.sh` — build Vencord and copy `dist/` into the Windows-side Vencord.
  Override with env vars: `VENCORD` (checkout path), `APPDATA_DIST` (the
  installed Vencord's `dist` folder).

## Plugin-dev note

Never read `@webpack/common` exports at module/eval scope (e.g.
`const { useState } = React` at top level) — those aren't populated when plugin
modules first evaluate and it aborts all of Vencord init. Import hooks and
components by name and use them only inside component/function bodies.

## License

GPL-3.0-or-later, matching Vencord.
