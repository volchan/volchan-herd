import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, Popup, ScrollHandle } from "gpui-base";
import { exec, theme, spaces, panes, focused, appHome, checking, readTextFile, window, run, layout, settings, nextCommand, terminals } from "herdr";
import { dragPress, dragOver } from "./drag.js";
import { t as tr, loadStrings } from "./i18n.js";
import { openLink, safeUrl } from "./open-url.js";
import { loadChoices, saveChoices } from "./choices.js";
import { dialogKit } from "./dialog.js";
import { FILE, BARE_FILES, backlogReport, emptyBacklog, parseBacklog, rootsOf, privateShown, issueUrl, isYou, groupOf } from "./backlog.js";
import { islandFill } from "./island.js";
import { find, slideBlock } from "./slide.js";
import { noGit, outsideGit } from "./no-git.js";
import { whenFree } from "./busy.js";
import { py, tool } from "./tool.js";
import { ageOf, fingerprint, stamp } from "./ages.js";

/** @typedef {import("gpui-kit").Color} Color */
/** @typedef {import("gpui-kit").Element} Element */
/** @typedef {import("gpui-kit").Context} Context */
/** @typedef {import("gpui-kit").AsyncContext} AsyncContext */
/** @typedef {import("gpui-kit").Task} Task */
/** @typedef {Record<string, Color>} Theme theme()'s tokens: the host types them as plain strings, they are #rrggbb colours */
/** @typedef {{ name: string, color: string }} Status a Status option; color is GitHub's name (GRAY, BLUE, RED…) */
/** @typedef {{ id: string, title: string, startDate: string, duration: number }} Iteration duration in days */
/**
 * @typedef {object} PhaseField the project's Phase/Milestone field: an iteration field or a single select
 * @property {"iteration" | "select"} kind
 * @property {string} field its name
 * @property {string[]} [options] a select's values, in order
 * @property {Iteration[]} [iterations] an iteration field's iterations
 */
/**
 * @typedef {object} Item a project item, as bin/gh-project prints it
 * @property {{ n: number, title: string, repo: string | null }[]} [blockers] the open issues that block it
 * @property {string | null} [added] when its iteration was last set, ISO time
 * @property {number | null} n the issue or PR number (null for a draft)
 * @property {string} title
 * @property {string | null} url
 * @property {string | null} repo "owner/name"
 * @property {"ISSUE" | "PULL_REQUEST" | "DRAFT_ISSUE" | string} type
 * @property {string | null} state OPEN, CLOSED, MERGED
 * @property {string | null} status its Status option's name
 * @property {string | null} phase its select phase value
 * @property {string | null} phaseId its iteration's id
 * @property {string | null} who the first assignee, or the Agent field
 * @property {[string, string, string | null][]} fields [name, value, color] in the project's field order
 * @property {string | null} updated ISO time
 * @property {string | null} [since] when its status was set, ISO time
 */
/** @typedef {{ number: number, title: string, url: string, statuses: Status[], phase: PhaseField | null, items: Item[] }} Project */
/** @typedef {{ repo: string | null, projects: Project[], plain?: boolean, error?: string }} Result bin/gh-project's answer; plain: GitHub won't tell the blockers; error "scope" | "auth" | a message */
/** @typedef {{ repo: string | null, has?: boolean, error?: string }} CheckResult bin/gh-project --check's answer */
/**
 * @typedef {Result & { stale?: string, failedAt?: number, failed?: string, output?: string }} Data what the block shows:
 * stale = the error of a failed refresh over kept data, failed = the error of a first load that failed
 */
/**
 * @typedef {object} Config data/gh-project/config.json, per repository ("owner/name") or remote URL
 * @property {Record<string, number>} project the chosen project number, per repo
 * @property {Record<string, "repo" | "all">} scope items of this repo only, or of every repo in the project
 * @property {Record<string, boolean>} known whether the block showed for a remote URL (a project or a private backlog), to show or hide it at once
 */
/** @typedef {"accept" | "blocked" | "done" | "progress" | "ready" | "backlog"} Kind */
/** @typedef {{ title: string, sub: string, left?: number, sprint?: string, added?: Item[], done: number, total: number }} PhaseLine sprint: the current iteration's id; added: those that entered it after its first day */
/** @typedef {{ bar: [Kind, number][], groups: Record<"accept" | "blocked" | "progress" | "ready", Item[]>, readyOut: number }} Board */
/** @typedef {{ p: Project, kinds: Record<string, Kind>, items: Item[], added: Item[], where: boolean, out: Element[], list: Element[], foot: Element | null }} Body where: whether a line names the project under the header */
/** @typedef {{ folder: string, machine: string | null, place: string }} Where the active folder, the machine it is on, and both with the space */
/** @typedef {import("./backlog.js").Task} PrivateTask an unfinished private task */
/** @typedef {import("./backlog.js").Backlog} Parsed */
/**
 * @typedef {object} PrivateFile the private backlog's file, as last read
 * @property {string} root the folder that holds the file
 * @property {string} file its path under root: FILE, or another of BARE_FILES in a folder without git
 * @property {string} [text]
 * @property {number} [at] when it was last read, none when it never could be
 * @property {"tracked" | "unignored" | "unknown" | null} [leak] why a commit could take the file, "unknown" when git can't say; none before its answer
 * @property {"big" | "read" | "away" | null} error why the last reading failed: over 1 MiB, refused, or its machine doesn't answer
 * @property {string} [why] what the failure said
 */
/** @typedef {import("./backlog.js").Backlog & PrivateFile} Private */
/** @typedef {{ roots: string[] | null, bare?: boolean, root: string | null, file?: string, text?: string, error?: "big" | "read" | "away", why?: string }} Found */

// "Projet": the open GitHub project (Projects v2) linked to the active space's repository. Its block has
// a fixed height (the layout's) where only the item list scrolls; it hides itself when the repository
// isn't on GitHub or has no open project. A repository with a private backlog (.claude/backlog.md, only read), or a folder
// without git with one (that file or backlog.md), also shows it, with a Private tab: until a click there, nothing of the
// file is on screen but how many answers are waited for. Once GitHub has answered that there is no project, the tasks show by
// themselves. Nothing of the file goes to a log, to config.json or to another program.
const BLOCK = "gh-project";
const AGES = `${BLOCK}/ages`; // data/gh-project/ages/config.json
const REFRESH_MS = 120000;
const LOCAL_MS = 5000, REMOTE_MS = 30000; // between two readings of the private backlog, here and on another machine
const GIT_MS = 30000; // between two questions to git about it
const MAX_ROWS = 100; // private tasks listed
const KEPT = 24, OLD_MS = 10 * 60000; // repositories kept in memory, and the age past which what comes from it is half dimmed
const NARROW = 300; // px: a panel under it has its tabs and header tightened
const MONO = "JetBrainsMono Nerd Font";
const COUNTER_W = 70; // "à l'instant", "59 min": fixed so the title beside it doesn't shift as it changes
/** @param {number} px as on_size_change tells it @returns {number} as a style writes it: without the app's zoom */
const unzoomed = (px) => px / (/** @type {number} */ (settings().zoom) || 1);
/** @param {number} ms @returns {string} */
const hhmm = (ms) => new Date(ms).toTimeString().slice(0, 5);

/** @typedef {{ id?: string, hidden?: boolean, size?: { px?: number }, children?: LayoutNode[] }} LayoutNode */
/** @param {LayoutNode} node @returns {boolean} whether the block is on screen: neither it nor what holds it is hidden */
const onScreen = (node) => !node?.hidden && (node?.id === BLOCK || (node?.children ?? []).some(onScreen));

// The selected pane of the tab on screen, even while a panel has the keyboard; panes() lists every tab's.
/** @returns {import("herdr").PaneInfo | undefined} */
const shownPane = () => { const tab = focused()?.tab, all = panes().filter((p) => p.tab === tab); return all.find((p) => p.focused) ?? all[0]; };

/** @param {Partial<Config>} kept @param {Partial<Config>} over wins, repository by repository @returns {Config} */
const mergeConfig = (kept, over) => ({ project: { ...kept.project, ...over.project }, scope: { ...kept.scope, ...over.scope }, known: { ...kept.known, ...over.known } });

const DONE_RE = /^(done|fait|terminée?|closed|completed?|shipped|merged|livrée?)$/i;
const BLOCKED_RE = /block|bloqu/i;
const PROGRESS_RE = /progress|cours|doing|review|wip/i;
const READY_RE = /ready|prêt|pret|todo|à faire/i;
// A status that waits for someone to accept the work, by its name alone ("Accepted" is not one); an emoji may frame it. A
// capital "À" is often typed "A".
const ACCEPT_RE = /^\W*(to accept|to validate|[àa] (?:accepter|valider|recetter)|recette|uat)\W*$/i;
const GROUPS = /** @type {const} */ (["accept", "blocked", "progress", "ready"]);
const BAR = /** @type {const} */ (["done", "accept", "progress", "blocked", "ready", "backlog"]); // done at the left
const PRIVATE_GROUPS = /** @type {const} */ (["answer", "blocked", "progress", "ready"]);
const ADDED_NAMED = 10; // of those added to the sprint, named in its tooltip
const KEYS = "GhProject"; // where the panel's own keys apply
const READY_SHOWN = 5; // ready ones listed before "N more", which is never for a single one

// The account gh answers as, from this computer's settings, without network. null: signed out or unknown.
/** @returns {Promise<string | null>} */
async function accountOf() {
  try { const r = await tool("gh", ["config", "get", "-h", "github.com", "user"], { timeout: 10000 }); return (r.code === 0 && r.stdout.trim()) || null; } catch { return null; }
}

