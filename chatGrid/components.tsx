/*
 * ChatGrid — UI components.
 *
 * ChatGridRoot is what the patched ConnectedChannel renders. It decides:
 *   - a grid pane (has providedChannel)  -> the normal chat
 *   - the host while the grid is active  -> the Grid
 *   - otherwise                          -> the normal chat
 */

import ErrorBoundary from "@components/ErrorBoundary";
import { ChannelStore, GuildChannelStore, GuildStore, MessageActions, MessageStore, useEffect, useMemo, useRef, useState } from "@webpack/common";
import { findByPropsLazy } from "@webpack";

import * as store from "./store";

// findByPropsLazy returns a lazy proxy — safe to call at module scope
const ReactDOM = findByPropsLazy("createPortal");

/* ------------------------------------------------------------------ state -- */

function useGridState() {
    const [, setTick] = useState(0);
    useEffect(() => {
        const onChange = () => setTick(t => t + 1);
        store.subscribe(onChange);
        return () => store.unsubscribe(onChange);
    }, []);
    return store.state;
}

/* ---------------------------------------------------------------- helpers -- */

function channelName(channel: any): string {
    if (!channel) return "Unknown channel";
    if (channel.name) return channel.name;
    const recipients: any[] = channel.rawRecipients ?? [];
    return recipients.map(u => u.global_name || u.username || "?").join(", ") || "Direct Message";
}

interface ChannelEntry { id: string; name: string; sub: string; }

function buildChannelList(): ChannelEntry[] {
    const out: ChannelEntry[] = [];
    try {
        const priv: Record<string, any> = ChannelStore.getMutablePrivateChannels?.() ?? {};
        for (const id in priv) out.push({ id, name: channelName(priv[id]), sub: "Direct Message" });
    } catch { /* ignore */ }
    try {
        const guilds: Record<string, any> = GuildStore.getGuilds();
        const guildChannels: ChannelEntry[] = [];
        for (const gid in guilds) {
            const guild = guilds[gid];
            const selectable: any[] = GuildChannelStore.getChannels(gid)?.SELECTABLE ?? [];
            for (const entry of selectable) {
                const ch = entry?.channel;
                if (ch) guildChannels.push({ id: ch.id, name: "#" + ch.name, sub: guild.name || "Server" });
            }
        }
        guildChannels.sort((a, b) => (a.sub + a.name).localeCompare(b.sub + b.name));
        out.push(...guildChannels);
    } catch { /* ignore */ }
    return out;
}

/** A channel not opened this session has no messages loaded and the native
 *  list won't auto-fetch it — so kick off a fetch when a pane targets it. */
function fetchMessagesFor(id: string | null) {
    if (!id) return;
    try {
        const msgs: any = MessageStore.getMessages(id);
        if (!msgs?._array?.length) MessageActions.fetchMessages({ channelId: id, limit: 50 });
    } catch { /* ignore */ }
}

function buildCols(widths: number[]): string {
    const cols: string[] = [];
    widths.forEach((w, i) => { cols.push(w + "fr"); if (i < widths.length - 1) cols.push("6px"); });
    return cols.join(" ");
}

/* -------------------------------------------------------------- picker UI -- */

function ChannelPicker({ onPick, autoFocus = true }: { onPick(id: string): void; autoFocus?: boolean; }) {
    const [query, setQuery] = useState("");
    const list = useMemo(buildChannelList, []);
    const results = useMemo(() => {
        const q = query.toLowerCase().trim();
        const filtered = q ? list.filter(c => (c.name + " " + c.sub).toLowerCase().includes(q)) : list;
        return filtered.slice(0, 60);
    }, [query, list]);

    return (
        <div className="vcg-picker">
            <input
                className="vcg-sw-input"
                autoFocus={autoFocus}
                placeholder="Search channels & DMs…"
                value={query}
                onChange={e => setQuery(e.currentTarget.value)}
            />
            <div className="vcg-sw-list">
                {results.length === 0
                    ? <div className="vcg-sw-empty">No matches</div>
                    : results.map(c => (
                        <button className="vcg-sw-item" key={c.id} onClick={() => onPick(c.id)}>
                            <div className="vcg-sw-item-name">{c.name}</div>
                            <div className="vcg-sw-item-sub">{c.sub}</div>
                        </button>
                    ))}
            </div>
        </div>
    );
}

