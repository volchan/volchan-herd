// The setup's UI kit (DESIGN.md): its dialogs, the frame Volchan's Herd draws its sections with (header, a scrolling
// body of sections and card lists, a fixed 55 px footer) and the pieces inside it (buttons, tiles, chips, message
// cards…). The same file in every mod that uses it but for DIALOG_MOD (mods can't import each other): edit
// lib/dialog.js, then run setup/helpers.py.
import { div, svg } from "gpui-kit";
import { v_flex, h_flex, Switch, Input } from "gpui-base";
import { shared, setShared, props, openOverlay, closeOverlay, exec, appHome, window, checking, keys as shortcuts } from "herdr";
import { t } from "./i18n.js";
import { copyError, copyOf, maskedText } from "./copy-error.js";

/** @typedef {import("gpui-kit").Element} Element */
/** @typedef {import("gpui-kit").Context} Context */
/** @typedef {import("gpui-kit").Color} Color */
/** @typedef {import("gpui-base").InputState} InputState */
/** @typedef {import("gpui-base").TextareaState} TextareaState */
/** @typedef {import("gpui-kit").KeyEvent} KeyEvent */
/** @typedef {import("gpui-kit").FocusHandle} FocusHandle */
/** @typedef {Record<string, string>} Theme theme()'s tokens, #rrggbb strings */
/** @typedef {Element | string | number | boolean | null | undefined} Child what lists take: falsy entries are left out */
/** @typedef {Element | { nested: Element } | false | null | undefined} ListRow a card list's row, or one nested under the row before */
/** @typedef {"primary" | "soft" | "danger" | "ghost" | null} ButtonKind */
/** @typedef {import("./error-report.js").ErrorCard} ErrorCard */
/** @typedef {{ mod: string, modal: string, held?: boolean }} ModalMark shared "ui.modal": the last dialog opened, and whether it was used */

const DIALOG_MOD = "devpod-controls";
const MONO = "JetBrainsMono Nerd Font";
/** @type {Record<string, string>} a state mark's theme token */
const TONE = { success: "ansi2", failed: "blocked", warning: "ansi3", working: "working", refreshing: "working", refresh: "accent", info: "accent", queued: "dim", stopped: "dim", offline: "dim", none: "dim" };
// The header (18 + 24 + 2 + 18 + 16 + its border) and the footer, around the body.
const FOOT_H = 55;
// How long the state line says "Applied, already active" after a change.
export const APPLIED_MS = 3000;
// The message cards whose "Technical detail" or copied text is unfolded, by that text.
const unfolded = new Set();
// The text states that hold the keyboard.
const active = new WeakSet();
/** @typedef {{ modal: string, cx: Pick<Context, "spawn">, covered: boolean, locked?: boolean, press?: import("gpui-kit").Point | null, field: InputState | TextareaState | null, take?: () => void }} OpenDialog cx: its init's; locked: see lockDialog; press: the last one it took beside it, for the toast there (islands-toast); field: the last one that had the keyboard, until the dialog itself has it; take: gives it back, as last drawn */
const OPEN = Symbol.for("herd.dialog.open");
/** The dialogs that markDialog was told of, across the mods: the one on top last. @returns {OpenDialog[]} */
const opened = () => /** @type {any} */ (globalThis)[OPEN] ?? [];
/** @returns {OpenDialog | undefined} */
const thisDialog = () => opened().find((d) => d.modal === props()?.overlay);
/** Another dialog is over it: Git graph and Revive only say so in the mark. @param {OpenDialog} d @returns {boolean} */
const under = (d) => opened().at(-1) !== d || (marked()?.modal ?? d.modal) !== d.modal;
// When this mod's dialog opened, or took the keyboard back: for a second, an Enter was meant for what had the keyboard before.
let openedAt = 0;
const SETTLE_MS = 1000;
// Until when an Enter in this mod was meant for the dialog that closed over it: held since, or pressed twice.
let staleUntil = 0;
const REPEAT_MS = 200;

/**
 * Follows a text state's focus, for its border. on() keeps one handler an event: a mod's own focus and blur go here.
 * @template {InputState | TextareaState} S
 * @param {S} input
 * @param {{ focus?: (cx: Context) => void, blur?: (cx: Context) => void }} [then]
 * @returns {S} input
 */
export function watchFocus(input, { focus, blur } = {}) {
  input.on("focus", (_e, cx) => { const d = thisDialog(); if (d) d.field = input; active.add(input); focus?.(cx); cx.notify(); });
  input.on("blur", (_e, cx) => { active.delete(input); blur?.(cx); cx.notify(); });
  return input;
}
/**
 * What Enter does in a field: input.on("submit", onEnter((e, cx) => …)), or in a key handler of the mod's own, with ⌘ or Ctrl
 * too: onEnter((e, cx) => …)(e, cx). Not in the first second after takeBack, nor as long as the key stays down.
 * @template E
 * @param {(e: E, cx: Context) => void} run
 * @returns {(e: E, cx: Context) => void}
 */
