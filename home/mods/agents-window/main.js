// The Agents window: every agent of every machine, the ones that wait first, and what Claude Code asks for, to allow or
// deny it. A request is read and answered through bin/herdr-ask on the agent's own machine: nothing is typed into a terminal.
// requests.js holds the rules (what shows, whose it is, when a button acts); this file draws them.
// Kept nowhere: neither a request nor an answer goes to setShared (Herdr writes it on the disk), a log or a report. And no
// command answers: Herdr's palette and its command line can be called by an agent.
import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, ScrollHandle } from "gpui-base";
import { theme, agents, machines, panes, terminals, shared, settings, props, run, exec, appHome, home, window, checking } from "herdr";
import { t, loadStrings } from "./i18n.js";
import { dialogKit, closeDialog, markDialog, unmarkDialog, watchFocus, onEnter, focused, viewportH, viewportW } from "./dialog.js";
import { Waiting, waitRows } from "./waiting.js";
import { stateIcon } from "./state-icon.js";
import { NODE_SH } from "./open-url.js";
import { GROUPS, Gate, LINE_H, Press, SETTLE_MS, actOf, age, arrange, askSh, failureOf, groupOf, heardOf, kindOf, layoutOf, linesOf, nextWaiting, placeOf, readAnswer, readList, requestsOf, saidOf, summary, unreadOf, visible, whole } from "./requests.js";

/** @typedef {import("gpui-kit").Color} Color */
/** @typedef {import("gpui-kit").Element} Element */
/** @typedef {import("gpui-kit").Context} Context */
/** @typedef {import("gpui-kit").AsyncContext} AsyncContext */
/** @typedef {ReturnType<typeof agents>[number]} Agent */
/** @typedef {import("./requests.js").Request} Request */
/** @typedef {import("./requests.js").Line} Line */
/** @typedef {import("./requests.js").Group} Group */
/** @typedef {import("./requests.js").Act} Act */
/** @typedef {ReturnType<typeof dialogKit>} Kit */
/** @typedef {{ terminal: string | null, label: string, stale: boolean }} Review what this window takes of shared "reviews.queue" */
/**
 * What this window knows of a machine's requests. wait: the agents that wait there, since when (a new one is read at once);
 * from: when that changed (0: before the window opened); at: the last read asked; down: since when it doesn't answer (0: it does);
 * failure: why its requests can't be read.
 * @typedef {{ wait: string, from: number, at: number, busy: boolean, read: boolean, answers: boolean, down: number, failure: import("./requests.js").Failure | null }} Reading
 */
/** @typedef {"request" | "long" | "sent" | "review" | "several" | "reading" | "unread" | "done" | "working" | "idle"} State */
/** @typedef {{ kind: "late" | "failed", id: string, lines: Line[], why: string }} Note an answer that was not applied, or that nothing confirms; id: its request */
/** @typedef {{ group: Group, n: number } | { agent: Agent, group: Group }} Item one line of the list */

const MONO = "JetBrainsMono Nerd Font";
const GROUP_H = 26, ROW_H = 44, NAME_H = 26;
const TICK_MS = 250, READ_MS = 3000, READ_TIMEOUT_MS = 10000;
// Claude Code starts the hook as it says that it waits: this long, an agent without a request is read again soon.
const NEW_MS = 2500, NEW_READ_MS = 500;
// Claude Code goes on soon after an answer; past this, the agent waits for something else.
const SENT_MS = 5000;
const mac = () => window()?.platform !== "windows" && window()?.platform !== "linux";

/**
 * bin/herdr-ask, on the machine that has the request. CLAUDECODE goes from its environment: Herdr has it when it was started
 * from a Claude Code session, and the script then refuses, taking this window for the agent.
 * @param {string} machine "": this one
 * @param {string[]} args
 */
const ask = (machine, args) => exec("sh", ["-c", askSh(NODE_SH), "sh", machine ? "" : appHome(), ...args], { on: machine || null, timeout: READ_TIMEOUT_MS });

/** The review that waits on this agent's terminal. @param {Agent} a @returns {Review | undefined} */
const reviewOf = (a) => /** @type {Review[]} */ (shared("reviews.queue") ?? []).find((r) => !r.stale && r.terminal === a.address);
const group = (/** @type {Agent} */ a) => groupOf(a, Boolean(reviewOf(a)));
const unzoomed = (/** @type {number} */ px) => px / (/** @type {number} */ (settings().zoom) || 1);
const lineH = (/** @type {Line} */ l) => ("name" in l ? NAME_H : LINE_H);