/** The header channel name; click to open a portal dropdown picker. */
function Switcher({ paneIndex, channelId }: { paneIndex: number; channelId: string; }) {
    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const popRef = useRef<HTMLDivElement>(null);
    const name = channelName(ChannelStore.getChannel(channelId));

    useEffect(() => {
        if (!open) return;
        const onDoc = (e: MouseEvent) => {
            if (triggerRef.current?.contains(e.target as Node)) return;
            if (popRef.current?.contains(e.target as Node)) return;
            setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") { setOpen(false); e.stopPropagation(); }
        };
        document.addEventListener("mousedown", onDoc, true);
        document.addEventListener("keydown", onKey, true);
        return () => {
            document.removeEventListener("mousedown", onDoc, true);
            document.removeEventListener("keydown", onKey, true);
        };
    }, [open]);

    function pick(id: string) {
        setOpen(false);
        store.setPaneChannel(paneIndex, id);
        fetchMessagesFor(id);
    }

    let pop: any = null;
    if (open && triggerRef.current) {
        const r = triggerRef.current.getBoundingClientRect();
        const popW = 320, popH = 420;
        const left = Math.max(8, Math.min(r.left, window.innerWidth - popW - 8));
        const top = Math.max(8, Math.min(r.bottom + 4, window.innerHeight - popH - 8));
        pop = ReactDOM.createPortal(
            <div
                className="vcg-sw-pop"
                ref={popRef}
                style={{ position: "fixed", left, top, width: popW, maxHeight: popH }}
            >
                <ChannelPicker onPick={pick} />
            </div>,
            document.body
        );
    }

    return (
        <>
            <button
                className={open ? "vcg-sw-trigger vcg-sw-trigger-open" : "vcg-sw-trigger"}
                title={name}
                ref={triggerRef}
                onClick={() => setOpen(o => !o)}
            >
                <span className="vcg-sw-label">{name}</span>
                <ChevronIcon />
            </button>
            {pop}
        </>
    );
}

/* ------------------------------------------------------------------ icons -- */

/* Discord-style filled icons (24 viewBox) so the header reads as native
 * chrome instead of raw text glyphs. */

function ChevronIcon() {
    return (
        <svg className="vcg-sw-caret" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
            <path
                fill="currentColor"
                d="M5.3 9.3a1 1 0 0 1 1.4 0l5.3 5.29 5.3-5.3a1 1 0 1 1 1.4 1.42l-6 6a1 1 0 0 1-1.4 0l-6-6a1 1 0 0 1 0-1.42Z"
            />
        </svg>
    );
}

function CloseIcon() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path
                fill="currentColor"
                d="M17.3 18.7a1 1 0 0 0 1.4-1.4L13.4 12l5.3-5.3a1 1 0 0 0-1.4-1.4L12 10.6 6.7 5.3a1 1 0 0 0-1.4 1.4l5.3 5.3-5.3 5.3a1 1 0 1 0 1.4 1.4l5.3-5.3 5.3 5.3Z"
            />
        </svg>
    );
}

/* ---------------------------------------------------------------- header -- */

function PaneHeader({ id, index }: { id: string | null; index: number; }) {
    return (
        <div className="vcg-head">
            {id
                ? <Switcher paneIndex={index} channelId={id} />
                : <span className="vcg-sw-label vcg-head-newlabel">New pane</span>}
            <button
                className="vcg-head-btn vcg-head-close"
                title="Close pane"
                aria-label="Close pane"
                onClick={() => store.closePane(index)}
            ><CloseIcon /></button>
        </div>
    );
}

/* -------------------------------------------------------------- divider --- */

/** Drag updates gridTemplateColumns on the DOM directly (no React re-render,
 *  so the live chats don't re-render); the fractions commit on mouseup. */
