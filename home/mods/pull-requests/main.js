import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, Popup } from "gpui-base";
import { exec, theme, spaces, panes, focused, appHome, checking, readTextFile, window, layout, run } from "herdr";
import { dragPress, dragOver } from "./drag.js";
import { t as tr, loadStrings } from "./i18n.js";
import { openLink, safeUrl } from "./open-url.js";
import { loadChoices, saveChoices } from "./choices.js";
import { dialogKit } from "./dialog.js";
import { errorLine } from "./copy-error.js";
import { islandFill } from "./island.js";
import { stateIcon, STATE_TOKEN } from "./state-icon.js";
import { noGit, outsideGit } from "./no-git.js";
import { whenFree } from "./busy.js";
import { py, tool } from "./tool.js";
import { Waiting, waitRows } from "./waiting.js";

/** @typedef {import("gpui-kit").Element} Element */
/** @typedef {import("gpui-kit").Context} Context */
/** @typedef {import("gpui-kit").AsyncContext} AsyncContext */
/** @typedef {import("gpui-kit").Task} Task */
/** @typedef {import("gpui-kit").Color} Color */
/** @typedef {import("herdr").ExecResult} ExecResult */
/** @typedef {Record<string, Color>} Theme theme()'s tokens: the host types them as plain strings, they are #rrggbb colours */
/** @typedef {{ id?: string, hidden?: boolean, children?: LayoutNode[] }} LayoutNode */
/** @typedef {{ name: string, state: string, url?: string }} Check a CI check: state is a CI word (passed, failed, running…) */
/** @typedef {{ name: string, state: string, required?: boolean }} Reviewer state: approved, rejected, waiting, pending or commented */
/** @typedef {{ author?: string, text: string, file?: string }} Comment an unresolved thread */
/**
 * A pull request as bin/pr-status gives it (mine: opened by the person; review: by others).
 * @typedef {{ id: number, title: string, url: string, draft?: boolean, branch: string, target?: string, head?: string, created?: string,
 *   ci: string, checks?: Check[], conflicts?: boolean, reviewers?: Reviewer[], comments?: Comment[], review?: string, author?: string,
 *   mine_state?: string, rerequested?: boolean, requested?: boolean, assigned?: boolean, auto?: boolean, auto_by?: string, auto_merge?: string,
 *   merges?: string[], mergeRule?: boolean, admin?: boolean }} PR
 */
/** @typedef {{ provider?: string, repo?: string, url?: string, owned?: boolean, mine: PR[], review: PR[], error?: string | null }} PrData bin/pr-status's answer */
/** @typedef {{ folder: string, machine: string | null, space: string }} Where the focused terminal's folder, its machine and space */

/** @type {(node: LayoutNode | null | undefined, id: string) => LayoutNode | undefined} */
const find = (node, id) => (node?.id === id ? node : (node?.children ?? []).map((c) => find(c, id)).find(Boolean));

// The Projet block's mod doesn't run while its block is hidden at start, so it can't show itself: this mod wakes it,
// for a repository known to have a project, else by asking GitHub (a project may have been linked since).
const CHECK_MS = 5 * 60000;
const GITHUB = /^(?:git@|ssh:\/\/git@|https?:\/\/(?:[^@/]+@)?)github\.com[:/][^/]+\/[^/]+?(?:\.git)?\/?$/;
/** @type {Map<string, number>} remote URL -> when GitHub was last asked about it */
const asked = new Map();
/** @type {Map<string, number>} machine|folder without git -> when no backlog was found there */
const empty = new Map();
// Once the Projet block has shown, its mod runs and shows it by itself: left alone from then on, even hidden by hand.
let projectSeen = false;
/** @param {LayoutNode | undefined} node @param {boolean} known @param {string} url @param {number | undefined} askedAt @param {number} now @param {boolean} visible @returns {"show" | "check" | null} */
function wakeStep(node, known, url, askedAt, now, visible) {
  if (!node?.hidden) return null;
  if (known) return "show";
  return visible && GITHUB.test(url) && (askedAt === undefined || now - askedAt >= CHECK_MS) ? "check" : null;
}
// A private backlog is something to show too (gh-project's Private tab): in the working tree or the main clone, or, in a
// folder without git (bare), in that folder. One that is there and can't be read shows its error.
/** @param {Where} where @param {boolean} bare @returns {Promise<boolean>} */
async function hasBacklog({ folder, machine: on }, bare) {
  let roots = [folder];
  if (bare && !(await outsideGit({ folder, machine: on }))) return false; // a repository git refuses
  if (!bare) {
    const r = await exec("git", ["-C", folder, "rev-parse", "--path-format=absolute", "--show-toplevel", "--git-common-dir"], { on, timeout: 20000 });
    const [top, common = ""] = r.stdout.split("\n").map((l) => l.trim());
    roots = [...new Set([top, /^(.+)\/\.git$/.exec(common)?.[1]])].filter(Boolean);
  }
  for (const root of roots) {
    for (const file of bare ? [".claude/backlog.md", "backlog.md"] : [".claude/backlog.md"]) {
      try {
        if ((await readTextFile(`${root}/${file}`, { on })) !== null) return true;
      } catch (e) {
        if (bare && /denied|utf-?8|exceeds 1 MiB/i.test(String(/** @type {Error} */ (e)?.message ?? e))) return true;
        throw e;
      }
    }
  }
  return false;
}
/** @param {string | null} url the origin, null: a folder without git, or a repository git refuses @param {Where} where @param {() => boolean} current whether the terminal is still in that folder @param {AsyncContext} cx @returns {Promise<void>} */
async function wakeProject(url, where, current, cx) {
  const block = () => find(/** @type {LayoutNode | null} */ (layout()), "gh-project");
  const node = block();
  projectSeen = Boolean(node) && (projectSeen || !node.hidden);
  if (!node || projectSeen) return;
  // A folder without git that had no backlog is looked at again as rarely as GitHub is asked.
  const spot = `${where.machine ?? ""}|${where.folder}`;
  if (url === null && Date.now() - (empty.get(spot) ?? 0) < CHECK_MS) return;
  const cfg = await loadChoices("gh-project").catch(() => /** @type {{ known?: Record<string, boolean> } | null} */ (null));
  let step = wakeStep(block(), cfg?.known?.[url ?? ""] === true, url ?? "", asked.get(url ?? ""), Date.now(), window()?.visible !== false);
  const has = step === "show" || (await whenFree(cx, current, () => hasBacklog(where, url === null)).catch(() => /** @type {null} */ (null))); // null: no answer
  if (has) step = "show";
  if (url === null && has === false) empty.set(spot, Date.now());
  if (step === "check") {
    asked.set(url, Date.now());
    const r = await py(`${appHome()}/bin/gh-project`, ["--check", url], { timeout: 20000 });
    if (JSON.parse(r.stdout).has !== true) return;
  }
  if (step && block()?.hidden && current()) { projectSeen = true; run("layout.show", { id: "gh-project" }); }
}

