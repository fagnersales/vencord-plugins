/*
 * Vencord userplugin: SlimChatInput
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Slims Discord's message composer: hides the emoji, sticker, GIF, gift and
 * Apps buttons that crowd the right of the chat input, and relocates the
 * picker actions into the "+" (More message options) menu so they stay
 * reachable. The "+" menu already has a native "Use Apps" entry, so the Apps
 * button is just hidden — no relocation needed for it.
 *
 * Motivation: the inline buttons eat horizontal width — painful in narrow
 * side-by-side layouts (e.g. ChatGrid panes).
 *
 * How it works:
 * - A <style> element this plugin owns hides those buttons (matched by
 *   aria-label, scoped to the composer's button row). They stay mounted in
 *   React, so their behaviour is untouched — only the pixels are gone.
 * - A context-menu patch on Discord's "channel-attach" menu (the popout the
 *   "+" button opens) adds Emoji / Sticker / GIF / Gift entries.
 *   - Emoji / sticker / GIF call ExpressionPickerStore.openExpressionPicker
 *     directly. This works even when the composer is too narrow for Discord
 *     to render the GIF/sticker buttons at all — exactly the case that hurt.
 *   - Gift opens through a React hook that lives on the gift button itself,
 *     which can't be invoked cold. So the Gift entry just clicks the (hidden
 *     but still-mounted) gift button. It is only shown when that button
 *     exists — i.e. when Discord would have offered gifting anyway.
 */

import definePlugin from "@utils/types";
import { ExpressionPickerStore, Menu } from "@webpack/common";

// aria-labels of the composer buttons to hide. Stable across Discord updates
// (they only change with the client language); the minified class names are
// not.
const EMOJI_LABEL = "Add Emoji";
const GIF_LABEL = "Open GIF picker";
const STICKER_LABEL = "Open sticker picker";
const GIFT_LABEL = "Send a gift";
const APPS_LABEL = "Apps";

const HIDDEN_BUTTONS = [EMOJI_LABEL, GIF_LABEL, STICKER_LABEL, GIFT_LABEL, APPS_LABEL];

// Scope to the composer's button row so nothing else with these labels is
// ever caught. display:none drops the button from the flex row entirely, so
// no leftover gap remains.
const CSS = HIDDEN_BUTTONS
    .map(label => `[class*="channelTextArea"] [class*="buttons"] [aria-label="${label}"]`)
    .join(",\n") + " {\n    display: none !important;\n}";

/** The React fiber attached to a DOM node, or null. */
function getFiber(node: Element): any {
    const key = Object.keys(node).find(k => k.startsWith("__reactFiber$"));
    return key ? (node as any)[key] : null;
}

/**
 * Locate a mounted composer: its root DOM node plus the chat-input-type
 * config object the expression picker needs as its second argument. Prefers
 * the composer for `channelId`; falls back to any composer (the type config
 * is effectively the same across normal channels).
 */
function findComposer(channelId: string): { el: Element; chatInputType: any; } | null {
    let fallback: { el: Element; chatInputType: any; } | null = null;
    for (const el of document.querySelectorAll('[class*="channelTextArea"]')) {
        let fiber = getFiber(el);
        for (let i = 0; fiber && i < 25; i++, fiber = fiber.return) {
            const p = fiber.memoizedProps;
            if (p && p.channel && typeof p.chatInputType === "object" && p.chatInputType) {
                const hit = { el, chatInputType: p.chatInputType };
                if (p.channel.id === channelId) return hit;
                fallback ??= hit;
            }
        }
    }
    return fallback;
}

/** Open the expression picker on a given tab for a channel. */
function openPicker(view: "emoji" | "gif" | "sticker", channelId: string) {
    const composer = findComposer(channelId);
    // The live signature is (view, viewType, channelId); @vencord/discord-types
    // still types it with two params, hence the cast.
    (ExpressionPickerStore.openExpressionPicker as (
        view: string, viewType: any, channelId: string,
    ) => void)(view, composer?.chatInputType, channelId);
}

/** Click the hidden-but-mounted gift button so its own onClick opens the
 *  gift flow. */
function clickGift(channelId: string) {
    const composer = findComposer(channelId);
    composer?.el.querySelector<HTMLElement>(`[aria-label="${GIFT_LABEL}"]`)?.click();
}

let styleEl: HTMLStyleElement | undefined;