// gh can't read projects: the token lacks read:project ("scope") or gh isn't logged in ("auth"). Both show the block.
const BLOCKED = ["scope", "auth"];
const LOGIN = ["gh", "auth", "login", "-h", "github.com", "-s", "read:project"];
/** @param {string} name @param {Color} color @param {number} [size] */
const icon = (name, color, size = 12) => svg(`mods/gh-project/${name}.svg`).size(size).flex_none().text_color(color);

/** @param {PrivateTask} it @returns {number | null} the days it has been seen so, past the threshold */
const seenAge = (it) => ageOf(it.seen?.[0], it.seen?.[1], Date.now());

/** @param {NonNullable<Item["blockers"]>[number]} b @param {string | null} repo that of the item it blocks, not repeated */
const blockerName = (b, repo) => `${b.repo === repo ? "" : b.repo ?? ""}#${b.n} ${b.title}`;

// A line that says how the list stands, after a green check when all is done.
/** @param {Theme} t @param {string} text @param {boolean} [done] */
const note = (t, text, done = false) => div().h(24).px(6).flex().gap(6).items_center().text_size(11.5).text_color(t.dim)
  .when(done, (el) => el.child(svg("state-icons/success.svg").size(12).flex_none().text_color(t.ansi2))).child(text);
/** @param {Theme} t @param {string | null | undefined} c GitHub's colour name @returns {Color} */
const tone = (t, c) => (/** @type {Record<string, Color>} */ ({ GRAY: t.dim, BLUE: t.ansi4, GREEN: t.ansi2, YELLOW: t.ansi11 ?? t.ansi3, ORANGE: t.ansi3, RED: t.ansi9, PINK: t.ansi13 ?? t.ansi5, PURPLE: t.ansi5 })[c] ?? t.dim);
/** @param {Theme} t @param {string} g @returns {Color} */
const groupTone = (t, g) => (/** @type {Record<string, Color>} */ ({ answer: t.accent, accept: t.accent, blocked: t.blocked, progress: t.ansi3, ready: t.ansi4 }))[g];

/** @param {number} ms @returns {string} */
function ago(ms) {
  const min = Math.floor((Date.now() - ms) / 60000);
  if (min < 1) return tr("time.now");
  if (min < 60) return tr("time.min", { n: min });
  if (min < 48 * 60) return tr("time.h", { n: Math.floor(min / 60) });
  return tr("time.d", { n: Math.floor(min / 1440) });
}

// Each Status option as accept | blocked | done | progress | ready | backlog, read from its color, name and place:
// one named like "To accept" is to accept, whatever its color; red is blocked; Done (or the last option) is done; from the
// first yellow/orange or "in progress" one up to done is progress; blue or "ready" ones before it are ready; the rest is
// backlog.
/** @param {Status[]} statuses @returns {Record<string, Kind>} */
export function statusKinds(statuses) {
  /** @param {Status} s */
  const accept = (s) => ACCEPT_RE.test(s.name);
  /** @param {Status} s */
  const blocked = (s) => !accept(s) && (s.color === "RED" || BLOCKED_RE.test(s.name));
  let done = statuses.findIndex((s) => DONE_RE.test(s.name));
  if (done < 0) done = statuses.map((s, i) => (blocked(s) ? -1 : i)).reduce((a, b) => Math.max(a, b), -1);
  const start = statuses.findIndex((s, i) => i !== done && !blocked(s) && !accept(s) && (s.color === "YELLOW" || s.color === "ORANGE" || PROGRESS_RE.test(s.name)));
  /** @type {Record<string, Kind>} */
  const kinds = {};
  statuses.forEach((s, i) => {
    kinds[s.name] = accept(s) ? "accept" : blocked(s) ? "blocked" : i === done ? "done"
      : start >= 0 && i >= start && (done < 0 || i < done) ? "progress"
      : (start < 0 || i < start) && (s.color === "BLUE" || READY_RE.test(s.name)) ? "ready" : "backlog";
  });
  return kinds;
}

// Work still to accept is often merged already: that status wins over a closed issue.
/** @param {Record<string, Kind>} kinds @param {Item} it */
const isDone = (kinds, it) => kinds[it.status] === "done" || (kinds[it.status] !== "accept" && (it.state === "CLOSED" || it.state === "MERGED"));

/** @param {Date} d @returns {string} "26 Dec": the mods' toLocaleDateString knows no language */
const shortDate = (d) => `${d.getDate()} ${tr("date.months").split(",")[d.getMonth()]}`;

// The phase line: the current iteration, or the first value of a Phase/Milestone field with open items.
/** @param {Project} p @param {Record<string, Kind>} kinds @param {Item[]} items @returns {PhaseLine | null} */
function phaseOf(p, kinds, items) {
  const ph = p.phase;
  if (!ph) return null;
  if (ph.kind === "iteration") {
    // GitHub gives a day without a time: it starts at midnight here. Rounded, as a day may last 23 or 25 hours.
    const today = new Date(Date.now()).setHours(0, 0, 0, 0);
    /** @param {Iteration} it @param {number} [days] */
    const dayOf = (it, days = 0) => { const d = new Date(`${it.startDate}T00:00`); d.setDate(d.getDate() + days); return d; };
    /** @param {Iteration} it */
    const passed = (it) => Math.round((today - dayOf(it).getTime()) / 86400000);
    const cur = ph.iterations.find((it) => passed(it) >= 0 && passed(it) < it.duration);
    if (!cur) return null;
    const of = items.filter((it) => it.phaseId === cur.id);
    return { title: cur.title || ph.field, sub: `${shortDate(dayOf(cur))} → ${shortDate(dayOf(cur, cur.duration - 1))}`, left: cur.duration - passed(cur), sprint: cur.id,
      // One moved out then in again counts from its return.
      added: of.filter((it) => new Date(it.added ?? "").setHours(0, 0, 0, 0) > dayOf(cur).getTime()),
      done: of.filter((it) => isDone(kinds, it)).length, total: of.length };
  }
  const i = ph.options.findIndex((o) => items.some((it) => it.phase === o && !isDone(kinds, it)));
  if (i < 0) return null;
  const of = items.filter((it) => it.phase === ph.options[i]);
  return { title: `${ph.field} ${ph.options[i]}`, sub: tr("phase.of", { n: i + 1, total: ph.options.length }), done: of.filter((it) => isDone(kinds, it)).length, total: of.length };
}

// What the bar counts (the sprint's items, else all) and what is listed: blocked and in progress wherever they are, ready
// ones of the sprint only, the others counted.
/** @param {Record<string, Kind>} kinds @param {Item[]} items @param {string} [sprint] @returns {Board} */
function boardOf(kinds, items, sprint) {
  /** @param {Item} it */
  const inSprint = (it) => !sprint || it.phaseId === sprint;
  /** @param {Item} it @returns {Kind} */
  const kindOf = (it) => (isDone(kinds, it) ? "done" : kinds[it.status] ?? "backlog");
  /** @param {Kind} kind @param {Item[]} of */
  const only = (kind, of) => of.filter((it) => kindOf(it) === kind);
  const ready = only("ready", items);
  return {
    bar: BAR.map((kind) => [kind, only(kind, items.filter(inSprint)).length]),
    groups: { accept: only("accept", items), blocked: only("blocked", items), progress: only("progress", items), ready: ready.filter(inSprint) },
    readyOut: ready.filter((it) => !inSprint(it)).length,
  };
}

