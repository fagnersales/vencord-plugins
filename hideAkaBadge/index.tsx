/*
 * Vencord userplugin: HideAkaBadge
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Removes the "AKA" section from the DM channel header — the "AKA" pill, the
 * list of nicknames/aliases after it, and the dot divider that separates them
 * from the channel title. While this plugin is enabled the section is hidden;
 * disable it in Vencord settings to bring it back.
 *
 * The rule is injected through a <style> element this plugin owns, so it is
 * added/removed exactly with the plugin's enabled state.
 *
 * DOM facts (confirmed via DevTools): inside the header's `children_…`,
 *   <svg class="dot_… divider_…">   the dot before the badge
 *   <div class="akaBadge_…">        the "AKA" pill
 *   <div class="nicknames_…">       the alias names
 * The divider is matched by the badge that follows it (`:has(+ …)`) so the
 * rule can only ever hit the dot belonging to this section.
 */

import definePlugin from "@utils/types";

const CSS = `
[class*="akaBadge_"],
[class*="nicknames_"],
[class*="children_"] svg:has(+ [class*="akaBadge_"]) {
    display: none !important;
}
`;

let styleEl: HTMLStyleElement | undefined;

export default definePlugin({
    name: "HideAkaBadge",
    description: "Removes the \"AKA\" pill and alias names from the DM channel header.",
    authors: [{ name: "fagner", id: 0n }],
    tags: ["Appearance", "Chat"],

    start() {
        styleEl = document.createElement("style");
        styleEl.id = "vc-hide-aka-badge";
        styleEl.textContent = CSS;
        document.head.appendChild(styleEl);
    },

    stop() {
        styleEl?.remove();
        styleEl = undefined;
    }
});
