/*
 * Vencord userplugin: HideActiveNow
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Removes the "Active Now" panel on the right side of the Friends page.
 * While this plugin is enabled the panel is hidden; disable it in
 * Vencord settings to bring the panel back.
 *
 * The rule is injected through a <style> element this plugin owns, so it
 * is added/removed exactly with the plugin's enabled state.
 */

import definePlugin from "@utils/types";

// "nowPlayingColumn" is Discord's class for the Active Now column on the
// Friends page. A plain attribute match either hits it or nothing at all —
// it can never select an unintended ancestor.
const CSS = `[class*="nowPlayingColumn"] { display: none !important; }`;

let styleEl: HTMLStyleElement | undefined;

export default definePlugin({
    name: "HideActiveNow",
    description: "Removes the \"Active Now\" panel on the right of the Friends page.",
    authors: [{ name: "fagner", id: 0n }],
    tags: ["Appearance"],

    start() {
        styleEl = document.createElement("style");
        styleEl.id = "vc-hide-active-now";
        styleEl.textContent = CSS;
        document.head.appendChild(styleEl);
    },

    stop() {
        styleEl?.remove();
        styleEl = undefined;
    }
});