const REFRESH_MS = 60000;
// What was read, by machine and folder: shown again at once on coming back, in memory only.
const KEPT = 24, OLD_MS = 10 * 60000;
/** @typedef {{ url: string, account: string | null, data: PrData, at: number }} Kept */
/** @param {Map<string, Kept>} memory @param {string} spot @param {string} url @param {string | null} account @returns {Kept | null} only the same repository read by the same account */
function recall(memory, spot, url, account) {
  const kept = memory.get(spot);
  return kept?.url === url && kept.account === account ? kept : null;
}
/** @param {Map<string, Kept>} memory @param {string} spot @param {Kept} entry */
function remember(memory, spot, entry) {
  memory.delete(spot);
  if (entry.account) memory.set(spot, entry); // unknown: whose list it is can't be told on coming back
  if (memory.size > KEPT) memory.delete(memory.keys().next().value);
}
// The account gh or az would answer as, from this computer's settings, without network. null: signed out or unknown.
// Not through az: it is slow to start, and on Windows it is az.cmd (command() in pr-status).
/** @param {string} url @returns {Promise<string | null>} */
async function accountOf(url) {
  try {
    const r = await (GITHUB.test(url) ? tool("gh", ["config", "get", "-h", "github.com", "user"], { timeout: 10000 }) : py(`${appHome()}/bin/pr-status`, ["--az-account"], { timeout: 10000 }));
    return (r.code === 0 && r.stdout.trim()) || null;
  } catch { return null; }
}
/** @param {string} ci @returns {string} */
const CI_LABEL = (ci) => tr(`ci.${ci in { queued: 1, running: 1, failed: 1, expired: 1, passed: 1 } ? ci : "none"}`);
/** @param {string} v @returns {string} */
const REVIEW_LABEL = (v) => (["approved", "waiting", "rejected", "pending"].includes(v) ? tr(`review.${v}`) : "");
// pr-status words its errors as "@code [arg]": shown in this language; any other text (gh, az) as it is.
/** @param {string} m @returns {string} */
const errText = (m) => (m?.startsWith("@") ? tr(`error.${m.slice(1).split(" ")[0]}`, { arg: m.slice(1).split(" ").slice(1).join(" ") }) : m);

/** @param {number} ms @returns {string} */
function ago(ms) {
  const min = Math.floor((Date.now() - ms) / 60000);
  if (min < 1) return tr("time.now");
  if (min < 60) return tr("time.min", { n: min });
  if (min < 48 * 60) return tr("time.h", { n: Math.floor(min / 60) });
  return tr("time.d", { n: Math.floor(min / 1440) });
}

const COUNTER_W = 80; // "il y a 59 min": fixed so the repo name beside it doesn't shift as it changes
/** @param {number} ms @returns {string} */
const hhmm = (ms) => new Date(ms).toTimeString().slice(0, 5);

/** @param {string} name @param {Color} color @param {number} [size] @returns {Element} */
const icon = (name, color, size = 12) => svg(`mods/pull-requests/${name}.svg`).size(size).flex_none().text_color(color);
/** @type {Record<string, import("./state-icon.js").State>} CI word -> state icon */
const CI_STATE = { passed: "success", failed: "failed", expired: "failed", queued: "queued", running: "working", none: "none" };
/** @param {Theme} t @returns {Record<string, [Element, Color]>} */
const CI_STYLE = (t) => Object.fromEntries(Object.entries(CI_STATE).map(([ci, state]) => [ci, [stateIcon(t, state), t[STATE_TOKEN[state]]]]));
/** @param {Theme} t @returns {Record<string, [Element, Color, string]>} */
const RV_STYLE = (t) => ({
  approved: [stateIcon(t, "success"), t.ansi2, tr("vote.approved")], rejected: [stateIcon(t, "failed"), t.blocked, tr("vote.rejected")], waiting: [stateIcon(t, "paused"), t.ansi3, tr("vote.waiting")],
  commented: [icon("pencil", t.accent), t.accent, tr("vote.commented")], pending: [stateIcon(t, "idle"), t.dim, tr("vote.pending")],
});

/** @param {string} m @returns {string} */
const MERGE_LABEL = (m) => (["merge", "squash", "rebase", "rebaseMerge"].includes(m) ? tr(`merge.${m}`) : m);
// Why a command failed; "@noAnswer" when the host stopped it at its time limit.
/** @param {unknown} e @returns {string} */
const failText = (e) => { const s = String(/** @type {Error} */ (e)?.message ?? e); return /took longer than|timed out/.test(s) ? "@noAnswer" : s; };
// Cut before an answer: by the host ("@noAnswer"), or gh or az by pr-status ("@timeout gh").
/** @param {string | null | undefined} error @returns {boolean} */
const wasCut = (error) => /^@(noAnswer|timeout)\b/.test(error ?? "");
/** @type {Record<string, Partial<PR>>} what a done action changes in its row (none: the row goes) */
const ACTION_PATCH = {
  "auto-on": { auto: true }, "auto-off": { auto: false, auto_by: "" },
  approve: { mine_state: "approved", rerequested: false }, reject: { mine_state: "rejected", rerequested: false }, reset: { mine_state: "pending" },
};

// An author's initial on a stable tone (same name, same color in the rows and the card).
/** @param {Theme} t @param {string | null | undefined} who @param {number} [size] @returns {Element} */
const avatar = (t, who, size = 18) => {
  const tones = [t.ansi4, t.ansi5, t.ansi6, t.ansi2, t.ansi3];
  const w = (who ?? "?").trim(), c = tones[[...w].reduce((n, ch) => n + ch.charCodeAt(0), 0) % tones.length];
  return div().size(size).flex_none().rounded_full().bg(`${c}26`).text_color(c).text_size(size / 2 + 0.5).font_bold().flex().items_center().justify_center().child(w.slice(0, 1).toUpperCase());
};