export default class AgentsWindow extends View {
  /**
   * @param {import("gpui-shell").Props} _props agent: the address of the one to show first. Props only choose what shows
   * @param {AsyncContext} cx
   */
  init(_props, cx) {
    /** @type {import("./requests.js").Row[]} */
    this.rows = [];
    /** @type {string | null} the agent shown on the right */
    this.at = /** @type {string | null} */ (props()?.agent ?? null);
    /** @type {Set<Group>} */
    this.folded = new Set(["idle"]);
    /** @type {Agent[]} the last ones seen: those of a machine that went away stay */
    this.last = [];
    /** @type {Map<string, Reading>} */
    this.machines = new Map();
    /** @type {Map<string, Request[]>} */
    this.requests = new Map();
    /** @type {Set<string>} */
    this.answered = new Set();
    /** @type {{ address: string, at: number } | null} */
    this.sent = null;
    /** @type {Map<string, Note>} */
    this.notes = new Map();
    this.gate = new Gate();
    /** @type {Line[] | null} the request shown, cut in rows; null: too long */
    this.lines = [];
    /** @type {Line[]} what Herdr knows of a question that can't be read */
    this.heard = [];
    /** @type {number} px of it below the screen */
    this.below = 0;
    /** @type {number} waiting agents below the list's edge */
    this.hidden = 0;
    this.area = ScrollHandle.new();
    this.list = ScrollHandle.new();
    this.wait = new Waiting();
    /** What a key held down waits for: see Press. */
    this.press = new Press();
    /** The field has the keyboard, or had it when Herdr went behind another app. */
    this.typing = false;
    /** @type {number} when it lost it, until tick() knows why */
    this.left = 0;
    /** The app's size and the window's, in the px of this file; the window's is 0 before it is drawn. */
    this.app = this.appSize();
    this.box = { width: 0, height: 0 };
    /** The app is too small for the request to be seen whole. */
    this.small = false;
    /** How many columns the request is cut for. */
    this.cols = layoutOf(this.app).cols;
    /** @type {string} what the last drawing showed: a tick draws again only for another one */
    this.sig = "";
    /** @type {string} the agent shown and its state */
    this.look = "";
    /** @type {number} when that changed by itself, 0 after a choice of the person: see leads() */
    this.turned = 0;
    this.handle = cx.focus_handle();
    this.handle.focus();
    /** @type {import("gpui-base").InputState | null} made once its placeholder's text is there */
    this.input = null;
    markDialog(cx);
    this.sync(cx);
    // The one it was opened on may no longer wait: its row shows all the same.
    const opened = this.rows.find((r) => r.address === props()?.agent);
    if (opened) { this.folded.delete(opened.group); this.select(opened.address, cx); }
    if (checking()) return;
    cx.spawn(async (cx) => {
      await loadStrings();
      const input = watchFocus(InputState.new({ placeholder: t("say.placeholder") }), { focus: () => { this.typing = true; this.left = 0; }, blur: () => { this.left = Date.now(); } });
      input.on("change", (_e, cx) => cx.notify());
      input.on("submit", onEnter((e, cx) => { if (!e.secondary) this.refuse(cx); }));
      this.input = input;
      cx.notify();
    });
    cx.timer.every(TICK_MS, (cx) => this.tick(cx));
  }

  /** @returns {void} */
  close() { unmarkDialog(); }

  // ---------- what there is ----------

  /** The agents, with those of a machine that is away as they were. @returns {Agent[]} */
  all() {
    const live = agents(), has = new Set(live.map((a) => a.address)), away = new Set(machines().filter((m) => m.layout === "unavailable").map((m) => m.name ?? ""));
    return [...live, ...this.last.filter((a) => !has.has(a.address) && away.has(placeOf(a.address).machine))];
  }

  /** @returns {Agent | null} */
  agent() { return this.last.find((a) => a.address === this.at) ?? null; }

  /** @param {string} address */
  down(address) { return this.machines.get(placeOf(address).machine)?.down ?? 0; }

  /** What waits for an answer of this agent. @param {Agent} a @returns {Request[]} */
  asked(a) { return requestsOf(a, this.requests, this.answered); }

  /**
   * The rows, the one shown and its request, from what Herdr and the last reads say. Never in render: a request that comes on
   * screen takes its own scroll position, or the place of the one before would count as its end seen.
   * @param {Context | AsyncContext} cx
   */
  sync(cx) {
    this.last = this.all();
    this.rows = arrange(this.rows, this.last.map((a) => ({ address: a.address, since: a.since, group: group(a) })));
    if (!this.rows.some((r) => r.address === this.at)) this.at = nextWaiting(this.rows, null) ?? this.listed()[0] ?? this.rows[0]?.address ?? null;
    const a = this.agent(), asked = a ? this.asked(a) : [];
    if (this.gate.show(a?.address ?? "", asked.length === 1 ? asked[0] : null)) {
      this.lines = null;
      this.area = ScrollHandle.new();
      this.below = 0;
      this.small = false;
      // Written for the one before: the rest of the sentence and its Enter must not deny this one.
      this.input?.set_value("");
      if (this.typing) this.handle.focus();
      this.typing = false;
      // Last: Herdr stops code that runs for too long. The text of the one before would then stay, under this one's buttons.
      this.cut();
    }
    this.heard = a && this.stateOf(a) === "unread" && !this.down(a.address) ? heardOf(terminals().find((x) => x.address === a.address)?.report?.msg, this.cols) : [];
    if (a && this.stateOf(a) === "reading") this.wait.start(cx);
    else this.wait.done();
    const look = `${this.at} ${a && this.stateOf(a)}`;
    if (look !== this.look) { this.look = look; this.turned = Date.now(); }
  }

