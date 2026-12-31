// The private backlog, .claude/backlog.md (or backlog.md in a folder without git): its text to its tasks, and when its
// titles may show. Pure: nothing here reads, logs or sends anything.

/** @typedef {"answer" | "blocked" | "progress" | "ready"} Group answer: waited for from the person */
/** @typedef {"todo" | "doing" | "review" | "blocked"} State */
/**
 * @typedef {object} Task an unfinished task, on one line of the file:
 * "- [ ] S3 Title (#64) — agent — blocked (text)"
 * @property {number} line its line number, from 1
 * @property {string} id "S3", "PROJECT-12", "#41", or ""
 * @property {string} title
 * @property {number | null} issue the public issue it names
 * @property {string} who its agent, or agents "a, b", or ""
 * @property {State} state "todo" when the line has none, or an unknown one
 * @property {string} text what the parentheses after its state say (for a blocked task, why), or ""
 * @property {"" | "state" | "reason" | "what" | "twice" | "after"} fix what is wrong with its line: an unknown state, no text
 * after "blocked" or for "you", an id used twice, "after X:" when X is done
 * @property {string} ref the word or the id that `fix` is about, or ""
 * @property {[string, string]} [seen] the state it ages in, and since when (ages.js)
 */
/** @typedef {{ sprint: boolean, text: string, left: number }} Goal the first "##" section, when it is named "Next version" or
 * "Sprint": the goal after its colon ("" without one) and its unfinished tasks */
/** @typedef {{ groups: Record<Group, Task[]>, goal: Goal | null, open: number, done: number, unreadable: number, toFix: number }} Backlog
 * unreadable: the lines that look like a task and aren't one; toFix: those and the open tasks with a `fix` */

export const FILE = ".claude/backlog.md";
/** The files looked for in a folder without a git repository, the first one there. */
export const BARE_FILES = [FILE, "backlog.md"];
/** How long the private tasks stay on screen after the click that showed them. */
export const PRIVATE_MS = 5 * 60000;