export default definePlugin({
    name: "SlimChatInput",
    description: "Hides the emoji, sticker, GIF & gift buttons from the chat input and moves them into the + menu.",
    authors: [{ name: "fagner", id: 0n }],
    tags: ["Chat", "Appearance"],

    start() {
        styleEl = document.createElement("style");
        styleEl.id = "vc-slim-chat-input";
        styleEl.textContent = CSS;
        document.head.appendChild(styleEl);
    },

    stop() {
        styleEl?.remove();
        styleEl = undefined;
    },

    contextMenus: {
        "channel-attach"(children, props) {
            const channel = props?.channel;
            if (!channel) return;
            const channelId: string = channel.id;

            // Gift is only reachable when Discord actually renders its button
            // for this channel (premium-eligible, single-recipient DM, ...).
            const composer = findComposer(channelId);
            const hasGift = !!composer?.el.querySelector(`[aria-label="${GIFT_LABEL}"]`);

            children.unshift(
                <Menu.MenuGroup>
                    <Menu.MenuItem
                        id="slim-chat-input-emoji"
                        label="Emoji"
                        iconLeft={EmojiIcon}
                        leadingAccessory={{ type: "icon", icon: EmojiIcon }}
                        action={() => openPicker("emoji", channelId)}
                    />
                    <Menu.MenuItem
                        id="slim-chat-input-sticker"
                        label="Sticker"
                        iconLeft={StickerIcon}
                        leadingAccessory={{ type: "icon", icon: StickerIcon }}
                        action={() => openPicker("sticker", channelId)}
                    />
                    <Menu.MenuItem
                        id="slim-chat-input-gif"
                        label="GIF"
                        iconLeft={GifIcon}
                        leadingAccessory={{ type: "icon", icon: GifIcon }}
                        action={() => openPicker("gif", channelId)}
                    />
                    {hasGift && (
                        <Menu.MenuItem
                            id="slim-chat-input-gift"
                            label="Gift"
                            iconLeft={GiftIcon}
                            leadingAccessory={{ type: "icon", icon: GiftIcon }}
                            action={() => clickGift(channelId)}
                        />
                    )}
                </Menu.MenuGroup>
            );
        }
    }
});

// --- Icons -------------------------------------------------------------
// Plain 24x24 currentColor glyphs, matching Discord's menu icon grid.

function EmojiIcon() {
    return (
        <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden={true}>
            <path
                fill="currentColor"
                d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2ZM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8Zm3.5-9c.83 0 1.5-.67 1.5-1.5S16.33 8 15.5 8 14 8.67 14 9.5s.67 1.5 1.5 1.5Zm-7 0c.83 0 1.5-.67 1.5-1.5S9.33 8 8.5 8 7 8.67 7 9.5 7.67 11 8.5 11ZM12 17.5c2.33 0 4.31-1.46 5.11-3.5H6.89c.8 2.04 2.78 3.5 5.11 3.5Z"
            />
        </svg>
    );
}

function StickerIcon() {
    return (
        <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden={true}>
            <path
                fill="currentColor"
                fillRule="evenodd"
                clipRule="evenodd"
                d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8.2a2 2 0 0 1-.59 1.42l-4.79 4.79a2 2 0 0 1-1.42.59H6a2 2 0 0 1-2-2V5Zm10 13.59L19.59 13H15a1 1 0 0 0-1 1v4.59Z"
            />
        </svg>
    );
}

function GifIcon() {
    return (
        <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden={true}>
            <path
                fill="currentColor"
                fillRule="evenodd"
                clipRule="evenodd"
                d="M2 7a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V7Zm8 2.3v5.4c0 .4.43.64.77.43l4.42-2.7a.5.5 0 0 0 0-.86l-4.42-2.7a.5.5 0 0 0-.77.43Z"
            />
        </svg>
    );
}

function GiftIcon() {
    return (
        <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden={true}>
            <path
                fill="currentColor"
                d="M20 6h-2.18c.11-.31.18-.65.18-1 0-1.66-1.34-3-3-3-1.05 0-1.96.54-2.5 1.35l-.5.67-.5-.68C10.96 2.54 10.05 2 9 2 7.34 2 6 3.34 6 5c0 .35.07.69.18 1H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2Zm-5-2c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1ZM9 4c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1Zm11 15H4v-2h16v2Zm0-5H4V8h5.08L7 10.83 8.62 12 12 7.4l3.38 4.6L17 10.83 14.92 8H20v6Z"
            />
        </svg>
    );
}
