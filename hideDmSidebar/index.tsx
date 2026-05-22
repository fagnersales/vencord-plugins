/*
 * Vencord userplugin: HideDMSidebar
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Hides the DM / private-channels sidebar (search bar + Friends/Library/...
 * links + DM list). Toggle with a button in the app's top bar — right next
 * to the back/forward arrows — or with Ctrl+B (Cmd+B on macOS). State is
 * remembered across restarts.
 *
 * Notes:
 *  - The hide rule targets the *direct parent* of the private-channels list
 *    (`> ` child combinator), so it can only ever match that one element —
 *    never a wrapping ancestor, never the server bar.
 *  - The rule is injected through a <style> element this plugin owns, NOT a
 *    class on <html>: Discord rewrites <html>'s class list on window focus
 *    changes, which wiped a class-based toggle on every alt-tab.
 *  - The toggle is injected with a patch that inserts it right after the
 *    back/forward arrows in the top bar, built from Discord's own
 *    HeaderBarIcon. That gives it the native hover and the native tooltip,
 *    identical to Discord's other top-bar buttons; a hand-rolled button plus
 *    the old @webpack/common <Tooltip> did not match. See
 *    docs/top-bar-buttons.md.
 */

import { definePluginSettings } from "@api/Settings";
import ErrorBoundary from "@components/ErrorBoundary";
import definePlugin, { OptionType } from "@utils/types";
import { findComponentByCodeLazy } from "@webpack";

const HIDE_CSS = [
    // Hide the private-channels list itself (guaranteed).
    `[class*="privateChannels_"] { display: none !important; }`,
    // Collapse its container so no empty panel strip is left behind.
    `*:has(> [class*="privateChannels_"]) { display: none !important; }`,
    // With the sidebar closed its Friends/Shop tabs are gone too, so hide
    // HideSidebarTabs' top-bar toggle — it would have nothing to act on.
    `[class*="leading_"] > [aria-label$="sidebar tabs"] { display: none !important; }`
].join("\n");

/** Discord's header-bar icon button — the same component as the inbox/help cluster. */
const HeaderBarIcon = findComponentByCodeLazy(".HEADER_BAR_BADGE_BOTTOM,", 'position:"bottom"');

let styleEl: HTMLStyleElement | undefined;

function applyState() {
    if (!styleEl) {
        styleEl = document.createElement("style");
        styleEl.id = "vc-hide-dm-sidebar";
        document.head.appendChild(styleEl);
    }
    styleEl.textContent = settings.store.hidden ? HIDE_CSS : "";
}

function onKeyDown(e: KeyboardEvent) {
    // Ctrl+B (Cmd+B on macOS) toggles the sidebar.
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
    if (e.key.toLowerCase() !== "b") return;

    e.preventDefault();
    e.stopPropagation();
    settings.store.hidden = !settings.store.hidden;
}

const settings = definePluginSettings({
    // Persisted state only — not shown in the settings UI.
    hidden: {
        type: OptionType.CUSTOM,
        default: false,
        onChange: applyState
    }
});

function EyeIcon({ open }: { open: boolean; }) {
    return (
        <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {open ? (
                <path d="M12 4.5C7 4.5 2.7 7.6 1 12c1.7 4.4 6 7.5 11 7.5s9.3-3.1 11-7.5c-1.7-4.4-6-7.5-11-7.5zm0 12.5a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
            ) : (
                <path d="M2 4.27 3.28 3 21 20.72 19.73 22l-3.1-3.1A11.9 11.9 0 0 1 12 19.5C7 19.5 2.7 16.4 1 12a13 13 0 0 1 4-5.16L2 4.27zM12 7a5 5 0 0 1 5 5c0 .65-.13 1.27-.36 1.84l-6.48-6.48A4.9 4.9 0 0 1 12 7zm-7 5a7 7 0 0 0 9.42 6.56l-2.06-2.06A3 3 0 0 1 7.5 12.7L5.4 10.6c-.15.44-.4 1-.4 1.4zm7-7.5c5 0 9.3 3.1 11 7.5a13.4 13.4 0 0 1-2.16 3.34l-2.92-2.92c.04-.3.08-.6.08-.92a6 6 0 0 0-6.92-5.92l-2.2-2.2A12.6 12.6 0 0 1 12 4.5z" />
            )}
        </svg>
    );
}

function ToggleButton() {
    const { hidden } = settings.use(["hidden"]);

    return (
        <HeaderBarIcon
            tooltip={hidden ? "Show DM sidebar" : "Hide DM sidebar"}
            icon={() => <EyeIcon open={!hidden} />}
            selected={hidden}
            onClick={() => { settings.store.hidden = !settings.store.hidden; }}
        />
    );
}

export default definePlugin({
    name: "HideDMSidebar",
    description: "Hides the DM/private-channels sidebar; toggle it with a button in the top bar next to the back/forward arrows.",
    authors: [{ name: "fagner", id: 0n }],
    tags: ["Appearance", "Chat"],
    settings,

    // Insert the toggle right after the back/forward arrows in the top bar.
    // See docs/top-bar-buttons.md.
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
            <ErrorBoundary key="vc-hide-dm-sidebar" noop>
                <ToggleButton />
            </ErrorBoundary>
        );
    },

    start() {
        applyState();
        document.addEventListener("keydown", onKeyDown, true);
    },

    stop() {
        styleEl?.remove();
        styleEl = undefined;
        document.removeEventListener("keydown", onKeyDown, true);
    }
});
