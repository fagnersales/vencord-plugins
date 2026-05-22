/*
 * Vencord userplugin: MessageTimestamps
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Two things:
 *  1. Always shows the compact timestamp on grouped messages (Discord
 *     normally only reveals it on hover).
 *  2. Adds a live "relative age" (e.g. "5m ago") next to each username.
 */

import "./style.css";

import { addMessageDecoration, type MessageDecorationProps, removeMessageDecoration } from "@api/MessageDecorations";
import { definePluginSettings } from "@api/Settings";
import { useForceUpdater } from "@utils/react";
import definePlugin, { OptionType } from "@utils/types";
import { findCssClassesLazy } from "@webpack";
import { useEffect } from "@webpack/common";

const DECORATION_ID = "vc-message-timestamps-relative-age";

// Discord ships the compact (grouped-message) timestamp as a hashed CSS-module
// class. Resolve the real class name at runtime instead of hardcoding the hash.
const MessageClasses = findCssClassesLazy("separator", "latin24CompactTimeStamp");

// Components subscribe so a single interval can refresh every relative age.
const subscribers = new Set<() => void>();
let tick: number | undefined;
let styleEl: HTMLStyleElement | undefined;

function relativeAge(ms: number): string {
    const sec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (sec < 60) return "just now";
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min}m ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}h ago`;
    const day = Math.floor(hr / 24);
    if (day < 7) return `${day}d ago`;
    const wk = Math.floor(day / 7);
    if (wk < 5) return `${wk}w ago`;
    const mo = Math.floor(day / 30);
    if (mo < 12) return `${mo}mo ago`;
    return `${Math.floor(day / 365)}y ago`;
}

function RelativeAge({ message }: MessageDecorationProps) {
    const forceUpdate = useForceUpdater();

    useEffect(() => {
        subscribers.add(forceUpdate);
        return () => void subscribers.delete(forceUpdate);
    }, []);

    const ms = new Date(message.timestamp as any).getTime();
    if (Number.isNaN(ms)) return null;

    return <span className="vc-mt-relative">{relativeAge(ms)}</span>;
}

function addDecoration() {
    addMessageDecoration(DECORATION_ID, props => <RelativeAge {...props} />);
}

function updateStyle() {
    if (!styleEl) {
        styleEl = document.createElement("style");
        styleEl.id = "vc-message-timestamps";
        document.head.appendChild(styleEl);
    }

    if (!settings.store.alwaysShow) {
        styleEl.textContent = "";
        return;
    }

    styleEl.textContent =
        `.${MessageClasses.latin24CompactTimeStamp} { opacity: ${settings.store.opacity} !important; }`;
}

const settings = definePluginSettings({
    alwaysShow: {
        type: OptionType.BOOLEAN,
        description: "Always show the timestamp on grouped messages (not just on hover)",
        default: true,
        onChange: updateStyle
    },
    opacity: {
        type: OptionType.SLIDER,
        description: "Opacity of the always-shown timestamps",
        markers: [0, 0.25, 0.5, 0.65, 0.8, 1],
        default: 0.65,
        stickToMarkers: false,
        onChange: updateStyle
    },
    showRelativeAge: {
        type: OptionType.BOOLEAN,
        description: "Show the relative age (e.g. \"5m ago\") next to each username",
        default: true,
        onChange: value => value ? addDecoration() : removeMessageDecoration(DECORATION_ID)
    }
});

export default definePlugin({
    name: "MessageTimestamps",
    description: "Always shows message timestamps (even on grouped messages) and adds a live relative age next to each username.",
    authors: [{ name: "fagner", id: 0n }],
    tags: ["Chat", "Appearance"],
    settings,

    start() {
        updateStyle();
        if (settings.store.showRelativeAge) addDecoration();
        tick = window.setInterval(() => subscribers.forEach(fn => fn()), 60_000);
    },

    stop() {
        styleEl?.remove();
        styleEl = undefined;
        removeMessageDecoration(DECORATION_ID);
        if (tick !== undefined) window.clearInterval(tick);
        subscribers.clear();
    }
});