function Divider({ index }: { index: number; }) {
    function onMouseDown(ev: any) {
        ev.preventDefault();
        const gridEl = (ev.currentTarget as HTMLElement).closest(".vcg-grid") as HTMLElement | null;
        if (!gridEl) return;

        const widths = store.state.widths.slice();
        const n = widths.length;
        if (index + 1 >= n) return;

        const sumFr = widths.reduce((a, b) => a + b, 0) || 1;
        const flexPx = gridEl.getBoundingClientRect().width - (n - 1) * 6;
        const pxPerFr = flexPx / sumFr;
        const startX = ev.clientX;
        const w0 = widths[index], w1 = widths[index + 1];
        const pairSum = w0 + w1;
        const minFr = Math.max(0.05, Math.min(220 / pxPerFr, pairSum * 0.45));
        let latest = widths;

        function onMove(e: MouseEvent) {
            let dFr = (e.clientX - startX) / pxPerFr;
            let a = w0 + dFr, b = w1 - dFr;
            if (a < minFr) { a = minFr; b = pairSum - a; }
            if (b < minFr) { b = minFr; a = pairSum - b; }
            const nw = widths.slice();
            nw[index] = a; nw[index + 1] = b;
            latest = nw;
            gridEl!.style.gridTemplateColumns = buildCols(nw);
        }
        function onUp() {
            document.removeEventListener("mousemove", onMove);
            document.removeEventListener("mouseup", onUp);
            document.body.style.cursor = "";
            document.body.style.userSelect = "";
            store.setWidths(latest);
        }
        document.addEventListener("mousemove", onMove);
        document.addEventListener("mouseup", onUp);
        document.body.style.cursor = "col-resize";
        document.body.style.userSelect = "none";
    }

    return (
        <div className="vcg-divider" onMouseDown={onMouseDown}>
            <div className="vcg-divider-line" />
        </div>
    );
}

/* ------------------------------------------------------------------ grid -- */

function Cell({ id, index, isFocused, ConnectedChannel }: {
    id: string | null; index: number; isFocused: boolean; ConnectedChannel: any;
}) {
    const focus = () => store.setFocusedPane(index);
    return (
        <div
            className={isFocused ? "vcg-cell vcg-cell-focused" : "vcg-cell"}
            onMouseDownCapture={focus}
            onFocusCapture={focus}
        >
            <PaneHeader id={id} index={index} />
            {id
                ? <ConnectedChannel providedChannel={ChannelStore.getChannel(id)} />
                : <ChannelPicker
                    autoFocus={false}
                    onPick={cid => { store.setPaneChannel(index, cid); fetchMessagesFor(cid); }}
                />}
        </div>
    );
}

function Grid({ ConnectedChannel }: { ConnectedChannel: any; }) {
    const { channels, widths } = store.state;
    const n = channels.length;
    const seen: Record<string, number> = {};
    const children: any[] = [];

    channels.forEach((id, i) => {
        let key: string;
        if (id) { const oc = seen[id] ?? 0; seen[id] = oc + 1; key = "p_" + id + "_" + oc; }
        else key = "empty_" + i;
        children.push(<Cell key={key} id={id} index={i} isFocused={i === store.state.focusedPane} ConnectedChannel={ConnectedChannel} />);
        if (i < n - 1) children.push(<Divider key={"d" + i} index={i} />);
    });

    return (
        <div className="vcg-grid" style={{ gridTemplateColumns: buildCols(widths) }}>
            {children}
        </div>
    );
}

/* ------------------------------------------------------------------ root -- */

export function ChatGridRoot({ RealChat, ConnectedChannel, rxProps, chatProps }: {
    RealChat: any; ConnectedChannel: any; rxProps: any; chatProps: any;
}) {
    const st = useGridState();

    // a grid pane: the cell passed providedChannel -> render the normal chat
    if (rxProps?.providedChannel) return <RealChat {...chatProps} />;

    // the host: render the grid whenever it is active. A channel selected
    // from outside the grid loads into the focused pane (see index.tsx) —
    // the grid stays put instead of being navigated away from.
    if (st.active && st.channels.length > 0) {
        return (
            <ErrorBoundary>
                <Grid ConnectedChannel={ConnectedChannel} />
            </ErrorBoundary>
        );
    }
    return <RealChat {...chatProps} />;
}