/** @type {Record<string, number>} */
const REVIEW_ORDER ={ pending: 1, waiting: 2, rejected: 3, approved: 4 };
/** @param {PR} p @returns {number} */
const reviewRank = (p) => (p.rerequested ? 0 : REVIEW_ORDER[p.mine_state] ?? 5);
// Assigned to the person, or waiting for their review: before the others.
/** @param {PR} p @returns {boolean} */
const forMe = (p) => Boolean(p.requested || p.assigned || p.rerequested);
/** @param {PR} a @param {PR} b @returns {number} */
const byUrgency = (a, b) => Number(forMe(b)) - Number(forMe(a)) || reviewRank(a) - reviewRank(b) || b.id - a.id;

export default class PullRequests extends View {
  /** @param {import("gpui-shell").Props} _props @param {AsyncContext} cx */
  init(_props, cx) {
    /** @type {string | null} the shown list's folder (keyOf) */
    this.key = null;
    /** @type {PrData | null} */
    this.data = null;
    /** @type {Map<string, Kept>} */
    this.memory = new Map();
    /** @type {boolean} the list comes from memory, not read again yet: no action on it */
    this.kept = false;
    /** @type {string | null} the account the shown list was read with */
    this.account = null;
    /** @type {boolean} */
    this.loading = false;
    this.wait = new Waiting();
    /** @type {number} loads started: only the last one's answer counts */
    this.seq = 0;
    /** @type {string} */
    this.defaultMerge = "squash";
    /** @type {Record<string, string>} space id -> the chosen view: "all" (every open PR) or "assigned" (forMe) */
    this.scope = {};
    /** @type {Record<number, string>} PR id -> merge mode picked in its card */
    this.mergeChoice = {};
    /** @type {boolean | undefined} the timers run */
    this.timerOn = undefined;
    /** @type {string | undefined} the running load's key */
    this.loadingKey = undefined;
    /** @type {number | undefined} when the last load started */
    this.startedAt = undefined;
    /** @type {number | null | undefined} when the last load answered */
    this.checkedAt = undefined;
    /** @type {number | null | undefined} when the shown list was loaded */
    this.loadedAt = undefined;
    /** @type {string | false | null | undefined} the "il y a" text last drawn */
    this.agoShown = undefined;
    /** @type {string | null | undefined} the last load's error (pr-status's "@code" or a message) */
    this.error = undefined;
    /** @type {string | undefined} what the command said then, for "Copy the error" */
    this.errorOutput = undefined;
    /** @type {string | null | undefined} the repo's origin URL */
    this.remote = undefined;
    /** @type {number | null | undefined} the row under the pointer */
    this.pointerRow = undefined;
    /** @type {number | null | undefined} the PR whose card shows */
    this.hoverId = undefined;
    /** @type {boolean | undefined} */
    this.cardHovered = undefined;
    /** @type {Task | undefined} */
    this.openTask = undefined;
    /** @type {Task | undefined} */
    this.closeTask = undefined;
    /** @type {string | null | undefined} "id:action" of the running action */
    this.acting = undefined;
    /** @type {{ id: number, at: number } | null | undefined} a merge waiting for its second click (5 s) */
    this.confirm = undefined;
    /** @type {{ id: number, msg: string, action?: string, output?: string } | null | undefined} */
    this.actionError = undefined;
    projectSeen = false; // another layout starts its mods again
    if (checking()) return;
    cx.spawn(async (cx) => { await loadStrings(); cx.notify(); });
    cx.spawn(async (cx) => {
      try {
        const config = await loadChoices("pull-requests");
        this.defaultMerge = config.merge ?? this.defaultMerge;
        this.scope = { ...config.scope, ...this.scope };
        cx.notify();
      } catch {}
    });
    this.ensureTimer(cx);
  }

  /** @param {Context} cx @returns {void} */
  ensureTimer(cx) {
    if (this.timerOn) return;
    this.timerOn = true;
    // Hidden window: no refresh; the render-time staleness check reloads as soon as it shows again.
    cx.timer.every(REFRESH_MS, (cx) => { if (window()?.visible === false) return; this.load(cx, true); cx.notify(); });
    // Redraws only when the "il y a" counter would read differently.
    cx.timer.every(10000, (cx) => { if (window()?.visible !== false && this.loadedAt && ago(this.loadedAt) !== this.agoShown) cx.notify(); });
  }

  /** @returns {Where | null} */
  context() {
    const s = spaces().find((x) => x.active);
    // The active space's shown tab only: panes() lists every space's panes.
    const f = focused();
    const all = panes().filter((p) => p.cwd && p.tab === f?.tab);
    const folder = (all.find((p) => p.focused) ?? all[0])?.cwd || s?.folder;
    return folder ? { folder, machine: s?.machine ?? null, space: s?.id ?? "" } : null;
  }

  // The focused terminal's folder counts: two terminals of one space can sit in different repos.
  /** @param {Where | null} ctx @returns {string} */
  keyOf(ctx) { return ctx ? `${ctx.machine ?? ""}|${ctx.space}|${ctx.folder}` : ""; }

