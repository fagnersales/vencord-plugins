# Adding buttons to Discord's top app bar

How to add an icon button to Discord's title/app bar — next to the
back/forward arrows — so it looks **native**: native hover, native (Mana)
tooltip, native sizing. The pattern composes: any number of plugins can each
add their own button.

## TL;DR

Don't hand-roll it. Use a Vencord **patch** on the app-bar module plus
Discord's own **`HeaderBarIcon`** component.

- Working examples in this repo:
  - `hideDmSidebar/index.tsx`   — eye toggle.
  - `hideSidebarTabs/index.tsx` — Friends/Shop/… toggle.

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

Its `leading` slot holds the back/forward arrows; the arrows element carries a
stable `"BACK_FORWARD_NAVIGATION"` marker we anchor to:

```js
// minified shape, leading slot
leading: (0,k.jsxs)(k.Fragment, { children: [
    _ && (0,k.jsx)(r7, { firstElementFocusJumpSectionProps: "BACK_FORWARD_NAVIGATION"===f ? e : void 0 }),
    a && (0,k.jsx)(s6, { /* … */ }),
] })
```

### 2. Patch: insert your button after the arrows

Anchor on the arrows' `BACK_FORWARD_NAVIGATION` marker and insert your button
right after it. This **composes**: each plugin only *appends* after the marker
text, so the marker survives and every plugin's patch still matches — no
conflict, no ordering dependency.

```ts
patches: [
    {
        find: '?"BACK_FORWARD_NAVIGATION":',
        replacement: {
            match: /("BACK_FORWARD_NAVIGATION"===\i\?\i:void 0\}\))/,
            replace: "$1,$self.renderButton()"
        }
    }
],

renderButton() {
    return (
        <ErrorBoundary key="vc-my-plugin" noop>
            <MyButton />
        </ErrorBoundary>
    );
}
```

`renderButton()` is a method on the plugin object; `$self` resolves to the
plugin instance. It's called inside the arrows' `children` array, so it just
needs to return a React element.

> Do **not** replace the slot's `Fragment` with a wrapper component. That
> works for one plugin but blocks the next — the second patch would no longer
> find a `Fragment` to replace. The append-after-anchor form above is the one
> to copy.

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
- For a persisted on/off toggle, store the state in a `definePluginSettings`
  `OptionType.CUSTOM` field and read it in the button with `settings.use([...])`.
- Ordering several buttons: the `leading` container is a flexbox, so patch
  order does not fix the visual order. Set CSS `order` instead. `HeaderBarIcon`
  does not forward `className`, but it sets `aria-label`, so target that —
  e.g. `[class*="leading_"] > [aria-label$="…"] { order: 1 }`. The arrows and
  any un-ordered button stay at the default `order: 0`.
- The `trailing` (inbox/help/account) cluster is the same module; the
  DebugBridge plugin (`../discord-mcp-bridge/debugBridge`) wraps that slot's
  `Fragment`. The append-after-anchor form here is preferred for `leading`.
- If the minified match ever breaks after a Discord update, re-dump the module
  source (e.g. via the discord-mcp-bridge `findModule` / `eval`) and re-craft
  the regex around the current `"BACK_FORWARD_NAVIGATION"` marker.