  /** Cuts the request shown for the width there is. */
  cut() { this.cols = layoutOf(this.app).cols; this.lines = this.gate.request ? linesOf(this.gate.request, this.cols) : []; }

  /** @param {Agent} a @returns {State} */
  stateOf(a) {
    if (a.status === "blocked") {
      if (this.gate.request && a.address === this.at) return this.lines ? "request" : "long";
      if (this.sent?.address === a.address && Date.now() - this.sent.at < SENT_MS) return "sent";
    }
    if (reviewOf(a)) return "review";
    if (a.status !== "blocked") return a.status === "working" || a.status === "done" ? a.status : "idle";
    if (this.asked(a).length > 1) return "several";
    const m = this.machines.get(placeOf(a.address).machine);
    return !m?.down && (!m?.read || Date.now() - m.from < NEW_MS) ? "reading" : "unread";
  }

  // ---------- time ----------

  /** @param {AsyncContext} cx */
  tick(cx) {
    // Another one was opened over it, as by a notification: one is enough, unless a text, an answer or its failure would go with this one.
    const top = /** @type {{ mod: string, modal: string } | null} */ (shared("ui.modal"));
    if (top?.mod === "agents-window" && top.modal !== props()?.overlay && !this.words() && !this.notes.size && this.gate.idle(this.answered)) { closeDialog(); return; }
    // Herdr going behind another app takes the field's keyboard too, and gives it back: told a little later than the field's blur.
    if (this.left && Date.now() - this.left > SETTLE_MS) { if (window()?.active) this.typing = false; this.left = 0; }
    this.app = this.appSize();
    if (layoutOf(this.app).cols !== this.cols) this.cut();
    const now = Date.now(), place = this.place();
    this.gate.seen(place, now);
    this.small = this.gate.request !== null && place.width > 0 && !place.whole;
    this.below = Math.max(0, place.content - place.offset - place.viewport);
    this.hidden = this.waitingBelow().length;
    this.readAll(cx, now);
    this.sync(cx);
    const a = this.agent();
    const sig = JSON.stringify([this.rows, this.at, this.gate.key, this.gate.end, this.small, this.cols, Math.ceil(this.below / LINE_H), this.hidden, a ? this.stateOf(a) : null, this.heard, [...this.requests.values()].map((list) => list.map((r) => r.id)), this.last.map((a) => this.ageOf(a.since)), [...this.machines.values()].map((m) => [m.down && this.ageOf(m.down), m.failure?.error])]);
    if (sig === this.sig) return;
    this.sig = sig;
    cx.notify();
  }

  /** Where the request's card is, and whether all of it is on screen. */
  place() {
    const { width, height: viewport } = this.area.viewport_size(), content = this.area.content_size().height;
    return { offset: this.area.offset().y, width, viewport, content, whole: whole(this.app, this.box, { width, viewport, content }, this.cols) };
  }

  /** The app's size. The shared one, where Herdr doesn't tell it, may be 2 s old. @returns {import("./requests.js").Size} */
  appSize() {
    let v = { width: viewportW(), height: viewportH() };
    try { v = globalThis.window.viewport_size(); } catch {}
    return { width: unzoomed(v.width), height: unzoomed(v.height) };
  }

  /** @param {number | null} since */
  ageOf(since) { return since === null ? "" : age(Date.now() - since, t); }

  /**
   * Reads the machines where an agent waits, and no other: every 3 s, sooner for one that has just begun to.
   * @param {AsyncContext} cx
   * @param {number} now
   */
  readAll(cx, now) {
    const away = new Set(machines().filter((m) => m.layout === "unavailable").map((m) => m.name ?? ""));
    /** @type {Map<string, string[]>} */
    const waiting = new Map();
    for (const a of this.last) {
      const { machine } = placeOf(a.address), list = waiting.get(machine) ?? [];
      waiting.set(machine, a.status === "blocked" ? [...list, `${a.address} ${a.since}`] : list);
    }
    for (const [machine, list] of waiting) {
      const m = this.machines.get(machine) ?? { wait: "", from: 0, at: 0, busy: false, read: false, answers: false, down: 0, failure: null }, wait = list.join(), first = !this.machines.has(machine);
      this.machines.set(machine, m);
      if (away.has(machine)) m.down ||= now;
      else if (!list.length || !m.answers) m.down = 0;
      if (wait !== m.wait) { m.wait = wait; m.from = first ? 0 : now; m.at = 0; m.read = false; }
      if (!list.length || m.busy || now - m.at < (now - m.from < NEW_MS ? NEW_READ_MS : READ_MS)) continue;
      m.busy = true; m.at = now;
      cx.spawn(async (cx) => { await this.read(machine, m); this.sync(cx); }); // the next tick draws what it changed
    }
  }