export const onEnter = (run) => (e, cx) => {
  const now = Date.now();
  if (now < staleUntil) staleUntil = Math.max(staleUntil, now + REPEAT_MS);
  else if (!(/** @type {{ is_held?: boolean }} */ (e).is_held)) run(e, cx);
};
/** A watched text state holds the keyboard. @param {InputState | TextareaState} input @returns {boolean} */
export const focused = (input) => active.has(input);

/**
 * Theme tokens and their tints are #rrggbb(aa) strings; the element methods want them as Color.
 * @param {string} s
 * @returns {Color}
 */
const hex = (s) => /** @type {Color} */ (s);

/**
 * Herdr binds Esc on its dialogs to "overlay.close": no key handler sees it, and the whole window closes unless an element
 * on the keyboard's path takes that action. Taken here, it goes no further: esc does the closing. A text field's own Esc
 * comes first (selection, IME).
 * @param {Element} el
 * @param {(cx: Context) => void} esc
 * @returns {Element} el
 */
export const onEsc = (el, esc) => el.on_action("overlay.close", (_e, cx) => { esc(cx); cx.notify(); });

const TAB_KEYS = "HerdDialog", BOUND = Symbol.for("herd.dialog.tab");
const TABS = [{ keystroke: "tab", action: "herd_dialog_next", context: TAB_KEYS }, { keystroke: "shift-tab", action: "herd_dialog_prev", context: TAB_KEYS }];
/**
 * Herdr takes Tab for its own focus before any key handler, and the keyboard ends nowhere: a binding in the dialog's own key
 * context (onTab) comes first. Herdr keeps every binding it is given until keys.json is saved, which drops them all: bound
 * once for each save, across the mods and their reloads. Saved again as it was, only the file's date tells: read by Python,
 * which every install has, as no function of Herdr's gives it. A date that was never read (the dialog closed first), or so
 * recent that Herdr may drop them after this, has the next dialog bind once more.
 * shortcut: saved while a dialog is open, Tab is lost until the next one opens; bind on a sign of Herdr's if it gets one.
 * @param {Pick<Context, "bind_keys" | "spawn">} cx
 * @returns {void}
 */
export function bindTab(cx) {
  const app = /** @type {any} */ (globalThis), now = JSON.stringify(shortcuts());
  const mine = app[BOUND]?.now !== now;
  if (mine) { cx.bind_keys(TABS); app[BOUND] = { now, at: "" }; }
  const bound = app[BOUND];
  if (!checking()) cx.spawn(async (cx) => {
    const at = await exec(window()?.platform === "windows" ? "python" : "python3", ["-c", "import os, sys; print(os.stat(sys.argv[1]).st_mtime_ns)", `${appHome()}/keys.json`])
      .then((r) => (r.code === 0 ? r.stdout.trim() : ""), () => "");
    if (!at) return;
    if (!mine && bound.at !== at) cx.bind_keys(TABS);
    if (Math.abs(Date.now() - Number(at) / 1e6) > 2000) bound.at = at;
  });
}
/** @type {(InputState | TextareaState)[]} the fields drawn since the last dialog took them, in the order of Tab */
let drawn = [];
/**
 * A watched text state that Tab goes to: field() does it, a mod's own Input.new or Textarea.new takes tabStop(input). Build
 * a field only where it is placed: Tab would give the keyboard to one that isn't.
 * @template {InputState | TextareaState} S
 * @param {S} input
 * @param {boolean} [on] false: not a stop for now, as under an open list
 * @returns {S} input
 */
export const tabStop = (input, on = true) => { if (on) drawn.push(input); return input; };
/**
 * Once the dialog over this one, or the one it replaced, is closed, Herdr gives the keyboard to neither its field nor its handle, and tells no one.
 * The mark does: it changes, and every mod is drawn again. Then the field that had the keyboard takes it, else the handle,
 * and the mark is this dialog's again, for the one below it.
 * @param {FocusHandle | undefined} handle
 * @param {(InputState | TextareaState)[]} fields those drawn: another one would take the keyboard unseen
 * @returns {void}
 */
