/*
 * Vencord userplugin: HideSidebarTabs
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Hides the Friends / Library / Nitro Home / Shop / Quests links at the top
 * of the DM sidebar.
 *
 * Exceptions, so nothing important is missed:
 *  - The Friends button reappears whenever it shows a red notification badge
 *    (pending friend requests).
 *  - The Message Requests row is a non-DM channel row like the others, so it
 *    reappears whenever it shows a red notification badge (message requests).
 *
 * Disable this plugin in Vencord settings to bring every link back.
 *
 * DOM facts (confirmed via DevTools):
 *  - Friends button container: class contains `friendsButtonContainer`
 *  - Nav-tab rows:  <li class="channel_… container_…">           (no `dm_`)
 *  - DM rows:       <li class="channel_… dm_… container_…">      (has `dm_`)
 *  - All of the above live inside the `privateChannels_…` sidebar.
 */

import definePlugin from "@utils/types";

const CSS = `
/* 1. Friends button — hidden unless it shows a notification badge. */
[class*="privateChannels_"] [class*="friendsButtonContainer"]:not(:has([class*="numberBadge"])) {
    display: none !important;
}

/* 2. Nav-tab rows (Library / Nitro Home / Shop / Quests). Message Requests is
      also a non-DM channel row, so any row with a red number badge is kept. */
[class*="privateChannels_"] li[class*="channel_"]:not([class*="dm_"]):not(:has([class*="numberBadge"])) {
    display: none !important;
}

/* 3. The list virtualiser sometimes wraps a row in a <div>; collapse that
      wrapper too so no empty gap is left behind. */
[class*="privateChannels_"] [class*="content_"] > div:has(> li[class*="channel_"]:not([class*="dm_"]):not(:has([class*="numberBadge"]))) {
    display: none !important;
}
`;

let styleEl: HTMLStyleElement | undefined;

export default definePlugin({
    name: "HideSidebarTabs",
    description: "Hides the Friends/Library/Nitro Home/Shop/Quests links in the DM sidebar; Friends & Message Requests still show when they have a notification badge.",
    authors: [{ name: "fagner", id: 0n }],
    tags: ["Appearance"],

    start() {
        styleEl = document.createElement("style");
        styleEl.id = "vc-hide-sidebar-tabs";
        styleEl.textContent = CSS;
        document.head.appendChild(styleEl);
    },

    stop() {
        styleEl?.remove();
        styleEl = undefined;
    }
});
