// Self-check of the Changes panel's diff helpers (line count, tab stops, numbered rows): node mods/islands-changes/diff.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime (no fs, assert or URL types there)
import fs from "fs"; import assert from "assert";

const src = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
const line = (name) => new RegExp(`const ${name} = .*;`).exec(src)[0];
const { countLines, untab, diffRows } = new Function(`${line("countLines")}\n${line("untab")}\n${/function diffRows[\s\S]*?\n}\n/.exec(src)[0]}
return { countLines, untab, diffRows };`)();

assert.equal(countLines(""), 0);
assert.equal(countLines("a"), 1);
assert.equal(countLines("a\n"), 1);
assert.equal(countLines("a\nb\n"), 2);
assert.equal(countLines("a\n\n"), 2);

assert.equal(untab("\tx"), "    x");
assert.equal(untab("ab\tx"), "ab  x");
assert.equal(untab("abcd\tx"), "abcd    x");
assert.equal(untab("a\tb\tc"), "a   b   c");
assert.equal(untab("no tabs"), "no tabs");

assert.deepEqual(diffRows([
  "@@ -10,3 +20,4 @@ fn",
  " keep",
  "-gone",
  "+new",
  "+\tindented",
  "+",
  "\\ No newline at end of file",
  " tail",
]), [
  { kind: "@", text: "@@ -10,3 +20,4 @@ fn" },
  { kind: " ", number: 20, text: "keep" },
  { kind: "-", number: 11, text: "gone" },
  { kind: "+", number: 21, text: "new" },
  { kind: "+", number: 22, text: "    indented" },
  { kind: "+", number: 23, text: " " },
  { kind: "", text: "\\ No newline at end of file" },
  { kind: " ", number: 24, text: "tail" },
]);
assert.deepEqual(diffRows(["@@ -0,0 +1 @@", "+only"]).map((r) => r.number), [undefined, 1], "a hunk without counts");

// git's own "no" is an answer; a folder it doesn't trust, or another exit code, is a failure.
const notRepo = new Function(`${line("notRepo")} return notRepo;`)(), CUT = new Function(`${line("CUT")} return CUT;`)();
assert.equal(notRepo({ code: 128, stderr: "fatal: not a git repository" }), true);
assert.equal(notRepo({ code: 128, stderr: "fatal: detected dubious ownership\ngit config --global --add safe.directory /x" }), false);
assert.equal(notRepo({ code: 255, stderr: "" }), false);
assert.ok(CUT.test("git took longer than 600 s and was stopped") && !CUT.test("pre-commit hook failed"));

// Another machine's reading: it starts at once, and the first one's late answer is dropped.
const refresh = /  refresh\(cx\) \{[\s\S]*?\n  \}\n/.exec(src)[0].trim();
let at = "a", folded = false;
/** Answers waiting, by machine. */
const waiting = { a: [], b: [] }, tick = () => new Promise((ok) => setTimeout(ok, 0));
const deps = { location: () => ({ cwd: "/w", on: at }), key: () => at, panelHidden: () => folded, tr: (k) => k, shared: () => 0, setShared: () => {}, noPreview: (e) => ({ text: String(e), preview: true }), notRepo, READ_MS: 1, READ: [],
  exec: (_c, args, { on }) => new Promise((ok, no) => waiting[on].push({ args, ok: (stdout) => ok({ code: 0, stdout, stderr: "" }), no })) };