export default class GhProject extends View {
  /**
   * @param {import("gpui-shell").Props | undefined} _props
   * @param {AsyncContext} cx
   */
  init(_props, cx) {
    /** @type {string | null} the machine|folder last loaded */
    this.key = null;
    /** @type {Data | null} */
    this.data = null;
    /** @type {boolean} */
    this.loading = false;
    /** @type {number} the latest load: older ones drop their answer */
    this.seq = 0;
    /** @type {Map<string, { data: Result, at: number, account: string | null }>} */
    this.last = new Map(); // the last success per repo url, in memory: shown as soon as the repository is known
    /** @type {Set<string>} the "account|repo url" GitHub refused to tell the blockers of: not asked again until Herdr restarts */
    this.plain = new Set();
    /** @type {boolean} what is shown comes from it, not read again yet */
    this.kept = false;
    /** @type {string | null} the account the shown data was read with */
    this.account = null;
    /** @type {Config} */
    this.config = { project: {}, scope: {}, known: {} };
    /** @type {boolean | undefined} whether the block is shown (undefined until the first decision) */
    this.shownState = undefined;
    /** @type {number | null} when the shown data was loaded */
    this.loadedAt = null;
    /** @type {string} */
    this.focusSeen = undefined;
    /** @type {string | null | undefined} the counter as last rendered */
    this.agoShown = undefined;
    /** @type {Task | null} */
    this.slideTask = null;
    /** @type {boolean} */
    this.slid = false;
    /** @type {number} the block's full height, px */
    this.full = undefined;
    /** @type {string | null} the row id under the pointer */
    this.pointerRow = null;
    /** @type {string | null | undefined} the row whose card shows */
    this.hoverId = undefined;
    /** @type {boolean} */
    this.cardHovered = false;
    /** @type {Task} */
    this.openTask = undefined;
    /** @type {Task} */
    this.closeTask = undefined;
    /** @type {boolean | undefined} whether GitHub's side alone would show the block (undefined until it is known) */
    this.github = undefined;
    /** @type {boolean} whether `github` is GitHub's answer, not a failure's */
    this.sure = false;
    /** @type {boolean} whether the last answer for this folder is that it has no project: a failure doesn't change it */
    this.alone = false;
    /** @type {string | null} the repository's origin */
    this.url = null;
    /** @type {string | undefined} the space, machine and folder the private backlog is read for */
    this.place = undefined;
    /** @type {Private | null | undefined} null: no such file; undefined: not known yet */
    this.backlog = undefined;
    /** @type {boolean} whether the file was looked for in this place */
    this.looked = false;
    /** @type {string[] | null} the folders that may hold the file */
    this.roots = null;
    /** @type {boolean | undefined} whether that folder has no git repository */
    this.bare = undefined;
    /** @type {Set<string | null>} the machines with a reading under way */
    this.reading = new Set();
    /** @type {number} when the last reading started */
    this.readAt = 0;
    /** @type {number} when git was last asked about the file */
    this.askedAt = 0;
    /** @type {{ place: string, at: number } | null} the click on Private: never kept anywhere else */
    this.opened = null;
    /** @type {boolean} whether a click hid the private tasks in this place: they no longer show by themselves */
    this.hid = false;
    /** @type {boolean} */
    this.narrow = false;
    /** @type {"project" | "scope" | null} the menu that is open */
    this.openMenu = null;
    /** @type {"project" | "scope" | null} the menu whose button the pointer is on */
    this.overMenu = null;
    /** @type {boolean} whether the pointer is on the panel */
    this.overPanel = false;
    // The keyboard, taken by the command only: a click never gives it to the panel.
    this.handle = cx.focus_handle();
    /** @type {boolean} */
    this.keyed = false;
    /** @type {ReturnType<typeof focused>} what had the keyboard before */
    this.back = null;
    /** @type {Where | null} where it was taken */
    this.held = null;
    /** @type {string | number | null} the lit row: its key, or the place the next render gives it to */
    this.lit = null;
    /** @type {{ key: string, el: Element, open: (cx: Context) => void }[]} the rows of the last render, in order */
    this.nav = [];
    /** @type {Element[]} what the list scrolls */
    this.listed = [];
    /** @type {import("gpui-base").ScrollHandle} */
    this.scroll = ScrollHandle.new();
    /** @type {boolean} whether all the ready ones are listed */
    this.unfolded = false;
    /** @type {boolean} whether the header with the tabs has room left for the time */
    this.timeFits = true;
    /** @type {boolean} whether the refresh icon was last drawn busy */
    this.busyShown = false;
    if (checking()) return;
    cx.spawn(async (cx) => { await loadStrings(); cx.notify(); });
    cx.spawn(async (cx) => { for (;;) if (await nextCommand() === "keys") this.takeKeys(cx); });
    cx.spawn(async (cx) => {
      try {
        this.config = mergeConfig(await loadChoices(BLOCK), this.config); cx.notify();
      } catch {}
    });
    cx.timer.every(REFRESH_MS, (cx) => { if (window()?.visible === false) return; this.load(cx, true); this.readBacklog(cx, Boolean(this.backlog) || !this.roots?.length || this.bare); if (!this.context()) cx.notify(); });
    cx.timer.every(LOCAL_MS, (cx) => { if (window()?.visible !== false && this.shownState !== false) this.readBacklog(cx); });
    // A hidden block isn't drawn: this notices the space or folder change that may show it again (focused() is the
    // cheap tell; load() reads the whole context only then).
    cx.timer.every(1000, (cx) => {
      // The block gone from the screen; else the keyboard taken by a click or a shortcut, or back from a dialog: only inputs
      // have an event for it.
      const has = this.handle.is_focused();
      if (this.keyed && has && !onScreen(/** @type {LayoutNode} */ (layout()))) { this.giveBack(); cx.notify(); }
      else if (this.keyed !== has) { this.keyed = has; cx.notify(); }
      const f = focused(), was = this.opened, seen = `${f?.space}|${f?.tab}|${f?.pane}|${f?.cwd}`;
      if (seen !== this.focusSeen) {
        const ctx = this.context();
        this.focusSeen = seen; this.arrive(cx, ctx); this.load(cx, false);
        if (!ctx) cx.notify();
      }
      // Nothing waits for the block to come back: neither the private tasks nor an open menu.
      if ((was && !this.isPrivate()) || ((was || this.openMenu) && !onScreen(/** @type {LayoutNode} */ (layout())))) { this.showPrivate(false); cx.notify(); }
    });
    // Redraws only when the counter would read differently.
    cx.timer.every(10000, (cx) => { const at = this.shownAt(); if (window()?.visible !== false && at && ago(at) !== this.agoShown) cx.notify(); });
  }

  /** @returns {Where | null} */
  context() {
    const s = spaces().find((x) => x.active);
    const f = focused();
    // While the panel has the keyboard, no terminal has it: in the same tab, the place stays the one it was taken in.
    if (this.keyed && this.handle.is_focused() && this.back?.tab === f?.tab) return this.held;
    const all = panes().filter((p) => p.cwd && p.tab === f?.tab);
    const folder = (all.find((p) => p.focused) ?? all[0])?.cwd || s?.folder;
    return folder ? { folder, machine: s?.machine ?? null, place: `${s?.id ?? ""}|${s?.machine ?? ""}|${folder}` } : null;
  }

  /** @returns {boolean} */
  isPrivate() { return Boolean(this.backlog) && ((this.alone && !this.hid) || privateShown(this.opened, this.place, Date.now())); }

  /** @returns {number | null | undefined} when what is on screen was read */
  shownAt() { return this.isPrivate() ? this.backlog.at : this.loadedAt; }

  /** @param {boolean} on */
  showPrivate(on) {
    this.opened = on ? { place: this.place, at: Date.now() } : null;
    this.openTask?.cancel(); this.closeTask?.cancel();
    this.hoverId = null; this.pointerRow = null; this.cardHovered = false;
    this.openMenu = null; this.unfolded = false;
  }

  /** @param {Context} cx */
  takeKeys(cx) {
    if (!onScreen(/** @type {LayoutNode} */ (layout()))) return;
    if (!this.keyed || !this.handle.is_focused()) { this.back = focused(); this.held = this.context(); }
    if (!this.nav.some((x) => x.key === this.lit)) this.lit = this.nav[0]?.key ?? 0;
    this.keyed = true; this.reveal();
    this.handle.focus(); cx.notify();
    // Tab is Herdr's, and would take the keyboard to nowhere: a binding deeper in comes first. Each time: a change of keys.json forgets it.
    cx.bind_keys([{ keystroke: "tab", action: "gh_project_next", context: KEYS }, { keystroke: "shift-tab", action: "gh_project_prev", context: KEYS }]);
  }

  reveal() {
    const row = this.nav.find((x) => x.key === this.lit);
    if (!row) return;
    const i = this.listed.indexOf(row.el);
    this.scroll.scroll_to_item(row === this.nav[0] && i <= 2 ? 0 : i); // the first row brings its title back
  }

  // To what had the keyboard; that one gone or its tab left, to the pane shown now.
  giveBack() {
    const { back } = this;
    this.keyed = false;
    const alive = back?.terminal ? terminals().some((x) => x.address === back.terminal) : panes().some((p) => p.pane === back?.pane);
    const to = alive && back.tab === focused()?.tab ? back : shownPane();
    if (to?.terminal) run("pane.focus", { terminal: to.terminal });
    else if (to?.pane) run("pane.focus", { pane: to.pane });
  }

  /** @param {{ keystroke: string, is_held?: boolean }} e @param {Context} cx */
  press({ keystroke: k, is_held: held }, cx) {
    const at = this.nav.findIndex((x) => x.key === this.lit);
    if (k === "escape") { if (this.openMenu) this.openMenu = null; else this.giveBack(); }
    else if (k === "enter") { if (!held) this.nav[at]?.open(cx); } // one press, one page
    else if (k === "down" || k === "up") {
      const row = this.nav[at < 0 ? 0 : Math.max(0, Math.min(this.nav.length - 1, at + (k === "down" ? 1 : -1)))];
      if (row) { this.lit = row.key; this.reveal(); }
    } else return;
    cx.stop_propagation(); cx.notify();
  }

  // A row the arrows reach, lit while it is theirs. Two that say the same have a key each.
  /** @param {Theme} t @param {string} key @param {(cx: Context) => void} open @param {Element} el @returns {Element} */
  reach(t, key, open, el) {
    while (this.nav.some((x) => x.key === key)) key += "+";
    if (this.lit === this.nav.length) this.lit = key;
    const row = el.when(this.keyed && this.lit === key, (x) => x.bg(`${t.accent}1f`));
    this.nav.push({ key, el: row, open });
    return row;
  }

  // Another space, machine or folder: back to GitHub, and the backlog of that place is looked for.
  /** @param {Context} cx @param {Where | null} ctx */
  arrive(cx, ctx) {
    const place = ctx?.place ?? "";
    if (place === this.place) return;
    this.place = place; this.backlog = undefined; this.looked = false; this.hid = false;
    this.showPrivate(false);
    this.readBacklog(cx, true);
  }

  // Apart from load(), so that neither waits for the other. One reading at a time per machine: those of a machine that
  // doesn't answer don't pile up, and the one under way looks again when the place has changed.
  /** @param {Context} cx @param {boolean} [again] find the repository's root again, and ask git about the file */
  readBacklog(cx, again = false) {
    const ctx = this.context(), place = this.place, on = ctx?.machine ?? null;
    if ((ctx?.place ?? "") !== place) return; // arrive() comes within a second
    if (!ctx) { this.looked = true; return this.decide(cx); }
    if (this.reading.has(on) || (on && !again && Date.now() - this.readAt < REMOTE_MS)) return;
    this.reading.add(on);
    this.readAt = Date.now();
    cx.spawn(async (cx) => {
      try {
        const found = await this.findBacklog(ctx, again ? null : this.roots, this.bare, (ask) => whenFree(cx, () => place === this.place, ask));
        const was = place === this.place ? this.backlog : undefined;
        let since = Date.now();
        const read = found.text === undefined || found.text === was?.text ? null
          : await parseBacklog(found.text, async () => { if (Date.now() - since > 30) { await cx.sleep(0); since = Date.now(); } });
        // The file gone, what was kept of it goes too.
        if (read || (was?.root && found.text === undefined && !found.error)) await this.ageTasks(on, found.root ?? was.root, read ?? emptyBacklog());
        if (place !== this.place) return;
        const now = Date.now();
        this.roots = found.roots;
        this.looked = true;
        // A failure keeps the last tasks; without any, only a file that is there shows the tab.
        if (found.error) {
          if (was || found.error !== "away") this.backlog = { ...emptyBacklog(), ...was, root: found.root ?? was.root, file: found.root ? found.file : was.file, error: found.error, why: found.why };
        } else if (found.text === undefined) this.backlog = null;
        // Without git, no commit can take the file.
        else this.backlog = { ...was, ...read, root: found.root, file: found.file, text: found.text, at: now, error: null, leak: found.bare ? null : was?.root === found.root && !this.bare ? was.leak : undefined };
        this.bare = found.bare;
        this.decide(cx);
        if (this.backlog && !found.error && !found.bare && (again || this.backlog.leak === undefined || now - this.askedAt >= GIT_MS)) this.askGit(cx, on);
        if (read || found.error || was?.error || Boolean(was) !== Boolean(this.backlog)) cx.notify();
      } finally {
        this.reading.delete(on);
        if (this.busyShown) cx.notify();
        if (place !== this.place) this.readBacklog(cx, true);
      }
    });
  }