function takeBack(handle, fields) {
  const d = thisDialog();
  if (!d) return;
  d.covered ||= under(d);
  if (handle?.is_focused()) d.field = null;
  d.take = () => (fields.find((f) => f === d.field) ?? handle)?.focus();
  if (!d.covered || under(d)) return;
  d.cx.spawn(async (cx) => {
    await cx.sleep(0); // a handle's focus() is refused during a render
    if (!d.covered || under(d)) return;
    d.covered = false;
    openedAt = Date.now(); staleUntil = openedAt + SETTLE_MS;
    d.take?.();
    if (marked()?.modal !== d.modal) setShared("ui.modal", { mod: DIALOG_MOD, modal: d.modal, held: true });
  });
}
/**
 * Tab and Shift+Tab go round the fields drawn in el, and stay where they are without one. keys() does it. A click in el
 * holds the dialog (holdDialog): its release is heard even where an element keeps the press. One beside it doesn't count: the
 * button that opened this dialog can still be clicked when it is in a card above the dimmed app.
 * @param {Element} el the dialog, once drawn
 * @param {FocusHandle} [handle] what el tracks: see takeBack
 * @returns {Element} el
 */
export function onTab(el, handle) {
  const fields = drawn, n = fields.length;
  drawn = [];
  takeBack(handle, fields);
  /** @type {(by: 1 | -1) => () => void} */
  const go = (by) => () => {
    if (!n) return;
    holdDialog();
    const at = fields.findIndex(focused);
    fields[at < 0 && by < 0 ? n - 1 : (at + by + n) % n].focus();
  };
  // Without this, the keys that close a tab or a pane would close the dialog, past its Esc.
  if (thisDialog()?.locked) el.on_action("tab.close", () => {}).on_action("pane.close", () => {});
  // Heard before Herdr closes the dialog at a press beside it; those on a dialog over this one go on.
  return el.on_mouse_down_out(({ position, button }, cx) => { const d = thisDialog(); if (d?.locked && !under(d)) { d.press = button === "left" ? position : null; cx.stop_propagation(); } }).on_window_mouse_up("left", ({ position: { x, y }, bounds }, cx) => {
    const d = thisDialog(), press = d?.press;
    // Heard here before the toast. Once it has heard it too, that press is over: a later drag to there is another one.
    if (press) cx.spawn(async (cx) => { await cx.sleep(0); if (d.press === press) d.press = null; });
    const b = /** @type {any} */ (bounds);
    if (b && x >= b.x && y >= b.y && x < b.x + b.width && y < b.y + b.height) holdDialog();
  }).key_context(TAB_KEYS).on_action("herd_dialog_next", go(1)).on_action("herd_dialog_prev", go(-1));
}

/**
 * A window's height: its content's, at most 720 and the app's less 40 px (the app's size from the rail's foot).
 * @returns {number}
 */
/** The app window's height, as islands-workspace-chrome shares it (900 before it does). @returns {number} */
export const viewportH = () => /** @type {{ height?: number } | null} */ (shared("app.viewport"))?.height ?? 900;
/** The app window's width, as islands-workspace-chrome shares it (1440 before it does). @returns {number} */
export const viewportW = () => /** @type {{ width?: number } | null} */ (shared("app.viewport"))?.width ?? 1440;
// A content-sized dialog taller than the window sits 48 px from the top: 48 px kept below too.
export const maxDialogH = () => Math.min(720, viewportH() - 96);

/**
 * Herdr's dialogs: centred over the dimmed app, closed by Esc, a click beside them or their own buttons (the view's
 * close(cx) runs then). One at a time: a dialog that opens closes the marked one (markDialog), unless it was used; opened
 * from one of this mod's dialogs, that one makes way at once. Without a height, the dialog takes its content's.
 * @param {number} width
 * @param {number | null} [height] none: the content's
 * @param {Record<string, unknown>} [p] the dialog view's props
 * @returns {string} the overlay id
 */
export function openDialog(width, height, p = {}) {
  const from = props()?.overlay;
  const id = openOverlay({ mod: DIALOG_MOD, kind: "dialog", width, ...(height ? { height } : {}), props: p });
  if (from) closeDialog();
  return id;
}
/** Nothing while it is locked. @returns {null} */
export const closeDialog = () => (thisDialog()?.locked ? null : closeOverlay(props().overlay));
/**
 * While a job runs whose end this dialog must show: Esc, ×, a click beside it and closeDialog do nothing, and the next dialog
 * opens over it. For one that runs such a job only now and then; openOverlay's modal can't change once it is open.
 * @param {boolean} on
 * @returns {void}
 */
export const lockDialog = (on) => { const d = thisDialog(); if (d) d.locked = on; if (on) holdDialog(); };
/** A dialog is locked, this one or another. @returns {boolean} */
export const dialogLocked = () => opened().some((d) => d.locked);
/**
 * Volchan's Herd on one of its sections, at its full size (960 x 720, within the app less 40 px); this dialog makes way.
 * @param {string} page
 * @returns {void}
 */