  /** @param {Context} cx @param {boolean} force even when the folder didn't change @returns {void} */
  load(cx, force) {
    const ctx = this.context();
    const key = this.keyOf(ctx);
    if (this.loading && key === this.loadingKey && Date.now() - this.startedAt < 130000) return;
    if (!force && key === this.key) return;
    // Another folder or space: the old list goes, even on a timed refresh that lands right after the switch.
    const moved = key !== this.key;
    this.loadingKey = key;
    this.key = key;
    if (moved) {
      this.data = this.error = this.loadedAt = this.remote = null;
      this.kept = false;
      this.acting = this.confirm = this.actionError = this.hoverId = null;
      this.wait.done();
    }
    this.wait.start(cx, Boolean(this.data));
    const spot = `${ctx?.machine ?? ""}|${ctx?.folder}`;
    const seq = ++this.seq;
    this.loading = true;
    this.startedAt = Date.now();
    cx.spawn(async (cx) => {
      /** @type {PrData} */
      let data;
      /** @type {string | null} */
      let url = null;
      /** @type {ExecResult | null} */
      let r = null;
      /** @type {string | null} */
      let who = null;
      try {
        if (!ctx) throw new Error("@noFolder");
        const wake = (/** @type {string | null} */ origin) => { wakeProject(origin, ctx, () => this.keyOf(this.context()) === key, cx).catch(() => {}); };
        const remote = await whenFree(cx, () => seq === this.seq, () => exec("git", ["-C", ctx.folder, "remote", "get-url", "origin"], { on: ctx.machine, timeout: 20000 }))
          .catch((e) => { if (noGit(e)) wake(null); throw e; });
        if (remote.code === 128) wake(null); // not a repository, or one git refuses
        if (remote.code !== 0) throw new Error("@noRepo");
        url = remote.stdout.trim();
        wake(url);
        who = await accountOf(url);
        if (seq !== this.seq) return;
        // Another remote or account since the list was read: it goes. Then what was read here before comes back.
        if (this.data && (this.remote !== url || (this.account && who && this.account !== who))) { this.data = null; this.loadedAt = null; this.kept = false; this.wait.done(); this.wait.start(cx); cx.notify(); }
        this.remote = url;
        const kept = this.data ? null : recall(this.memory, spot, url, who);
        if (kept) { this.data = kept.data; this.loadedAt = kept.at; this.account = who; this.kept = true; cx.notify(); }
        r = await py(`${appHome()}/bin/pr-status`, [url], { timeout: 120000 });
        data = JSON.parse(r.stdout);
      } catch (e) { data = { error: failText(e), mine: [], review: [] }; }
      if (seq !== this.seq) return;
      // No folder or no repo is an answer, not a failed refresh: nothing of the old list stays under it.
      const none = data.error === "@noFolder" || data.error === "@noRepo";
      if (url || none) this.remote = url;
      this.checkedAt = Date.now();
      // A failed refresh keeps the list it had (same space) and shows the error above it; the counter keeps the last success.
      this.error = data.error || null; this.errorOutput = r?.stderr;
      if (!data.error) {
        this.data = data; this.loadedAt = this.checkedAt; this.account = who; this.kept = false;
        remember(this.memory, spot, { url, account: who, data, at: this.checkedAt });
      } else if (none || (this.kept && /^@(gh|az)Auth/.test(data.error))) { this.data = null; this.loadedAt = null; this.kept = false; this.memory.delete(spot); }
      this.loading = false;
      this.wait.done();
      // Without a folder nothing was awaited: this still runs inside load()'s caller. render(), where notify() is refused,
      // draws it at once; the other callers ask for a redraw.
      if (ctx) cx.notify();
    });
  }

  // Who the wait is on: the forge once the repository is known, its machine before.
  /** @returns {string} */
  who() {
    if (this.remote) return /dev\.azure\.com|visualstudio\.com/.test(this.remote) ? "Azure DevOps" : "GitHub";
    return this.context()?.machine ?? "git";
  }

  // "Retry": the reading under way is left, its answer dropped.
  /** @param {Context} cx */
  retry(cx) {
    this.wait.retry(cx, () => { this.loading = false; this.load(cx, true); });
  }

  // In the browser "Rules by folder" picks for the repository's folder and machine.
  /** @param {Context} cx @param {string} url */
  open(cx, url) {
    if (!safeUrl(url)) return;
    const { folder, machine } = this.context() ?? {};
    cx.spawn(async (cx) => openLink(url, { kind: "all", folder, machine }, () => cx.open_url(url)));
  }

  /** @param {Theme} t @param {string | Element} text @param {Color} color @returns {Element} */
  chip(t, text, color) {
    return div().flex_none().h(17).px(7).flex().items_center().rounded_full().bg(`${color}1f`).text_size(10.5).text_color(color).child(text);
  }

  /** @param {number} id @param {boolean} hovered @param {Context} cx @returns {void} */
  hoverRow(id, hovered, cx) {
    if (hovered) this.pointerRow = id;
    else if (this.pointerRow === id) this.pointerRow = null;
    this.closeTask?.cancel();
    this.openTask?.cancel();
    if (!hovered) return this.scheduleClose(cx);
    if (this.hoverId === id) return;
    /** @param {Context} cx */
    const show = (cx) => { this.hoverId = id; cx.notify(); };
    if (this.hoverId) show(cx);
    else this.openTask = cx.timer.after(400, show);
  }

  /** @param {Context} cx @returns {void} */
  scheduleClose(cx) {
    this.closeTask?.cancel();
    this.closeTask = cx.timer.after(300, (cx) => {
      if (this.cardHovered) return;
      const next = this.pointerRow ?? null;
      if (next === this.hoverId) return;
      this.hoverId = next;
      cx.notify();
    });
  }

  /** @param {Context} cx @returns {void} */
  closeCard(cx) {
    this.openTask?.cancel();
    this.closeTask?.cancel();
    this.openTask = cx.timer.after(400, (cx) => {
      if (!this.pointerRow) return;
      this.hoverId = this.pointerRow;
      cx.notify();
    });
    if (!this.hoverId) return;
    this.hoverId = null;
    this.cardHovered = false;
    cx.notify();
  }

  /** @param {Theme} t @returns {Element | null} */
  hoveredCard(t) {
    const d = this.data;
    const mine = d?.mine?.find((x) => x.id === this.hoverId);
    const p = mine ?? d?.review?.find((x) => x.id === this.hoverId);
    if (!p) return null;
    return div().id("pr-card").pr(8)
      .on_hover((h, cx) => { this.cardHovered = h; if (!h) this.scheduleClose(cx); }).child(this.card(t, p, Boolean(mine)));
  }

  /** @param {PR} p @returns {string | undefined} the merge mode its card shows */
  mergeOf(p) {
    const methods = p.merges ?? [];
    return [this.mergeChoice[p.id], this.defaultMerge].find((m) => methods.includes(m)) ?? methods[0];
  }

  /** @param {Context} cx @param {string} method @returns {void} */
  setDefaultMerge(cx, method) {
    this.defaultMerge = method;
    this.saveConfig(cx, { merge: method });
    cx.notify();
  }

  /** @param {Context} cx @param {{ merge?: string, scope?: Record<string, string> }} change what was just chosen @returns {void} */
  saveConfig(cx, change) {
    cx.spawn(() => saveChoices("pull-requests", (kept) => ({ ...kept, merge: change.merge ?? kept.merge ?? this.defaultMerge, scope: { ...this.scope, ...kept.scope, ...change.scope } })));
  }

  // Without a choice for the space, every PR shows to who owns or administers the repository.
  /** @param {Where | null} ctx @returns {boolean} */
  everyone(ctx) {
    return (this.scope[ctx?.space] ?? (this.data?.owned ? "all" : "assigned")) === "all";
  }

  /** @param {Context} cx @param {boolean} all @returns {void} */
  setScope(cx, all) {
    const space = this.context()?.space;
    if (!space) return;
    const chosen = { [space]: all ? "all" : "assigned" };
    this.scope = { ...this.scope, ...chosen };
    this.saveConfig(cx, { scope: chosen });
    cx.notify();
  }