  /** @param {string} machine @param {Reading} m */
  async read(machine, m) {
    const wait = m.wait;
    /** @type {Request[] | null} */
    let list = null, gone = false;
    /** @type {Reading["failure"]} */
    let failure = null;
    // Windows has no request yet, nor sh: its agents answer in their terminal.
    if (!machine && window()?.platform === "windows") failure = { why: "windows", error: "" };
    else try {
      const r = await ask(machine, ["--list"]);
      list = r.code === 0 ? readList(r.stdout) : null;
      if (!list) failure = failureOf(r, machine);
    } catch { gone = true; }
    m.busy = false;
    m.read = wait === m.wait;
    // A machine that never answered has no setup, or no sh: its agents keep their terminal.
    if (gone && m.answers) { m.down ||= Date.now(); return; }
    m.answers ||= Boolean(list);
    m.failure = failure;
    if (!gone) m.down = 0;
    this.requests.set(machine, list ?? []);
  }

  // ---------- what the person does ----------

  /** @param {string | null} address @param {Context | AsyncContext} cx */
  select(address, cx) {
    if (!address) return;
    if (address !== this.at && this.at) this.notes.delete(this.at);
    this.at = address;
    this.sync(cx);
    const i = this.items().findIndex((x) => "agent" in x && x.agent.address === address);
    if (i >= 0) this.list.scroll_to_item(i);
    cx.notify();
  }

  /** @param {string} address one the person chose @param {Context} cx */
  pick(address, cx) { this.press.drop(); this.select(address, cx); this.turned = 0; }

  /**
   * What Enter or the button of a state without a request does. Not in its first half second when it came by itself: the
   * second click of a double one on Allow falls on it, as does an Enter that sent a message.
   * @param {() => void} go
   */
  leads(go) { if (Date.now() - this.turned >= SETTLE_MS) go(); }

  /** @param {Agent} a */
  open(a) { run("agent.focus", { terminal: a.address }); closeDialog(); }

  /** What was written, if there is some: it denies. @returns {string} */
  words() { return this.input?.value().trim() ?? ""; }

  /** Denies the request shown, with what was written. @param {Context} cx */
  refuse(cx) { if (this.words() && this.gate.request) this.answer(this.at, this.gate.request.id, "deny", cx); }

  /**
   * @param {string} address
   * @param {string} id the request that was on screen, as the button or the key had it
   * @param {Act} act
   * @param {Context} cx
   */
  answer(address, id, act, cx) {
    const a = this.agent(), asked = a ? this.asked(a) : [], words = this.words(), { lines } = this;
    if (a?.address !== address || this.down(address) || asked.length !== 1 || asked[0].id !== id || !lines || (words && act !== "deny")) return;
    this.app = this.appSize(); // it may have shrunk since the last tick
    this.gate.seen(this.place(), Date.now());
    if (!this.gate.lets(address, id, act, Date.now())) return;
    this.gate.sent.add(id);
    this.notes.delete(address);
    cx.notify();
    cx.spawn(async (cx) => {
      const { said, why } = await this.send(placeOf(address).machine, [id, act, ...(words ? [words] : [])]);
      if (said) this.answered.add(id);
      if (said === "ok") {
        this.sent = { address, at: Date.now() };
        if (this.at === address && this.gate.over(id)) { this.handle.focus(); this.select(nextWaiting(this.rows, address) ?? address, cx); }
      } else {
        this.notes.set(address, { kind: said ?? "failed", id, lines, why });
        if (!said) this.gate.again(id);
      }
      this.sync(cx);
      cx.notify();
    });
  }

  /** @param {string} machine @param {string[]} args @returns {Promise<{ said: "ok" | "late" | null, why: string }>} why: for a report, so nothing of the request, nor of what the machine printed */
  async send(machine, args) {
    try {
      const r = await ask(machine, ["--answer", ...args]);
      return { said: readAnswer(r.stdout), why: `herdr-ask --answer: exit ${r.code}` };
    } catch { return { said: null, why: "herdr-ask --answer: not run, or no answer in time" }; }
  }

