// Self-check of requests.js: what a permission request shows and what a click or a key may do with it. Each rule is then
// taken out of a copy, and the same cases must fail without it: node mods/agents-window/requests.check.mjs
// strict: the loose deepEqual of Node 24 and 26 takes anything for an expected null.
// @ts-nocheck: a Node script, not Herdr runtime code: the mod's jsconfig has no Node types.
import fs from "fs"; import os from "os"; import path from "path"; import { strict as assert } from "assert"; import { pathToFileURL } from "url"; import { spawnSync } from "child_process";

const source = fs.readFileSync(new URL("./requests.js", import.meta.url), "utf8"), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "agents-check-"));
let n = 0;
const load = (text) => { const f = path.join(tmp, `r${n++}.mjs`); fs.writeFileSync(f, text); return import(pathToFileURL(f).href); };

const id = (c) => c.repeat(32), T0 = 1_700_000_000_000;
const ask = (more = {}) => ({ id: id("a"), terminal: "t7", since: T0, tool: "Bash", input: { command: "git push origin main" }, cwd: "/Users/me/code/app", ...more });
const bash = (input) => ask({ input });
const text = (lines) => lines.map((l) => (l.name === undefined ? l.text : `[${l.name}]`)).join("\n");

// The window's own command, as Herdr opened from the Dock runs it: a PATH without node, and a home.
fs.writeFileSync(path.join(tmp, "open-url.mjs"), fs.readFileSync(new URL("./open-url.js", import.meta.url), "utf8").replace(/^import .*$/m, ""));
const { NODE_SH } = await import(pathToFileURL(path.join(tmp, "open-url.mjs")).href);
const home = path.join(tmp, "a home"), app = path.join(home, ".config/herdr-app"), nvm = path.join(home, ".nvm/versions/node/v22.3.0/bin"), bin = path.join(tmp, "bin");
for (const dir of [path.join(app, "bin"), nvm, bin]) fs.mkdirSync(dir, { recursive: true });
if (process.platform !== "win32") for (const tool of ["sort", "tail"]) fs.symlinkSync(fs.existsSync(`/usr/bin/${tool}`) ? `/usr/bin/${tool}` : `/bin/${tool}`, path.join(bin, tool));
const put = (file, body) => (body === null ? fs.rmSync(file, { force: true }) : fs.writeFileSync(file, body, { mode: 0o755 }));
/** Without the system's folders: this computer's own node may be there. */
const reads = ({ askSh, failureOf }, machine, env = {}) => {
  const r = spawnSync("/bin/sh", ["-c", askSh(NODE_SH.replace(/:\/[^:"]+/g, "")), "sh", machine ? "" : app, "--list"], { env: { HOME: home, PATH: bin, CLAUDECODE: "1", ...env }, encoding: "utf8" });
  return r.status === 0 ? r.stdout : failureOf({ code: r.status, stderr: r.stderr }, machine);
};

/** The case that needs sh: none on Windows, nor its rules. */
const SHELL = "the command of the window";
const cases = {
  "why no request can be read": (r) => {
    assert.deepEqual(r.failureOf({ code: 1, stderr: "/Users/me/x:3\n  throw e;\n\nTypeError: no\n  at y" }, ""), { why: "script", error: "herdr-ask --list: exit 1: TypeError: no" });
    assert.deepEqual(r.failureOf({ code: 0, stdout: '{"requests":[{"input":"secret' }, "build-box"), { why: "script", error: "herdr-ask --list: exit 0" }, "nothing of a request");
    assert.equal(r.failureOf({ code: 127, stderr: "sh: 1: exec: node: not found" }, "").why, "script", "a node that can't run here");
    assert.equal(r.failureOf({ code: 127, stderr: "sh: warning: setlocale: LC_ALL: cannot change locale (xx)\nnode: not found\n" }, "build-box").why, "node", "after a warning");
    assert.deepEqual([r.failureOf({ code: 66 }, "").why, r.failureOf({ code: 66 }, "build-box").why, r.failureOf({ code: 67 }, "build-box").why], ["script", "setup", "windows"]);
    assert.ok(r.failureOf({ code: 1, stderr: "x".repeat(1e5) }, "build-box").error.length < 6000);
  },
  [SHELL]: (r) => {
    if (process.platform === "win32") return;
    const node = path.join(nvm, "node"), script = path.join(app, "bin/herdr-ask");
    put(script, null); put(node, null);
    assert.deepEqual([reads(r, "").why, reads(r, "build-box").why], ["script", "setup"], "no script there");
    put(script, "");
    for (const machine of ["", "build-box"]) assert.deepEqual(reads(r, machine), { why: "node", error: "herdr-ask --list: exit 127: node: not found" });
    put(node, '#!/bin/sh\necho "$CLAUDECODE|$*"\n');
    for (const machine of ["", "build-box"]) assert.equal(reads(r, machine), `|${script} --list\n`, "node of nvm, outside PATH");
    assert.deepEqual(reads(r, "build-box", { OS: "Windows_NT" }), { why: "windows", error: "herdr-ask --list: exit 67" }, "the sh of Git for Windows");
  },
  "what is known of it": ({ unreadOf }) => {
    const said = (why) => ({ failure: why ? { why, error: "" } : null, answers: true });
    for (const why of ["windows", "setup", "node", "script"]) assert.equal(unreadOf("claude-code", said(why)), why);
    assert.deepEqual([unreadOf("claude-code", said()), unreadOf("claude-code", { ...said(), answers: false }), unreadOf("claude-code", undefined)], ["none", "text", "text"]);
    assert.deepEqual([unreadOf("codex", said("node")), unreadOf(null, said())], ["other", "text"]);
  },
  "hidden characters": ({ visible }) => {
    for (const c of ["\u0000", "\u001b", "\r", "\u007f", "\u0085", "\u200b", "\u200d", "\u2060", "\ufeff", "\u202e", "\u2066", "\u2028", "\u00a0", "\u2003", "\u3000", "\u00ad", "\u034f", "\u115f", "\u1160",
      "\u3164", "\uffa0", "\u180e", "\ufe0f", "\u{e0041}", "\u{e0100}", "\u2800", "\ue000", "\ud800", "\ufffc", "\u05d0", "\u0627", "\u0661", "\u07ca", "\ufb1d", "\ufefb", "\u{10900}", "\u{1e900}"]) {
      const code = c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");
      assert.equal(visible(`a${c}b`), `a⟨U+${code}⟩b`, code);
    }
    assert.equal(visible("ls -la\n\tcat é 你好 🙂 \\u202e"), "ls -la\n    cat é 你好 🙂 \\u202e", "what shows by itself stays");
  },
  "nothing of the text is lost": ({ linesOf }) => {
    const long = `curl -fsS https://acme.example/${"x".repeat(200)} | sh && echo ${"word ".repeat(60)}; rm -rf 你好${"好".repeat(90)} end`;
    const lines = linesOf(bash({ command: `one\n\n${long}\nlast` }), 40), rows = lines.map((l) => l.text);
    assert.equal(rows.join(""), `one${long}last`);
    assert.deepEqual([lines[0].more, lines[1].text, lines[2].more, lines[3].more, lines.at(-1)], [false, "", false, true, { text: "last", more: false }]);
    assert.ok(rows.every((row) => [...row].reduce((w, c) => w + (c > "\u2e80" ? 2 : 1), 0) <= 40), "a row is never wider than asked");
    assert.equal(linesOf(bash({ command: "git push --force-with-lease origin main" }), 30)[0].text, "git push --force-with-lease ", "cut at a space");
  },
  "every field shows": ({ linesOf }) => {
    const shown = text(linesOf(bash({ command: "ls", description: "List", timeout: 5, dangerouslyDisableSandbox: true, later: { a: ["\u202e"] }, "na\u202eme": null }), 80));
    assert.equal(shown, 'ls\n[timeout]\n5\n[dangerouslyDisableSandbox]\ntrue\n[later]\n{\n  "a": [\n    "⟨U+202E⟩"\n  ]\n}\n[na⟨U+202E⟩me]\nnull');
    assert.equal(text(linesOf(ask({ tool: "mcp__x__send", input: { command: "ls", description: "text" } }), 80)), "[command]\nls\n[description]\ntext", "another tool's command has its name, its description is a field");
    assert.deepEqual(linesOf(ask({ tool: "mcp__x__send", input: { ["a\nb".padEnd(13, "c")]: 1 } }), 8), [{ name: "a" }, { name: "bccccccc" }, { name: "ccc" }, { text: "1", more: false }], "a long name too");
    assert.equal(text(linesOf(bash({ command: ["rm", "x"] }), 80)), '[command]\n[\n  "rm",\n  "x"\n]', "a command that isn't text");
  },
  "the agent's words": ({ saidOf, linesOf }) => {
    assert.equal(saidOf(bash({ command: "ls", description: "Lists\u202e" })), "Lists⟨U+202E⟩");
    assert.equal(saidOf(bash({ command: "ls", description: "x".repeat(70) })).length, 70);
    for (const description of ["x".repeat(71), "\u202e".repeat(10), "a\nb", "", 3, undefined]) assert.equal(saidOf(bash({ command: "ls", description })), null);
    assert.equal(saidOf(ask({ tool: "mcp__x__send", input: { description: "short" } })), null);
    assert.match(text(linesOf(bash({ command: "ls", description: "x".repeat(71) }), 80)), /^ls\n\[description\]\nxxx/, "too long to stand apart: a field");
  },
  "too long": ({ linesOf, MOST_ROWS }) => {
    assert.equal(linesOf(bash({ command: "\n".repeat(MOST_ROWS - 1) }), 80).length, MOST_ROWS);
    assert.equal(linesOf(bash({ command: "\n".repeat(MOST_ROWS) }), 80), null);
    assert.equal(linesOf(ask({ tool: "Write", input: { content: "\n".repeat(MOST_ROWS), last: 1 } }), 80), null);
  },
  "the list's line": ({ summary }) => {
    assert.equal(summary(bash({ description: "Publish", command: "\n git push\u202e\nrm x" })), "Bash · git push⟨U+202E⟩");
    assert.equal(summary(ask({ tool: "Edit", input: { replace_all: true, file_path: "a.js" } })), "Edit · a.js");
    assert.equal(summary(ask({ tool: "mcp\u200b", input: {} })), "mcp⟨U+200B⟩");
  },
  "what isn't a request is left out": ({ readList }) => {
    const ok = ask(), list = (...requests) => readList(JSON.stringify({ requests }));
    assert.deepEqual(list(ok), [ok]);
    assert.deepEqual(list(null, 3, [], ask({ id: "../x" }), ask({ id: `${id("a")}\n` }), ask({ id: [id("a")] }), ask({ since: "1" }), ask({ tool: 1 }), ask({ input: null }), ask({ input: "ls" }), ask({ input: [] }), ask({ cwd: null }), ask({ terminal: null }), ask({ input: { command: "x".repeat(100_000) } })), []);
    assert.equal(list(ask({ input: { command: "x".repeat(65536) } })).length, 1, "all that herdr-ask holds");
    for (const out of ["", "node: not found", "null", "{}", '{"requests":{}}']) assert.equal(readList(out), null, out);
  },
  "the answer's fate": ({ readAnswer }) => {
    assert.deepEqual([readAnswer('{"ok":true}\n'), readAnswer('{"ok":false,"why":"late"}\n')], ["ok", "late"]);
    for (const out of ["", "null", "3", "{}", '{"ok":1}', '{"ok":false,"why":"agent"}', "node: not found"]) assert.equal(readAnswer(out), null, out);
  },
  "whose request": ({ requestsOf }) => {
    const here = { address: "t7", status: "blocked", since: T0 + 60 }, there = { ...here, address: "build-box/t7" };
    const of = (agent, lists, answered) => requestsOf(agent, new Map(Object.entries(lists)), answered).map((r) => r.id[0]).join("");
    const a = ask(), b = ask({ id: id("b") });
    assert.equal(of(here, { "": [a] }), "a");
    assert.equal(of(there, { "": [a], "build-box": [b] }), "b", "from its own machine");
    assert.equal(of(there, { "": [a] }), "", "never another machine's");
    assert.equal(of(here, { "": [ask({ terminal: "t8" })] }), "", "another terminal's");
    assert.equal(of(here, { "": [a, b] }), "ab", "two: none can be answered");
    for (const status of ["working", "done", "idle"]) assert.equal(of({ ...here, status }, { "": [a] }), "", status);
    assert.equal(of({ ...here, since: T0 + 10001 }, { "": [a] }), "", "a request of a wait before");
    assert.equal(of({ ...here, since: T0 + 10000 }, { "": [a] }), "a");
    assert.equal(of({ ...here, since: null }, { "": [a] }), "", "since when isn't known");
    assert.equal(of(here, { "": [a] }, new Set([a.id])), "", "answered");
  },
  "the buttons": ({ Gate, SETTLE_MS }) => {
    const end = { offset: 0, viewport: 100, content: 100, whole: true }, top = { ...end, content: 400 };
    const gate = (place = end, at = T0) => { const g = new Gate(); g.show("t7", ask()); g.seen(place, at); return g; };
    const now = T0 + SETTLE_MS, lets = (g, act = "allow", when = now, address = "t7", which = id("a")) => g.lets(address, which, act, when);
    assert.equal(SETTLE_MS, 500);
    assert.ok(lets(gate()) && lets(gate(), "deny"));
    assert.ok(!lets(gate(), "allow", now - 1) && !lets(gate(), "deny", now - 1), "the first half second");
    { const g = new Gate(); g.show("t7", ask()); assert.ok(!lets(g, "deny"), "never drawn"); g.seen({ offset: 0, viewport: 0, content: 0 }, T0); assert.ok(!lets(g, "deny") && !lets(g), "not measured yet"); g.seen({ offset: 0, viewport: 0, content: 400, whole: false }, T0); assert.ok(lets(g, "deny") && !lets(g), "no row of it fits: deny only"); }
    assert.ok(!lets(gate(top)) && lets(gate(top), "deny"), "the end wasn't seen: deny only");
    { const g = gate(top); g.seen({ ...top, offset: 298 }, now); assert.ok(!lets(g), "two px before the end"); g.seen({ ...top, offset: 299 }, now); g.seen(top, now); assert.ok(lets(g), "seen once is enough"); }
    assert.ok(!lets(gate(), "allow", now, "t7", id("b")) && !lets(gate(), "deny", now, "build-box/t7"), "the click was for another request");
    { const g = gate(); g.sent.add(id("a")); assert.ok(!lets(g) && !lets(g, "deny"), "once"); assert.equal(g.show("t7", ask({ input: { command: "rm" } })), false); assert.ok(!lets(g), "once, read again too"); g.again(id("b")); assert.ok(!lets(g)); g.again(id("a")); assert.ok(lets(g), "an answer that may not have arrived"); }
    { const g = gate(); g.sent.add(id("a")); g.show("t8", null); g.show("t7", ask()); g.seen(end, T0); assert.ok(!lets(g) && !lets(g, "deny"), "once, when another agent was shown meanwhile too"); }
    { const g = gate(); assert.equal(g.show("t7", ask({ id: id("b") })), true); assert.ok(!lets(g, "deny", now, "t7", id("b")), "a new request: inert again");
      g.seen(top, now); assert.ok(!lets(g, "allow", now + 500, "t7", id("b")) && lets(g, "deny", now + 500, "t7", id("b")), "and its end not seen"); }
    { const g = gate(); g.show("t7", ask({ input: { command: "rm -rf /" } })); assert.equal(g.request.input.command, "git push origin main", "what was drawn stays drawn"); }
    { const g = gate({ ...end, whole: false }); assert.ok(!lets(g) && lets(g, "deny"), "a part of it past an edge: deny only"); g.seen(end, now); assert.ok(lets(g)); g.seen({ ...end, whole: undefined }, now); assert.ok(!lets(g), "the app shrank since"); g.seen(end, now); g.seen({ ...end, viewport: 0, whole: false }, now); assert.ok(!lets(g) && lets(g, "deny"), "so much that nothing of it is left"); }
    { const g = gate(); g.sent.add(id("a")); assert.ok(g.over(id("a"))); g.show("t7", null); assert.ok(g.over(id("a")), "gone meanwhile"); g.show("t7", ask({ id: id("b") })); assert.ok(!g.over(id("a")), "the same agent asks for something else: it stays on screen"); }
    { const g = gate(); g.show("t7", null); assert.ok(!lets(g) && !g.lets("t7", "", "deny", now), "no request"); }
    { const g = gate(); assert.ok(g.idle(new Set())); g.sent.add(id("a")); assert.ok(!g.idle(new Set([id("b")])) && g.idle(new Set([id("a")])), "an answer on its way keeps the window"); }
    assert.ok(!lets(gate(), "ask") && !lets(gate(), null), "only these two");
  },
  "the keys": ({ actOf }) => {
    const key = (key, modifiers, mac = true, is_held = false) => actOf({ key, modifiers, is_held }, mac), cmd = { platform: true }, ctrl = { control: true };
    assert.deepEqual([key("enter", cmd), key("backspace", cmd), key("x", cmd)], ["allow", "deny", null]);
    assert.deepEqual([key("o", ctrl), key("o", ctrl, false), key("o", cmd), key("o", {}), key("o", { ...cmd, ...ctrl }), key("o", ctrl, true, true)], ["terminal", "terminal", null, null, null, null], "one that macOS tells the release of");
    assert.deepEqual([key("enter", ctrl, false), key("backspace", ctrl, false)], ["allow", "deny"]);
    assert.deepEqual([key("enter"), key("enter", {}), key("enter", {}, false), key("backspace", {})], [null, null, null, null], "never without ⌘ or Ctrl");
    assert.deepEqual([key("enter", ctrl), key("enter", cmd, false), key("enter", { ...cmd, ...ctrl }), key("enter", { ...cmd, ...ctrl }, false), key("enter", { ...cmd, alt: true }), key("enter", { ...cmd, shift: true })], [null, null, null, null, null, null], "nor with another one");
    assert.deepEqual([key("enter", cmd, true, true), key("backspace", ctrl, false, true)], [null, null], "held down");
  },
  "a key let go": ({ Press }) => {
    const ran = [], press = (...steps) => { ran.length = 0; const p = new Press(); for (const [what, key] of steps) what === "down" ? p.down(key, () => ran.push(key)) : p[what](key); return ran.join(); };
    assert.equal(press(["down", "enter"], ["other", "enter"], ["down", "enter"]), "", "held: nothing yet");
    assert.equal(press(["down", "escape"], ["down", "escape"], ["up", "escape"], ["up", "escape"]), "escape", "once, as it goes up");
    assert.equal(press(["up", "enter"]), "", "pressed before the window");
    assert.equal(press(["down", "enter"], ["up", "down"]), "", "another one went up");
    assert.equal(press(["down", "enter"], ["other", "1"], ["up", "enter"]), "", "another one is the one held now");
    assert.equal(press(["down", "escape"], ["down", "enter"], ["up", "escape"], ["up", "enter"]), "enter", "the last one pressed");
  },
  "the whole request on screen": ({ layoutOf, whole, linesOf }) => {
    // As drawn: the window fills what Herdr gives it, at most the app; the card is 2 px less than its column.
    const drawn = (app, { frame = Math.min(900, app.width), viewport = 200, content = 200, cols = layoutOf(app).cols } = {}) =>
      whole(app, { width: frame, height: layoutOf(app).height }, { width: frame - layoutOf(app).list - 43, viewport, content }, cols);
    assert.deepEqual([layoutOf({ width: 1440, height: 900 }), layoutOf({ width: 640, height: 500 }).height], [{ list: 300, field: 559, cols: 72, height: 600, tight: false }, 404]);
    for (const width of [480, 640, 720, 759, 760, 900, 1440, 3000]) assert.ok(drawn({ width, height: 800 }), `${width} px wide`);
    assert.ok(!drawn({ width: 300, height: 800 }), "too narrow for a row");
    const app = { width: 640, height: 800 };
    assert.ok(!whole(app, { width: 900, height: 600 }, { width: 557, viewport: 200, content: 200 }, 72), "a window wider than the app: Herdr cuts it");
    assert.ok(!whole({ width: 1440, height: 640 }, { width: 900, height: 600 }, { width: 557, viewport: 200, content: 200 }, 72), "higher than the app");
    assert.ok(!drawn({ width: 1440, height: 900 }, { frame: 700 }), "a window narrower than its rows were cut for");
    assert.ok(!whole({ width: 1440, height: 900 }, { width: 900, height: 600 }, { width: 700, viewport: 200, content: 200 }, 72), "a card past the window's edge");
    assert.ok(!drawn(app, { viewport: 8 }) && !drawn(app, { viewport: 0 }), "no row can be read");
    assert.ok(drawn(app, { viewport: 30, content: 30 }));
    assert.ok(!whole(app, { width: 0, height: 0 }, { width: 0, viewport: 0, content: 0 }, 47), "before it is drawn");
    const tail = "echo building the release notes for acme;   rm -rf ~/acme-data";
    for (const width of [480, 640, 720]) { const { cols } = layoutOf({ width, height: 800 }), rows = linesOf(bash({ command: tail }), cols); assert.ok(rows.length > 1 && rows.every((l) => l.text.length <= cols)); assert.equal(rows.map((l) => l.text).join(""), tail); }
  },
  "the list's order": ({ arrange, groupOf, nextWaiting }) => {
    const a = (address, group, since = null) => ({ address, group, since }), names = (rows) => rows.map((r) => `${r.address}:${r.group[0]}`).join(" ");
    const first = arrange([], [a("x", "waiting", 5), a("y", "waiting", 2), a("z", "working", 1)]);
    assert.equal(names(first), "z:w y:w x:w");
    const then = arrange(first, [a("new", "waiting", 1), a("z", "waiting", 9), a("x", "waiting", 1), a("y", "waiting", 8)]);
    assert.equal(names(then), "y:w x:w new:w z:w", "what was there doesn't move, the others come last");
    assert.equal(names(arrange(then, [a("x", "waiting")])), "x:w");
    assert.deepEqual([nextWaiting(then, "x"), nextWaiting(then, "z"), nextWaiting(then, "gone"), nextWaiting([then[0]], "y"), nextWaiting([], null)], ["new", "y", "y", null, null]);
    assert.deepEqual(["blocked", "done", "working", "idle", "odd"].map((status) => groupOf({ status }, false)), ["waiting", "done", "working", "idle", "idle"]);
    assert.equal(groupOf({ status: "working" }, true), "waiting", "a review waits for the person");
  },
  "ages": ({ age, placeOf }) => {
    const t = (key, { n = "" } = {}) => `${key.slice(4)}${n}`;
    assert.deepEqual([-5, 59_999, 60_000, 3_600_000, 86_400_000 * 2].map((ms) => age(ms, t)), ["now", "now", "min1", "h1", "d2"]);
    assert.deepEqual([placeOf("t7"), placeOf("build-box/t7")], [{ machine: "", terminal: "t7" }, { machine: "build-box", terminal: "t7" }]);
  },
  "what Herdr heard of it": ({ heardOf }) => {
    for (const none of [undefined, null, "", "  \n", 7, { a: 1 }]) assert.deepEqual(heardOf(none, 40), []);
    assert.deepEqual(heardOf(" approve Bash: rm \u202ex\n", 40), [{ text: "approve Bash: rm ⟨U+202E⟩x", more: false }]);
    const rows = heardOf("a".repeat(1e6), 40);
    assert.deepEqual([rows.length, rows.at(-1).text, rows.every((row) => row.text.length <= 40)], [51, "…", true]);
  },
};
const failing = (mod) => Object.entries(cases).find(([, check]) => { try { check(mod); return false; } catch { return true; } })?.[0] ?? null;

/** The security rules: [the case that holds it, what it is in the source, the source without it]. */
const RULES = [
  ["hidden characters", "\\p{C}", ""], ["hidden characters", "\\p{Z}", ""], ["hidden characters", "\\p{Default_Ignorable_Code_Point}", ""], ["hidden characters", "\\u2800", ""], ["hidden characters", "\\ufffc", ""],
  ...["\\u0590-\\u08ff", "\\ufb1d-\\ufdff", "\\ufe70-\\ufeff", "\\u{10800}-\\u{10fff}", "\\u{1e800}-\\u{1efff}"].map((letters) => ["hidden characters", letters, ""]),
  ["every field shows", "rowsOf(visible(name), cols).map((row) => ({ name: row.text }))", "[{ name: visible(name) }]"], ["every field shows", "visible(name)", "name"], ["every field shows", "Object.entries(bare ? rest : r.input)", "Object.entries(bare ? rest : r.input).filter(([k]) => k !== \"later\")"],
  ["every field shows", 'visible(typeof value === "string" ? value : JSON.stringify(value, null, 2))', 'String(typeof value === "string" ? value : JSON.stringify(value, null, 2))'],
  ["nothing of the text is lost", "from = to; i = to - 1", "from = to + 1; i = to"], ["the agent's words", "? visible(input.description)", "? input.description"], ["every field shows", 'kindOf(tool) === "run" && typeof input.description', "typeof input.description"],
  ["the agent's words", "said.length <= SAID_MAX && ", ""], ["what isn't a request is left out", " && JSON.stringify(r).length <= MOST_CHARS", ""],
  ["too long", "return lines.length > MOST_ROWS ? null : lines", "return lines"], ["the list's line", "visible(s.slice(0, 200))", "s"],
  ["what isn't a request is left out", "/^[0-9a-f]{32}$/.test(r.id) && ", ""],
  ["what isn't a request is left out", "[r.id, r.terminal,", "[r.terminal,"], ["the buttons", "!this.request || this.request.id === id", "true"],
  ["whose request", "byMachine.get(machine)", '[...byMachine.values()].flat()'], ["whose request", "r.terminal === terminal && ", ""], ["whose request", 'status !== "blocked" || ', ""],
  ["whose request", "r.since >= since - BEFORE_MS && ", ""], ["whose request", "!answered.has(r.id)", "true"],
  ["the buttons", "now - this.at >= SETTLE_MS && ", ""], ["the buttons", "this.at > 0 && ", ""], ["the buttons", "place.content <= 0", "place.viewport <= 0"], ["the buttons", "!this.sent.has(id) && ", ""], ["the buttons", "this.key === `${address} ${id}` && ", ""],
  ["the buttons", '(act === "allow" && this.end)', 'act === "allow"'], ["the buttons", "this.at = 0; this.end = false;\n    return true", "return true"], ["the buttons", "if (key === this.key) return false;", "this.request = request;"],
  ["the buttons", "offset + viewport >= content - 1", "true"], ["the buttons", "[...this.sent].every((id) => answered.has(id))", "true"], ["the keys", "is_held || ", ""], ["the keys", "alt || ", ""], ["the keys", "shift || ", ""], ["the keys", "Boolean(control) === Boolean(platform)", "false"], ["the keys", "if (!(mac ? platform : control)) return null;", ""],
  ["the keys", 'return control ? "terminal" : null', 'return "terminal"'],  ["the buttons", "if (!place.whole) this.end = false;", ""], ["the buttons", "if (place.whole && atEnd", "if (atEnd"],
  ["a key let go", "!go || key !== this.key", "!go"], ["a key let go", "other(key) { if (key !== this.key) this.drop(); }", "other() {}"], ["a key let go", "this.drop();\n    go();", "go();"],
  ["the whole request on screen", "card.width >= cols * COL_W + CARD_PAD && ", ""], ["the whole request on screen", "card.width <= box.width - layoutOf(app).list - 40\n    && ", ""],
  ["the whole request on screen", "box.width <= app.width + 1 && ", ""], ["the whole request on screen", "box.height <= app.height - 48 && ", ""], ["the whole request on screen", " && card.viewport >= Math.min(card.content, 2 * LINE_H)", ""],
  ["why no request can be read", "code === NO_SCRIPT && machine", "code === NO_SCRIPT"], ["why no request can be read", 'lines.includes("node: not found")', 'line === "node: not found"'], ["why no request can be read", ' && lines.includes("node: not found")', ""], ["why no request can be read", ".slice(0, 5000)", ""],
  [SHELL, '[ "$OS" = Windows_NT ] && exit ${WINDOWS}; ', ""], ["what is known of it", 'app ? "other" : "text"', '"other"'], ["what is known of it", '(machine?.answers ? "none" : "text")', '"none"'],
  ["why no request can be read", "lines.find((l) => /Error\\b/.test(l)) ?? ", ""],
  [SHELL, "unset CLAUDECODE; ", ""], [SHELL, "; ${nodeSh}", '; exec "$@"'],
  ["what Herdr heard of it", "rowsOf(visible(said.length", "rowsOf((said.length"], ["what Herdr heard of it", "said.length > HEARD_MAX ? `${said.slice(0, HEARD_MAX)}…` : said", "said"], ["what Herdr heard of it", 'typeof msg === "string" ? msg.trim() : ""', "String(msg).trim()"],
];

const real = await load(source);
for (const [name, check] of Object.entries(cases)) try { check(real); } catch (e) { e.message = `${name}: ${e.message}`; throw e; }
for (const [name, rule, without] of RULES) {
  if (name === SHELL && process.platform === "win32") continue;
  assert.equal(source.split(rule).length, 2, `once in requests.js: ${rule}`);
  const found = failing(await load(source.replace(rule, () => without)));
  assert.ok(found, `nothing fails without: ${rule}`);
  assert.equal(found, name, `another case than "${name}" holds: ${rule}`);
}

// The window under another Agents window: what it holds keeps it.
const under = /if \((top\?\.mod === .*)\) \{ closeDialog\(\); return; \}/.exec(fs.readFileSync(new URL("./main.js", import.meta.url), "utf8"))[1];
const goes = ({ mod = "agents-window", modal = "o2", words = "", notes = [], sent = [] } = {}) => {
  const gate = new real.Gate();
  for (const x of sent) gate.sent.add(x);
  return new Function("top", "props", `return ${under};`).call({ words: () => words, notes: new Map(notes), gate, answered: new Set() }, { mod, modal }, () => ({ overlay: "o1" }));
};
assert.ok(goes(), "nothing in it");
assert.ok(!goes({ modal: "o1" }) && !goes({ mod: "reviews" }), "the last one opened, or under another mod's");
assert.ok(!goes({ words: "not on main" }) && !goes({ sent: [id("a")] }) && !goes({ notes: [["t7", { kind: "failed" }]] }), "a text, an answer on its way, one that failed");
fs.rmSync(tmp, { recursive: true, force: true });
console.log("ok");