  // On disk, by repository: for each task that ages, a fingerprint of its id, its state and that date. No text of the file.
  /** @param {string | null} on @param {string} root @param {Parsed} read */
  async ageTasks(on, root, { groups }) {
    const repo = fingerprint(`${on ?? ""}|${root}`), now = Date.now();
    try {
      const kept = (await loadChoices(AGES))[repo];
      if (JSON.stringify(stamp(kept, groups, now)) === JSON.stringify(kept ?? {})) return;
      saveChoices(AGES, ({ [repo]: was, ...others }) => {
        const mine = stamp(was, groups, now);
        return Object.keys(mine).length ? { ...others, [repo]: mine } : others;
      });
    } catch {} // no age rather than no tasks
  }

  /**
   * @param {Where} ctx
   * @param {string[] | null} roots null: git is asked
   * @param {boolean | undefined} bare whether those roots are a folder without git
   * @param {<T>(ask: () => Promise<T>) => Promise<T>} free asks the machine, again while its core is full
   * @returns {Promise<Found>} no text and no error: no such file
   */
  async findBacklog({ folder, machine: on }, roots, bare, free) {
    /** @type {string | null} */
    let root = null, file = FILE;
    try {
      if (!roots) {
        const r = await free(() => exec("git", ["-C", folder, "rev-parse", "--path-format=absolute", "--show-toplevel", "--git-common-dir"], { on, timeout: 20000 }))
          .catch((e) => { if (noGit(e)) return { code: -1, stdout: "", stderr: String(e.message) }; throw e; });
        bare = [128, -1].includes(r.code) && (await free(() => outsideGit({ folder, machine: on })));
        if (!bare && r.code !== 0 && r.code !== 128) throw new Error(r.stderr || `git: ${r.code}`); // 128: a repository git refuses
        roots = bare ? [folder] : rootsOf(r.stdout);
      }
      for (root of roots) {
        for (file of bare ? BARE_FILES : [FILE]) {
          const text = await free(() => readTextFile(`${root}/${file}`, { on }));
          if (text !== null) return { roots, bare, root, file, text };
        }
      }
      return { roots, bare, root: null };
    } catch (e) {
      const why = String(/** @type {Error} */ (e)?.message ?? e).trim().split("\n").pop().replace(/^`[^`]*`: /, ""); // "`herdr.readTextFile`: …"
      return { roots, bare, root, file, why, error: /exceeds 1 MiB/i.test(why) ? "big" : !root || (on && !/denied|utf-?8/i.test(why)) ? "away" : "read" };
    }
  }

  // Whether a commit could take the file: asked where it is, about the very path (a link there counts, not what it points to).
  /** @param {Context} cx @param {string | null} on */
  askGit(cx, on) {
    const { place, backlog: { root } } = this;
    this.askedAt = Date.now();
    cx.spawn(async (cx) => {
      /** @param {string[]} args */
      const git = (...args) => whenFree(cx, () => place === this.place, () => exec("git", ["-C", root, ...args], { on, timeout: 20000 }));
      /** @type {PrivateFile["leak"]} */
      let leak = "unknown";
      try {
        const { code } = await git("check-ignore", "-q", "--", FILE); // 1 for a tracked file too, ignored or not
        if (code === 0) leak = null;
        else if (code === 1) leak = (await git("ls-files", "--", FILE)).stdout.trim() ? "tracked" : "unignored";
        else if (code === 128) { // a broken repository, a submodule (160000), or a linked folder: git never takes what is behind it
          const dir = await git("ls-files", "-s", "--", FILE.split("/")[0]);
          if (dir.code === 0 && !dir.stdout.startsWith("160000")) leak = null;
        }
      } catch {}
      if (place !== this.place || this.backlog?.root !== root || this.backlog.leak === leak) return;
      if (leak === "unknown" && this.backlog.leak !== undefined) return; // the last answer stays
      this.backlog.leak = leak;
      cx.notify();
    });
  }

  // The block shows for a project or a private backlog; it hides on GitHub's answer once the file was looked for.
  // config.json keeps that it shows, never why.
  /** @param {Context} cx */
  decide(cx) {
    if (this.backlog || this.github) this.setShown(true, cx);
    else if (this.github === false && this.looked) this.setShown(false, cx);
    const known = this.config.known?.[this.url], shown = this.backlog ? true : this.sure ? this.github : undefined;
    if (!this.url || shown === undefined || shown === known || (known && this.backlog === undefined)) return;
    this.save({ known: { [this.url]: shown } });
  }

  /** @param {Context} cx @param {boolean} force reload even when the folder hasn't changed */
  load(cx, force) {
    const ctx = this.context();
    const key = ctx ? `${ctx.machine ?? ""}|${ctx.folder}` : "";
    if (!force && key === this.key) return;
    if (key !== this.key) { this.data = null; this.github = undefined; this.sure = false; this.alone = false; this.url = null; this.loadedAt = null; this.kept = false; }
    this.key = key;
    const seq = ++this.seq;
    this.loading = true;
    cx.spawn(async (cx) => {
      /** @type {Result} */
      let data;
      /** @type {string | null} */
      let url = null;
      /** @type {import("herdr").ExecResult | null} */
      let r = null;
      /** @type {string | null} */
      let who = null;
      try {
        if (!ctx) throw new Error("none");
        const remote = await whenFree(cx, () => seq === this.seq, () => exec("git", ["-C", ctx.folder, "remote", "get-url", "origin"], { on: ctx.machine, timeout: 20000 }));
        if (remote.code !== 0) throw new Error([2, 128].includes(remote.code) ? "none" : remote.stderr || `git: ${remote.code}`); // 2: no origin; 128: not a repository
        url = remote.stdout.trim();
        const was = this.url;
        if (seq === this.seq) {
          if (this.alone && url !== this.url) { this.alone = false; cx.notify(); } // another repository: its own answer is awaited
          this.url = url;
        }
        // A repo seen before shows (or hides) the block at once, with "Chargement…" until GitHub answers.
        const known = this.config.known?.[url];
        if (!force && known !== undefined && seq === this.seq) this.setShown(known || Boolean(this.backlog), cx);
        who = await accountOf();
        if (seq !== this.seq) return;
        // Another remote or account since the data was read: it goes. Then this repository's last answer comes back.
        if (this.data && ((was && was !== url) || (this.account && who && this.account !== who))) { this.data = null; this.loadedAt = null; this.kept = false; cx.notify(); }
        const kept = this.data ? null : this.last.get(url);
        if (kept && who && kept.account === who) { this.data = kept.data; this.loadedAt = kept.at; this.account = who; this.kept = true; cx.notify(); }
        // Otherwise a ~0.5 s check (does it have an open project?) shows it before the full load (~5 s).
        if (!force && !known) {
          const c = await py(`${appHome()}/bin/gh-project`, ["--check", url], { timeout: 20000 }).then((r) => /** @type {CheckResult} */ (JSON.parse(r.stdout))).catch(() => /** @type {CheckResult | null} */ (null));
          if (seq === this.seq && (c?.has || BLOCKED.includes(c?.error))) this.setShown(true, cx);
        }
        const asker = `${who}|${url}`;
        r = await py(`${appHome()}/bin/gh-project`, [...(this.plain.has(asker) ? ["--plain"] : []), url], { timeout: 120000 });
        data = JSON.parse(r.stdout);
        if (who && data.plain) this.plain.add(asker);
      } catch (e) {
        const error = String(/** @type {Error} */ (e)?.message ?? e);
        data = { repo: null, projects: [], ...(error !== "none" && (this.url || !noGit(e)) && { error }) }; // a repository seen here keeps what it showed
      }
      if (seq !== this.seq) return;
      // A failed refresh keeps what was shown; a first failure (other than the missing scope) shows nothing.
      // The counter keeps the last success: a failed refresh turns it amber instead of resetting it.
      // A failed load (rate limit, network) never changes whether the block shows: it keeps what is on screen
      // (counter amber) or says what failed. Only an answer from GitHub opens or folds it.
      const failed = data.error && !BLOCKED.includes(data.error);
      if (failed && this.data?.projects?.length) this.data = { ...this.data, stale: data.error, failedAt: Date.now() };
      else if (failed) { this.data = { repo: data.repo, projects: [], failed: data.error, output: r?.stderr }; this.loadedAt = null; }
      else {
        this.data = data; this.loadedAt = Date.now(); this.account = who; this.kept = false;
        this.last.delete(url ?? this.url);
        if (who && url && data.projects?.length) this.last.set(url, { data, at: this.loadedAt, account: who });
        if (this.last.size > KEPT) this.last.delete(this.last.keys().next().value);
      }
      this.loading = false;
      this.github = failed ? Boolean(url) && (this.shownState === true || Boolean(this.config.known?.[url])) : Boolean(this.data.projects?.length) || BLOCKED.includes(this.data.error);
      this.sure = !failed;
      if (!data.error) {
        const alone = data.projects?.length === 0;
        if (this.alone && !alone) this.showPrivate(false); // a project was linked: on GitHub
        this.alone = alone;
      }
      this.decide(cx);
      // Without a folder nothing was awaited: this still runs inside load()'s caller. render(), where notify() is refused,
      // draws it at once; the timers ask for a redraw.
      if (ctx) cx.notify();
    });
  }

  /** @param {boolean} shown @param {Context} cx */
  setShown(shown, cx) {
    // Starts shown (a mod starts only once its block shows); then only with a project, the missing scope or a private backlog.
    if (checking() || shown === this.shownState) return;
    const node = find(/** @type {LayoutNode} */ (layout()), BLOCK);
    if (!node) return; // not in the layout on screen: Herdr toasts a command on it
    const first = this.shownState === undefined;
    this.shownState = shown;
    if (!this.slideTask) this.full = node.size?.px || this.full || 400;
    if (first) { this.slid = true; return run(shown ? "layout.show" : "layout.hide", { id: BLOCK }); }
    // Grows from 0 when shown, shrinks to 0 then hides (back at full size for the next show).
    if (shown && node.hidden) { run("layout.resize", { id: BLOCK, px: 0 }); run("layout.show", { id: BLOCK }); }
    slideBlock(this, cx, BLOCK, shown ? this.full : 0, shown ? null : () => { run("layout.hide", { id: BLOCK }); run("layout.resize", { id: BLOCK, px: this.full }); });
  }

  /** @param {string} id @param {boolean} hovered @param {Context} cx */
  hoverRow(id, hovered, cx) {
    if (hovered) this.pointerRow = id;
    else if (this.pointerRow === id) this.pointerRow = null;
    this.closeTask?.cancel(); this.openTask?.cancel();
    if (!hovered) return this.scheduleClose(cx);
    if (this.hoverId === id) return;
    /** @param {Context} cx */
    const show = (cx) => { this.hoverId = id; cx.notify(); };
    if (this.hoverId) show(cx); else this.openTask = cx.timer.after(400, show);
  }

  /** @param {Context} cx */
  scheduleClose(cx) {
    this.closeTask?.cancel();
    this.closeTask = cx.timer.after(300, (cx) => {
      if (this.cardHovered) return;
      const next = this.pointerRow ?? null;
      if (next === this.hoverId) return;
      this.hoverId = next; cx.notify();
    });
  }

  /** @param {string} text @param {Color} color @param {Color} [bg] */
  chip(text, color, bg) {
    // The ellipsis needs a box of its own: a flex pill cuts its text in the middle of a letter.
    return div().flex_none().max_w(110).h(16).px(6).flex().items_center().rounded_full().bg(bg ?? `${color}26`).text_size(10.5).text_color(color).child(div().min_w(0).truncate().child(text));
  }

  // A choice on one line: what is chosen, and the others in a menu, which a press outside closes.
  /**
   * @template {string | number} V
   * @param {Theme} t
   * @param {"project" | "scope"} id
   * @param {[V, string, number?][]} options [value, label, count]
   * @param {V} current
   * @param {(value: V, cx: Context) => void} pick
   */
  menu(t, id, options, current, pick) {
    const open = this.openMenu === id, label = options.find(([value]) => value === current)[1];
    const trigger = h_flex().id(`ghp-menu-${id}`).min_w(0).gap(4).items_center().cursor_pointer().tooltip(label).hover((s) => s.text_color(t.foreground))
      .on_hover((over) => { if (over) this.overMenu = id; else if (this.overMenu === id) this.overMenu = null; })
      .on_click((_e, cx) => { this.openMenu = id; cx.notify(); })
      .child(div().min_w(0).truncate().child(label))
      .child(icon("chevron-down", t.dim, 11));
    const list = () => v_flex().id(`ghp-choices-${id}`).w(220).p(4).gap(2).rounded(10).bg(t.popover ?? t.chrome).border_1().border_color(t.border).shadow_lg().text_size(11.5).text_color(t.foreground)
      // It comes before what is under the pointer, anywhere in the window. In the panel the press ends here, so it acts on
      // nothing else (on the other menu's button, it opens that one); elsewhere it goes on, to the terminal it focuses.
      .on_mouse_down_out((_e, cx) => { if (this.overPanel) cx.stop_propagation(); this.openMenu = this.overMenu === id ? null : this.overMenu; cx.notify(); })
      .children(options.map(([value, text, count]) => h_flex().id(`ghp-${id}-${value}`).h(26).px(8).gap(8).items_center().rounded(7).cursor_pointer()
        .when(value === current, (el) => el.bg(`${t.accent}1f`))
        .hover((s) => s.bg(t.hover))
        .on_click((_e, cx) => { this.openMenu = null; pick(value, cx); })
        .child(div().flex_1().min_w(0).truncate().child(text))
        .when(count != null, (el) => el.child(div().flex_none().font_family(MONO).text_size(10.5).text_color(t.dim).child(String(count))))));
    return Popup.new(`ghp-dd-${id}`, trigger).min_w(0).anchor(id === "scope" ? "top_right" : "top_left").when(open, (el) => el.content(list()));
  }

  // Past six ready ones, five, then the count of the rest, which a click lists in place.
  /**
   * @template T
   * @param {Theme} t
   * @param {string} group
   * @param {T[]} items
   * @param {(item: T) => Element} row
   * @returns {Element[]}
   */
  rows(t, group, items, row) {
    if (group !== "ready" || this.unfolded || items.length <= READY_SHOWN + 1) return items.map(row);
    const shown = items.slice(0, READY_SHOWN).map(row), at = this.nav.length;
    /** @param {Context} cx */
    const unfold = (cx) => { this.unfolded = true; if (this.lit === "more") this.lit = at; cx.notify(); };
    return [...shown,
      this.reach(t, "more", unfold, h_flex().id("ghp-more").h(24).px(6).gap(6).items_center().rounded(7).text_size(11.5).text_color(t.dim).cursor_pointer().hover((s) => s.bg(t.hover))
        .on_click((_e, cx) => unfold(cx))
        .child(icon("chevron-down", t.dim)).child(tr("list.more", { n: items.length - READY_SHOWN })))];
  }

  /** @param {Theme} t @param {Item} it @param {Record<string, Kind>} kinds @param {Project} p
   * @param {boolean} added entered the sprint after its start */
  card(t, it, kinds, p, added) {
    // A row may cut its person, or leave it out.
    const who = it.who && !it.fields.some(([, v]) => v === it.who);
    const kind = it.type === "PULL_REQUEST" ? "git-pull-request" : it.type === "DRAFT_ISSUE" ? "pencil" : "circle-dot";
    const statusColor = (p.statuses.find((s) => s.name === it.status) ?? {}).color;
    /** @param {[string, string, string | null]} field */
    const value = ([, v, color]) => (color ? this.chip(v, tone(t, color)) : div().min_w(0).text_size(11.5).text_color(t.foreground).child(v));
    /** @param {string} name @param {Element} el */
    const line = (name, el) => h_flex().gap(8).items_start().min_h(18)
      .child(div().w(92).flex_none().text_size(11.5).text_color(t.dim).child(name))
      .child(h_flex().flex_1().min_w(0).child(el));
    const fields = it.fields.length ? it.fields : /** @type {Item["fields"]} */ ([["Status", it.status ?? tr("card.noStatus"), statusColor]]);
    // The sprint's own field says since when.
    const lines = fields.map((f) => line(f[0], value(added && f[0] === p.phase.field ? [f[0], tr("card.added", { sprint: f[1], date: shortDate(new Date(it.added)) }), f[2]] : f)));
    const age = ageOf(kinds[it.status], it.since, Date.now());
    // Under the status it dates.
    if (age !== null) lines.splice(fields.findIndex(([name]) => name === "Status") + 1, 0, line(tr("card.since"), div().text_size(11.5).text_color(t.ansi3)
      .child(tr("card.sinceValue", { age: tr("time.d", { n: age }), date: shortDate(new Date(it.since)) }))));
    if (who) lines.push(line(tr("card.who"), value(["", it.who, null])));
    if (kinds[it.status] === "blocked" && it.blockers?.length) lines.push(line(tr("card.waits"), v_flex().min_w(0).gap(2).text_size(11.5).text_color(t.foreground)
      .children(it.blockers.map((b) => div().min_w(0).whitespace_normal().child(blockerName(b, it.repo))))));
    return v_flex().w(300).p(12).gap(4).rounded(14).bg(t.popover ?? t.chrome).border_1().border_color(t.border).shadow_lg().text_color(t.foreground)
      .child(h_flex().gap(6).items_center().text_size(11).text_color(t.dim)
        .child(icon(kind, t.dim))
        .child(div().font_family(MONO).child(it.n ? `#${it.n}` : tr("card.draft")))
        .when(Boolean(it.repo && it.repo !== this.data?.repo), (el) => el.child(div().truncate().child(it.repo)))
        .child(div().flex_1())
        .when(Boolean(it.updated), (el) => el.child(div().flex_none().child((Date.now() - Date.parse(it.updated) < 60000 ? tr("card.updatedNow") : tr("card.updated", { ago: ago(Date.parse(it.updated)) }))))))
      .child(div().text_size(13).font_semibold().mt(2).mb(6).child(it.title))
      .children(lines);
  }