  /** @param {Theme} t @param {PR} p @returns {Element} */
  mergePicker(t, p) {
    const methods = p.merges ?? [];
    const chosen = this.mergeOf(p);
    /** @param {string} m */
    const option = (m) => div().id(`pr-merge-${p.id}-${m}`).h(18).px(7).flex().items_center().rounded(4).text_size(10.5)
      .when(m === chosen, (el) => el.bg(`${t.accent}33`).text_color(t.accent))
      .when(m !== chosen, (el) => el.text_color(t.dim).cursor_pointer().hover((s) => s.text_color(t.foreground))
        .on_click((_e, cx) => { this.mergeChoice[p.id] = m; cx.notify(); }))
      .child(MERGE_LABEL(m).toLowerCase());
    const gh = this.data?.provider === "github";
    const rule = gh ? tr("merge.ruleRepo") : p.mergeRule ? tr("merge.ruleBranch", { target: p.target }) : tr("merge.noRule", { target: p.target });
    return h_flex().gap(8).items_center().text_size(11).text_color(t.dim)
      .child(div().id(`pr-mode-${p.id}`).tooltip(rule).child(tr("merge.mode")))
      .child(h_flex().gap(2).p(2).rounded(6).bg(`${t.foreground}0d`).children(methods.map((m) => option(m))))
      .child(div().flex_1())
      .child(chosen === this.defaultMerge
        ? div().text_size(10.5).text_color(t.dim).child(tr("merge.isDefault"))
        : div().id(`pr-merge-default-${p.id}`).text_size(10.5).text_color(t.accent).cursor_pointer().hover((s) => s.underline())
          .tooltip(tr("merge.defaultTip", { mode: MERGE_LABEL(chosen) })).on_click((_e, cx) => this.setDefaultMerge(cx, chosen)).child(tr("merge.setDefault")));
  }

  /** @param {Context} cx @param {PR} p @param {string} action a pr-status --action word @returns {void} */
  act(cx, p, action) {
    if (this.kept || !this.data) return;
    const url = this.remote;
    this.acting = `${p.id}:${action}`;
    this.confirm = null;
    this.actionError = null;
    cx.notify();
    cx.spawn(async (cx) => {
      /** @type {string | undefined} */
      let error;
      /** @type {ExecResult | null} */
      let r = null;
      try {
        const method = action === "auto-on" || action === "complete" ? [this.mergeOf(p) ?? "", p.head ?? ""]
          : action === "approve" ? ["", p.head ?? ""] : action === "reject" ? ["", p.head ?? "", tr("action.rejectBody")] : [];
        r = await py(`${appHome()}/bin/pr-status`, ["--action", action, url, String(p.id), ...method], { timeout: 120000 });
        error = JSON.parse(r.stdout).error;
      } catch (e) { error = failText(e); }
      // Cut on the way, the action may have gone through: the list read again tells.
      const cut = wasCut(error);
      if (cut) error = "@actionCut";
      if (!error || cut) for (const [spot, kept] of this.memory) if (kept.url === url) this.memory.delete(spot);
      // Another repository on screen by now: its list and its card are not this answer's.
      if (url !== this.remote) return;
      this.acting = null;
      this.actionError = error ? { id: p.id, msg: error, action, output: r?.stderr } : null;
      if (!error && this.data) {
        const patch = ACTION_PATCH[action];
        /** @param {PR[]} list */
        const apply = (list) => (patch ? list.map((x) => (x.id === p.id ? { ...x, ...patch } : x)) : list.filter((x) => x.id !== p.id));
        this.data = { ...this.data, mine: apply(this.data.mine), review: apply(this.data.review) };
      }
      if (!error || cut) this.load(cx, true);
      cx.notify();
    });
  }

  /** @param {Theme} t @param {string} key @param {string | Element} label @param {Color} color @param {(cx: Context) => void} onClick @param {string | null} [disabledTip] @returns {Element} */
  button(t, key, label, color, onClick, disabledTip) {
    const el = div().id(key).h(26).px(11).flex().items_center().gap(6).rounded(7).text_size(11.5).font_semibold();
    el.bg(`${color}26`).text_color(color);
    if (disabledTip) return el.opacity(0.45).cursor_default().tooltip(disabledTip).child(label);
    return el.cursor_pointer().hover((s) => s.bg(`${color}33`)).on_click((_e, cx) => onClick(cx)).child(label);
  }

  /** @returns {string | null} why nothing can be done on a list from memory */
  held() {
    return this.kept ? tr("block.notRead") : null;
  }

  /** @param {PR} p @returns {string | null} why it can't be merged yet */
  mergeBlocker(p) {
    if (p.ci === "failed") return tr("block.ciFailed");
    if (p.ci === "expired") return tr("block.ciExpired");
    if (p.ci === "running") return tr("block.ciRunning");
    if (p.ci === "queued") return tr("block.ciQueued");
    if (p.review !== "approved" && p.review !== "none") return tr("block.notApproved");
    return null;
  }

  /** @param {Theme} t @param {PR} p @param {boolean} mine @param {boolean} inCard @returns {Element[]} */
  statusChips(t, p, mine, inCard) {
    const vote = mine ? p.review : p.mine_state;
    const color = /** @type {Record<string, Color>} */ ({ approved: t.ansi2, waiting: t.ansi3, rejected: t.blocked, pending: t.dim })[vote] ?? t.dim;
    const voteChip = !mine && p.rerequested ? this.chip(t, tr("chip.newReview"), t.ansi3) : REVIEW_LABEL(vote) ? this.chip(t, REVIEW_LABEL(vote), color) : null;
    /** @type {Element[]} */
    const chips = [];
    if (p.auto && inCard) chips.push(this.chip(t, this.data?.provider === "github" ? "Auto-merge" : "Auto-complete", t.accent));
    if (p.conflicts) chips.push(this.chip(t, tr("chip.conflict"), t.blocked));
    if (p.comments?.length) chips.push(this.chip(t, h_flex().gap(3).items_center().child(icon("message-square", t.ansi3, 10)).child(inCard ? tr("chip.unresolved", { n: p.comments.length }) : `${p.comments.length}`), t.ansi3));
    if (p.draft) chips.push(this.chip(t, tr("chip.draft"), t.dim));
    if (voteChip && (inCard || (!p.conflicts && !(mine && p.draft)))) chips.push(voteChip);
    return chips;
  }

