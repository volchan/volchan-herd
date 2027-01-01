// The Agents window without its screen: what a permission request shows, which agent it belongs to, and what a key or a
// click may do with it. main.js draws it; requests.check.mjs runs it. No import.
// All of a request comes from the agent, or from a machine that may lie: nothing here trusts it.

/** @typedef {{ id: string, terminal: string, since: number, tool: string, input: Record<string, unknown>, cwd: string }} Request as herdr-ask --list gives it */
/** @typedef {"waiting" | "done" | "working" | "idle"} Group */
/** @typedef {{ address: string, group: Group }} Row */
/** @typedef {{ name: string } | { text: string, more: boolean }} Line a field's name, or one row of its text; more: the row before goes on */
/** @typedef {{ width: number, height: number }} Size in px */
/** @typedef {{ offset: number, viewport: number, content: number, whole?: boolean }} Place where a scroll area is, in px; whole: none of it is past an edge of the app */
/** @typedef {"allow" | "deny"} Act */

export const GROUPS = /** @type {const} */ (["waiting", "done", "working", "idle"]);
/** A button does nothing this long after its request comes on screen: the click was meant for what was there before. */
export const SETTLE_MS = 500;
/** A request of more rows is for the terminal: nobody reads it here. */
export const MOST_ROWS = 2000;
// Claude Code asks, then tells Herdr that it waits: herdr-ask leaves it as long.
const BEFORE_MS = 10000;
/** What the agent says stands above its command on one line: no second one that reads as the window's own words. */
const SAID_MAX = 70;
/** Herdr's core takes 2 KB of it at most: this bounds what another machine's may send. */
const HEARD_MAX = 2000;
/** herdr-ask holds 64 KB. A machine that sends more would keep this window busy past what Herdr lets a mod run. */
const MOST_CHARS = 100_000;

