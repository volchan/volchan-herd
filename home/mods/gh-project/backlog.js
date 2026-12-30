// The private backlog, .claude/backlog.md (or backlog.md in a folder without git): its text to its tasks, and when its
// titles may show. Pure: nothing here reads, logs or sends anything.

/** @typedef {"progress" | "blocked" | "ready"} Group */
/** @typedef {"todo" | "doing" | "review" | "blocked"} State */
/**
 * @typedef {object} Task an unfinished task, on one line of the file:
 * "- [ ] S3 Title (#64) — agent — blocked (why)"
 * @property {number} line its line number, from 1
 * @property {string} id "S3", or ""
 * @property {string} title
 * @property {number | null} issue the public issue it names
 * @property {string} who its agent, or ""
 * @property {State} state "todo" when the line has none, or an unknown one
 * @property {string} why what blocks it, or ""
 */
/** @typedef {{ groups: Record<Group, Task[]>, open: number, done: number, unreadable: number }} Backlog unreadable: the lines that look like a task and aren't one */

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
const STEP = 32; // lines read between two pauses
/** @type {Record<State, Group>} */
const GROUP = { todo: "ready", doing: "progress", review: "progress", blocked: "blocked" };

/** @param {string} s @param {number} max */
const cut = (s, max) => (s.length > max ? `${s.slice(0, max).replace(/[\ud800-\udbff]$/, "")}…` : s);
// Links as their text, without bold, strike and code marks nor control characters, one space at most between words.
/** @param {string} s */
const plain = (s) => s.replace(/\[([^[\]]*)\]\([^()]*\)/g, "$1").replace(/\*\*|~~|`/g, "").replace(/[\s\u0000-\u001f\u007f]+/g, " ").trim();

/** @param {string} text a task's line after its box @param {number} line @returns {Task | "done" | null} null: no title */
function task(text, line) {
  let rest = ` ${plain(text)}`;
  const state = STATE.exec(rest), word = state?.[2].toLowerCase();
  if (state) rest = rest.slice(0, state.index);
  const parts = rest.split(state?.[1] === "-" ? ANY_SEP : SEP);
  // "Title — agent — someday": a state that isn't one of the five is left out.
  if (!state && parts.length > 2 && NAME.test(parts.at(-1)) && NAME.test(parts.at(-2))) parts.pop();
  const who = parts.length > 1 && NAME.test(parts.at(-1)) ? parts.pop() : "";
  let title = parts.join(" — ").trim();
  const issue = /\(#(\d{1,9})\)/.exec(title);
  if (issue) title = plain(title.replace(issue[0], ""));
  const id = /^([A-Z]{1,4}-?\d{1,6})(?: |: )(?=\S)/.exec(title);
  if (id) title = title.slice(id[0].length);
  if (!title) return null;
  if (word === "done") return "done";
  return { line, id: id?.[1] ?? "", title: cut(title, 300), issue: issue ? Number(issue[1]) : null, who: who === "-" ? "" : who,
    state: /** @type {State} */ (word ?? "todo"), why: word === "blocked" ? cut(state[3] ?? state[4] ?? "", 300) : "" };
}

/** @returns {Backlog} */
export const emptyBacklog = () => ({ groups: { progress: [], blocked: [], ready: [] }, open: 0, done: 0, unreadable: 0 });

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
    const box = BOX.exec(s);
    if (!box) continue;
    const found = /^[\sxX]$/.test(box[1]) ? task(box[2], line) : null;
    if (!found) out.unreadable++;
    else if (found === "done" || /x/i.test(box[1])) out.done++;
    else { out.groups[GROUP[found.state]].push(found); out.open++; }
  }
  if (fence || comment) out.unreadable++;
  return out;
}

/** @param {unknown} e what exec failed with @returns {boolean} whether git can't be started there: no folder is then a repository */
export const noGit = (e) => /cannot (?:run|start) git:/.test(String(/** @type {Error} */ (e)?.message ?? e));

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