  // Why the last action failed, under the PR's buttons.
  /** @param {Theme} t @returns {Element} */
  actionFailed(t) {
    const { msg, action, output } = this.actionError;
    return errorLine(t, "pr-action", div().whitespace_normal().text_size(10.5).text_color(t.blocked).child(errText(msg)), { where: "Pull requests", what: `The action "${action}" failed`, error: msg, output });
  }

  /** @param {Theme} t @param {PR} p @returns {Element} */
  reviewActions(t, p) {
    const gh = this.data?.provider === "github";
    /** @param {string} action */
    const busy = (action) => this.acting === `${p.id}:${action}`;
    /** @param {string} action @param {string} text */
    const label = (action, text) => (busy(action) ? stateIcon(t, "working", 11) : text);
    return v_flex().gap(6)
      .child(h_flex().gap(8)
        .when(p.mine_state !== "approved", (el) => el.child(this.button(t, `pr-ok-${p.id}`, label("approve", tr("action.approve")), t.ansi2, (cx) => this.act(cx, p, "approve"), this.held())))
        .when(p.mine_state !== "rejected", (el) => el.child(this.button(t, `pr-ko-${p.id}`, label("reject", tr("action.reject")), t.blocked, (cx) => this.act(cx, p, "reject"), this.held())))
        .when(!gh && p.mine_state !== "pending", (el) => el.child(this.button(t, `pr-reset-${p.id}`, label("reset", tr("action.resetVote")), t.dim, (cx) => this.act(cx, p, "reset"), this.held()))))
      .when(this.actionError?.id === p.id, (el) => el.child(this.actionFailed(t)));
  }

  /** @param {Theme} t @param {PR} p @returns {Element} */
  actions(t, p) {
    const gh = this.data?.provider === "github";
    /** @param {string} action */
    const busy = (action) => this.acting === `${p.id}:${action}`;
    const spin = stateIcon(t, "working", 11);
    const autoAction = p.auto ? "auto-off" : "auto-on";
    const autoLabel = gh ? (p.auto ? tr("action.cancelAutoMerge") : "Auto-merge") : (p.auto ? tr("action.cancelAutoComplete") : "Auto-complete");
    const confirming = this.confirm?.id === p.id && Date.now() - this.confirm.at < 5000;
    const doneLabel = confirming ? tr("action.confirm") : gh ? tr("action.merge") : tr("action.complete");
    return v_flex().gap(8)
      .when(!p.auto && (p.merges?.length ?? 0) > 0, (el) => el.child(this.mergePicker(t, p)))
      .when(p.auto && Boolean(p.auto_merge), (el) => el.child(h_flex().gap(4).items_center().text_size(10.5).text_color(t.dim)
        .child(gh ? tr("auto.mergeIn") : tr("auto.completeIn")).child(div().font_semibold().text_color(t.accent).child(MERGE_LABEL(p.auto_merge)))))
      .child(h_flex().gap(8)
        .child(this.button(t, `pr-auto-${p.id}`, busy(autoAction) ? spin : autoLabel, p.auto ? t.blocked : t.accent, (cx) => this.act(cx, p, autoAction), this.held()))
        .child(this.button(t, `pr-done-${p.id}`, busy("complete") ? spin : doneLabel, confirming ? t.blocked : t.ansi2, (cx) => {
          if (this.confirm?.id === p.id && Date.now() - this.confirm.at < 5000) return this.act(cx, p, "complete");
          this.confirm = { id: p.id, at: Date.now() };
          cx.notify();
        }, this.held() ?? this.mergeBlocker(p))))
      .when(this.actionError?.id === p.id, (el) => el.child(this.actionFailed(t)));
  }