const Waiting = new Function(`${fs.readFileSync(new URL("./waiting.js", import.meta.url), "utf8").replace(/^import .*$/gm, "").replace(/^export /gm, "")} return Waiting;`)();
const view = { wait: new Waiting(), files: [], busy: new Set(), loading: null, setLines() {}, unwatch() {}, watch() {}, load: async () => {}, refresh: new Function(...Object.keys(deps), `return function ${refresh}`)(...Object.values(deps)) };
let timers = 0;
const cx = { spawn: (f) => f(cx), notify() {}, timer: { after: () => { timers++; return { cancel: () => timers-- }; } } };
const answer = async (on, ...outs) => { for (const o of outs) { waiting[on].shift().ok(o); await tick(); } };
view.refresh(cx); at = "b"; view.refresh(cx);
await answer("b", "/w/b", " M new.js\0", "h", "");
assert.deepEqual([view.root, view.files.map((f) => f.path)], ["/w/b", ["new.js"]]);
await answer("a", "/w/a");
assert.equal(view.root, "/w/b", "the late answer changes nothing");
// A failed reading keeps the list and says so; the next one clears it.
view.refresh(cx); waiting.b.shift().no(new Error("git took longer than 60 s and was stopped")); await tick();
assert.deepEqual([view.files.length, Boolean(view.failed), view.loading], [1, true, null]);
view.refresh(cx); await answer("b", "/w/b", "", "h", "");
assert.deepEqual([view.files.length, view.failed], [0, null]);
// Nothing read yet: a wait runs, ended by the answer; Retry reads again and drops the reading under way.
const retry = new Function(`return { ${/  retry\(cx\) \{.*\}\n/.exec(src)[0]} }`)().retry;
at = "c"; waiting.c = []; view.refresh(cx);
assert.deepEqual([view.wait.phase, timers], ["quiet", 1]);
retry.call(view, cx); retry.call(view, cx);
assert.deepEqual([view.wait.phase, waiting.c.length, timers], ["rows", 3, 1], "one timer whatever the presses");
waiting.c.splice(0, 2);
await answer("c", "/w/c", "", "h", "");
assert.deepEqual([view.root, view.wait.phase, timers], ["/w/c", null, 0]);
view.refresh(cx);
assert.equal(view.wait.phase, null, "read once: no rows on the next poll");
// A panel that only counted while it was hidden, and a folder come back to during its commit: still waited for, never "clean".
at = "d"; waiting.d = []; folded = true; view.refresh(cx); await answer("d", "/w/d", " M a.js\0");
folded = false; assert.deepEqual([view.root, view.listed, view.wait.phase], ["/w/d", false, null]);
view.refresh(cx); assert.equal(view.wait.phase, "quiet");
at = "e"; view.busy.add("e"); view.refresh(cx);
assert.deepEqual([view.loading, view.wait.phase], [null, "quiet"]);
assert.match(src, /unread = Boolean\(this\.loading \|\| this\.busy\.has\(this\.context\)\) && !this\.listed &&/);
// A reading left by Retry while its preview loads: neither its failure nor its success touches what the next one shows.
{
  const loads = [], wiped = [];
  Object.assign(view, { load: () => new Promise((ok, no) => loads.push({ ok, no })), setLines: () => wiped.push(1), note: null });
  const list = async () => { await answer("f", "/w/f", " M a.js\0", "h", ""); };
  at = "f"; waiting.f = []; view.refresh(cx); wiped.length = 0; await list();
  retry.call(view, cx); await list();
  loads[0].no(new Error("late")); await tick();
  assert.deepEqual([view.note, wiped.length, Boolean(view.loading)], [null, 0, true], "its failure");
  retry.call(view, cx); await list();
  view.note = { text: "no preview", preview: true };
  loads[1].ok(); await tick();
  assert.ok(view.note, "its success");
  loads[2].ok(); await tick();
  assert.deepEqual([view.note, view.loading], [null, null]);
}
// Two previews of one file: only the one asked last shows.
const reads = [], lines = [];
const preview = new Function("exec", "key", "tr", "READ", "READ_MS", `return { ${/  async load\(path, context\) \{[\s\S]*?\n  \}\n/.exec(src)[0]} }`)(
  () => new Promise((ok) => reads.push(ok)), () => "k", (k) => k, [], 1).load;
const shownFile = { files: [{ path: "a", status: "M" }], open: "a", hasHead: true, setLines: (l) => lines.push(l[0]) };
const first = preview.call(shownFile, "a", "k"), second = preview.call(shownFile, "a", "k");
reads[1]({ code: 0, stdout: "@@ new" }); await second;
reads[0]({ code: 0, stdout: "@@ old" }); await first;
assert.deepEqual(lines, ["@@ new"]);
assert.match(src, /retry: this\.busy\.has\(this\.context\) \? undefined :/, "no Retry while a commit holds the reading");
console.log("diff check: ok");