// Everything that leaves no mark of its own or moves the others: controls, writing directions, zero width, odd spaces, then
// the letters written from right to left, which swap what stands on their two sides.
const HIDDEN = /(?![ \n])[\p{C}\p{Z}\p{Default_Ignorable_Code_Point}\u2800\ufffc\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/gu;

/** Text as it is, hidden characters as codes: ⟨U+202E⟩. Lines stay; a tab is 4 spaces. @param {unknown} text @returns {string} */
export function visible(text) {
  const s = String(text).replace(/\t/g, "    ");
  if (/^[\n\x20-\x7e]*$/.test(s)) return s;
  return s.replace(HIDDEN, (c) => `⟨U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}⟩`);
}

/** Visible text cut in rows of at most cols columns, at a space when one is near. Nothing is left out. @param {string} text @param {number} cols @returns {{ text: string, more: boolean }[]} */
function rowsOf(text, cols) {
  /** @type {{ text: string, more: boolean }[]} */
  const rows = [];
  for (const line of text.split("\n")) {
    const chars = [...line];
    let from = 0, width = 0, space = 0;
    for (let i = 0; i < chars.length; i++) {
      const wide = chars[i] > "\u2e80" ? 2 : 1;
      if (width + wide > cols) {
        const to = space > from + cols * 0.6 ? space : i;
        rows.push({ text: chars.slice(from, to).join(""), more: from > 0 });
        from = to; i = to - 1; width = 0;
        continue;
      }
      width += wide;
      if (chars[i] === " ") space = i + 1;
    }
    rows.push({ text: chars.slice(from).join(""), more: from > 0 });
  }
  return rows;
}

/** @param {string} tool @returns {"run" | "change" | "tool"} */
export const kindOf = (tool) => (tool === "Bash" ? "run" : ["Edit", "MultiEdit", "Write", "NotebookEdit"].includes(tool) ? "change" : "tool");

/** What the agent says of its command, when it is short enough to stand above it. @param {Request} r @returns {string | null} */
export function saidOf({ tool, input }) {
  const said = kindOf(tool) === "run" && typeof input.description === "string" ? visible(input.description) : "";
  return said && said.length <= SAID_MAX && !said.includes("\n") ? said : null;
}

/**
 * All that the tool gets, whole: the command first and without a name, then each other field under its own, known or not.
 * @param {Request} r
 * @param {number} cols
 * @returns {Line[] | null} null: too long to be read here
 */
export function linesOf(r, cols) {
  const { command, ...rest } = r.input, bare = kindOf(r.tool) === "run" && typeof command === "string";
  /** @type {Line[]} */
  const lines = bare ? rowsOf(visible(command), cols) : [];
  for (const [name, value] of Object.entries(bare ? rest : r.input)) {
    if (name === "description" && saidOf(r) !== null) continue;
    lines.push(...rowsOf(visible(name), cols).map((row) => ({ name: row.text })), ...rowsOf(visible(typeof value === "string" ? value : JSON.stringify(value, null, 2)), cols));
    if (lines.length > MOST_ROWS) return null;
  }
  return lines.length > MOST_ROWS ? null : lines;
}

/** "Bash · git push origin main", for the list. @param {Request} r @returns {string} */
export function summary({ tool, input }) {
  const first = [kindOf(tool) === "run" && input.command, ...Object.values(input)].find((v) => typeof v === "string" && v.trim());
  return [tool, typeof first === "string" ? first.trim().split("\n")[0] : ""].filter(Boolean).map((s) => visible(s.slice(0, 200))).join(" · ");
}

/** What herdr-ask --list printed. An entry that isn't one is left out. @param {string} out @returns {Request[] | null} null: not its answer */
export function readList(out) {
  let list;
  try { list = JSON.parse(out).requests; } catch { return null; }
  if (!Array.isArray(list)) return null;
  const plain = (/** @type {unknown} */ x) => Boolean(x) && typeof x === "object" && !Array.isArray(x);
  return list.filter((r) => plain(r) && /^[0-9a-f]{32}$/.test(r.id) && typeof r.since === "number" && plain(r.input) && [r.id, r.terminal, r.tool, r.cwd].every((x) => typeof x === "string") && JSON.stringify(r).length <= MOST_CHARS);
}

// What askSh exits with when herdr-ask didn't run.
const NO_SCRIPT = 66, WINDOWS = 67;

/**
 * For sh -c: runs herdr-ask of the Herdr folder $1 ("": where a setup puts it) with the rest.
 * @param {string} nodeSh NODE_SH (open-url.js)
 */
export const askSh = (nodeSh) => `[ "$OS" = Windows_NT ] && exit ${WINDOWS}; unset CLAUDECODE; s="\${1:-$HOME/.config/herdr-app}/bin/herdr-ask"; shift; [ -f "$s" ] || exit ${NO_SCRIPT}; set -- node "$s" "$@"; ${nodeSh}`;

/** @typedef {{ why: "windows" | "setup" | "node" | "script", error: string }} Failure why: Windows has no request yet, there is no setup, no Node.js, or the script failed; error: for a report */
/**
 * Why no list came. "setup" is for another machine only: on this one, a script that is missing is a failure.
 * @param {{ code: number | null, stderr?: string }} r
 * @param {string} machine "": this one
 * @returns {Failure}
 */
export function failureOf({ code, stderr = "" }, machine) {
  // Node begins with a place in the code: the line of the error says more. Cut: the machine may send megabytes.
  const lines = stderr.slice(0, 5000).split("\n").map((l) => l.trim()).filter(Boolean), line = lines.find((l) => /Error\b/.test(l)) ?? lines[0];
  /** @type {Failure["why"]} */
  let why = "script";
  if (code === WINDOWS) why = "windows";
  else if (code === NO_SCRIPT && machine) why = "setup";
  // NODE_SH's own words, maybe after a warning of sh (a locale it lacks): sh gives the same code to a node that is there and can't
  // run, as one made for another Linux.
  else if (code === 127 && lines.includes("node: not found")) why = "node";
  return { why, error: [`herdr-ask --list: exit ${code}`, line].filter(Boolean).join(": ") };
}

/**
 * Why the question of an agent that waits doesn't show, no more than what is known.
 * @param {string | null} app what the agent says it is
 * @param {{ failure: Failure | null, answers: boolean } | undefined} machine what its machine said
 * @returns {Failure["why"] | "other" | "none" | "text"} other: not Claude Code; none: the list came, without it; text: unknown
 */
export function unreadOf(app, machine) {
  if (app !== "claude-code") return app ? "other" : "text";
  return machine?.failure?.why ?? (machine?.answers ? "none" : "text");
}

/**
 * What an agent that waits told Herdr of its question: its own words, maybe cut, so no request to answer.
 * @param {unknown} msg
 * @param {number} cols
 * @returns {Line[]} none: it said nothing
 */
export function heardOf(msg, cols) {
  const said = typeof msg === "string" ? msg.trim() : "";
  return said ? rowsOf(visible(said.length > HEARD_MAX ? `${said.slice(0, HEARD_MAX)}…` : said), cols) : [];
}

/** What herdr-ask --answer printed. @param {string} out @returns {"ok" | "late" | null} null: nothing says that the answer arrived */
export function readAnswer(out) {
  try { const said = JSON.parse(out); return said.ok === true ? "ok" : said.why === "late" ? "late" : null; } catch { return null; }
}

/** "build-box/t7" -> its machine ("": this one) and its terminal there. @param {string} address */
export function placeOf(address) {
  const at = address.lastIndexOf("/");
  return { machine: address.slice(0, Math.max(at, 0)), terminal: address.slice(at + 1) };
}

/**
 * The requests this agent waits on: read from its own machine, asked in this wait and not in one before. Only a single one
 * can be answered: of two, the terminal shows one and nothing tells which.
 * @param {{ address: string, status: string, since: number | null }} agent
 * @param {Map<string, Request[]>} byMachine each machine's own list
 * @param {Set<string>} [answered] ids that were answered, still listed by a read under way
 * @returns {Request[]}
 */
export function requestsOf({ address, status, since }, byMachine, answered = new Set()) {
  const { machine, terminal } = placeOf(address);
  if (status !== "blocked" || since === null) return [];
  return (byMachine.get(machine) ?? []).filter((r) => r.terminal === terminal && r.since >= since - BEFORE_MS && !answered.has(r.id));
}

/** @param {Place} p @returns {boolean} the end is on screen; false before the first drawing */
const atEnd = ({ offset, viewport, content }) => viewport > 0 && content > 0 && offset + viewport >= content - 1;

/** The widest the window is, and its list. On a narrower app Herdr cuts it at the app's edges: it takes the app's width. */
const WIDTH = 900, LIST_W = 300, NARROW_LIST_W = 220;
/** A row of the request. */
export const LINE_H = 18;
/** A column: 11.5 px of JetBrains Mono. */
const COL_W = 6.9;
/** The card's two paddings and the indent of a cut row. */
const CARD_PAD = 38;

/**
 * The window's measures in an app of this size. cols: what a row of the request holds, the scroll bar left free; tight: the
 * text of the request takes the room of the rest.
 * @param {Size} app
 */
export function layoutOf(app) {
  const width = Math.min(WIDTH, app.width), list = width < 760 ? NARROW_LIST_W : LIST_W, field = width - list - 41, height = Math.min(600, app.height - 96);
  return { list, field, cols: Math.max(8, Math.floor((field - CARD_PAD - 24) / COL_W)), height, tight: width < 760 || height < 600 };
}

/**
 * Nothing of the request is out of sight but by scrolling: its card is as wide as its rows need, inside a window that is
 * inside the app, and high enough to read a row. False until all that was measured.
 * @param {Size} app
 * @param {Size} box the window, as drawn
 * @param {{ width: number, viewport: number, content: number }} card
 * @param {number} cols what its rows were cut for
 * @returns {boolean}
 */
export function whole(app, box, card, cols) {
  return card.width >= cols * COL_W + CARD_PAD && card.width <= box.width - layoutOf(app).list - 40
    && box.width > 0 && box.width <= app.width + 1 && box.height <= app.height - 48 && card.viewport >= Math.min(card.content, 2 * LINE_H);
}

/** The request on screen, and whether its buttons may act: once, after half a second, on it alone, and "allow" after its end was seen, and while all of it can be. */
export class Gate {
  constructor() {
    this.key = "";
    /** @type {Request | null} what is drawn: the first reading of it, whatever a later one says */
    this.request = null;
    this.at = 0;
    this.end = false;
    /** @type {Set<string>} ids answered from here: still so when another agent was shown meanwhile */
    this.sent = new Set();
  }

  /** @param {string} address @param {Request | null} request @returns {boolean} another one comes on screen */
  show(address, request) {
    const key = request ? `${address} ${request.id}` : "";
    if (key === this.key) return false;
    this.key = key; this.request = request; this.at = 0; this.end = false;
    return true;
  }

  /** Where its text is now. @param {Place} place @param {number} now */
  seen(place, now) {
    if (!place.whole) this.end = false;
    if (!this.request || place.content <= 0) return; // drawn, even where no row of it fits: it can be denied
    this.at ||= now;
    if (place.whole && atEnd(place)) this.end = true;
  }

  /** Nothing says that the answer to this one arrived: its buttons act again. @param {string} id */
  again(id) { this.sent.delete(id); }

  /** No answer is on its way. @param {Set<string>} answered ids whose answer arrived @returns {boolean} */
  idle(answered) { return [...this.sent].every((id) => answered.has(id)); }

  /** The answer to this one arrived. @param {string} id @returns {boolean} no other request took its place on screen: the window may go on */
  over(id) { return !this.request || this.request.id === id; }

  /** @param {string} address @param {string} id the request that was drawn under the click @param {Act} act @param {number} now @returns {boolean} */
  lets(address, id, act, now) {
    return Boolean(this.request) && this.key === `${address} ${id}` && !this.sent.has(id) && this.at > 0 && now - this.at >= SETTLE_MS && (act === "deny" || (act === "allow" && this.end));
  }
}

/**
 * What closes the window or opens a terminal waits for its key to go up: the terminal has the keyboard next, and what a held
 * key still sends there answers a question. Another key pressed meanwhile would be the one held: it cancels.
 */
export class Press {
  constructor() {
    this.key = "";
    /** @type {(() => void) | null} */
    this.go = null;
  }

  /** @param {string} key @param {() => void} go */
  down(key, go) { if (key !== this.key) { this.key = key; this.go = go; } }

  /** Any key goes down. @param {string} key */
  other(key) { if (key !== this.key) this.drop(); }

  drop() { this.key = ""; this.go = null; }

  /** @param {string} key @returns {boolean} it did what it was pressed for */
  up(key) {
    const { go } = this;
    if (!go || key !== this.key) return false;
    this.drop();
    go();
    return true;
  }
}

/**
 * What a key does: ⌘↩ allows, ⌘⌫ denies (Ctrl elsewhere), Ctrl+O goes to the terminal, on a Mac too: with ⌘ let go
 * first, the O still down would type there, and macOS never says that a key went up under ⌘. Never a bare key, nor one held down.
 * @param {{ key: string, is_held?: boolean, modifiers?: { control?: boolean, alt?: boolean, shift?: boolean, platform?: boolean } }} e
 * @param {boolean} mac
 * @returns {Act | "terminal" | null}
 */
export function actOf({ key, is_held, modifiers: { control, alt, shift, platform } = {} }, mac) {
  if (is_held || alt || shift || Boolean(control) === Boolean(platform)) return null;
  if (key === "o") return control ? "terminal" : null;
  if (!(mac ? platform : control)) return null;
  return key === "enter" ? "allow" : key === "backspace" ? "deny" : null;
}

/** @param {{ status: string }} agent @param {boolean} review a review of its waits for the person @returns {Group} */
export const groupOf = ({ status }, review) => (review || status === "blocked" ? "waiting" : status === "done" || status === "working" ? status : "idle");

/** The rows, in their order: one that changes group or comes in goes last, the longest wait first. @param {Row[]} rows @param {(Row & { since: number | null })[]} now @returns {Row[]} */
export function arrange(rows, now) {
  const group = new Map(now.map((a) => [a.address, a.group])), kept = rows.filter((r) => group.get(r.address) === r.group), has = new Set(kept.map((r) => r.address));
  return [...kept, ...now.filter((a) => !has.has(a.address)).sort((a, b) => (a.since ?? 0) - (b.since ?? 0)).map(({ address, group }) => ({ address, group }))];
}

/** The agent that waits after this one, round the list; null: no other. @param {Row[]} rows @param {string | null} address @returns {string | null} */
export function nextWaiting(rows, address) {
  const at = rows.findIndex((r) => r.address === address);
  return [...rows.slice(at + 1), ...rows.slice(0, Math.max(at, 0))].find((r) => r.group === "waiting")?.address ?? null;
}

/** @param {number} ms @param {(key: string, vars?: Record<string, unknown>) => string} t @returns {string} */
export function age(ms, t) {
  const min = Math.floor(ms / 60000);
  return min < 1 ? t("age.now") : min < 60 ? t("age.min", { n: min }) : min < 1440 ? t("age.h", { n: Math.floor(min / 60) }) : t("age.d", { n: Math.floor(min / 1440) });
}