  // In the browser "Rules by folder" picks for the repository's folder and machine.
  /** @param {Context} cx @param {string | null | undefined} url */
  open(cx, url) {
    if (!url || !safeUrl(url)) return;
    const { folder, machine } = this.context() ?? {};
    cx.spawn(async (cx) => openLink(url, { kind: "all", folder, machine }, () => cx.open_url(url)));
  }

  /** @param {Theme} t @param {Item} it @param {Project} p @param {Color} color @param {boolean} out not in the current sprint @param {number | null} age days in its status, past the threshold
   * @param {NonNullable<Item["blockers"]>} waits what a blocked item waits for */
  row(t, it, p, color, out, age, waits) {
    const id = `${p.number}-${it.n ?? it.title}`;
    /** @param {Context} cx */
    const go = (cx) => this.open(cx, it.url);
    const title = div().min_w(0).truncate().text_size(12).text_color(it.n ? t.foreground : t.dim).when(!it.n, (el) => el.italic()).child(it.title);
    return this.reach(t, it.url ?? id, go, h_flex().id(`ghp-row-${id}`).h(waits.length ? 40 : 26).px(6).gap(7).items_center().rounded(7).cursor_pointer().hover((s) => s.bg(t.hover))
      .on_hover((h, cx) => this.hoverRow(id, h, cx))
      .on_click((_e, cx) => go(cx))
      .child(div().size(8).flex_none().rounded_full().bg(color))
      .child(div().w(26).flex_none().font_family(MONO).text_size(10.5).text_color(t.dim).child(it.n ? `#${it.n}` : ""))
      .child(v_flex().flex_1().min_w(0).child(title)
        .when(Boolean(waits.length), (el) => el.child(h_flex().min_w(0).gap(4).text_size(11).text_color(t.dim)
          .children([
            div().min_w(0).truncate().child(tr("row.waits", { what: blockerName(waits[0], it.repo) })),
            waits.length > 1 && div().flex_none().child(`+${waits.length - 1}`),
          ].filter(Boolean)))))
      .when(out, (el) => el.child(div().flex_none().text_size(10.5).text_color(t.dim).child(tr("row.out"))))
      .when(age !== null, (el) => el.child(div().flex_none().font_family(MONO).text_size(10.5).text_color(t.ansi3).child(tr("time.d", { n: age }))))
      .when(Boolean(it.who) && !this.narrow, (el) => el.child(this.chip(it.who, t.muted, `${t.foreground}12`).max_w(64))));
  }

