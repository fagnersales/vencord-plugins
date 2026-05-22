/*
 * Vencord userplugin: DMHeaderMenu
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Collapses the 1:1 DM channel-header toolbar — Call / Video / Pinned /
 * Add Friends / Profile — into a single ⋯ button. Clicking it opens a popout
 * holding those exact buttons, plus a toggle that reveals Discord's own
 * search box. The buttons are Discord's real components, only relocated, so
 * every action stays natively wired and keeps working across Discord updates.
 *
 * Scope: 1:1 DMs only. Group DMs and server channels keep their toolbar.
 *
 * How it works:
 *  - One patch on ChannelHeader's `toolbar:this.renderHeaderToolbar()` call.
 *    renderHeaderToolbar() returns the array of toolbar elements; for a 1:1
 *    DM we hand that array to <DmHeaderMenu>, which re-renders it inside a
 *    popout instead of inline.
 *  - The native search box is a sibling of the toolbar items (HeaderBar
 *    renders it, it is not part of that array), so it cannot be moved into
 *    the popout. Instead a <style> hides it while the menu is mounted; the
 *    popout's search toggle un-hides and focuses it, and it re-hides once it
 *    is emptied and blurred.
 *
 * The HeaderBarIcon / popout pattern is documented in docs/top-bar-buttons.md.
 */

import "./style.css";

import ErrorBoundary from "@components/ErrorBoundary";
import definePlugin from "@utils/types";
import { findComponentByCodeLazy } from "@webpack";
import { Popout, useEffect, useRef, useState } from "@webpack/common";

/** Discord's header-bar icon button — see docs/top-bar-buttons.md. */
const HeaderBarIcon = findComponentByCodeLazy(".HEADER_BAR_BADGE_BOTTOM,", 'position:"bottom"');

/* The native search box sits next to the toolbar items inside `toolbar__…` as
 * a direct child, so this child-combinator rule can only ever match that box —
 * never a wrapping ancestor. */
const SEARCH_BOX = '[class*="toolbar__"] > [class*="search__"]';
const SEARCH_INPUT = `${SEARCH_BOX} [contenteditable="true"]`;
const SEARCH_HIDE_CSS = `${SEARCH_BOX} { display: none !important; }`;

let searchStyleEl: HTMLStyleElement | undefined;

function setSearchHidden(hidden: boolean) {
    if (!searchStyleEl) {
        searchStyleEl = document.createElement("style");
        searchStyleEl.id = "vc-dm-header-menu-search";
        document.head.appendChild(searchStyleEl);
    }
    searchStyleEl.textContent = hidden ? SEARCH_HIDE_CSS : "";
}

function DotsIcon() {
    return (
        <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="12" r="2.1" />
            <circle cx="12" cy="12" r="2.1" />
            <circle cx="19" cy="12" r="2.1" />
        </svg>
    );
}

function SearchIcon() {
    return (
        <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M10.5 3a7.5 7.5 0 0 1 5.96 12.05l4.25 4.24a1 1 0 0 1-1.42 1.42l-4.24-4.25A7.5 7.5 0 1 1 10.5 3Zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z" />
        </svg>
    );
}

function DmHeaderMenu({ items }: { items: any; }) {
    const buttonRef = useRef(null);
    const [show, setShow] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);

    // Hide the native search box unless the user has toggled it open. The
    // cleanup runs when the menu unmounts (leaving the DM, or the plugin being
    // disabled), so every other channel gets its search box back.
    useEffect(() => {
        setSearchHidden(!searchOpen);
        return () => setSearchHidden(false);
    }, [searchOpen]);

    // Re-collapse the search box once it is empty and no longer focused.
    useEffect(() => {
        if (!searchOpen) return;
        function onFocusOut(e: FocusEvent) {
            const el = e.target as HTMLElement | null;
            if (!el?.matches?.(SEARCH_INPUT)) return;
            if ((el.textContent ?? "") === "") setSearchOpen(false);
        }
        document.addEventListener("focusout", onFocusOut, true);
        return () => document.removeEventListener("focusout", onFocusOut, true);
    }, [searchOpen]);

    function toggleSearch() {
        const next = !searchOpen;
        setShow(false);
        setSearchOpen(next);
        // The box is display:none until the <style> flips on the next commit —
        // focus it only once it is actually visible.
        if (next) setTimeout(() => {
            (document.querySelector(SEARCH_INPUT) as HTMLElement | null)?.focus();
        }, 0);
    }

    return (
        <Popout
            position="bottom"
            align="right"
            animation={Popout.Animation.NONE}
            shouldShow={show}
            onRequestClose={() => setShow(false)}
            targetElementRef={buttonRef}
            renderPopout={() => (
                <ErrorBoundary noop>
                    <div className="vc-dhm-panel">
                        {items}
                        <div className="vc-dhm-divider" />
                        <HeaderBarIcon
                            tooltip="Search"
                            icon={() => <SearchIcon />}
                            selected={searchOpen}
                            onClick={toggleSearch}
                        />
                    </div>
                </ErrorBoundary>
            )}
        >
            {(_: any, { isShown }: { isShown: boolean; }) => (
                <HeaderBarIcon
                    ref={buttonRef}
                    tooltip={isShown ? null : "Toolbar"}
                    icon={() => <DotsIcon />}
                    selected={isShown}
                    onClick={() => setShow(v => !v)}
                />
            )}
        </Popout>
    );
}

export default definePlugin({
    name: "DMHeaderMenu",
    description: "Collapses the 1:1 DM header toolbar (Call/Video/Pinned/Add Friends/Profile + search) into a single ⋯ dropdown that keeps Discord's own buttons.",
    authors: [{ name: "fagner", id: 0n }],
    tags: ["Appearance", "Chat"],

    // ChannelHeader passes its toolbar element array straight to HeaderBar.
    // Intercept that array and, for a 1:1 DM, wrap it in our popout menu.
    patches: [
        {
            find: "toolbar:this.renderHeaderToolbar()",
            replacement: {
                match: /toolbar:this\.renderHeaderToolbar\(\)/,
                replace: "toolbar:$self.wrapToolbar(this.renderHeaderToolbar(),this.props.channel)"
            }
        }
    ],

    wrapToolbar(items: any, channel: any) {
        // Only 1:1 DMs — group DMs (isDM() === false) and servers keep theirs.
        if (!channel?.isDM?.()) return items;
        return (
            <ErrorBoundary key="vc-dm-header-menu" noop>
                <DmHeaderMenu items={items} />
            </ErrorBoundary>
        );
    },

    stop() {
        searchStyleEl?.remove();
        searchStyleEl = undefined;
    }
});