export function openHerd(page) {
  const width = Math.min(960, viewportW() - 40);
  openOverlay({ mod: "volchan-herd", kind: "dialog", width, height: Math.min(720, viewportH() - 40), props: { page, width } });
  closeDialog();
}
/** @returns {ModalMark | null} */
const marked = () => /** @type {ModalMark | null} */ (shared("ui.modal"));
/**
 * In a dialog's init. Closes the marked dialog: a check at open would miss quick clicks, no init has run yet. Closing one
 * that is gone does nothing, so a mark left behind blocks nothing.
 * @param {Pick<Context, "bind_keys" | "spawn">} cx
 * @returns {null}
 */
export const markDialog = (cx) => {
  bindTab(cx); openedAt = Date.now();
  const modal = props()?.overlay, was = marked(), again = thisDialog();
  if (!modal) return null;
  /** @type {OpenDialog} */
  const mine = { modal, cx, covered: false, field: null };
  // Its mod reloads under another dialog: it keeps its place, and that one stays.
  if (again && under(again)) {
    const all = /** @type {any} */ (globalThis)[OPEN] = opened().map((d) => (d === again ? mine : d));
    // Its init took the keyboard: the one on top takes it back, once drawn again.
    all[all.length - 1].covered = true;
    if (was) setShared("ui.modal", { ...was });
    return null;
  }
  /** @type {any} */ (globalThis)[OPEN] = [...opened().filter((d) => d !== again), mine];
  if (was?.modal === modal) return null; // marked already: its mod reloads, and a used one stays so
  setShared("ui.modal", { mod: DIALOG_MOD, modal });
  if (was && !was.held) closeOverlay(was.modal);
  return null;
};
/**
 * This dialog was used: it may hold a text or run a job, so the next one opens over it instead of closing it. The kit says it
 * at the first click in it, Tab or Enter; a mod whose field has the keyboard as it opens says it when that field changes.
 * @returns {void}
 */
export const holdDialog = () => { const was = marked(); if (was && was.modal === props()?.overlay && !was.held) setShared("ui.modal", { ...was, held: true }); };
/** In a dialog's close. The one that replaced it loses the keyboard with it: covered, and drawn again, it takes it back. @returns {void} */
export const unmarkDialog = () => {
  const gone = thisDialog(), mark = marked();
  /** @type {any} */ (globalThis)[OPEN] = opened().filter((d) => d !== gone);
  const top = opened().at(-1);
  if (gone && top) top.covered = true; // even one closed before the dialog below it was drawn again
  if (mark?.modal === props()?.overlay) setShared("ui.modal", null);
  else if (gone && top && mark?.modal === top.modal) setShared("ui.modal", { ...mark });
};
/** @returns {boolean} */
export const dialogOpen = () => Boolean(marked()?.modal);

/**
 * close(cx): what × does; esc, toClose, closeTip, detail ("Technical detail" of a message card): the words.
 * @param {Theme} th
 * @param {{ close: (cx: Context) => void, esc: string, toClose: string, closeTip: string, detail?: string }} words
 */