  /** @param {string} label @param {number} n @param {Color} c */
  groupHead(label, n, c) {
    return h_flex().h(22).px(6).gap(6).items_center().text_size(10.5).font_bold().text_color(c).child(label.toUpperCase())
      .child(div().px(6).rounded_full().bg(`${c}26`).text_color(c).child(String(n)));
  }

  // GitHub / Private, in the header. Without a project there is only Private, selected: a click hides the tasks, another shows them.
  /** @param {Theme} t @param {boolean} priv @param {boolean} alone @param {boolean} tight */
  tabs(t, priv, alone, tight) {
    const b = this.backlog;
    /** @param {boolean} on @param {boolean} toPrivate */
    const tab = (on, toPrivate) => h_flex().id(`ghp-tab-${toPrivate ? "private" : "github"}`).flex_none().h(18).px(tight ? 4 : 7).gap(4).items_center().rounded(5).text_size(11).font_semibold()
      .when(on, (el) => el.bg(`${t.accent}33`).text_color(t.foreground))
      .when(!on, (el) => el.text_color(t.dim).hover((s) => s.text_color(t.foreground)))
      .when(!on || alone, (el) => el.cursor_pointer().on_click((_e, cx) => { this.hid = !(toPrivate && !on); this.showPrivate(!this.hid); cx.notify(); }));
    return h_flex().flex_none().gap(2).p(1).rounded(7).bg(`${t.foreground}0d`)
      .children([
        ...(alone ? [] : [tab(!priv, false).child("GitHub")]),
        tab(priv, true).child(b.leak ? icon("triangle-alert", t.ansi3, 11) : icon("lock", priv ? t.foreground : t.dim, 11)).child(tr("private.tab"))
          // The answers waited for: the only thing of the file that shows before the click.
          .when(b.at !== undefined && b.groups.answer.length > 0, (el) => el.child(div().px(tight ? 4 : 5).h(14).flex().items_center().rounded_full().bg(t.accent)
            .font_family(MONO).text_size(10.5).font_bold().text_color(t.accent_foreground ?? t.background).child(String(b.groups.answer.length)))),
      ]);
  }

  /** @param {Theme} t @param {Color} color @param {string} title @param {string} [text] @param {{ report?: import("./error-report.js").ErrorCard, tip?: string }} [o] report: what failed */
  note(t, color, title, text, o) {
    return dialogKit(t, { close: () => {}, esc: "", toClose: "", closeTip: "" }).message(color, color === t.blocked ? "failed" : "warning", title, text, o).mx(2).my(2);
  }

  // The goal of the file's first section, in the place of its words, which the tooltip keeps.
  /** @param {Theme} t @param {import("./backlog.js").Goal} goal */
  privateGoal(t, goal) {
    const words = tr(goal.sprint ? "private.sprint" : "private.next");
    return h_flex().id("ghp-goal").mx(6).mt(2).px(9).py(8).rounded(9).bg(`${t.foreground}08`).gap(6).items_center().text_size(11.5)
      .tooltip([words, goal.text].filter(Boolean).join(" · "))
      .child(icon("flag", t.accent, 13))
      .child(div().min_w(0).truncate().font_semibold().child(goal.text || words))
      .child(div().flex_none().ml(4).font_family(MONO).text_size(10.5).child(tr("private.left", { n: goal.left })));
  }

  /** @param {Theme} t @returns {{ out: Element[], list: Element[], foot: Element | null }} */
  privateBody(t) {
    const b = this.backlog, on = this.context()?.machine;
    const out = [h_flex().h(22).px(6).gap(6).items_center().text_size(11).text_color(t.dim).child(icon("lock", t.dim))
      .child(div().flex_1().min_w(0).truncate().child(on ? tr("private.on", { machine: on }) : tr("private.here")))];
    if (b.leak) out.push(this.note(t, t.ansi3, tr("private.leak"), tr(`private.${b.leak}`, { file: FILE })));
    if (b.error === "big") out.push(this.note(t, t.blocked, tr("private.big"), tr("private.bigText"), { report: backlogReport(b) }));
    else if (b.error === "away" && on) out.push(this.note(t, t.ansi3, tr("private.away", { machine: on }), b.at && tr("private.readAt", { time: hhmm(b.at) }), { report: backlogReport(b) }));
    else if (b.error) out.push(this.note(t, t.blocked, tr("private.failed"), b.why, { report: backlogReport(b) }));
    if (b.toFix) out.push(h_flex().id("ghp-unreadable").h(24).px(6).gap(6).items_center().rounded(7).text_size(11.5).text_color(t.ansi3).cursor_pointer().hover((s) => s.bg(t.hover))
      .on_click(() => this.openBacklog()).child(icon("triangle-alert", t.ansi3)).child(tr("private.toFix", { n: b.toFix })));
    if (b.goal && b.open) out.push(this.privateGoal(t, b.goal));
    /** @type {Element[]} */
    const list = [];
    let room = MAX_ROWS;
    for (const g of PRIVATE_GROUPS) {
      const tasks = b.groups[g];
      if (!tasks.length || !room) continue;
      list.push(this.groupHead(tr(`group.${g}`), tasks.length, groupTone(t, g)), ...this.rows(t, g, tasks.slice(0, room), (it) => this.privateRow(t, it, groupTone(t, g))));
      room = Math.max(0, room - tasks.length);
    }
    if (b.open > MAX_ROWS) list.push(note(t, tr("private.more", { n: b.open - MAX_ROWS })));
    if (!b.open && b.at !== undefined) list.push(note(t, tr(b.done ? "list.allDone" : "private.none"), b.done > 0));
    return { out, list, foot: b.done ? div().h(24).px(6).flex().items_center().text_size(11).text_color(t.dim).child(tr("private.done", { n: b.done })) : null };
  }

  /** @param {Theme} t @param {PrivateTask} it @param {Color} color */
  privateRow(t, it, color) {
    const id = `private-${it.line}`, url = it.issue && issueUrl(this.url, it.issue), age = seenAge(it);
    let under = it.state === "blocked" || groupOf(it) === "answer" ? it.text : "";
    if (it.fix) under = tr(`private.fix.${it.fix}`, { ref: it.ref });
    // Keyed by what it says, not by its line: the lit task stays lit when lines are added.
    return this.reach(t, `${it.id} ${it.title}`, () => this.openBacklog(), h_flex().id(`ghp-row-${id}`).h(under ? 40 : 26).px(6).gap(7).items_center().rounded(7).cursor_pointer().hover((s) => s.bg(t.hover))
      .on_hover((h, cx) => this.hoverRow(id, h, cx))
      .on_click(() => this.openBacklog())
      .child(div().size(8).flex_none().rounded_full().bg(color))
      .child(div().min_w(26).flex_none().font_family(MONO).text_size(10.5).text_color(t.dim).child(it.id))
      .child(v_flex().flex_1().min_w(0)
        .child(div().truncate().text_size(12).child(it.title))
        .when(Boolean(under), (el) => el.child(div().truncate().text_size(11).text_color(it.fix ? t.ansi3 : t.dim).child(under))))
      .when(it.state === "review", (el) => el.child(div().flex_none().text_size(10.5).text_color(t.accent).child(tr("private.review"))))
      .when(Boolean(it.issue) && !this.narrow, (el) => el.child(div().id(`ghp-issue-${id}`).flex_none().font_family(MONO).text_size(10.5).text_color(url ? t.accent : t.dim)
        .when(Boolean(url), (x) => x.hover((s) => s.underline()).on_click((_e, cx) => { cx.stop_propagation(); this.open(cx, url); })).child(`#${it.issue}`)))
      .when(age !== null, (el) => el.child(div().flex_none().font_family(MONO).text_size(10.5).text_color(t.ansi3).child(tr("time.dPlus", { n: age }))))
      // A narrow row leaves its issue and its agent to the card, never the person.
      .when(Boolean(it.who) && (!this.narrow || isYou(it.who)), (el) => el.child(this.chip(it.who, t.muted, `${t.foreground}12`).max_w(64))));
  }