  /** Scrolls the request by a screen, two rows kept. @param {1 | -1} by */
  page(by) {
    const { offset, viewport } = this.place(), to = by > 0 ? offset + 2 * viewport - 2 * LINE_H : offset - viewport + 2 * LINE_H;
    let i = 0, y = 0;
    for (const lines = this.lines ?? []; i < lines.length - 1 && y + lineH(lines[i]) <= to; i++) y += lineH(lines[i]);
    this.area.scroll_to_item(i);
  }

  // ---------- the list ----------

  /** The list's lines, top to bottom. @returns {Item[]} */
  items() {
    const by = new Map(this.last.map((a) => [a.address, a]));
    return GROUPS.flatMap((group) => {
      const rows = this.rows.filter((r) => r.group === group && by.has(r.address));
      return rows.length ? [{ group, n: rows.length }, ...(this.folded.has(group) ? [] : rows.map((r) => ({ agent: by.get(r.address), group })))] : [];
    });
  }

  /** The agents that the list shows, top to bottom. @returns {string[]} */
  listed() { return this.items().flatMap((x) => ("agent" in x ? [x.agent.address] : [])); }

  /** The waiting agents under the list's bottom edge: their places in items(). @returns {number[]} */
  waitingBelow() {
    const edge = this.list.offset().y + this.list.viewport_size().height;
    /** @type {number[]} */
    const found = [];
    let y = 0;
    this.items().forEach((x, i) => {
      y += "agent" in x ? ROW_H : GROUP_H;
      if ("agent" in x && x.group === "waiting" && y > edge + ROW_H / 2) found.push(i);
    });
    return edge > 0 ? found : [];
  }

  /** What an agent waits for, or where it is. @param {Agent} a @returns {{ text: string, mono?: boolean }} */
  second(a) {
    const asked = a.status === "blocked" ? this.asked(a) : [];
    if (asked.length) return { text: summary(asked[0]), mono: true };
    if (reviewOf(a)) return { text: t("row.review") };
    return { text: a.status === "blocked" && this.stateOf(a) !== "sent" ? t("row.waits") : visible(a.pane_name || a.tab_name || a.title) };
  }

  /** @param {Record<string, Color>} th @param {Kit} k @returns {Element} */
  listPane(th, k) {
    const items = this.items(), nobody = !this.rows.some((r) => r.group === "waiting");
    /** @param {Group} g @param {number} n */
    const head = (g, n) => h_flex().id(`aw-g-${g}`).flex_none().h(GROUP_H).px(6).gap(6).items_center().cursor_pointer().text_color(th.dim).hover((s) => s.text_color(th.foreground))
      .on_click((_e, cx) => { if (!this.folded.delete(g)) this.folded.add(g); cx.notify(); })
      .child(k.icon(this.folded.has(g) ? "chevron-right" : "chevron-down", 12, th.dim))
      .child(div().text_size(11).font_semibold().child(t(`group.${g}`).toUpperCase())).child(div().text_size(11).child(String(n)));
    /** @param {Agent} a @param {Group} g */
    const row = (a, g) => {
      const { machine } = placeOf(a.address), on = a.address === this.at, two = this.second(a);
      return h_flex().id(`aw-${a.address}`).flex_none().h(ROW_H).px(8).gap(8).items_center().rounded(8).cursor_pointer()
        .when(on, (el) => el.bg(/** @type {Color} */ (`${th.accent}1f`))).when(!on, (el) => el.hover((s) => s.bg(th.hover)))
        .when(Boolean(this.down(a.address)), (el) => el.opacity(0.5))
        .on_click((_e, cx) => { this.handle.focus(); this.pick(a.address, cx); })
        .child(stateIcon(th, a.status !== "blocked" && reviewOf(a) ? "review" : g, 12))
        .child(v_flex().flex_1().min_w(0).gap(1)
          .child(h_flex().gap(6).items_center()
            .child(div().min_w(0).truncate().text_size(12.5).font_semibold().child(visible(a.space_name)))
            .when(Boolean(machine), (el) => el.child(this.chip(th, machine).max_w(100)))
            .child(div().flex_1()).child(div().flex_none().font_family(MONO).text_size(10.5).text_color(th.dim).child(this.ageOf(a.since))))
          .child(div().min_w(0).truncate().text_size(11).text_color(th.muted).when(Boolean(two.mono), (el) => el.font_family(MONO).text_size(10.5)).child(two.text)));
    };
    const below = this.hidden;
    return v_flex().w(layoutOf(this.app).list).flex_none().min_h(0).border_r(1).border_color(/** @type {Color} */ (k.line))
      .when(nobody, (el) => el.child(h_flex().flex_none().mx(8).mt(8).px(8).h(30).gap(8).items_center().text_size(12).text_color(th.muted).child(stateIcon(th, "success", 12)).child(t("nobody"))))
      .child(v_flex().id("aw-list").flex_1().min_h(0).mx(8).mt(8).overflow_y_scrollbar().track_scroll(this.list)
        .children(items.map((x) => ("agent" in x ? row(x.agent, x.group) : head(x.group, x.n)))))
      // Under the list, not over it: there it hid a row, which took its clicks. Kept when empty, or the list would jump.
      .child(h_flex().flex_none().h(40).items_center().justify_center().when(below > 0, (el) => el.child(h_flex().id("aw-below").h(24).px(10).gap(6).items_center().rounded_full().bg(th.popover).border_1().border_color(/** @type {Color} */ (`${th.blocked}55`)).cursor_pointer().tooltip(t("below", { n: below }))
          .on_click((_e, cx) => { const found = this.waitingBelow(); this.list.scroll_to_item(found[Math.min(4, found.length - 1)]); cx.notify(); })
          .child(k.icon("chevron-down", 11, th.blocked)).child(stateIcon(th, "waiting", 11)).child(div().text_size(11).child(String(below))))));
  }