export function dialogKit(th, { close, esc, toClose, closeTip, detail: detailWord = "" }) {
  const line = th.foreground + "14";
  // What Enter runs: the footer's primary button. None while it is off or busy.
  /** @type {Map<unknown, ((cx: Context) => void) | null>} */
  const primaries = new Map();
  /** @type {((cx: Context) => void) | null} */
  let main = null;
  /** @type {(_e: unknown, cx: Context) => void} */
  const stop = (_e, cx) => cx.stop_propagation();
  /** @type {(state: string, size?: number) => Element} */
  const mark = (state, size = 12) => svg(`state-icons/${state}.svg`).size(size).flex_none().text_color(hex(th[TONE[state]]));
  /** @type {(name: string, size: number, color: string) => Element} */
  const icon = (name, size, color) => svg(`mods/${DIALOG_MOD}/${name}.svg`).size(size).flex_none().text_color(hex(color));
  /** @type {(name: string, size: number, color: string) => Element} */
  const tile = (name, size, color) => div().size(size).flex_none().flex().items_center().justify_center().rounded(size > 30 ? 10 : 8).bg(hex(color + "26")).child(icon(name, Math.round(size / 2), color));
  /** @type {(text: string, color: string, bg?: string | null) => Element} */
  const chip = (text, color, bg = null) => div().flex_none().px(7).py(1).rounded_full().text_size(11).font_semibold().text_color(hex(color)).bg(hex(bg ?? color + "1f")).child(text);
  // glyph: an icon name (13, dim) or an element.
  /** @type {(id: string, glyph: string | Element, tip: string, onClick: (cx: Context) => void, size?: number) => Element} */
  const iconButton = (id, glyph, tip, onClick, size = 26) => div().id(id).size(size).flex_none().flex().items_center().justify_center().rounded(6).cursor_pointer().tooltip(tip)
    .hover((s) => s.bg(hex(th.hover))).on_mouse_down("left", stop).on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); })
    .child(typeof glyph === "string" ? icon(glyph, 13, th.dim) : glyph);

  /**
   * tile: an icon tile left of the title, in tileColor (red for a destructive confirmation); right: controls before ×;
   * meta: a mono line beside the title; back: a ghost link before × to the window this one was opened from (Volchan's Herd).
   * @param {{ title: string | Element, state?: string | Element | null, tone?: string, stateMark?: string | null, meta?: string | null, tile?: string | null, tileColor?: string, right?: Child[], back?: { label: string, go: (cx: Context) => void } | null }} o
   * @returns {Element}
   */
  const head = ({ title, state, tone = th.muted, stateMark = null, meta = null, tile: tileIcon = null, tileColor = th.accent, right = [], back = null }) => h_flex().id(`${DIALOG_MOD}-head`).flex_none().px(20).pt(18).pb(16).gap(12).items_start()
    .border_b(1).border_color(hex(line))
    .when(Boolean(tileIcon), (el) => el.child(tile(tileIcon, 38, tileColor)))
    .child(v_flex().flex_1().min_w(0).gap(2)
      .child(div().text_size(18).font_bold().line_height("24px").child(title))
      .child(h_flex().h(18).gap(6).items_center().when(Boolean(stateMark), (el) => el.child(mark(stateMark)))
        .child(div().min_w(0).truncate().text_size(12.5).text_color(hex(tone)).child(state ?? ""))))
    .when(Boolean(meta), (el) => el.child(div().flex_none().pt(6).font_family(MONO).text_size(10.5).text_color(hex(th.dim)).child(meta)))
    .child(h_flex().flex_none().gap(10).items_center().children(right.filter(Boolean))
      .when(Boolean(back), (el) => el.child(div().id(`${DIALOG_MOD}-back`).h(26).px(10).flex().items_center().rounded(8).text_size(12).font_semibold()
        .text_color(hex(th.muted)).cursor_pointer().hover((s) => s.text_color(hex(th.foreground)).bg(hex(th.hover)))
        .on_mouse_down("left", stop).on_click((_e, cx) => { cx.stop_propagation(); back.go(cx); }).child(back.label)))
      .child(iconButton(`${DIALOG_MOD}-x`, icon("x", 14, th.muted), closeTip, (cx) => close(cx), 28)));

  /** @type {(...actions: (Child | Child[])[]) => Element} */
  const footer = (...actions) => {
    const shown = actions.flat().filter(Boolean);
    main = shown.map((a) => primaries.get(a)).filter(Boolean).pop() ?? null;
    return h_flex().flex_none().h(FOOT_H).px(20).gap(10).items_center().border_t(1).border_color(hex(line))
    .child(h_flex().flex_none().gap(6).items_center().text_size(11.5).text_color(hex(th.dim))
      .child(div().px(5).rounded(5).border_1().border_color(hex(th.foreground + "24")).font_family(MONO).text_size(10.5).child(esc)).child(toClose))
    .child(div().flex_1())
    .children(shown);
  };

  /**
   * A dialog's keyboard: el holds it with handle. Esc runs esc (else close), which closes the dialog itself or takes an
   * inner step: what it returns is ignored (see onEsc; a floating window gets Esc as a key). Enter runs enter (else the footer's primary
   * button; null: nothing), once a press, never in the dialog's first second. Tab: onTab. Up and down move in side. Enter and the
   * arrows act only while the dialog itself has the keyboard: a text field or a list keeps them. inner: the handle of an open
   * list that has the keyboard instead, given back to it by takeBack.
   * @template V
   * @param {Element} el
   * @param {FocusHandle} handle
   * @param {{ esc?: (cx: Context) => void, enter?: ((cx: Context) => void) | null, side?: { items: readonly V[], at: V, go: (item: V, cx: Context) => void } | null, inner?: FocusHandle }} [o]
   * @returns {Element}
   */
  const keys = (el, handle, { esc = close, enter, side = null, inner = handle } = {}) => onTab(onEsc(el.track_focus(handle), esc), inner).on_key_down((e, cx) => {
    const { control, alt, shift, platform } = e.modifiers ?? {};
    if (e.key === "escape") esc(cx);
    else if (!handle.is_focused() || control || alt || shift || platform) return;
    else if (e.key === "enter") {
      const run = enter === undefined ? main : enter;
      if (!run || e.is_held || Date.now() - openedAt < SETTLE_MS) return;
      holdDialog();
      run(cx);
    } else if (side && (e.key === "up" || e.key === "down")) {
      const to = side.items[side.items.indexOf(side.at) + (e.key === "down" ? 1 : -1)];
      if (to === undefined) return;
      side.go(to, cx);
    } else return;
    cx.stop_propagation();
    cx.notify();
  });

  /**
   * fixed: the window has a set height, the body fills it; else the window takes its content's height and the body
   * scrolls past the cap. The sections sit in a flex_none column: a scroll area's direct children would shrink.
   * side: a sidebar left of the header, body and footer (fixed windows). minH / maxH (content-sized windows): the
   * window grows with its content from minH to maxH (default maxDialogH()), the body scrolls past it.
   * scrollKey: a new value starts the body at its top (the scroll area keeps its place under its id).
   * @param {string} id
   * @param {{ width?: number, header: Element, body: (Child | Child[])[], foot: Element, fixed?: boolean, side?: Element | null, minH?: number, maxH?: number, scrollKey?: string }} o
   * @returns {Element}
   */
  const frame = (id, { width, header, body, foot, fixed = false, side = null, minH = 0, maxH = 0, scrollKey = "" }) => {
    const main = v_flex().when(fixed, (el) => el.size_full().min_h(0))
      .when(!fixed, (el) => el.w(width).max_h(maxH || maxDialogH()).when(minH > 0, (e) => e.min_h(minH)))
      .child(header)
      .child(v_flex().id(`${id}-body${scrollKey}`).when(fixed, (el) => el.flex_1().min_h(0)).when(!fixed, (el) => el.flex_grow(1).min_h(0)).overflow_y_scrollbar()
        .child(v_flex().flex_none().p(20).gap(18).children(body.flat().filter(Boolean))))
      .child(foot);
    const root = side ? h_flex().size_full().min_h(0).items_stretch().child(side).child(main.flex_1().min_w(0)) : main;
    return root.id(id).bg(hex(th.popover)).text_color(hex(th.foreground));
  };

  /** @type {(text: string) => Element} */
  const label = (text) => div().text_size(11).font_semibold().text_color(hex(th.dim)).child(text.toUpperCase());
  /** @type {(title: string, ...children: (Child | Child[])[]) => Element} */
  const section = (title, ...children) => v_flex().flex_none().gap(8).child(label(title)).children(children.flat().filter(Boolean));
  /** @type {(text: string, color?: string) => Element} */
  const help = (text, color = th.dim) => div().flex_none().text_size(11.5).line_height("16px").whitespace_normal().text_color(hex(color)).child(text);
  /** @type {(text: string, color?: string) => Element} */
  const sub = (text, color = th.dim) => div().text_size(11.5).line_height("16px").text_color(hex(color)).child(text);
  /** @type {(text: string, color?: string) => Element} */
  const para = (text, color = th.muted) => div().text_size(12.5).line_height("18px").whitespace_normal().text_color(hex(color)).child(text);
  // A card; hot: it needs an action (accent border).
  /** @type {(hot?: boolean) => Element} */
  const card = (hot = false) => v_flex().flex_none().p(12).rounded(10).bg(hex(th.foreground + "0d")).border_1().border_color(hex(hot ? th.accent + "55" : th.foreground + "24"));

  // A card list: rows split by a hairline; a nested row ({ nested: row }) sits under its parent without one.
  /** @type {(...rows: (ListRow | ListRow[])[]) => Element} */
  const list = (...rows) => v_flex().flex_none().rounded(10).bg(hex(th.foreground + "0d")).border_1().border_color(hex(th.foreground + "24"))
    .children(rows.flat().filter(Boolean).map((r, i) => {
      const n = /** @type {{ nested?: Element }} */ (r).nested;
      return n ? n : i ? /** @type {Element} */ (r).border_t(1).border_color(hex(line)) : /** @type {Element} */ (r);
    }));
  /**
   * A setting: label 12.5, an optional description 11.5 (one line, whole in its tooltip), controls on the right; 40 high
   * with a description, 30 without. indent: a sub-setting; off: unavailable (the description says why).
   * @param {string} id
   * @param {{ title: string | Element, desc?: string | Element | null, descColor?: string, titleColor?: string, lead?: Element | null, controls?: Child[], indent?: boolean, off?: boolean }} o
   * @returns {Element}
   */
  const row = (id, { title, desc = null, descColor = th.dim, titleColor = th.foreground, lead = null, controls = [], indent = false, off = false }) => h_flex().id(id).flex_none()
    .min_h(desc ? 40 : 30).py(4).pr(12).pl(indent ? 52 : 12).gap(10).items_center().when(off, (el) => el.opacity(0.45))
    .when(Boolean(lead), (el) => el.child(lead))
    .child(v_flex().flex_1().min_w(0)
      .child(div().truncate().text_size(12.5).line_height("17px").font_semibold().text_color(hex(titleColor)).child(title))
      .when(Boolean(desc), (el) => el.child(typeof desc === "string"
        ? div().id(`${id}-desc`).truncate().text_size(11.5).line_height("16px").text_color(hex(descColor)).tooltip(desc).child(desc) : desc)))
    .children(controls.filter(Boolean));
  /** @type {(el: Element) => { nested: Element }} */
  const nested = (el) => ({ nested: el });

  /** @type {(id: string, on: unknown, onChange: (on: boolean, cx: Context) => void, enabled?: unknown) => Element} on, enabled: truthy */
  const toggle = (id, on, onChange, enabled = true) => Switch.new(id).on_mouse_down("left", stop).checked(/** @type {boolean} */ (on)).disabled(!enabled).on_change((v, cx) => onChange(v, cx))
    .w(30).h(18).p(2).flex().flex_none().rounded_full().bg(hex(on ? th.accent : th.foreground + "24")).when(on, (el) => el.justify_end())
    .when(enabled, (el) => el.cursor_pointer())
    .child(div().size(14).rounded_full().bg(hex(on ? th.accent_foreground ?? th.background : th.muted)));

  /**
   * kind: primary (the one action), soft (a card's action), danger (only with a confirmation step), ghost (no fill),
   * else neutral. busy: the working mark instead of the icon; off: disabled, why says why (tooltip).
   * @param {string} id
   * @param {string} text
   * @param {(cx: Context) => void} onClick
   * @param {{ kind?: ButtonKind, sm?: boolean, icon?: string | null, busy?: boolean, off?: boolean, why?: string | null }} [o]
   * @returns {Element}
   */
  const button = (id, text, onClick, { kind = null, sm = false, icon: ic = null, busy = false, off = false, why = null } = {}) => {
    /** @type {Record<string, string>} */
    const fgs = { primary: th.accent_foreground ?? th.background, danger: th.blocked, ghost: th.muted };
    /** @type {Record<string, string>} */
    const bgs = { primary: th.accent, soft: th.accent + "33", danger: th.blocked + "24", ghost: th.foreground + "00" };
    const fg = fgs[kind] ?? th.foreground;
    const el = div().id(id).h(sm ? 26 : 30).px(sm ? 10 : 14).gap(6).flex().items_center().flex_none().rounded(8).text_size(sm ? 12 : 12.5).font_semibold()
      .bg(hex(bgs[kind] ?? th.foreground + "12")).text_color(hex(fg))
      .on_mouse_down("left", stop)
      .when(off || busy, (el) => el.opacity(0.45).cursor_default().when(Boolean(why), (e2) => e2.tooltip(why)))
      .when(!off && !busy, (el) => el.cursor_pointer().hover((s) => (kind === "ghost" ? s.text_color(hex(th.foreground)).bg(hex(th.hover)) : s.opacity(0.9))).on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); }))
      .when(busy, (el) => el.child(mark("working", 12)))
      .when(Boolean(ic) && !busy, (el) => el.child(icon(ic, 12, kind === "ghost" ? th.dim : fg)))
      .child(text);
    if (kind === "primary") primaries.set(el, off || busy ? null : onClick);
    return el;
  };

  /** @type {<V extends string | number>(id: string, items: [V, string | Element][], value: V, onPick: (v: V, cx: Context) => void) => Element} */
  const segmented = (id, items, value, onPick) => h_flex().flex_none().gap(2).p(2).rounded(8).bg(hex(th.foreground + "0d")).on_mouse_down("left", stop)
    .children(items.map(([v, text]) => div().id(`${id}-${v}`).px(9).py(3).rounded(6).text_size(12).font_semibold()
      .when(v === value, (el) => el.bg(hex(th.accent + "33")).text_color(hex(th.foreground)))
      .when(v !== value, (el) => el.text_color(hex(th.dim)).cursor_pointer().hover((s) => s.text_color(hex(th.foreground))).on_click((_e, cx) => onPick(v, cx)))
      .child(text)));

  /** @type {(id: string, input: InputState, width: number, o?: { bad?: boolean, mono?: boolean }) => Element} */
  const field = (id, input, width, { bad = false, mono = true } = {}) => div().id(id).w(width).h(30).flex_none().px(10).flex().items_center().rounded(7).cursor_text()
    .bg(hex(th.foreground + "0d")).border_1().border_color(hex(bad ? th.blocked + "99" : focused(input) ? th.accent : th.foreground + "24"))
    .on_mouse_down("left", (e, cx) => { cx.stop_propagation(); input.focus(); })
    .child(Input.new(tabStop(input)).flex_1().text_size(12.5).text_color(hex(th.foreground)).when(mono, (el) => el.font_family(MONO)));

  /** @type {(text: string) => Element} */
  const raw = (text) => div().font_family(MONO).text_size(10.5).line_height("15px").whitespace_normal().text_color(hex(th.dim)).child(text);
  // A message card's raw text: a ghost row (word) that unfolds it, shown as body draws it.
  /** @type {(id: string, word: string, detail: string, body: (text: string) => Element) => Element} */
  const detailFold = (id, word, detail, body) => {
    const open = unfolded.has(detail);
    return v_flex().gap(4)
      .child(h_flex().id(id).flex_none().gap(4).items_center().text_size(11.5).text_color(hex(th.dim)).cursor_pointer()
        .hover((s) => s.text_color(hex(th.foreground))).on_mouse_down("left", stop)
        .on_click((_e, cx) => { cx.stop_propagation(); if (open) unfolded.delete(detail); else unfolded.add(detail); cx.notify(); })
        .child(icon(open ? "chevron-down" : "chevron-right", 12, th.dim)).child(word))
      .when(open, (el) => el.child(body(detail)));
  };

  // "Copy the error", then what was masked and the very text copied.
  /** @type {(id: string, report: ErrorCard) => Element} */
  const copyButton = (id, report) => {
    const { making, fresh, copied } = copyOf(report);
    return v_flex().gap(4).items_start()
      .child(fresh
        ? h_flex().h(26).gap(6).items_center().text_size(12).font_semibold().text_color(hex(th.ansi2)).child(icon("check", 12, th.ansi2)).child(t("dialog.copied"))
        : button(id, t("dialog.copyError"), (cx) => copyError(report, cx), { kind: "ghost", sm: true, icon: "copy", busy: making }).ml(-10))
      .children(copied ? [sub(maskedText(copied)), copied.unread && help(t("dialog.unread"), th.ansi3),
        detailFold(`${id}-text`, t("dialog.seeCopied"), copied.text, (text) => v_flex().w_full().gap(6)
          .child(v_flex().id(`${id}-copied`).w_full().max_h(150).p(8).rounded(7).bg(hex(th.foreground + "0d")).overflow_y_scrollbar().on_mouse_down("left", stop).child(raw(text)))
          .child(help(t("dialog.readCopied"))))].filter(Boolean) : []);
  };

  /**
   * Red for a failure, amber for something to do or that recovers by itself. tip: a tooltip; extra: elements under
   * the text; detail: the raw error, folded under "Technical detail"; report: the failure "Copy the error" copies, none
   * for a card that only tells what to do.
   * @param {string} color
   * @param {string} state a state mark
   * @param {string} title
   * @param {string | Element | null} [text]
   * @param {{ tip?: string | null, extra?: Child[], detail?: string | null, report?: ErrorCard | null }} [o]
   * @returns {Element}
   */
  const message = (color, state, title, text = null, { tip = null, extra = [], detail = null, report = null } = {}) => h_flex().flex_none().gap(10).items_start().px(12).py(10).rounded(8).bg(hex(color + "14")).border_1().border_color(hex(color + "40"))
    .when(Boolean(tip), (el) => el.tooltip(tip))
    .child(div().pt(1).child(mark(state, 14)))
    .child(v_flex().flex_1().min_w(0).gap(3)
      .child(div().text_size(11.5).font_semibold().whitespace_normal().text_color(hex(color)).child(title))
      .when(Boolean(text), (el) => el.child(div().text_size(11.5).line_height("16px").whitespace_normal().text_color(hex(th.muted)).child(text)))
      .children(extra.filter(Boolean).map((x) => div().mt(5).child(x)))
      .when(Boolean(detail), (el) => el.child(div().mt(5).child(detailFold(`${DIALOG_MOD}-detail-${title}`, detailWord, String(detail), raw))))
      .when(Boolean(report), (el) => el.child(div().mt(5).child(copyButton(`${DIALOG_MOD}-copy-${title}`, report)))));

  return { MONO, line, mark, icon, tile, chip, head, footer, keys, frame, label, section, help, sub, para, card, list, row, nested, toggle, button, iconButton, segmented, field, message };
}