const LONG = 4000; // characters: past it, a line is counted as unreadable
// \s also takes a BOM and the \r of a CRLF.
const BOX = /^\s*(?:[-*+]|\d{1,3}[.)])\s*\[(.?)\](?!\()(.*)$/s;
const FENCE = /^\s*(`{3,}(?!.*`)|~{3,})/;
const SEP = / (?:—|–|--) /;
const ANY_SEP = / (?:—|–|--?) /; // a lone hyphen counts only when one comes before a known state: titles hold some
const STATE = / (—|–|--?) (todo|doing|review|blocked|done)(?: ?\((?:(.*)\)|([^)]*)))?$/i;
const NAME = /^\S{1,40}$/;
const NAMES = /^(?:[^\s,]{1,40}, ){0,5}\S{1,40}$/; // "build", or "reviewer, docs-writer": only before a known state, titles hold lists
const ODD = /^([^\s()]{1,40})(?: ?\(.*)?$/s; // where a state goes: "waiting" or "waiting (text)"
const ID = /^(#\d{1,9}|[A-Z]{1,4}-?\d{1,6}|[A-Z][A-Z0-9]{1,9}-\d{1,6})(?: |: )(?=\S)/;
const AFTER = /^after ([^\s:,;.)]+) ?(?::|$)/i; // not "after S1, S2" nor "after S1 and S2": S2 may not be done
const HEADING = /^\s{0,3}(#{1,6})(?:\s+(.*))?$/s;
const GOAL = /^(next version|sprint)(?: ?: ?(.*))?$/i;
const YOU = /(?:^|, )you(?:,|$)/i;
const YOURS = /^(?:your\b|user ?:)/i; // "blocked (your …)", "blocked (user: …)": only the person can unblock it
const STEP = 32; // lines read between two pauses
/** @type {Record<State, Group>} */
const GROUP = { todo: "ready", doing: "progress", review: "progress", blocked: "blocked" };

/** @param {string} s @param {number} max */
const cut = (s, max) => (s.length > max ? `${s.slice(0, max).replace(/[\ud800-\udbff]$/, "")}…` : s);
// Links as their text, without bold, strike and code marks nor control characters, one space at most between words.
/** @param {string} s */
const plain = (s) => s.replace(/\[([^[\]]*)\]\([^()]*\)/g, "$1").replace(/\*\*|~~|`/g, "").replace(/[\s\u0000-\u001f\u007f]+/g, " ").trim();

/** @param {string} who @returns {boolean} whether the person is among them */
export const isYou = (who) => YOU.test(who);

// An unknown state doesn't say that the person is waited for.
/** @param {Task} task @returns {Group} */
export const groupOf = ({ state, who, text, fix }) => ((state === "todo" && fix !== "state" && isYou(who)) || (state === "blocked" && YOURS.test(text)) ? "answer" : GROUP[state]);

/** @param {string} id */
const kind = (id) => id.replace(/\d+$/, "");

/** @param {string} text a task's line after its box @param {number} line @returns {Task | null} null: no title */
function task(text, line) {
  let rest = ` ${plain(text)}`;
  const state = STATE.exec(rest), word = state?.[2].toLowerCase();
  if (state) rest = rest.slice(0, state.index);
  const parts = rest.split(state?.[1] === "-" ? ANY_SEP : SEP);
  let odd = "";
  // "Title — agent — someday": a state that isn't one of the five is left out. With parentheses it may be part of the title.
  if (!state && parts.length > 2 && NAME.test(parts.at(-2))) {
    odd = ODD.exec(parts.at(-1))?.[1] ?? "";
    if (NAME.test(parts.at(-1))) parts.pop();
  }
  const who = parts.length > 1 && (state ? NAMES : NAME).test(parts.at(-1)) ? parts.pop() : "";
  let title = parts.join(" — ").trim();
  const issue = / ?\(#(\d{1,9})\)/.exec(title);
  if (issue) title = plain(title.replace(issue[0], ""));
  const id = ID.exec(title);
  if (id) title = title.slice(id[0].length);
  if (!title) return null;
  const said = cut((state?.[3] ?? state?.[4] ?? "").trim(), 300);
  let fix = /** @type {Task["fix"]} */ ("");
  if (odd) fix = "state";
  else if (!said && word === "blocked") fix = "reason";
  else if (!said && isYou(who)) fix = "what";
  return { line, id: id?.[1] ?? "", title: cut(title, 300), issue: issue ? Number(issue[1]) : null, who: who === "-" ? "" : who,
    state: /** @type {State} */ (word ?? "todo"), text: said, fix, ref: odd };
}

/** @returns {Backlog} */
export const emptyBacklog = () => ({ groups: { answer: [], blocked: [], progress: [], ready: [] }, goal: null, open: 0, done: 0, unreadable: 0, toFix: 0 });

/**
 * Never throws. Code blocks and HTML comments are skipped; one left open counts as an unreadable line, since it hides the rest.
 * @param {unknown} text the file's text
 * @param {() => Promise<unknown> | void} [pause] awaited every few lines: Herdr stops a mod that works for 0.5 s without a break
 * @returns {Promise<Backlog>}
 */
export async function parseBacklog(text, pause = () => {}) {
  const out = emptyBacklog();
  const all = String(text ?? "");
  let fence = "", comment = false;
  let sectioned = false, inGoal = false; // a "##" section was met; the lines are those of the goal's
  /** @type {Map<string, number>} */
  const ids = new Map();
  /** @type {Map<string, string>} the one id of each kind ("S" for S4), or "" when there are several */
  const kinds = new Map();
  const finished = new Set();
  for (let at = 0, line = 1, next; at < all.length; at = next + 1, line++) {
    if (line % STEP === 0) await pause();
    next = all.indexOf("\n", at);
    if (next < 0) next = all.length;
    let s = all.slice(at, next);
    if (comment) {
      const end = s.indexOf("-->");
      if (end < 0) continue;
      comment = false;
      s = s.slice(end + 3);
    }
    if (s.length > LONG) { if (!fence && BOX.test(s.slice(0, 200))) out.unreadable++; continue; }
    const mark = FENCE.exec(s)?.[1];
    if (fence) { if (mark?.startsWith(fence) && s.trim() === mark) fence = ""; continue; }
    if (mark) { fence = mark; continue; }
    for (let from; (from = s.indexOf("<!--")) >= 0;) {
      const end = s.indexOf("-->", from + 4);
      comment = end < 0;
      s = s.slice(0, from) + (comment ? "" : s.slice(end + 3));
    }
    const head = HEADING.exec(s);
    if (head) {
      if (head[1].length <= 2) inGoal = false;
      if (!sectioned && head[1].length === 2) {
        sectioned = true;
        const goal = GOAL.exec(plain(head[2] ?? ""));
        if (goal) { inGoal = true; out.goal = { sprint: /^s/i.test(goal[1]), text: cut((goal[2] ?? "").trim(), 300), left: 0 }; }
      }
      continue;
    }
    const box = BOX.exec(s);
    if (!box) continue;
    const found = /^[\sxX]$/.test(box[1]) ? task(box[2], line) : null;
    if (!found) { out.unreadable++; continue; }
    if (found.id) {
      ids.set(found.id, (ids.get(found.id) ?? 0) + 1);
      kinds.set(kind(found.id), (kinds.get(kind(found.id)) ?? found.id) === found.id ? found.id : "");
    }
    // "done" is no State: such a line is only counted.
    if (/** @type {string} */ (found.state) === "done" || /x/i.test(box[1])) { out.done++; finished.add(found.id); }
    else {
      out.groups[groupOf(found)].push(found);
      out.open++;
      if (inGoal) out.goal.left++;
    }
  }
  if (fence || comment) out.unreadable++;
  out.toFix = out.unreadable;
  let seen = 0;
  for (const tasks of Object.values(out.groups)) for (const it of tasks) {
    if (++seen % STEP === 0) await pause();
    const after = it.state === "blocked" ? AFTER.exec(it.text)?.[1] : undefined;
    // Alone of its kind, it is a word of the titles: "MP3 export", "MP3 import".
    if (!it.fix && ids.get(it.id) > 1 && (it.id[0] === "#" || !kinds.get(kind(it.id)))) Object.assign(it, { fix: "twice", ref: it.id });
    else if (!it.fix && finished.has(after) && ids.get(after) === 1) Object.assign(it, { fix: "after", ref: after });
    if (it.fix) out.toFix++;
  }
  return out;
}

/**
 * The folders that may hold the file: the working tree's root, then the main clone's.
 * @param {string} said what git rev-parse --show-toplevel --git-common-dir printed
 * @returns {string[]}
 */
export function rootsOf(said) {
  const [top, common = ""] = said.split("\n").map((l) => l.trim());
  const main = /^(.+)\/\.git$/.exec(common)?.[1];
  return top ? [top, ...(main && main !== top ? [main] : [])] : [];
}

/**
 * Whether the private tasks may show: Private was clicked in this very place, less than PRIVATE_MS ago.
 * @param {{ place: string, at: number } | null} opened the click
 * @param {string} place the space, machine and folder on screen
 * @param {number} now
 * @returns {boolean}
 */
export const privateShown = (opened, place, now) => Boolean(opened) && opened.place === place && now >= opened.at && now - opened.at < PRIVATE_MS;

/**
 * @param {string | null} remote the repository's origin
 * @param {number} n
 * @returns {string | null} the issue's page, null when the repository isn't on github.com
 */
export function issueUrl(remote, n) {
  const m = /^(?:[\w.-]+@|(?:ssh|https?):\/\/(?:[^@/]+@)?)github\.com[:/]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(remote ?? "");
  return m && `https://github.com/${m[1]}/${m[2]}/issues/${n}`;
}

/**
 * What "Copy the error" says of a backlog that can't be read: in words made here, never what the failure said, a title or
 * the file's text.
 * @param {{ error?: string | null, why?: string }} failed
 * @returns {{ where: string, what: string, error: string }}
 */
export function backlogReport({ error, why = "" }) {
  let said = "unknown reason";
  if (error === "big") said = "over 1 MiB";
  else if (/denied|not permitted/i.test(why)) said = "permission denied";
  else if (/utf-?8/i.test(why)) said = "not UTF-8 text";
  else if (/took longer than|timed out/i.test(why)) said = "no answer in time";
  else if (error === "away") said = "the machine doesn't answer";
  return { where: "Project > Private", what: "The backlog can't be read", error: said };
}