  /** @param {Record<string, Color>} th @param {string} text @returns {Element} */
  chip(th, text) { return div().flex_none().h(18).px(7).rounded_full().bg(/** @type {Color} */ (`${th.foreground}0d`)).text_size(10.5).line_height("18px").text_color(th.muted).truncate().child(visible(text)); }

  // ---------- the agent shown ----------

  /** The request's text, in a card that scrolls. @param {Record<string, Color>} th @param {string} id @param {Line[]} lines @param {boolean} [now] false: one that is over @returns {Element} */
  textCard(th, id, lines, now = true) {
    /** @param {string} name */
    const label = (name) => { const key = `field.${name}`, text = t(key); return text === key ? div().font_family(MONO).text_size(10.5).child(name) : div().text_size(11).child(text); };
    // The card holds still, its text scrolls. No padding around the text: the end is the last row, which page() can reach.
    return v_flex().h(lines.reduce((h, l) => h + lineH(l), 22)).flex_shrink(1).min_h(0).rounded(10).overflow_hidden()
      .bg(/** @type {Color} */ (`${th.foreground}0d`)).border_1().border_color(/** @type {Color} */ (`${th.foreground}24`))
      .child(v_flex().id(id).flex_1().min_h(0).px(12).overflow_y_scrollbar().when(now, (el) => el.track_scroll(this.area))
        .children(lines.map((l, i) => ("name" in l
          ? h_flex().flex_none().h(NAME_H).pt(6).items_center().text_color(l.name === "dangerouslyDisableSandbox" ? th.ansi3 : th.dim).child(label(l.name))
          : div().flex_none().min_h(LINE_H).pl(l.more ? 14 : 0).font_family(MONO).text_size(11.5).line_height("18px").whitespace_normal().text_color(now ? th.foreground : th.dim).child(l.text))
          .when(i === 0, (el) => el.mt(10)).when(i === lines.length - 1, (el) => el.pb(10)))));
  }

  /** What to do with the request. @param {Record<string, Color>} th @param {Kit} k @param {string} address @param {Request} r @param {Record<string, string>} key @returns {Element} */
  buttons(th, k, address, r, key) {
    const off = Boolean(this.down(address)), busy = this.gate.sent.has(r.id), words = this.words();
    const hint = (/** @type {string} */ text) => div().font_family(MONO).text_size(10.5).font_normal().opacity(0.7).child(text);
    const act = (/** @type {Act} */ what) => (/** @type {Context} */ cx) => this.answer(address, r.id, what, cx);
    // The request is in their ids: a button pressed on one and let go on the next is no click.
    const actions = words ? [k.button(`aw-deny-with-${r.id}`, t("btn.denyWith"), act("deny"), { kind: "primary", off, busy }).child(hint(key.enter))]
      : [k.button(`aw-deny-${r.id}`, t("btn.deny"), act("deny"), { kind: "soft", off, busy }).child(hint(key.deny)),
        k.button(`aw-allow-${r.id}`, t("btn.allow"), act("allow"), { kind: "primary", off: off || !this.gate.end, busy, why: off ? null : t(this.small ? "hint.small" : "more.why") }).child(hint(key.allow))];
    return v_flex().flex_none().gap(8)
      .children([this.input && k.field("aw-say", this.input, layoutOf(this.app).field, { mono: false })].filter(Boolean))
      .child(h_flex().gap(8).justify_end().children(actions));
  }