  /** @param {Theme} t @param {PR} p @param {boolean} mine @returns {Element} */
  card(t, p, mine) {
    const mono = "JetBrainsMono Nerd Font";
    /** @param {string | Element} glyph @param {Color} color @param {string} name @param {string | null} [right] @param {string | null} [who] @param {boolean} [rightMono] */
    const line = (glyph, color, name, right, who, rightMono) => h_flex().gap(8).items_center().min_h(20)
      .child(div().w(14).flex_none().text_size(12).font_bold().text_color(color).child(glyph))
      .when(Boolean(who), (el) => el.child(avatar(t, who)))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.foreground).child(name))
      .when(Boolean(right), (el) => el.child(div().flex_none().max_w(150).truncate().text_size(11).text_color(t.dim).when(Boolean(rightMono), (el) => el.font_family(mono)).child(right)));
    /** @param {string} label @param {string} summary @param {Color} color @param {Element[]} rows @param {string} empty */
    const section = (label, summary, color, rows, empty) => v_flex().gap(3)
      .child(h_flex().items_center().justify_between()
        .child(div().text_size(10.5).font_semibold().text_color(t.dim).child(label))
        .child(div().text_size(11).font_semibold().text_color(color).child(summary)))
      .children(rows.length ? rows : [div().text_size(11.5).text_color(t.dim).child(empty)]);
    const ci = CI_STYLE(t)[p.ci] ?? CI_STYLE(t).none;
    const voters = (p.reviewers ?? []).filter((r) => r.state === "approved").length;
    const badge = this.chip(t, mine ? tr("badge.mine") : p.requested ? tr("badge.requested") : tr("badge.someoneElse"), mine ? t.accent : p.requested ? t.ansi3 : t.dim);
    const chips = this.statusChips(t, p, mine, true);
    return v_flex().w(360).p(14).gap(10).rounded(14).bg(t.popover).border_1().border_color(t.border).shadow_lg().text_color(t.foreground)
      .child(v_flex().gap(6)
        .child(h_flex().gap(6).items_center()
          .when(mine, (el) => el.child(badge).child(div().flex_1().min_w(0).truncate().font_family(mono).text_size(11).text_color(t.dim).child(`#${p.id} · ${p.branch} → ${p.target ?? ""}`)))
          .when(!mine, (el) => el.child(avatar(t, p.author)).child(div().max_w(110).truncate().text_size(11).text_color(t.muted).child(p.author ?? ""))
            .child(div().font_family(mono).text_size(11).text_color(t.dim).child(`#${p.id}`)).child(badge)))
        .child(div().whitespace_normal().text_size(14).font_semibold().line_height(1.35).child(p.title))
        .when(chips.length > 0 || Boolean(p.created), (el) => el.child(h_flex().gap(5).items_center().flex_wrap()
          .when(Boolean(p.created), (el) => el.child(div().text_size(11).text_color(t.dim).child(ago(Date.parse(p.created)))))
          .children(chips)))
        .when(p.auto && Boolean(p.auto_by), (el) => el.child(div().text_size(10.5).text_color(t.accent).child(tr("auto.by", { mode: this.data?.provider === "github" ? "Auto-merge" : "Auto-complete", who: p.auto_by }))))
        .when(!mine, (el) => el.child(div().truncate().font_family(mono).text_size(11).text_color(t.dim).child(`${p.branch} → ${p.target ?? ""}`))))
      
      .child(section("CI", CI_LABEL(p.ci), ci[1],
        (p.checks ?? []).map((c, i) => {
          const row = line(...(CI_STYLE(t)[c.state] ?? CI_STYLE(t).none), c.name, c.state === "expired" ? tr("ci.expiredCheck") : null);
          if (!safeUrl(c.url)) return row;
          return div().id(`pr-check-${p.id}-${i}`).mx(-4).px(4).rounded(5).cursor_pointer().hover((s) => s.bg(t.hover))
            .tooltip(tr("card.openBuild")).on_click((_e, cx) => this.open(cx, c.url)).child(row);
        }), tr("card.noBuild")))
      
      .child(section(tr("card.reviewers"), tr("card.approvedCount", { n: voters, total: (p.reviewers ?? []).length }), voters ? t.ansi2 : t.dim,
        (p.reviewers ?? []).map((r) => { const [glyph, color, label] = RV_STYLE(t)[r.state] ?? RV_STYLE(t).pending; return line(glyph, color, r.name, `${r.required ? tr("card.required") : tr("card.optional")} · ${label.toLowerCase()}`, mine ? r.name : null); }), tr("card.noReviewer")))
      .when(Boolean(p.comments?.length), (el) => el.child(section(tr("card.comments"), tr("chip.unresolved", { n: p.comments.length }), t.ansi3,
        p.comments.slice(0, 3).map((c) => line(icon("message-square", t.ansi3), t.ansi3, c.author ? `${c.author} : ${c.text}` : c.text, c.file ?? "", null, true)), "")))
      .when((mine || p.admin) && !p.draft, (el) => el.child(this.actions(t, p)))
      .when(!mine, (el) => el.child(h_flex().items_center().justify_between()
        .child(div().text_size(10.5).font_semibold().text_color(t.dim).child(tr("card.myVote")))
        .child(div().text_size(11).font_semibold().text_color(/** @type {Record<string, Color>} */ ({ approved: t.ansi2, rejected: t.blocked, waiting: t.ansi3 })[p.mine_state] ?? t.dim)
          .child(tr(`card.voted.${["approved", "rejected", "waiting"].includes(p.mine_state) ? p.mine_state : "none"}`))))
        .child(this.reviewActions(t, p)));
  }

  // One 26 px line per PR: CI state, #id, title, then what needs attention as icons; the card holds the detail.
  /** @param {Theme} t @param {PR} p @param {boolean} mine @returns {Element} */
  row(t, p, mine) {
    /** @param {string} key @param {string} tip @param {Element} child */
    const mark = (key, tip, child) => div().id(`pr-${key}-${p.id}`).flex_none().flex().items_center().tooltip(tip).child(child);
    const vote = mine ? p.review : p.mine_state;
    /** @type {[import("./state-icon.js").State, string] | undefined} [state icon, tooltip] */
    const voted = /** @type {Record<string, [import("./state-icon.js").State, string]>} */ ({ approved: ["success", mine ? tr("review.approved") : tr("row.myVoteApproved")], rejected: ["failed", mine ? tr("review.rejected") : tr("row.myVoteRejected")],
      waiting: ["paused", mine ? tr("review.waiting") : tr("row.myVoteWaiting")], pending: ["idle", tr("row.reviewPending")] })[vote];
    /** @type {Element[]} */
    const marks = [];
    if (p.conflicts) marks.push(mark("conf", tr("row.conflict"), icon("triangle-alert", t.blocked, 13)));
    if (p.comments?.length) marks.push(mark("com", tr("row.comments", { n: p.comments.length }),
      h_flex().gap(2).items_center().text_size(10.5).text_color(t.ansi3).child(icon("message-square", t.ansi3, 12)).child(String(p.comments.length))));
    if (mine && p.auto) marks.push(mark("auto", tr("row.autoOn", { mode: this.data?.provider === "github" ? "Auto-merge" : "Auto-complete" }), icon("git-merge", t.accent, 13)));
    if (!mine && p.rerequested) marks.push(mark("new", tr("row.newCommits"),
      div().h(15).px(5).flex().items_center().rounded_full().bg(`${t.ansi3}1f`).text_size(9.5).text_color(t.ansi3).child(tr("row.newShort"))));
    if (!mine && p.requested && p.mine_state === "pending") marks.push(mark("ask", tr("row.reviewAsked"), icon("eye", t.ansi3, 13)));
    else if (voted && !(mine && p.draft)) marks.push(mark("vote", voted[1], stateIcon(t, /** @type {import("./state-icon.js").State} */ (voted[0]), 13)));
    if (!mine && p.author) marks.push(mark("who", p.author, avatar(t, p.author, 16)));
    return h_flex().id(`pr-${mine ? "m" : "r"}-${p.id}`).on_hover((h, cx) => this.hoverRow(p.id, h, cx)).h(26).px(6).gap(7).items_center().rounded(7).cursor_pointer()
      .hover((s) => s.bg(t.hover)).on_click((_e, cx) => this.open(cx, p.url))
      .child(div().id(`pr-ci-${p.id}`).tooltip(CI_LABEL(p.ci)).flex_none().flex().items_center()
        .child(stateIcon(t, CI_STATE[p.ci] ?? "none", 10)))
      .child(div().flex_none().font_family("JetBrainsMono Nerd Font").text_size(10.5).text_color(t.dim).child(`#${p.id}`))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(p.draft ? t.dim : t.foreground).when(Boolean(p.draft), (el) => el.italic()).child(p.title))
      .child(h_flex().flex_none().gap(5).items_center().children(marks));
  }

  // No folder or repo: a quiet hint. Otherwise a card: amber for what comes back alone (rate limit, timeout, no network), red for the rest.
  /** @param {Theme} t @param {string} msg @param {boolean} stale a list is still shown under it @returns {Element} */
  errorCard(t, msg, stale) {
    if (msg === "@noFolder" || msg === "@noRepo") return h_flex().px(6).py(8).gap(6).items_center().text_size(11.5).text_color(t.dim).child(icon("git-pull-request", t.dim)).child(errText(msg));
    const limit = msg === "@rateLimit" || /rate limit/i.test(msg);
    const color = limit || /^@(offline|timeout) /.test(msg) ? t.ansi3 : t.blocked;
    return dialogKit(t, { close: () => {}, esc: "", toClose: "", closeTip: "" }).message(color, color === t.blocked ? "failed" : "warning", limit ? tr("error.paused") : tr("error.refreshFailed"), limit ? tr("error.limitText") : errText(msg), {
      extra: [stale && div().text_size(10.5).text_color(t.dim).child(tr("error.shownList", { ago: ago(this.loadedAt) }))],
      report: { where: "Pull requests", what: "The refresh failed", error: msg, output: this.errorOutput } }).mx(2).my(4);
  }

  /** @param {Context} cx @returns {Element} */
  render(cx) {
    const t = /** @type {Theme} */ (theme());
    this.ensureTimer(cx);
    const now = this.keyOf(this.context());
    const stuck = !this.data && !this.error && Date.now() - (this.startedAt ?? 0) > 30000;
    const stale = this.key && Date.now() - (this.checkedAt ?? 0) > REFRESH_MS * 1.5 && (!this.loading || Date.now() - (this.startedAt ?? 0) > 150000);
    if (stale) this.load(cx, true);
    if (now !== this.key || stuck) { if (stuck && !this.loading) this.key = null; this.load(cx, false); }
    const d = this.data;
    this.agoShown = this.loadedAt && ago(this.loadedAt);
    /** @param {string} text @param {number} n @param {boolean} mineSection */
    const title = (text, n, mineSection) => h_flex().h(22).mt(4).px(6).items_center().gap(6).text_size(10.5).font_bold()
      .text_color(mineSection ? t.accent : t.dim).child(text.toUpperCase())
      .child(div().px(6).rounded_full().text_size(10.5).bg((mineSection ? `${t.accent}26` : `${t.foreground}14`))
        .text_color(mineSection ? t.accent : t.muted).child(String(n)));
    /** @type {Element[]} */
    const body = [];
    if (this.error) body.push(this.errorCard(t, this.error, Boolean(d)));
    if (d) {
      body.push(title(tr("list.mine"), d.mine.length, true));
      if (!d.mine.length) body.push(div().px(6).text_size(11.5).text_color(t.dim).child(tr("list.noneOpen")));
      body.push(...d.mine.map((p) => this.row(t, p, true)));
      const all = this.everyone(this.context());
      const review = all ? d.review : d.review.filter(forMe);
      /** @param {string} label @param {boolean} value @param {string} tip */
      const scopeOption = (label, value, tip) => div().id(`pr-scope-${value}`).h(17).px(6).flex().items_center().rounded(4).text_size(10)
        .when(all === value, (el) => el.bg(`${t.accent}33`).text_color(t.accent))
        .when(all !== value, (el) => el.text_color(t.dim).cursor_pointer().hover((s) => s.text_color(t.foreground)).on_click((_e, cx) => this.setScope(cx, value)))
        .tooltip(tip).child(label);
      body.push(div().h(1).mx(6).my(6).bg(`${t.foreground}14`));
      body.push(h_flex().items_center().justify_between().child(title(all ? tr("list.others") : tr("list.toReview"), review.length, false))
        .child(h_flex().gap(2).p(1).mr(2).mt(4).rounded(6).bg(`${t.foreground}0d`)
          .child(scopeOption(tr("scope.assigned"), false, tr("scope.assignedTip")))
          .child(scopeOption(tr("scope.all"), true, tr("scope.allTip")))));
      if (!review.length) body.push(div().px(6).text_size(11.5).text_color(t.dim).child(tr("list.nothing")));
      body.push(...[...review].sort(byUrgency).map((p) => this.row(t, p, false)));
    } else if (!this.error) body.push(waitRows(t, this.wait, { rows: 5, who: this.who(), retry: (cx) => this.retry(/** @type {Context} */ (cx)) }));
    // Past 10 minutes, a list from memory is half dimmed.
    if (this.kept && Date.now() - this.loadedAt > OLD_MS) body.slice(this.error ? 1 : 0).forEach((el) => el.opacity(0.55));
    const card = this.hoveredCard(t);
    const corner = Popup.new("pr-popup", div().size(0)).absolute().top(0)
      .left(0).anchor("top_right")
      .when(Boolean(card), (el) => el.content(card));
    return v_flex().id("pr-root").on_mouse_move((e) => dragOver("pull-requests", e)).size_full().min_h(0).rounded(13).overflow_hidden().bg(islandFill(t.chrome)).border_1().border_color(t.border).px(10).pt(10).pb(6).gap(4).text_color(t.foreground)
      .child(h_flex().px(4).h(20).items_center().gap(8).cursor_grab().on_mouse_down("left", (e) => dragPress("pull-requests", tr("header.title"), e))
        .child(div().flex_none().text_size(13).font_bold().child(tr("header.title")))
        .child(div().id("pr-repo").flex_1().min_w(0).truncate().font_family("JetBrainsMono Nerd Font").text_size(10.5).text_color(t.dim)
          .when(Boolean(d?.repo), (el) => el.tooltip(d.repo)).child(d?.repo ?? ""))
        .when(Boolean(this.loadedAt), (el) => el.child(div().id("pr-updated").flex_none().w(COUNTER_W).flex().justify_end().font_family("JetBrainsMono Nerd Font").text_size(10).text_color(this.error || this.wait.phase === "slow" ? t.ansi3 : t.dim)
          .tooltip(`${this.wait.phase === "slow" ? `${tr("waiting.slow", { who: this.who() })} · ` : ""}${tr("header.listAt", { time: hhmm(this.loadedAt) })}${this.error ? tr("header.failedAt", { time: hhmm(this.checkedAt) }) : ""}`).child(ago(this.loadedAt))))
        .child(div().id("pr-refresh").px(2).cursor_pointer().text_size(12).text_color(t.dim).hover((s) => s.text_color(t.foreground))
          .on_click((_e, cx) => { this.load(cx, true); cx.notify(); }).child(this.loading ? stateIcon(t, "refreshing") : svg("state-icons/refresh.svg").size(12).flex_none()))
        .when(Boolean(d?.url), (el) => el.child(div().id("pr-open").flex_none().px(2).cursor_pointer().tooltip(tr("header.open"))
          .on_click((_e, cx) => this.open(cx, d.url)).child(icon("external-link", t.dim, 13)))))
      .child(v_flex().id("pr-body").flex_1().min_h(0).overflow_y_scroll().justify_start().on_scroll_wheel((_e, cx) => this.closeCard(cx)).children(body.map((el) => el.flex_none())))
      .child(corner);
  }
}