  /** @param {Theme} t @param {PrivateTask} it */
  privateCard(t, it) {
    const group = groupOf(it), answer = group === "answer", age = seenAge(it);
    /** @param {string} name @param {Element} value */
    const line = (name, value) => h_flex().gap(8).items_start().min_h(18).child(div().w(92).flex_none().text_size(11.5).text_color(t.dim).child(name)).child(h_flex().flex_1().min_w(0).child(value));
    /** @param {string} text @param {Color} [tone] */
    const words = (text, tone = t.foreground) => div().min_w(0).text_size(11.5).whitespace_normal().text_color(tone).child(text);
    return v_flex().w(300).p(12).gap(4).rounded(14).bg(t.popover ?? t.chrome).border_1().border_color(t.border).shadow_lg().text_color(t.foreground)
      .child(h_flex().gap(6).items_center().text_size(11).text_color(t.dim)
        .child(icon("lock", t.dim)).child(div().font_family(MONO).child(it.id)).child(div().flex_1()).child(tr("private.tab")))
      .child(div().text_size(13).font_semibold().mt(2).mb(6).whitespace_normal().child(it.title))
      .child(line(tr("private.state"), this.chip(tr(answer ? "group.answer" : `state.${it.state}`), groupTone(t, group))))
      .children([
        it.text && line(tr(it.state === "blocked" && !answer ? "private.why" : "private.what"), words(it.text)),
        age !== null && line(tr("card.since"), words(tr("card.atLeast", { n: age }))),
        it.fix && line(tr("private.fixName"), words(tr(`private.fix.${it.fix}`, { ref: it.ref }), t.ansi3)),
        it.who && line(tr("private.agent"), words(it.who)),
        it.issue && line(tr("private.issue"), words(`#${it.issue}`)),
        line(tr("private.line"), words(String(it.line))),
      ].filter(Boolean));
  }

  // In the file viewer, beside the focused pane, as the file tree does; one already open in this tab is replaced.
  // ponytail: it opens at the top of the file, the viewer can't go to a line yet
  openBacklog() {
    const all = panes(), cur = shownPane();
    const target = cur?.mod !== "file-viewer" ? cur : all.find((p) => p.tab === cur.tab && p.mod !== "file-viewer");
    if (!target) return;
    for (const v of all.filter((p) => p.mod === "file-viewer" && p.tab === cur.tab)) run("pane.close", { pane: v.pane });
    run("pane.split", { direction: "right", pane: target.pane, mod: "file-viewer", props: { file: `${this.backlog.root}/${this.backlog.file}`, on: this.context()?.machine ?? null } });
  }

  // One card over the list: the sprint, else the Phase/Milestone, else the whole board.
  /** @param {Theme} t @param {PhaseLine | null} phase @param {Board} board */
  goal(t, phase, board) {
    const total = board.bar.reduce((sum, [, n]) => sum + n, 0), done = board.bar[0][1];
    const line = phase ?? { title: tr("progress.title"), sub: "", done, total };
    const milestone = Boolean(phase) && !phase.sprint;
    const colors = { done: t.ansi2, accept: groupTone(t, "accept"), progress: groupTone(t, "progress"), blocked: groupTone(t, "blocked"), ready: groupTone(t, "ready"), backlog: t.dim };
    const words = phase?.sprint && !this.narrow;
    const added = phase?.added ?? [];
    const which = added.slice(0, ADDED_NAMED).map((it) => (it.n ? `#${it.n}` : it.title)).join(", ") + (added.length > ADDED_NAMED ? "…" : "");
    const count = div().flex_none().font_family(MONO).text_size(10.5).child(words ? tr("progress.done", { done: line.done, total: line.total }) : `${line.done} / ${line.total}`);
    const left = line.left != null ? div().flex_none().text_size(11).text_color(line.left <= 2 && line.done < line.total ? t.ansi3 : t.dim)
      .child(tr(this.narrow ? "time.d" : "phase.left", { n: line.left })) : null;
    let bar = null;
    if (milestone) bar = div().h(4).rounded(2).bg(`${t.foreground}0d`).child(div().h(4).rounded(2).bg(t.accent).w(`${Math.max(2, Math.round(100 * line.done / Math.max(1, line.total)))}%`));
    else if (total) bar = h_flex().h(4).gap(2).rounded(2).overflow_hidden().bg(`${t.foreground}0d`)
      .children(board.bar.filter(([, n]) => n).map(([kind, n]) => div().h(4).flex_grow(n).flex_basis(0).bg(colors[kind])));
    return v_flex().id("ghp-goal").mx(6).mt(2).px(9).py(8).rounded(9).bg(`${t.foreground}08`).gap(7)
      .when(Boolean(phase), (el) => el.tooltip([line.title, line.sub, ...(added.length ? [tr("phase.added", { which })] : [])].join(" · ")))
      .child(h_flex().gap(6).items_center().text_size(11.5)
        .children([
          icon("flag", t.accent, 13),
          div().min_w(0).truncate().font_semibold().child(line.title),
          milestone ? div().min_w(0).truncate().text_color(t.dim).child(line.sub) : count,
          added.length > 0 && div().flex_none().font_family(MONO).text_size(10.5).text_color(t.muted).child(`+${added.length}`),
          div().flex_1(),
          milestone ? count : left,
        ].filter(Boolean)))
      .children([bar].filter(Boolean));
  }

  /** @param {Theme} t @param {Data} d @returns {Body} */
  body(t, d) {
    const repo = d.repo;
    const projects = d.projects;
    const p = projects.find((x) => x.number === this.config.project[repo]) ?? projects[0];
    const kinds = statusKinds(p.statuses);
    const repos = new Set(p.items.map((it) => it.repo).filter(Boolean));
    const all = repos.size > 1 && this.config.scope[repo] === "all";
    const items = all ? p.items : p.items.filter((it) => !it.repo || it.repo === repo);
    const phase = phaseOf(p, kinds, items), sprint = phase?.sprint;
    const board = boardOf(kinds, items, sprint);
    /** @type {Element[]} */
    const out = [];
    /** @param {"project" | "scope"} field @param {number | string} value @param {Context} cx */
    const pick = (field, value, cx) => { this.unfolded = false; this.save(/** @type {Partial<Config>} the value fits its field: a number for project, "repo" | "all" for scope */ ({ [field]: { [repo]: value } })); cx.notify(); };
    // One line for both, when there is a choice, or when the tabs leave the header no room for the project's title.
    const where = Boolean(this.backlog) || projects.length > 1 || repos.size > 1;
    if (where) out.push(h_flex().h(22).px(6).gap(6).items_center().text_size(11).text_color(t.dim)
      .children([
        icon("square-kanban", t.dim),
        projects.length > 1 ? this.menu(t, "project", projects.map((x) => [x.number, x.title]), p.number, (v, cx) => pick("project", v, cx))
          : div().id("ghp-project").min_w(0).truncate().tooltip(p.title).child(p.title),
        repos.size > 1 && div().flex_1(),
        repos.size > 1 && this.menu(t, "scope", [["repo", tr("scope.repo"), p.items.filter((it) => !it.repo || it.repo === repo).length], ["all", tr("scope.all"), p.items.length]],
          all ? "all" : "repo", (v, cx) => pick("scope", v, cx)).flex_none(),
      ].filter(Boolean)));
    out.push(this.goal(t, phase, board));
    out.push(div().h(1).mx(6).mt(4).mb(2).bg(`${t.foreground}14`));
    const order = Object.fromEntries(p.statuses.map((s, i) => [s.name, i]));
    /** @type {Element[]} */
    const list = [];
    let listed = 0;
    for (const g of GROUPS) {
      // The one status to accept names its group itself.
      const own = g === "accept" ? p.statuses.filter((s) => kinds[s.name] === g) : [];
      const label = own.length === 1 ? own[0].name : tr(`group.${g}`);
      const group = board.groups[g].sort((a, b) => (order[b.status] ?? 0) - (order[a.status] ?? 0));
      if (!group.length) continue;
      listed += group.length;
      const c = groupTone(t, g);
      list.push(this.groupHead(label, group.length, c));
      list.push(...this.rows(t, g, group, (it) => this.row(t, it, p, tone(t, (p.statuses.find((s) => s.name === it.status) ?? {}).color), Boolean(sprint) && it.phaseId !== sprint, ageOf(g, it.since, Date.now()), g === "blocked" ? it.blockers ?? [] : [])));
    }
    const rest = p.statuses.filter((s) => kinds[s.name] === "backlog").map((s) => /** @type {[string, number]} */ ([s.name, items.filter((it) => it.status === s.name && !isDone(kinds, it)).length])).filter(([, n]) => n);
    const none = items.filter((it) => !it.status && !isDone(kinds, it)).length;
    let parts = [...(board.readyOut ? [tr("rest.readyOut", { n: board.readyOut })] : []), ...rest.map(([s, n]) => tr("rest.inStatus", { n, status: s })), ...(none ? [tr("rest.noStatus", { n: none })] : [])];
    const named = parts.join(", ");
    // A narrow panel has no room to name them.
    if (this.narrow && parts.length > 1) parts = [tr("rest.more", { n: rest.reduce((sum, [, n]) => sum + n, board.readyOut + none) })];
    /** @type {Element | null} */
    let foot = null;
    const over = Boolean(sprint) && phase.total > 0 && phase.done === phase.total;
    if (!listed && (over || !parts.length)) list.push(note(t, tr(over ? "list.sprintDone" : "list.allDone"), true));
    if (parts.length) foot = div().id("ghp-rest").h(24).px(6).flex().items_center().text_size(11).text_color(t.dim).cursor_pointer()
      .hover((s) => s.text_color(t.foreground)).on_click((_e, cx) => this.open(cx, p.url)).tooltip(named)
      .child(div().min_w(0).truncate().child(tr("rest.onGithub", { parts: parts.join(", ") })));
    return { p, kinds, items, added: phase?.added ?? [], where, out, list, foot };
  }