  /**
   * @param {Record<string, Color>} th
   * @param {Kit} k
   * @param {Agent} a
   * @param {State} state
   * @param {Record<string, string>} key
   * @returns {Element}
   */
  agentPane(th, k, a, state, key) {
    const { machine } = placeOf(a.address), r = state === "request" ? this.gate.request : null, down = this.down(a.address), kept = this.notes.get(a.address), note = kept?.kind === "late" || kept?.id === r?.id ? kept : null, review = reviewOf(a);
    const folder = r?.cwd ?? panes().find((p) => p.pane === a.pane)?.cwd ?? "", mine = !machine && (folder === home() || folder.startsWith(`${home()}/`));
    const where = [machine || t("machine.local"), mine ? `~${folder.slice(home().length)}` : folder, a.pane_name || a.tab_name].filter(Boolean).map(visible).join(" · ");
    const ages = { age: this.ageOf(a.since) }, answers = state === "request", name = machine ? visible(machine) : t("machine.local");
    const m = this.machines.get(machine), why = unreadOf(a.app, m), failure = state === "unread" && !down && (why === "node" || why === "script") ? m.failure : null;
    const opens = (/** @type {string} */ text, /** @type {() => void} */ go, /** @type {string} */ icon) => k.button("aw-open", text, () => this.leads(go), { kind: "primary", icon }).child(div().font_family(MONO).text_size(10.5).font_normal().opacity(0.7).child(key.enter));
    const kind = r && kindOf(r.tool), said = r && saidOf(r);
    /** @type {Partial<Record<State, [string, string | null]>>} a calm card: its title and its line */
    const calm = { sent: [t("sent.title"), null], unread: failure ? undefined : [t("unread.title"), t(`unread.${why}`, { machine: name })], several: [t("several.title"), t("several.text")], long: [t("long.title"), t("unread.text")],
      done: [t("done.title", ages), t("done.text")], working: [t("working.title", ages), t("done.text")], idle: [t("idle.title", ages), t("done.text")] };
    /** @type {(Element | false | null | undefined)[]} */
    const body = [
      down > 0 && k.message(th.ansi3, "offline", t("down.title", { machine: visible(machine), age: this.ageOf(down) }), [t("down.text"), answers && t("down.old")].filter(Boolean).join(" ")),
      note?.kind === "late" && k.message(th.ansi3, "warning", t("late.title"), t("late.text")),
      note?.kind === "failed" && k.message(th.blocked, "failed", t("failed.title"), t("failed.text", { machine: name }), { report: { where: "Agents window", what: "answer a permission request", error: note.why } }),
      failure && k.message(th.blocked, "failed", t(`${failure.why}.title`, { machine: name }), t(`${failure.why}.text`),
        { report: { where: "Agents window", what: "read the permission requests", error: failure.error } }),
      ...(answers ? [k.label(t(`ask.${kind}`)),
        kind === "run" ? said && div().flex_none().text_size(11.5).whitespace_normal().text_color(th.muted).child(t("ask.said", { text: said }))
          : div().flex_none().font_family(MONO).text_size(11.5).whitespace_normal().child(visible(r.tool)),
        this.textCard(th, `aw-text-${r.id}`, this.lines),
        !this.small && !this.gate.end && !down && this.below > 0 && h_flex().flex_none().gap(6).items_center().text_size(11.5).text_color(th.ansi3).child(k.icon("chevron-down", 12, th.ansi3))
          .child(t("more.lines", { n: Math.max(1, Math.ceil((this.below - 10) / LINE_H)) }))]
        : note?.kind === "late" && note.lines ? [k.label(t("late.read")), this.textCard(th, "aw-late", note.lines, false)]
        : state === "reading" ? [this.wait.phase !== "quiet" && k.label(t("reading")), waitRows(th, this.wait, { who: name })]
        : state === "review" ? [k.label(t("row.review")), div().text_size(13).font_semibold().whitespace_normal().child(visible(review.label))]
        : !note && !(down && state === "unread") && calm[state] ? [k.message(th.muted, state === "sent" ? "success" : "info", ...calm[state])] : []),
      ...(state === "unread" && this.heard.length ? [k.label(t("heard")), this.textCard(th, "aw-heard", this.heard, false)] : []),
      div().flex_1(),
      answers ? this.buttons(th, k, a.address, r, key)
        : state !== "reading" && state !== "sent" && h_flex().flex_none().justify_end().child(state === "review" ? opens(t("btn.review"), () => this.openReview(), "clipboard-check") : opens(t("btn.open"), () => this.open(a), "terminal")),
    ];
    const { tight } = layoutOf(this.app), place = div().font_family(MONO).text_size(10.5).line_height("15px").whitespace_normal().text_color(th.dim).child(where);
    const named = h_flex().gap(8).items_center()
        .child(v_flex().flex_1().min_w(0).gap(1).child(div().truncate().text_size(14).font_semibold().child(visible(a.space_name))).when(!tight, (el) => el.child(place)))
        .when(!tight, (el) => el.child(this.chip(th, a.program?.name ?? a.app ?? "")))
        .when(answers || state === "reading" || state === "sent" || state === "review", (el) => el.child(k.button("aw-term", t("btn.terminal"), () => this.open(a), { kind: "ghost", sm: true, icon: "terminal" })
          .child(div().font_family(MONO).text_size(10.5).font_normal().text_color(th.dim).child(key.terminal))));
    return v_flex().flex_1().min_w(0).min_h(0).overflow_hidden().px(20).py(tight ? 10 : 16).gap(tight ? 8 : 10)
      .child(v_flex().flex_none().pb(tight ? 6 : 10).gap(1).border_b(1).border_color(/** @type {Color} */ (k.line)).child(named).when(tight, (el) => el.child(place)))
      .children(body.filter(Boolean));
  }

