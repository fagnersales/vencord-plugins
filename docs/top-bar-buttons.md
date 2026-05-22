# Adding buttons to Discord's top app bar

How to add an icon button to Discord's title/app bar — next to the
back/forward arrows, or in the right-hand inbox/help cluster — so it looks
**native**: native hover, native (Mana) tooltip, native sizing.

## TL;DR

Don't hand-roll it. Use a Vencord **patch** on the app-bar module plus
Discord's own **`HeaderBarIcon`** component.

- Working examples in this repo:
  - `hideDmSidebar/index.tsx` — button in the **leading** slot.
  - `../discord-mcp-bridge/debugBridge/index.tsx` — button in the **trailing** slot.

## What NOT to do (the struggle this doc exists to skip)

Injecting a hand-rolled `<button>` into the DOM looks close but never matches:

- A plain `title="..."` attribute → the **browser** tooltip, not Discord's.
- `@webpack/common`'s `Tooltip` → the **legacy** tooltip component. Discord
  moved to the "Mana" design system; native top-bar tooltips now render as
  `<div data-mana-component="tooltip" class="tooltip__…">`. The legacy
  component does not produce that and looks/behaves differently.
- Hand-written hover CSS → drifts from Discord's vars over time.
- DOM injection needs a `MutationObserver` + a React root to babysit, because
  Discord owns and re-renders that region.

A patch sidesteps all of it: the button renders inside Discord's own React
tree, so it *is* a native top-bar button.

## The recipe

### 1. The module

The app bar (back/forward nav + title + trailing icons) lives in one module.
Find it with:

```
find: '?"BACK_FORWARD_NAVIGATION":'
```

It exposes two slots, each a `React.Fragment`:

```js
// minified shape
{
  leading:  (0,k.jsxs)(k.Fragment, { children: [ /* back/forward arrows */ ] }),
  title:    (0,k.jsx)(sB, {}),
  trailing: (0,k.jsxs)(k.Fragment, { children: [ /* inbox, help, … */ ] }),
}
```

- **leading**  — next to the back/forward arrows (top-left).
- **trailing** — the inbox/help/account cluster (top-right).

### 2. Patch the slot's Fragment

Replace the slot's `Fragment` with your own wrapper component. The wrapper
renders the original `children` plus your button.

```ts
patches: [
    {
        find: '?"BACK_FORWARD_NAVIGATION":',
        replacement: {
            // leading slot — swap `trailing` for the right cluster
            match: /(leading:.{0,50}?)\i\.Fragment,(?=\{children:\[)/,
            replace: "$1$self.LeadingWrapper,"
        }
    }
],

LeadingWrapper({ children }: PropsWithChildren) {
    return (
        <>
            {children}
            <ErrorBoundary key="vc-my-plugin" noop>
                <MyButton />
            </ErrorBoundary>
        </>
    );
}
```

Two plugins can patch the same module — `hideDmSidebar` takes `leading`,
`debugBridge` takes `trailing`; they don't conflict.

### 3. Build the button from `HeaderBarIcon`

`HeaderBarIcon` is Discord's own top-bar icon button — it brings the native
hover, the native Mana tooltip, sizing, and the `selected` state for free.

```ts
import { findComponentByCodeLazy } from "@webpack";

const HeaderBarIcon = findComponentByCodeLazy(".HEADER_BAR_BADGE_BOTTOM,", 'position:"bottom"');

function MyButton() {
    return (
        <HeaderBarIcon
            tooltip="My action"            // native Mana tooltip
            icon={() => <MyIcon />}         // an 18×18 SVG, fill="currentColor"
            selected={someBoolean}          // optional — native active styling
            onClick={() => { /* … */ }}
        />
    );
}
```

That's it — no CSS, no observer, no React root, no manual tooltip.

## Notes

- SVG icons: `width={18} height={18}`, `viewBox="0 0 24 24"`,
  `fill="currentColor"` so `HeaderBarIcon` (incl. `selected`) drives the colour.
- If the minified match ever breaks after a Discord update, re-dump the module
  source (e.g. via the discord-mcp-bridge `findModule` / `eval`) and re-craft
  the regex around the current `leading:` / `trailing:` shape.