  /** @param {Partial<Config>} change what was just chosen or learnt */
  save(change) {
    this.config = mergeConfig(this.config, change);
    saveChoices(BLOCK, (kept) => ({ ...kept, ...mergeConfig(mergeConfig(this.config, kept), change) }));
  }

  /** @param {Context} cx */
  render(cx) {
    const t = /** @type {Theme} */ (theme());
    const ctx = this.context();
    const key = ctx ? `${ctx.machine ?? ""}|${ctx.folder}` : "";
    if (!checking()) this.arrive(cx, ctx);
    if (key !== this.key && !checking()) this.load(cx, false);
    const d = this.data, priv = this.isPrivate();
    const scope = d?.error === "scope", auth = d?.error === "auth";
    const has = Boolean(d?.projects?.length);
    const alone = Boolean(this.backlog) && this.alone;
    const at = alone && !priv ? null : this.shownAt();
    this.agoShown = at && ago(at);
    const stale = priv ? this.backlog.error : d?.stale;
    const readAt = at && (stale && !priv ? tr("header.staleTip", { time: hhmm(at), failed: hhmm(d.failedAt), error: d.stale }) : tr("header.updatedAt", { time: hhmm(at) }));
    const busy = priv ? this.reading.has(ctx?.machine ?? null) : this.loading, tight = Boolean(this.backlog) && this.narrow;
    this.busyShown = busy;
    this.nav = [];
    const noTime = Boolean(this.backlog) && !this.timeFits;
    const time = at && !noTime ? div().id("ghp-updated").flex_none().w(COUNTER_W).flex().justify_end().font_family(MONO).text_size(10.5).text_color(stale ? t.ansi3 : t.dim)
      .tooltip(readAt).child(ago(at)) : null;
    /** @param {string} [title] */
    const header = (title) => h_flex().px(tight ? 0 : 4).h(20).items_center().gap(tight ? 2 : 6).cursor_grab().on_mouse_down("left", (e) => dragPress(BLOCK, tr("header.title"), e))
      .child(div().min_w(0).truncate().text_size(13).font_bold().child(tr("header.title")))
      // With the tabs, the time has what the rest leaves: that room's width doesn't depend on whether it is drawn there.
      .children((this.backlog
        ? [this.tabs(t, priv, alone, tight),
          h_flex().id("ghp-room").flex_1().min_w(0).overflow_hidden().justify_end()
            .on_size_change((size, cx) => { const fits = unzoomed(size.width) >= COUNTER_W; if (fits !== this.timeFits) { this.timeFits = fits; cx.notify(); } })
            .children([time].filter(Boolean))]
        : [div().flex_1().min_w(0).truncate().font_family(MONO).text_size(10.5).text_color(t.dim).child(title ?? ""), time]).filter(Boolean))
      .child(div().id("ghp-refresh").px(tight ? 1 : 2).cursor_pointer().tooltip(noTime && at ? `${tr("header.refresh")} · ${readAt}` : tr("header.refresh"))
        .on_click((_e, cx) => { if (priv) this.readBacklog(cx, true); if (!priv || alone) this.load(cx, true); cx.notify(); })
        .child(svg(`state-icons/${busy ? "refreshing" : "refresh"}.svg`).size(12).flex_none().text_color(busy ? t.working : noTime && stale ? t.ansi3 : t.dim)))
      .when(priv, (el) => el.child(div().id("ghp-file").px(tight ? 1 : 2).cursor_pointer().tooltip(tr("private.open")).on_click(() => this.openBacklog()).child(icon("file-text", t.dim, 13))))
      .when(Boolean(view?.p?.url), (el) => el.child(div().id("ghp-open").px(tight ? 1 : 2).cursor_pointer().tooltip(tr("header.open"))
        .on_click((_e, cx) => this.open(cx, view.p.url)).child(icon("external-link", t.dim, 13))));
    /** @type {Body | null} */
    let view = null;
    /** @type {Element[]} */
    let content;
    /** @type {Element[] | null} */
    let list = null;
    /** @type {Element | null} */
    let foot = null;
    if (priv) {
      const body = this.privateBody(t);
      content = [header(), ...body.out];
      list = body.list;
      foot = body.foot;
    } else if (has) {
      view = this.body(t, d);
      content = [header(view.where ? "" : view.p.title), ...view.out];
      list = view.list;
      foot = view.foot;
      if (this.kept && Date.now() - this.loadedAt > OLD_MS) [...view.out, ...list, foot].forEach((el) => el?.opacity(0.55));
    } else if (scope) {
      const cmd = "gh auth refresh -h github.com -s read:project";
      content = [header(""), v_flex().px(6).py(4).gap(8)
        .child(h_flex().gap(7).items_center().text_size(12).font_semibold().text_color(t.ansi3).child(icon("triangle-alert", t.ansi3, 14)).child(tr("auth.scopeTitle")))
        .child(div().px(8).py(6).rounded(7).bg(`${t.foreground}0d`).font_family(MONO).text_size(10.5).child(cmd))
        .child(h_flex().id("ghp-copy").gap(6).items_center().self_start().h(26).px(10).rounded(7).bg(`${t.accent}33`).text_size(11.5).font_semibold().cursor_pointer()
          .on_click((_e, cx) => cx.write_to_clipboard(cmd)).child(icon("copy", t.foreground)).child(tr("auth.copy")))];
    } else if (auth) {
      // ponytail: the terminal opens in the current space, which may be another machine than the one gh runs on
      content = [header(""), v_flex().px(6).py(4).gap(8)
        .child(h_flex().gap(7).items_center().text_size(12).font_semibold().text_color(t.ansi3).child(icon("triangle-alert", t.ansi3, 14)).child(tr("auth.title")))
        .child(div().text_size(11.5).line_height("16px").whitespace_normal().text_color(t.muted).child(tr("auth.text")))
        .child(h_flex().id("ghp-login").gap(6).items_center().self_start().h(26).px(10).rounded(7).bg(`${t.accent}33`).text_size(11.5).font_semibold().cursor_pointer()
          .on_click(() => run("terminal.open", { argv: LOGIN, place: "down", name: tr("auth.terminal") })).child(icon("log-in", t.foreground)).child(tr("auth.login")))];
    } else if (d?.failed && (this.backlog || this.github)) { // neither: the block is about to hide
      const limited = /rate limit/i.test(d.failed);
      content = [header(d.repo ?? ""), this.note(t, t.ansi3, limited ? tr("error.limited") : tr("error.readFailed"), limited ? tr("error.limitText") : d.failed,
        { tip: d.failed, report: { where: "Project", what: "The project can't be read", error: d.failed, output: d.output } })];
    } else if (alone) {
      content = [header(), h_flex().h(26).px(6).gap(6).items_center().text_size(11.5).text_color(t.dim).child(icon("circle-dot", t.dim)).child(tr(issueUrl(this.url, 1) ? "private.noProject" : "private.notGithub"))];
    } else content = [header(""), div().px(6).h(22).flex().items_center().text_size(11.5).text_color(t.dim).child(tr("loading"))];
    let card = null;
    if ((view || priv) && this.hoverId) {
      const it = view?.items.find((x) => `${view.p.number}-${x.n ?? x.title}` === this.hoverId);
      const task = priv && PRIVATE_GROUPS.map((g) => this.backlog.groups[g].find((x) => `private-${x.line}` === this.hoverId)).find(Boolean);
      if (it || task) card = div().id("ghp-card").pr(8).on_hover((h, cx) => { this.cardHovered = h; if (!h) this.scheduleClose(cx); }).child(it ? this.card(t, it, view.kinds, view.p, view.added.includes(it)) : this.privateCard(t, task));
    }
    this.listed = list ?? [];
    const corner = Popup.new("ghp-popup", div().size(0)).absolute().top(0).left(0).anchor("top_right").when(Boolean(card), (el) => el.content(card));
    return v_flex().id("ghp-root").on_mouse_move((e) => dragOver(BLOCK, e)).on_hover((over) => { this.overPanel = over; })
      .on_size_change((size, cx) => { const narrow = unzoomed(size.width) < NARROW; if (narrow !== this.narrow) { this.narrow = narrow; cx.notify(); } }).size_full().min_h(0).rounded(13).overflow_hidden().bg(islandFill(t.chrome)).border_1().border_color(t.border).text_color(t.foreground)
      .px(10).pt(10).pb(6).gap(2)
      .when(this.keyed, (el) => el.track_focus(this.handle).key_context(KEYS).on_key_down((e, cx) => this.press(e, cx))
        .on_action("gh_project_next", (_e, cx) => this.press({ keystroke: "down" }, cx)).on_action("gh_project_prev", (_e, cx) => this.press({ keystroke: "up" }, cx))
        .border_color(t.accent))
      .children(content.map((el) => el.flex_none()))
      .when(Boolean(list), (el) => el.child(v_flex().id("ghp-list").flex_1().min_h(0).overflow_y_scroll().track_scroll(this.scroll)
        .on_scroll_wheel((_e, cx) => { if (this.hoverId) { this.hoverId = null; this.pointerRow = null; cx.notify(); } })
        .children(list.map((x) => x.flex_none()))))
      .when(Boolean(foot), (el) => el.child(foot.flex_none()))
      .child(corner);
  }
}