  /** @returns {void} */
  openReview() { run("mod.open", { name: "reviews" }); closeDialog(); }

  /** @param {Context} _cx @returns {Element} */
  render(_cx) {
    const th = /** @type {Record<string, Color>} */ (theme());
    agents(); machines(); shared("reviews.queue"); shared("app.viewport"); // drawn again when they change: a tick takes them in
    this.app = this.appSize();
    const k = dialogKit(th, { close: () => closeDialog(), esc: t("key.esc"), toClose: t("toClose"), closeTip: t("close") });
    const waiting = this.rows.filter((r) => r.group === "waiting").length, a = this.agent(), state = a ? this.stateOf(a) : null, words = this.words();
    const key = mac() ? { allow: "⌘↩", deny: "⌘⌫", terminal: "⌃O", enter: "↩", page: "⇟" } : { allow: "Ctrl+Enter", deny: "Ctrl+Backspace", terminal: "Ctrl+O", enter: "Enter", page: "Page Down" };
    const head = k.head({ title: t("title"), tile: "bot", tone: waiting ? th.blocked : th.muted, state: waiting ? t("waiting", { n: waiting }) : a ? t("nobody.short") : t("none.short"),
      right: [a && k.chip(String(this.rows.length), th.foreground, `${th.accent}33`)] });
    const hints = !a ? "" : state === "request" && (words || (this.input && focused(this.input))) ? "hint.say" : state === "request" && this.down(a.address) ? "hint.list" : this.small ? "hint.small" : state === "request" ? (this.gate.end ? "hint.answer" : "hint.more")
      : state === "review" ? "hint.review" : state === "reading" || state === "sent" ? "hint.terminal" : "hint.open";
    const foot = k.footer(div().flex_none().font_family(MONO).text_size(10.5).text_color(this.small ? th.ansi3 : th.dim).child(hints && t(hints, { ...key, esc: t("key.esc") })));
    const root = v_flex().id("agents-window").w_full().on_size_change((size, cx) => { this.box = { width: unzoomed(size.width), height: unzoomed(size.height) }; cx.notify(); }).bg(th.popover).text_color(th.foreground).child(head)
      .child(a ? h_flex().flex_1().min_h(0).items_stretch().child(this.listPane(th, k)).child(this.agentPane(th, k, a, state, key))
        : h_flex().h(90).gap(8).items_center().justify_center().text_size(11.5).text_color(th.dim).child(k.icon("bot", 13, th.dim)).child(t("none")))
      .child(foot).when(Boolean(a), (el) => el.h(layoutOf(this.app).height));
    const drawn = this.gate.request?.id, shown = this.listed();
    /** @type {((cx: Context) => void) | null} Enter never allows: it denies with the words written, or goes where the button says */
    const enter = !a || state === "reading" || state === "sent" ? null : state === "request" ? (cx) => this.refuse(cx) : () => this.leads(() => this.press.down("enter", () => (state === "review" ? this.openReview() : this.open(a))));
    const held = k.keys(root, this.handle, { enter: enter && ((cx) => { this.press.other("enter"); enter(cx); }), side: { items: shown, at: this.at, go: (to, cx) => this.pick(to, cx) }, esc: () => this.press.down("escape", () => this.leave()) });
    // Around it: the kit's own keys leave those with ⌘ or Ctrl.
    return div().child(held).on_key_up((e, cx) => { if (this.press.up(e.key)) cx.notify(); }).on_key_down((e, cx) => {
      this.press.other(e.key);
      if (a && (e.key === "pagedown" || e.key === "pageup")) this.page(e.key === "pagedown" ? 1 : -1);
      else {
        const act = actOf(e, mac());
        if (!act || !a) return;
        if (act === "terminal") this.press.down(e.key, () => this.open(a));
        else if (state !== "request" || words || (this.input && focused(this.input))) return;
        else onEnter((_e, cx) => this.answer(a.address, drawn, act, cx))(e, cx);
      }
      cx.stop_propagation();
      cx.notify();
    });
  }

  /** Esc: what was written first, then the field, then the window. */
  leave() {
    if (this.input && this.input.value()) this.input.set_value("");
    else if (this.input && focused(this.input)) this.handle.focus();
    else closeDialog();
  }
}
