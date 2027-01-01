import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, Input, InputState, ScrollHandle } from "gpui-base";
import { exec, hc, theme, settings, props, home, openOverlay, closeOverlay, shared, setShared, notify, checking, window, pickFolder } from "herdr";
import { dragPress, dragOver } from "./drag.js";
import { t as tr, loadStrings } from "./i18n.js";
import { dialogKit, openDialog, closeDialog, markDialog, unmarkDialog, holdDialog, watchFocus, onEnter, onTab } from "./dialog.js";
import { errorLine } from "./copy-error.js";
import { thrown } from "./error-report.js";
import { islandFill } from "./island.js";
import { Waiting, waitRows } from "./waiting.js";

/** @typedef {import("gpui-kit").Color} Color */
/** @typedef {import("gpui-kit").Context} Context */
/** @typedef {import("gpui-kit").AsyncContext} AsyncContext */
/** @typedef {Record<string, Color>} Theme theme()'s tokens: the host types them as plain strings, they are #rrggbb colours */
/** @typedef {"start" | "stop" | "restart" | "rebuild" | "delete" | "create"} Action */
/**
 * @typedef {object} Request an operation asked for (from a menu or a dialog), run by the card
 * @property {Action} action
 * @property {string} [id] the workspace (every action but create)
 * @property {string} [source] create: github.com/owner/repo, a git URL or an absolute folder
 * @property {string | null} [name] create: the workspace id to give, if any
 * @property {number} [n] its place in the queue (a unique, increasing timestamp)
 */
/** @typedef {{ queue: Request[] }} RequestQueue shared("devpod.request") */
/** @typedef {{ term: string, action: Action, at: number }} Run an operation's background terminal, by workspace key */
/** @typedef {Record<string, Run>} Runs shared("devpod.runs") */
/** @typedef {{ id: string, state: string }} Workspace state: Running, Stopped, Busy, Unknown… as `devpod status` says */
/** @typedef {{ id: string, state: string, busy: boolean }} MenuFor what the actions menu is for */
/** @typedef {[string, string, string, () => void, boolean?]} MenuItem [key, label, icon, act, danger] */


// DevPod workspaces: stop, start, restart, rebuild, delete and create, from a card.
// Each operation runs in a background herdr-core terminal (`hc run --bg`): its output is the log,
// readable live, and its exit code is the result. A dialog never runs an operation itself (closing it
// would cancel the task): it posts a request in shared state, and the card, which stays, runs it.
const DEVPOD = "/Applications/DevPod.app/Contents/MacOS/devpod-cli";
/** @param {string} n */
const ICON = (n) => `mods/devpod-controls/${n}.svg`;
const UP = ["--ide", "none"];
/** @type {Record<Action, { argv: (r: Request) => string[] }>} */
const ACTIONS = {
  start: { argv: (r) => [DEVPOD, "up", r.id, ...UP] },
  stop: { argv: (r) => [DEVPOD, "stop", r.id] },
  restart: { argv: (r) => ["sh", "-c", 'devpod=$1; id=$2; shift 2; "$devpod" stop "$id" && "$devpod" up "$id" "$@"', "sh", DEVPOD, r.id, ...UP] },
  rebuild: { argv: (r) => [DEVPOD, "up", r.id, "--recreate", ...UP] },
  delete: { argv: (r) => [DEVPOD, "delete", r.id] },
  create: { argv: (r) => [DEVPOD, "up", r.source, ...(r.name ? ["--id", r.name] : []), ...UP] },
};
/** @param {Action} action @returns {[string, string]} the verb and the warning */
const WORDS = (action) => [tr(`action.${action}`), tr(`warn.${action}`)];
/** @type {Record<string, string>} */
const STATES = { Running: "running", Stopped: "stopped", Busy: "busy" };
/** @param {string | null | undefined} s */
const stateLabel = (s) => (STATES[s] ? tr(`state.${STATES[s]}`) : s ? s.toLowerCase() : tr("state.unknown"));
/** Parses the JSON in a CLI's output, past any line printed before it. @param {string} text @returns {any} the CLI's JSON, whatever its shape */
const json = (text) => { const i = String(text).search(/[\[{]/); return JSON.parse(String(text).slice(i)); };
// A queue, not a slot: two clicks within the panel's 1 s tick both run.
/** @param {Request} r */
const request = (r) => {
  const now = Date.now(), q = (/** @type {RequestQueue | null} */ (shared("devpod.request"))?.queue ?? []).filter((x) => now - x.n < 60000);
  setShared("devpod.request", { queue: [...q, { ...r, n: Math.max(now, (q.at(-1)?.n ?? 0) + 1) }] });
};
/** @param {Request} r @returns {string} */
const keyOf = (r) => r.id ?? r.name ?? r.source?.split("/").pop()?.replace(/\.git$/, "") ?? "new";
/** @param {Action} action @param {string} id */
function ask(action, id) {
  if (action === "start") { request({ action, id }); return; }
  openDialog(430, null, { confirm: { action, id } });
}
/** @param {string} key */
const openLogs = (key) => openDialog(680, 480, { logs: { key } });
// What a row's menu offers; a workspace that is busy only has its logs.
/** @param {{ id: string, state: string, busy?: unknown }} w busy: any truthy value @returns {MenuItem[]} */
const menuItems = ({ id, state, busy }) => [
  ["logs", tr("action.logs"), "logs", () => openLogs(id)],
  ...(busy ? [] : /** @type {MenuItem[]} */ ([
    state === "Running" ? ["stop", tr("action.stop"), "stop", () => ask("stop", id)] : ["start", tr("action.start"), "play", () => ask("start", id)],
    ["restart", tr("action.restart"), "restart", () => ask("restart", id)],
    ["rebuild", tr("action.rebuild"), "rebuild", () => ask("rebuild", id)],
    ["delete", tr("action.delete"), "trash", () => ask("delete", id), true],
  ])),
];
const ANSI = /\x1b\[[0-9;?]*[ -\/]*[@-~]|\x1b\][^\x07]*\x07/g;

/** The dialogs' kit (dialog.js) in this mod's words. @param {Theme} t */
const kit = (t) => dialogKit(t, { close: () => closeDialog(), esc: tr("footer.esc"), toClose: tr("footer.toClose"), closeTip: tr("close") });

export default class DevpodControls extends View {
  /**
   * @param {import("gpui-shell").Props | undefined} _p
   * @param {AsyncContext} cx
   */
  init(_p, cx) {
    /** @type {MenuFor | null} the actions menu popup */
    this.menu = props()?.menu ?? null;
    /** @type {{ action: Action, id: string } | null} the confirm dialog */
    this.confirm = props()?.confirm ?? null;
    /** @type {true | null} the create dialog */
    this.creating = props()?.create ?? null;
    /** @type {{ key: string } | null} the logs dialog */
    this.logsFor = props()?.logs ?? null;
    /** @type {string | null} the create dialog's error */
    this.problem = null;
    /** @type {import("gpui-kit").FocusHandle} */
    this.handle = undefined;
    this.wait = new Waiting();
    if ((this.confirm || this.logsFor || this.creating) && !checking()) markDialog(cx);
    if (!checking()) cx.spawn(async (cx) => { await loadStrings(); cx.notify(); });
    if (this.menu) return;
    if (this.confirm) { this.handle = cx.focus_handle(); this.handle.focus(); return; }
    if (this.logsFor) {
      this.handle = cx.focus_handle(); this.handle.focus();
      /** @type {import("gpui-base").ScrollHandle} */
      this.scroll = ScrollHandle.new();
      /** @type {string[] | null} */
      this.lines = null;
      /** @type {string} */
      this.status = "";
      /** @type {import("./error-report.js").Failed | null} why the last reading failed */
      this.logError = null;
      /** @type {boolean} scroll to the last line at the next render */
      this.followTail = undefined;
      /** @type {boolean} a reading is under way */
      this.reading = false;
      if (checking()) return;
      this.readLogs(cx);
      cx.timer.every(1000, (cx) => this.readLogs(cx));
      return;
    }
    if (this.creating) {
      this.handle = cx.focus_handle();
      /** @type {"github" | "local"} */
      this.mode = "github";
      /** @type {InputState} */
      this.repo = undefined;
      /** @type {InputState} */
      this.folder = undefined;
      /** @type {InputState} */
      this.name = undefined;
      // The placeholders are in the strings: the inputs come once those are read.
      const inputs = () => {
        this.repo = InputState.new({ placeholder: tr("create.repoPh") });
        this.folder = InputState.new({ placeholder: tr("create.folderPh") });
        this.name = InputState.new({ placeholder: tr("create.namePh") });
        for (const s of [this.repo, this.folder, this.name]) {
          s.on("change", () => holdDialog());
          watchFocus(s).on("submit", onEnter((_e, cx) => this.submitCreate(cx)));
        }
        this.repo.focus();
      };
      if (checking()) inputs(); else cx.spawn(async (cx) => { await loadStrings(); inputs(); cx.notify(); });
      return;
    }
    /** @type {Workspace[] | null} */
    this.ws = null;
    /** @type {boolean} */
    this.failed = false;
    /** @type {import("./error-report.js").Failed} why, for "Copy the error" */
    this.failure = {};
    /** @type {boolean} DevPod isn't installed */
    this.absent = false;
    /** @type {Map<string, Action>} the operations running, by workspace key */
    this.busy = new Map();
    /** @type {number} the last request run */
    this.seen = /** @type {RequestQueue | null} */ (shared("devpod.request"))?.queue?.at(-1)?.n ?? 0;
    /** @type {Runs} */
    this.runs = { .../** @type {Runs | null} */ (shared("devpod.runs") ?? {}) };
    /** @type {boolean} */
    this.polling = undefined;
    /** the number of the last poll: an older one's answer is dropped */
    this.seq = 0;
    /** @type {number} */
    this.polledAt = undefined;
    /** @type {string} the last poll's answer, to redraw only on a change */
    this.seenPoll = undefined;
    if (checking()) return;
    this.poll(cx);
    // Every 30 s, every 5 s while an action runs or a workspace is changing state.
    cx.timer.every(5000, (cx) => { if (this.busy.size || this.ws?.some((w) => w.state === "Busy") || Date.now() - (this.polledAt ?? 0) >= 29000) this.poll(cx); });
    cx.timer.every(1000, (cx) => this.tick(cx));
  }

  // ── the card ──────────────────────────────────────────────────────────────────────
  /** @param {Context} cx */
  poll(cx) {
    if (this.polling || window()?.visible === false) return; // a slow provider never stacks two polls
    this.polling = true; this.polledAt = Date.now();
    const seq = ++this.seq;
    if (!this.ws && !this.failed) this.wait.start(cx);
    cx.spawn(async (cx) => {
      try {
        const l = await exec(DEVPOD, ["list", "--output", "json"], { timeout: 60000 });
        /** @type {{ id: string }[]} */
        const list = l.code === 0 ? json(l.stdout) : null;
        if (seq !== this.seq) return;
        // A failed or slow list keeps what was shown; a state that can't be read is unknown, never the last one.
        const ws = list && await Promise.all(list.map(async (w) => {
          let state = "Unknown";
          try { state = json((await exec(DEVPOD, ["status", w.id, "--output", "json"], { timeout: 60000 })).stdout).state ?? state; } catch {}
          return { id: w.id, state };
        }));
        if (seq !== this.seq) return;
        if (ws) this.ws = ws;
        this.failed = !list; this.absent = false; this.failure = { output: l.stderr || l.stdout };
      } catch (e) {
        if (seq !== this.seq) return;
        this.failed = true; this.failure = thrown(e);
        // Neither too slow nor unreadable: the command itself isn't there, and nothing it listed stays.
        this.absent = !(e instanceof SyntaxError) && !/took longer than|timed out/.test(String(/** @type {Error} */ (e)?.message ?? e));
        if (this.absent) this.ws = null;
      }
      this.polling = false;
      this.wait.done();
      const seen = JSON.stringify([this.ws, this.failed, this.absent]);
      if (seen !== this.seenPoll) { this.seenPoll = seen; cx.notify(); }
    });
  }

  // "Retry": asks again, the poll under way dropped.
  /** @param {Context} cx */
  retry(cx) { this.wait.retry(cx, () => { this.polling = false; this.poll(cx); }); }

  /** @param {Context} cx */
  tick(cx) {
    for (const r of /** @type {RequestQueue | null} */ (shared("devpod.request"))?.queue ?? []) if (r.n > this.seen) { this.seen = r.n; this.execute(r, cx); }
  }

  /** @param {Request} r @param {Context} cx */
  execute(r, cx) {
    const spec = ACTIONS[r.action], key = keyOf(r);
    if (!spec || this.busy.has(key)) return;
    this.busy.set(key, r.action); cx.notify();
    cx.spawn(async (cx) => {
      try {
        const name = `dp-${key}`.toLowerCase().replace(/[^a-z0-9_-]/g, "-").slice(0, 24) + `-${Date.now().toString(36).slice(-4)}`;
        const started = await hc(["run", "--bg", "--json", "--name", name, "--cwd", home(), "sh", "-c", '"$@"; rc=$?; "$HOME/.config/herdr-app/bin/devpod-ssh-guard" --install; exit $rc', "_", ...spec.argv(r)]);
        if (started.code !== 0) throw new Error(started.stderr.trim() || tr("error.couldNotStart"));
        /** @type {string} */
        const term = json(started.stdout).address;
        const previous = this.runs[key]?.term;
        this.runs[key] = { term, action: r.action, at: Date.now() };
        setShared("devpod.runs", { ...this.runs });
        if (previous) hc(["rm", previous]).catch(() => {});
        /** @type {number | null} */
        let code = null;
        while (code === null) {
          await cx.sleep(1000);
          const g = await hc(["get", term, "--json"]);
          if (g.code !== 0) throw new Error(tr("error.logGone"));
          const info = json(g.stdout);
          if (info.state === "finished") code = info.exit_code ?? 1;
        }
        if (code === 0) notify({ title: tr(`done.${r.action}`, { key }), level: "info", timeout: 3500 });
        else notify({ title: tr("failed.title", { key, action: tr(`noun.${r.action}`) }), body: tr("failed.exit", { code }), level: "error", timeout: 9000 });
      } catch (e) { notify({ title: tr("failed.title", { key, action: tr(`noun.${r.action}`) }), body: String(/** @type {Error} */ (e)?.message ?? e).slice(0, 220), level: "error", timeout: 9000 }); }
      this.busy.delete(key); cx.notify();
      this.poll(cx);
    });
  }

  renderCard() {
    const t = /** @type {Theme} */ (theme());
    /** @param {string} s */
    const color = (s) => (s === "Running" ? t.ansi2 : s === "Stopped" ? t.dim : s === "Busy" ? t.ansi3 : t.blocked);
    /** @param {Workspace} w @param {Action | undefined} busy */
    const kebab = (w, busy) =>
      div().id(`dp-kebab-${w.id}`).size(22).flex_none().flex().items_center().justify_center().rounded(6).cursor_pointer().tooltip(tr("card.actions"))
        .text_color(t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click(() => openOverlay({ mod: "devpod-controls", kind: "popup", width: 180, height: menuItems({ ...w, busy }).length * 28 + 10 + (busy ? 0 : 9), props: { menu: { id: w.id, state: w.state, busy: Boolean(busy) } } }))
        .child(svg(ICON("ellipsis")).size(14));
    /** @param {Workspace} w */
    const row = (w) => {
      const busy = this.busy.get(w.id);
      return h_flex().id(`dp-${w.id}`).h(28).flex_none().px(4).gap(6).items_center().rounded(6)
        .child(svg(`state-icons/${busy || w.state === "Busy" ? "working" : w.state === "Running" ? "success" : w.state === "Stopped" ? "stopped" : "failed"}.svg`).size(12).flex_none().text_color(busy || w.state === "Busy" ? t.working : color(w.state)))
        .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(w.state === "Running" || busy ? t.foreground : t.dim).tooltip(w.state).child(w.id))
        .when(!busy, (el) => el.child(div().flex_none().px(7).rounded_full().bg(`${t.foreground}0d`).text_size(11).text_color(t.muted).child(stateLabel(w.state))))
        .when(Boolean(busy), (el) => el.child(div().text_size(11).text_color(t.dim).child(tr(`busy.${busy}`))))
        .child(kebab(w, busy));
    };
    /** @type {import("gpui-kit").Element[]} */
    let body;
    const failed = this.failed ? [div().px(6).child(errorLine(t, "dp-failed", div().text_size(11.5).text_color(this.absent ? t.dim : this.ws ? t.ansi3 : t.blocked).child(tr(this.absent ? "card.absent" : "card.unavailable")),
      this.absent ? null : { where: "DevPod", what: "The workspaces can't be listed", ...this.failure }))] : [];
    if (!this.ws) body = this.failed ? failed : [waitRows(t, this.wait, { who: "DevPod", retry: (cx) => this.retry(/** @type {Context} */ (cx)), rows: 1, h: 28 })];
    else {
      // a workspace being created is not in `devpod list` yet: show it from its run
      const extra = [...this.busy.keys()].filter((k) => !this.ws.some((w) => w.id === k)).map((k) => ({ id: k, state: "Busy" }));
      const all = [...this.ws, ...extra];
      body = [...failed, ...(all.length === 0 ? [div().px(6).text_size(11.5).text_color(t.dim).child(tr("card.none"))] : all.map(row))];
    }
    return v_flex().size_full().rounded(13).overflow_hidden().bg(islandFill(t.chrome)).px(10).py(10).gap(6).text_color(t.foreground).on_mouse_move((e) => dragOver("devpod", e))
      .child(h_flex().px(6).items_center().justify_between().cursor_grab().on_mouse_down("left", (e) => dragPress("devpod", "DevPod", e))
        .child(div().text_size(13).font_bold().text_color(t.foreground).child("DevPod"))
        .child(div().id("dp-new").size(22).flex().items_center().justify_center().rounded(6).cursor_pointer().tooltip(tr("card.create"))
          .text_color(t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground))
          .on_click(() => openDialog(460, null, { create: true }))
          .child(svg(ICON("plus")).size(13))))
      .child(v_flex().id("dp-list").flex_1().min_h(0).gap(2).overflow_y_scrollbar().children(body));
  }

  // ── the actions menu (a popup) ────────────────────────────────────────────────────
  renderMenu() {
    const t = /** @type {Theme} */ (theme()), close = () => closeOverlay(props().overlay);
    const items = menuItems(this.menu).flatMap(([key, label, icon, act, danger]) => [
      ...(danger ? [div().h(1).mx(6).my(4).bg(`${t.foreground}14`)] : []),
      h_flex().id(`dp-menu-${key}`).h(28).px(10).gap(9).items_center().rounded(7).cursor_pointer().text_size(12.5)
        .text_color(danger ? t.blocked : t.foreground).hover((s) => s.bg(danger ? `${t.blocked}1a` : `${t.accent}26`))
        .on_click(() => { close(); act(); })
        .child(svg(ICON(icon)).size(14).flex_none().text_color(danger ? t.blocked : t.muted)).child(label)]);
    return v_flex().id("dp-menu").size_full().p(5).bg(t.popover ?? t.surface).text_color(t.foreground).children(items);
  }

  // ── the logs dialog ───────────────────────────────────────────────────────────────
  /** @param {Context} cx */
  readLogs(cx) {
    if (this.reading) return; // read every second, answered in up to a minute
    this.reading = true;
    const key = this.logsFor.key, run = /** @type {Runs | null} */ (shared("devpod.runs"))?.[key];
    cx.spawn(async (cx) => {
      try {
        /** @type {string} */
        let text;
        /** @type {string} */
        let status;
        if (run) {
          const [read, get] = await Promise.all([hc(["read", run.term]), hc(["get", run.term, "--json"])]);
          text = read.stdout;
          const info = get.code === 0 ? json(get.stdout) : null;
          status = !info ? tr("logs.removed") : info.state === "finished" ? (info.exit_code === 0 ? tr("logs.finished") : tr("logs.failed", { code: info.exit_code })) : tr("logs.running");
          status = `${tr(`noun.${run.action}`)} · ${status}`;
        } else {
          // no operation of ours: what DevPod itself logged for this workspace
          const r = await exec(DEVPOD, ["logs", key], { timeout: 60000 });
          text = r.stdout || r.stderr; status = tr("logs.workspace");
        }
        const lines = text.replace(ANSI, "").split("\n").map((l) => l.replace(/\s+$/, ""));
        const kept = lines.slice(-400);
        // Compared on what is shown: past 400 lines the raw count always differs from the kept one.
        const grew = !this.lines || this.logError || kept.length !== this.lines.length || kept[kept.length - 1] !== this.lines[this.lines.length - 1];
        this.lines = kept; this.status = status; this.logError = null;
        if (grew) { cx.notify(); this.followTail = true; }
      } catch (e) {
        // The lines read before stay under the error.
        this.lines ??= []; this.status = tr("logs.error"); this.logError = thrown(e); cx.notify();
      }
      this.reading = false;
    });
  }

  renderLogs() {
    const t = /** @type {Theme} */ (theme()), key = this.logsFor.key, close = () => closeDialog(), k = kit(t);
    const lines = this.lines ?? [tr("card.reading")];
    if (this.followTail && this.lines) { this.followTail = false; this.scroll.scroll_to_item(lines.length - 1); }
    return onTab(v_flex().id("dp-logs").size_full().min_h(0).bg(t.popover ?? t.surface).text_color(t.foreground)
      .track_focus(this.handle).on_key_down((e, cx) => { if (e.key === "escape") { close(); cx.stop_propagation(); } })
      .child(k.head({ title: div().id("dp-logs-title").truncate().tooltip(key).child(`${tr("action.logs")} · ${key}`), state: this.status || "…" }))
      // The margin is the outer box's: on the scroll area itself it ran under the footer.
      .child(v_flex().flex_1().min_h(0).p(20).gap(10)
        .when(Boolean(this.logError), (el) => el.child(errorLine(t, "dp-logs-error", div().text_size(11.5).whitespace_normal().text_color(t.blocked).child(this.logError.error), { where: "DevPod > Logs", what: "The log can't be read", ...this.logError })))
        .child(v_flex().flex_1().min_h(0).p(10).rounded(8).bg(t.canvas ?? t.background).border_1().border_color(t.border).overflow_hidden()
          .child(v_flex().id("dp-logs-body").flex_1().min_h(0).overflow_y_scrollbar().track_scroll(this.scroll)
            .children(lines.map((l, i) => div().id(`dp-l-${i}`).flex_none().text_size(11.5).font_family(/** @type {string | undefined} */ (settings().font_family) ?? "JetBrains Mono").text_color(t.muted).child(l === "" ? " " : l))))))
      .child(k.footer()), this.handle);
  }

  // ── the other dialogs ─────────────────────────────────────────────────────────────
  renderConfirm() {
    const t = /** @type {Theme} */ (theme()), { action, id } = this.confirm, close = () => closeDialog(), k = kit(t);
    const [verb, warning] = WORDS(action);
    const danger = action === "delete" || action === "stop";
    // No Enter: each of these cuts off or deletes what runs.
    return k.keys(k.frame("dp-confirm", {
      width: 430,
      header: k.head({ title: tr("confirm.title", { verb, id }), tile: danger ? "alert" : "info", tileColor: danger ? t.blocked : t.accent }),
      body: [k.para(warning, action === "delete" ? t.blocked : t.muted)],
      foot: k.footer(k.button("dp-cancel", tr("cancel"), close), k.button("dp-go", verb, () => { request({ action, id }); close(); }, { kind: danger ? "danger" : "primary" })),
    }), this.handle, { enter: null });
  }

  // The source: "owner/repo" is read as a GitHub repository; a URL stays as typed; a folder is a path.
  /** @returns {string} the source to create from; throws a readable error */
  source() {
    if (this.mode === "local") {
      const path = this.folder.value().trim();
      if (!path.startsWith("/")) throw new Error(tr("create.errFolder"));
      return path.replace(/\/+$/, "");
    }
    const v = this.repo.value().trim();
    if (/^[\w.-]+\/[\w.-]+$/.test(v)) return `github.com/${v}`;
    if (/^(https?:\/\/|git@|ssh:\/\/|github\.com\/)\S+$/.test(v)) return v;
    throw new Error(tr("create.errRepo"));
  }

  /** @param {Context} cx */
  submitCreate(cx) {
    try {
      const source = this.source(), name = this.name.value().trim();
      if (name && !/^[a-z0-9][a-z0-9-]*$/.test(name)) throw new Error(tr("create.errName"));
      request({ action: "create", source, name: name || null });
      closeDialog();
    } catch (e) { this.problem = String(/** @type {Error} */ (e)?.message ?? e); cx.notify(); }
  }

  /** @param {Context} cx */
  browse(cx) {
    cx.spawn(async (cx) => {
      const path = await pickFolder({ prompt: tr("create.browsePrompt") }).catch(() => /** @type {string | null} */ (null));
      if (path) { this.folder.set_value(path.replace(/\/+$/, "")); this.problem = null; }
      cx.notify();
    });
  }

  renderCreate() {
    const t = /** @type {Theme} */ (theme()), close = () => closeDialog(), k = kit(t);
    /** @param {"github" | "local"} mode @param {string} label */
    const radio = (mode, label) => {
      const on = this.mode === mode;
      return h_flex().id(`dp-radio-${mode}`).h(28).gap(8).items_center().cursor_pointer()
        .on_click((_e, cx) => { this.mode = mode; this.problem = null; (mode === "github" ? this.repo : this.folder).focus(); cx.notify(); })
        .child(div().size(16).flex_none().flex().items_center().justify_center().rounded(8).border_1().border_color(on ? t.accent : t.input ?? t.border)
          .child(on ? div().size(8).rounded(4).bg(t.accent) : div().size(8)))
        .child(div().text_size(12.5).text_color(on ? t.foreground : t.muted).font_medium().child(label));
    };
    return k.keys(k.frame("dp-create", {
      width: 460,
      header: k.head({ title: tr("create.title"), state: tr("create.sub") }),
      body: [
        v_flex().flex_none().gap(8)
          .child(radio("github", tr("create.github")))
          .when(this.mode === "github", (el) => el.child(k.field("dp-repo", this.repo, 420, { mono: false })))
          .child(radio("local", tr("create.local")))
          .when(this.mode === "local", (el) => el.child(h_flex().gap(8).items_center()
            .child(k.field("dp-folder", this.folder, 300, { mono: false }).flex_1().min_w(0))
            .child(k.button("dp-browse", tr("create.browse"), (cx) => this.browse(cx))))),
        k.section(tr("create.name"), k.field("dp-name", this.name, 420, { mono: false }), div().h(16).text_size(11.5).text_color(t.blocked).child(this.problem ?? "")),
      ],
      foot: k.footer(k.button("dp-create-cancel", tr("cancel"), close), k.button("dp-create-go", tr("create.go"), (cx) => this.submitCreate(cx), { kind: "primary" })),
    }), this.handle);
  }

  close() { this.wait.done(); unmarkDialog(); }

  render() {
    if (this.menu) return this.renderMenu();
    if (this.confirm) return this.renderConfirm();
    if (this.logsFor) return this.renderLogs();
    if (this.creating && !this.repo) return v_flex().id("dp-create").w(460).h(300).bg(/** @type {Color} */ (theme().popover ?? theme().surface));
    if (this.creating) return this.renderCreate();
    return this.renderCard();
  }
}
