// Self-check of the Private tab: what the panel shows, asks and saves, with Herdr and git played here:
// node mods/gh-project/private.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime (no fs, assert or URL types there)
import fs from "fs"; import assert from "assert";
import * as backlog from "./backlog.js";

const at = (f) => new URL(f, import.meta.url), helpers = ["choices", "island", "slide", "no-git", "busy", "tool", "ages"].map((n) => fs.readFileSync(at(`./${n}.js`), "utf8").replace(/^import .*\n/gm, "").replace(/^export /gm, "")).join("\n"), en = JSON.parse(fs.readFileSync(at("./i18n/en.json"), "utf8"));
const source = fs.readFileSync(at("./main.js"), "utf8").replace(/^import .*;\n/gm, "").replace("export function", "function").replace("export default class", "return class");
const tr = (k, v = {}) => { const s = en[v.n === undefined ? k : `${k}.${v.n === 1 ? "one" : "other"}`] ?? en[k]; assert.ok(s, `no text for ${k}`); return s.replace(/\{(\w+)\}/g, (_, n) => v[n]); };

// An element that keeps its texts (tooltips too) and its clicks.
const element = () => {
  const own = { texts: [], clicks: {}, sizes: {}, id: "", cut: false, flex: false, ellipsed: [], lit: [], events: {} };
  const add = (x) => { if (typeof x === "string") { own.texts.push(x); if (own.cut && !own.flex) own.ellipsed.push(x); } else if (x?.own) { own.texts.push(...x.own.texts); own.lit.push(...x.own.lit); Object.assign(own.events, x.own.events); own.ellipsed.push(...x.own.ellipsed); Object.assign(own.clicks, x.own.clicks); Object.assign(own.sizes, x.own.sizes); } };
  const self = new Proxy({ own }, { get: (o, k) => (k === "own" ? own : (...args) => {
    if (k === "child" || k === "tooltip" || k === "content") add(args[0]);
    else if (k === "children") args[0].forEach(add);
    else if (k === "when") { if (args[0]) args[1](self); }
    else if (k === "id") own.id = args[0];
    else if (k === "opacity") own.texts.push(`opacity ${args[0]}`);
    else if (k === "on_click") own.clicks[own.id] = args[0];
    else if (k === "truncate") own.cut = true;
    else if (k === "flex") own.flex = true;
    else if (k === "bg" && args[0] === "#1010101f") own.lit.push(own.id);
    else if (k === "track_focus") own.events.focus = args[0];
    else if (k === "on_key_down") own.events.key = args[0];
    else if (k === "key_context") own.events.context = args[0];
    else if (k === "on_action") own.events[args[0]] = args[1];
    else if (k === "on_hover") own.clicks[`over:${own.id}`] = args[0];
    else if (k === "on_mouse_down_out") own.clicks[`out:${own.id}`] = args[0];
    else if (k === "on_size_change") own.sizes[own.id] = args[0];
    return self;
  }) });
  return self;
};
const SECRET = "Zebra", FILE = [`## Next version: ${SECRET} launch`, `- [ ] A1 ${SECRET} cart (#64) — build — doing`, `- [ ] A2 ${SECRET} menu — qa — blocked (${SECRET} logo)`, `- [x] A3 ${SECRET} icons — done`, "## Later", `- [ ] A4 ${SECRET} mail — you — todo (choose: ${SECRET})`].join("\n");
const ORIGIN = "https://github.com/acme/shop.git", ITEM = { n: 7, title: "Gift cards", url: `https://github.com/acme/shop/issues/7`, repo: "acme/shop", status: "Ready", fields: [] };
const PROJECT = { number: 3, title: "Storefront", url: "https://github.com/orgs/acme/projects/3", statuses: [{ name: "Ready", color: "BLUE" }, { name: "Done", color: "GREEN" }], phase: null, items: [ITEM] };
const tick = async (n = 30) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

/** The panel over a made-up machine: `files` by "machine:path", `git` by its subcommand. */
async function panel({ files = {}, origin = ORIGIN, projects = [PROJECT], git = {}, config = "{}", oldConfig = null, ages = null, now = 1e12, gh, account = "me" } = {}) {
  const w = { account, commands: [], has: { keys: false }, scrolled: [], terminals: [{ address: "@t" }], otherPanes: [], at: { pane: "p", tab: "t", terminal: "@t" }, now, folder: "/code/shop", space: "s1", machine: null, files, origin, projects, git, config, oldConfig, ages, gh, runs: [], execs: [], reports: [], reads: [], timers: [], shared: {}, blockHidden: false, blockGone: false, sideHidden: false, redraw: false, drawing: false, refused: 0, screen: "", zoom: 1 };
  const fakeDate = class extends Date { static now() { return w.now; } };
  const herdr = {
    theme: () => new Proxy({}, { get: () => "#101010" }), checking: () => false, settings: () => ({ zoom: w.zoom }), appHome: () => "/app", window: () => ({ visible: true, platform: "macos" }),
    spaces: () => [{ id: w.space, active: true, folder: w.folder, machine: w.machine }], focused: () => ({ space: w.space, ...w.at, cwd: w.folder }),
    nextCommand: () => new Promise((r) => w.commands.push(r)), terminals: () => w.terminals,
    panes: () => [...w.otherPanes, { pane: "p", tab: "t", cwd: w.folder, focused: true }], shared: (k) => w.shared[k], setShared: (k, v) => { w.shared[k] = v; },
    layout: () => ({ id: "side", hidden: w.sideHidden, children: w.blockGone ? [] : [{ id: "gh-project", hidden: w.blockHidden, size: { px: 322 } }] }),
    run: (name, args) => { w.runs.push([name, args]); if (name === "layout.hide") w.blockHidden = true; if (name === "layout.show") w.blockHidden = false; },
    readTextFile: async (path, { on } = {}) => {
      if (path === "/app/data/gh-project/config.json") return w.config;
      if (path === "/app/mods/gh-project/config.json") return w.oldConfig;
      if (path === "/app/data/gh-project/ages/config.json") return w.ages;
      if (path === "/app/mods/gh-project/ages/config.json") return null;
      w.reads.push(`${on ?? ""}:${path}`);
      const f = w.files[`${on ?? ""}:${path}`];
      return typeof f === "function" ? f() : f ?? null;
    },
    // As Herdr: refused when the file is no longer what the writer read.
    writeTextFile: async (path, text, read) => {
      const key = path === "/app/data/gh-project/ages/config.json" ? "ages" : "config";
      if (key === "config") assert.equal(path, "/app/data/gh-project/config.json");
      if (read !== undefined && read !== w[key]) throw new Error("changed since it was read");
      w[key] = text;
      return null;
    },
    exec: async (cmd, args, { on } = {}) => {
      w.execs.push([cmd, args, on]);
      if (cmd === "chmod" || args[1]?.includes("mkdir -p")) return { code: 0, stdout: "", stderr: "" }; // a new file of choices is closed to others
      if (args[1]?.includes("[ -e .git ]")) return w.git.above?.() ?? { code: 0, stdout: "", stderr: "" }; // outsideGit: no .git above
      if (args.includes("config")) return { code: w.account ? 0 : 1, stdout: w.account ?? "", stderr: "" }; // gh config get user
      if (cmd !== "git") return { code: 0, stderr: "", stdout: await (w.gh?.(args) ?? JSON.stringify(args.includes("--check") ? { repo: "acme/shop", has: w.projects.length > 0 } : { repo: "acme/shop", projects: w.projects })) };
      const sub = args[2], said = w.git[sub]?.(args, on);
      if (said !== undefined) return said;
      if (sub === "remote") return w.origin ? { code: 0, stdout: w.origin, stderr: "" } : { code: 2, stdout: "", stderr: "" };
      if (sub === "rev-parse") return { code: 0, stdout: `${args[1]}\n${args[1]}/.git\n`, stderr: "" };
      return { code: sub === "check-ignore" ? 0 : 1, stdout: "", stderr: "" };
    },
  };
  const names = { View: class {}, div: element, svg: (path) => (path === "state-icons/success.svg" ? element().child("(check)") : element()), v_flex: element, h_flex: element, Popup: { new: (_id, trigger) => element().child(trigger) }, dragPress() {}, dragOver() {}, ScrollHandle: { new: () => ({ scroll_to_item: (i) => w.scrolled.push(i) }) }, tr, loadStrings: async () => {}, lang: () => "en",
    openLink: async (url) => { w.runs.push(["link", url]); }, safeUrl: () => true, dialogKit: () => ({ message: (_color, _state, title, text, o) => { if (o?.report) w.reports.push(o.report); return element().child(title).child(text ?? ""); } }), Date: fakeDate, ...herdr, ...backlog };
  Object.assign(names, new Function("Date", ...Object.keys(herdr), `${helpers}; return { loadChoices, saveChoices, islandFill, find, slideBlock, noGit, outsideGit, whenFree, py, tool, ageOf, fingerprint, stamp };`)(fakeDate, ...Object.values(herdr)));
  const Panel = new Function(...Object.keys(names), source)(...Object.values(names));
  const cx = w.cx = { bound: [], bind_keys(list) { this.bound.push(...list); }, notify() { if (w.drawing) w.refused++; else w.redraw = true; }, // Herdr refuses it inside render()
    open_url() {}, stop_propagation() {}, sleep: async () => {}, spawn: (f) => { f(cx); },
    focus_handle: () => ({ focus: () => { w.has.keys = true; }, is_focused: () => w.has.keys }),
    timer: { every: (ms, f) => { const t = { ms, f, on: true, cancel() { this.on = false; } }; w.timers.push(t); return t; }, after: (ms, f) => { const t = { cancel() {} }; return t; } } };
  w.view = new Panel();
  w.view.init(undefined, cx);
  await tick();
  // Time goes on; each timer runs once per period.
  w.wait = async (ms, step = 1000) => { for (let t = 0; t < ms; t += step) { w.now += step; for (const x of w.timers) if (x.on && (x.ms < step || w.now % x.ms === 0)) x.f(cx); await tick(6); w.settle(); } };
  // `screen`: what the person sees, drawn again only when the panel asks for it.
  w.settle = () => { if (w.redraw) { w.redraw = false; w.screen = w.text(); } };
  w.draw = () => { w.drawing = true; try { return w.view.render(cx).own; } finally { w.drawing = false; } };
  w.text = () => w.draw().texts.join(" | ");
  w.size = (id, width) => { w.draw().sizes[id]({ width, height: 20 }, cx); w.settle(); };
  w.click = (id) => { const { clicks } = w.draw(); assert.ok(clicks[id], `nothing to click at ${id}`); clicks[id]({}, cx); w.settle(); };
  // A press on `id`, the pointer brought there: an open menu's list hears it first and may end it there. Without `id`, a
  // press out of the panel. Whether it went on.
  w.press = (id) => {
    const { clicks } = w.draw(), out = Object.keys(clicks).find((k) => k.startsWith("out:"));
    clicks["over:ghp-root"](Boolean(id), cx);
    clicks[`over:${id}`]?.(true, cx);
    let ended = false;
    if (out) clicks[out]({}, { ...cx, stop_propagation() { ended = true; } });
    w.settle();
    if (!ended && id) w.click(id);
    clicks[`over:${id}`]?.(false, cx);
    return !ended;
  };
  w.go = async (to) => { Object.assign(w, to); await w.wait(1000); };
  w.draw(); await tick(); await w.wait(1000);
  return w;
}
const HERE = ":/code/shop/.claude/backlog.md";

{ // No command on a block that isn't in the layout on screen (Herdr toasts it); back in it, shown or hidden as due.
  const w = await panel(), sent = () => w.runs.filter(([n]) => n.startsWith("layout.")).length;
  const before = sent();
  w.blockGone = true; w.view.setShown(false, w.cx);
  assert.equal(sent(), before);
  w.blockGone = false; w.view.setShown(false, w.cx);
  w.now += 300; w.view.slideTask.f(w.cx); // the slide's last step
  assert.ok(sent() > before && w.blockHidden);
}
const hidden = (w, why) => { assert.ok(!w.text().includes(SECRET), `${why}: ${w.text()}`); };
const shown = (w, why) => { assert.ok(w.text().includes(`${SECRET} cart`), `${why}: ${w.text()}`); };

{ // With a project, never by itself; a click shows it; it leaves after 5 minutes, with the space, the folder, the machine and a restart.
  const w = await panel({ files: { [HERE]: FILE } });
  hidden(w, "at start");
  assert.match(w.text(), /GitHub \| Private \| 1 \|.*Gift cards/, "GitHub, and the answers waited for");
  assert.doesNotMatch(w.text(), /left|Next version|Needs an answer/i, "no goal before the click");
  w.view.hoverId = "private-2"; hidden(w, "a private row's card outside Private"); w.view.hoverId = null;
  w.click("ghp-tab-private"); shown(w, "after the click");
  // The goal in the place of its words, then the answers first, with their question.
  assert.match(w.text(), /On this machine only \| Next version · Zebra launch \| Zebra launch \| 2 left \| NEEDS AN ANSWER \| 1 .*Zebra mail \| choose: Zebra \| you \| BLOCKED .*Zebra logo.*IN PROGRESS .*1 done/);
  assert.ok(!w.text().includes("icons"), "a finished task is only counted");
  w.view.hoverId = "private-3"; assert.match(w.text(), /Why \| Zebra logo/);
  w.view.hoverId = "private-6"; assert.match(w.text(), /Status \| Needs an answer \| What \| choose: Zebra \| Agent \| you/); w.view.hoverId = null;
  w.size("ghp-root", 240); assert.match(w.text(), /Zebra mail \| choose: Zebra \| you \|.*Zebra cart \| 1 done/); assert.doesNotMatch(w.text(), /\| (qa|build)\b/, "narrow: no agent nor issue, but the person");
  w.view.hoverId = "private-3"; assert.match(w.text(), /Agent \| qa/); w.view.hoverId = null; w.size("ghp-root", 336);
  await w.wait(298000); shown(w, "almost 5 minutes"); assert.ok(w.screen.includes(SECRET));
  await w.wait(2000); assert.ok(!w.screen.includes(SECRET), "nothing left on screen"); hidden(w, "after 5 minutes"); assert.equal(w.view.opened, null);
  for (const what of ["blockHidden", "sideHidden"]) { // The panel closed by hand, or its column.
    w.click("ghp-tab-private"); w[what] = true; await w.wait(2000); w[what] = false; hidden(w, `${what}, then shown again`);
  }
  w.click("ghp-tab-private"); w.click("ghp-tab-github"); hidden(w, "GitHub clicked");
  w.files[":/code/other/.claude/backlog.md"] = FILE;
  for (const to of [{ space: "s2" }, { folder: "/code/other" }, { machine: "build-box" }]) {
    const from = { space: w.space, folder: w.folder, machine: w.machine };
    w.click("ghp-tab-private"); shown(w, "before leaving");
    Object.assign(w, to); hidden(w, `at once with ${JSON.stringify(to)}`);
    Object.assign(w, from); w.draw(); await tick(); hidden(w, "and back at once"); await w.wait(1000); hidden(w, "and back");
  }
  // Nothing of the file leaves the panel: no program, no shared state, no saved setting but "known".
  w.click("ghp-tab-private"); w.click("ghp-row-private-3"); await w.wait(130000);
  assert.ok(!JSON.stringify([w.execs, w.runs, w.shared, w.config]).includes(SECRET));
  assert.deepEqual(JSON.parse(w.config), { project: {}, scope: {}, known: { [ORIGIN]: true } });
  assert.deepEqual(w.runs.filter(([n]) => n === "pane.split").map(([, a]) => a.props), [{ file: "/code/shop/.claude/backlog.md", on: null }]);
  w.click("ghp-issue-private-2"); await tick();
  assert.deepEqual(w.runs.at(-1), ["link", "https://github.com/acme/shop/issues/64"]);
}
{ // A change of the file shows within 10 s; the file gone, all is as without it.
  const w = await panel({ files: { [HERE]: FILE } });
  w.files[HERE] = `${FILE}\n- [ ] A4 Footer`;
  await w.wait(10000); assert.match(w.text(), /Private \| 1\b/);
  w.click("ghp-tab-private"); delete w.files[HERE];
  await w.wait(10000); hidden(w, "gone"); assert.ok(!w.text().includes("Private"));
}
{ // Without a backlog: no tab, the block hides and stays so.
  const w = await panel();
  assert.ok(!w.text().includes("Private")); assert.match(w.text(), /^Project \| Storefront/);
  const none = await panel({ projects: [] });
  assert.equal(none.blockHidden, true); assert.equal(JSON.parse(none.config).known[ORIGIN], false);
  assert.equal((await panel({ origin: null, projects: [] })).blockHidden, true);
  const started = w.execs.length; await w.wait(240000);
  assert.deepEqual(w.execs.slice(started).filter(([c, a]) => c === "git" && a[2] !== "remote"), [], "no program for the file at each refresh");
  const reads = none.reads.length; await none.wait(60000); assert.equal(none.reads.length, reads, "a hidden block doesn't read every 5 s");
}
for (const origin of [ORIGIN, null]) { // A backlog alone: the tasks show by themselves and stay; a click hides them until the next one or another space.
  const w = await panel({ files: { [HERE]: FILE }, projects: [], origin });
  assert.equal(w.blockHidden, false); shown(w, "alone");
  assert.match(w.text(), /^Project \| Private \| 1 \|/);
  assert.deepEqual(JSON.parse(w.config), origin ? { project: {}, scope: {}, known: { [ORIGIN]: true } } : {});
  await w.wait(310000); shown(w, "alone, after 5 minutes");
  w.click("ghp-tab-private"); hidden(w, "hidden by a click");
  assert.match(w.text(), origin ? /^Project \| Private \| 1 \|.*No GitHub project/ : /^Project \| Private \| 1 \|.*Not on GitHub/);
  await w.wait(310000); hidden(w, "and it stays so");
  w.click("ghp-tab-private"); shown(w, "clicked again"); await w.wait(310000); shown(w, "and it stays so");
  w.click("ghp-tab-private"); await w.go({ space: "s2" }); shown(w, "another space on the same folder");
  w.files[":/code/other/.claude/backlog.md"] = FILE; await w.go({ folder: "/code/other" }); shown(w, "another folder");
  assert.ok(!JSON.stringify([w.execs, w.runs, w.shared, w.config]).includes(SECRET));
}
{ // Alone is GitHub's answer, never a guess: hidden while it is read or refused, whatever was known.
  let answer;
  const slow = await panel({ files: { [HERE]: FILE }, projects: [], config: JSON.stringify({ known: { [ORIGIN]: false } }), gh: (args) => (args.includes("--check") ? '{"has": false}' : new Promise((r) => { answer = r; })) });
  hidden(slow, "GitHub is being read"); answer(JSON.stringify({ repo: "acme/shop", projects: [] })); await tick(); shown(slow, "GitHub has answered");
  slow.files[":/code/other/.claude/backlog.md"] = FILE; slow.git.remote = () => new Promise(() => {}); await slow.go({ folder: "/code/other" }); await slow.wait(6000); hidden(slow, "another folder, not answered yet");
  const click = await panel({ files: { [HERE]: FILE }, gh: (args) => (args.includes("--check") ? "{}" : new Promise((r) => { answer = r; })) });
  click.click("ghp-tab-private"); click.click("ghp-tab-github"); answer(JSON.stringify({ repo: "acme/shop", projects: [] })); await tick(); hidden(click, "hidden by a click before the answer");
  for (const said of ["{}", "", JSON.stringify({ projects: [], error: "auth" }), JSON.stringify({ projects: [], error: "scope" }), JSON.stringify({ projects: [], error: "API rate limit exceeded" })]) {
    const w = await panel({ files: { [HERE]: FILE }, gh: () => said });
    hidden(w, said); assert.match(w.text(), /GitHub \| Private/); w.click("ghp-tab-private"); shown(w, `clicked: ${said}`);
  }
}
{ // A failed refresh changes nothing: a project seen before is not gone, and alone stays alone. A project linked later is on GitHub.
  const git = {}, w = await panel({ files: { [HERE]: FILE }, git });
  w.gh = () => JSON.stringify({ projects: [], error: "offline" }); await w.wait(121000); hidden(w, "GitHub fails"); assert.match(w.text(), /GitHub \| Private.*Gift cards/);
  git.remote = () => ({ code: 255, stdout: "", stderr: "unreachable" }); await w.wait(121000); hidden(w, "git fails"); assert.match(w.text(), /GitHub \| Private.*Gift cards/);
  const bare = { remote: undefined }, none = await panel({ git: bare }); bare.remote = git.remote; await none.wait(125000); assert.equal(none.blockHidden, true, "git fails, no backlog: hidden");
  const a = await panel({ files: { [HERE]: FILE }, projects: [] });
  a.gh = () => JSON.stringify({ projects: [], error: "offline" }); await a.wait(121000); shown(a, "alone, GitHub fails");
  a.click("ghp-tab-private"); a.click("ghp-tab-private");
  a.gh = null; a.projects = [PROJECT]; a.click("ghp-refresh"); await tick(); a.settle();
  assert.ok(!a.screen.includes(SECRET)); hidden(a, "a project is linked"); assert.match(a.text(), /GitHub \| Private \| 1\b.*Gift cards/);
  a.projects = []; await a.wait(121000); shown(a, "the project is unlinked");
  a.gh = () => JSON.stringify({ projects: [], error: "auth" }); await a.wait(121000); shown(a, "alone, signed out later");
  a.gh = () => JSON.stringify({ projects: [], error: "offline" }); a.origin = "https://github.com/acme/other.git"; await a.wait(121000); hidden(a, "another repository, not answered yet");
  const gone = await panel({ files: { [HERE]: FILE } }); gone.projects = []; await gone.wait(121000); gone.gh = a.gh; await gone.wait(121000);
  gone.click("ghp-tab-private"); hidden(gone, "unlinked, then GitHub fails"); assert.doesNotMatch(gone.text(), /Gift cards/);
}
{ // The card of a task goes with its place, and a machine asleep shows no error, even while its file is still looked for.
  const w = await panel({ files: { [HERE]: FILE, ":/code/other/.claude/backlog.md": FILE }, projects: [] });
  w.view.hoverId = "private-2"; assert.match(w.text(), /Line/); await w.go({ folder: "/code/other" }); shown(w, "the other folder's"); assert.doesNotMatch(w.text(), /Line/);
  const git = {}, s = await panel({ git }); git.remote = () => Promise.reject(new Error("unreachable")); git["rev-parse"] = () => new Promise(() => {});
  await s.go({ space: "s3", machine: "build-box" }); assert.equal(s.blockHidden, false); assert.doesNotMatch(s.text(), /can't be read|unreachable/);
}
{ // The block hides once the file was looked for, never before it shows again; a failure doesn't forget the backlog.
  let give, tell;
  const known = (v) => JSON.stringify({ known: { [ORIGIN]: v } });
  const w = await panel({ projects: [], files: { [HERE]: () => new Promise((r) => { give = r; }) } });
  assert.equal(w.blockHidden, false); give(null); await tick(); assert.equal(w.blockHidden, true);
  const shows = await panel({ config: known(false), files: { [HERE]: () => new Promise(() => {}) }, gh: (args) => (args.includes("--check") ? "{}" : undefined) });
  assert.equal(shows.blockHidden, false, "a project doesn't wait for the file");
  const first = await panel({ projects: [], config: known(false), files: { [HERE]: FILE }, git: { remote: () => new Promise((r) => { tell = r; }) } });
  tell({ code: 0, stdout: ORIGIN, stderr: "" }); await tick();
  assert.equal(first.view.slideTask, null, "no slide");
  const lost = await panel({ projects: [], config: known(true), git: { "rev-parse": () => ({ code: 124, stdout: "", stderr: "" }) } });
  assert.equal(JSON.parse(lost.config).known[ORIGIN], true);
}
{ // Neither waits for the other, and GitHub signed out leaves Private.
  let answer;
  const slow = await panel({ files: { [HERE]: FILE }, gh: () => new Promise((r) => { answer = r; }) });
  assert.match(slow.text(), /Private \| 1 \|.*Loading/); slow.click("ghp-tab-private"); shown(slow, "GitHub is loading");
  answer("{}");
  let give;
  const file = await panel({ files: { [HERE]: () => new Promise((r) => { give = r; }) } });
  assert.match(file.text(), /Gift cards/); give(FILE); await tick(); assert.match(file.text(), /Private \| 1\b/);
  const out = await panel({ files: { [HERE]: FILE }, gh: () => JSON.stringify({ repo: "acme/shop", projects: [], error: "auth" }) });
  assert.match(out.text(), /GitHub \| Private.*GitHub signed out/); out.click("ghp-tab-private"); shown(out, "signed out");
}
{ // The answer of a space left meanwhile is dropped; the new one's is read after it.
  const waiting = []; let give;
  const w = await panel({ files: { [HERE]: () => new Promise((r) => waiting.push(r)), ":/code/other/.claude/backlog.md": () => new Promise((r) => { give = r; }) } });
  await w.go({ folder: "/code/other" });
  waiting.forEach((r) => r(FILE)); await tick();
  assert.ok(!w.text().includes("Private")); give("- [ ] B1 Other — you — todo (now)"); await tick();
  assert.match(w.text(), /Private \| 1\b/); w.click("ghp-tab-private"); assert.match(w.text(), /Other/); hidden(w, "another space's");
}
{ // On another machine: read and asked there, every 30 s; one that no longer answers keeps the tasks and gets one call at a time.
  const REMOTE = "build-box:/code/shop/.claude/backlog.md", w = await panel({ files: {} });
  w.files[REMOTE] = FILE; await w.go({ space: "s3", machine: "build-box" }); await tick();
  assert.deepEqual(w.reads.filter((r) => r.startsWith("build-box:")), [REMOTE]);
  await w.wait(28000); assert.equal(w.reads.filter((r) => r === REMOTE).length, 1); await w.wait(8000); assert.equal(w.reads.filter((r) => r === REMOTE).length, 2);
  assert.ok(w.execs.filter(([c, a]) => c === "git" && a[2] === "check-ignore").at(-1)[2] === "build-box");
  w.click("ghp-tab-private"); assert.match(w.text(), /On build-box only/);
  w.files[REMOTE] = () => Promise.reject(new Error("build-box is unreachable")); await w.wait(36000);
  assert.match(w.text(), /build-box isn't answering.*Tasks read at/); shown(w, "kept");
  let calls = 0; w.files[REMOTE] = () => { calls++; return new Promise(() => {}); };
  await w.wait(200000); assert.equal(calls, 1, "calls don't pile up");
  const never = await panel({ files: {} }); never.files[REMOTE] = () => Promise.reject(new Error("build-box is unreachable")); await never.go({ space: "s3", machine: "build-box" });
  assert.ok(!never.text().includes("Private"));
  w.files[HERE] = FILE; await w.go({ space: "s1", machine: null }); w.click("ghp-tab-private"); assert.equal(w.view.busyShown, false, "a reading still under way elsewhere doesn't turn the icon");
  never.files[REMOTE] = () => Promise.reject(new Error("`herdr.readTextFile`: stream did not contain valid UTF-8")); await never.wait(36000);
  never.click("ghp-tab-private"); assert.match(never.text(), /can't be read \| stream did not/, "not UTF-8: the machine did answer");
}
const ROOT = ":/code/shop/backlog.md", notRepo = () => ({ code: 128, stdout: "", stderr: "fatal: not a git repository" });
const BARE = { remote: notRepo, "rev-parse": notRepo };
const NO_GIT = () => Promise.reject(new Error("`herdr.exec`: cannot run git: No such file or directory (os error 2)"));
for (const git of [BARE, { remote: NO_GIT, "rev-parse": NO_GIT }]) { // No repository, or no git there: the folder's own backlog.md, alone.
  const w = await panel({ files: { [ROOT]: FILE }, git });
  assert.equal(w.blockHidden, false); shown(w, "alone"); assert.match(w.text(), /^Project \| Private \| 1 \|/);
  assert.ok(!w.text().includes("commit")); assert.ok(!w.execs.some(([, a]) => ["check-ignore", "ls-files"].includes(a[2])), "nothing to warn about");
  w.click("ghp-row-private-2"); assert.equal(w.runs.filter(([n]) => n === "pane.split").at(-1)[1].props.file, "/code/shop/backlog.md");
  assert.deepEqual(JSON.parse(w.config), {}); assert.ok(!JSON.stringify([w.execs, w.shared, w.config]).includes(SECRET));
  assert.ok(w.reads.every((r) => r === HERE || r === ROOT), `no parent folder: ${w.reads}`);
  w.click("ghp-tab-private"); hidden(w, "hidden by a click"); assert.match(w.text(), /Not on GitHub/);
  w.files[HERE] = "- [ ] B1 Other"; await w.wait(121000); w.click("ghp-tab-private"); assert.match(w.text(), /Other/); hidden(w, ".claude/backlog.md comes first");
  delete w.files[HERE]; delete w.files[ROOT]; await w.wait(121000); assert.equal(w.blockHidden, true, "both gone");
  const reads = w.reads.length; await w.wait(60000); assert.equal(w.reads.length, reads, "a hidden block doesn't read every 5 s");
}
{ // In a repository, backlog.md is not read; a folder that becomes one, or stops being one, is noticed.
  const git = {}, w = await panel({ files: { [ROOT]: FILE }, git, origin: null, projects: [] });
  assert.equal(w.blockHidden, true); assert.ok(!w.reads.includes(ROOT));
  Object.assign(git, BARE); await w.go({ space: "s2" }); shown(w, "a folder without git");
  delete git.remote; delete git["rev-parse"]; await w.wait(121000); assert.equal(w.blockHidden, true, "git init");
}
{ // Without git on another machine: read there, at the same pace; a machine that doesn't answer is not taken for one.
  const w = await panel({ files: { "build-box:/code/shop/backlog.md": FILE }, git: BARE }); await w.go({ space: "s3", machine: "build-box" });
  shown(w, "there"); w.click("ghp-tab-private"); w.click("ghp-tab-private"); assert.match(w.text(), /Private \| 1/);
  const n = w.reads.length; await w.wait(25000); assert.equal(w.reads.length, n); await w.wait(10000); assert.equal(w.reads.length, n + 2, "the two names, every 30 s");
  const lost = await panel({ files: { "build-box:/code/shop/backlog.md": FILE }, git: { ...BARE } }); await lost.go({ space: "s3", machine: "build-box" });
  lost.git.above = () => Promise.reject(new Error("build-box is unreachable")); await lost.wait(121000); shown(lost, "lost between git's answer and the reading: kept");
  // Its core is full for a moment: asked again within seconds, at any step.
  const full = () => Promise.reject(new Error("`herdr.exec`: 16 execs are running already\ntry again later"));
  for (const step of ["rev-parse", "above", "file"]) {
    const git = { ...BARE }, file = "build-box:/code/shop/backlog.md", b = await panel({ files: { [file]: FILE }, git }), then = git[step];
    let left = 2; const twice = (/** @type {() => unknown} */ next) => () => (left-- > 0 ? full() : next());
    if (step === "file") b.files[file] = twice(() => FILE); else git[step] = twice(then ?? (() => undefined));
    await b.go({ space: "s3", machine: "build-box" }); await tick(); shown(b, `busy: ${step}`); assert.equal(b.blockHidden, false);
  }
  const stuck = await panel({ files: {}, git: { ...BARE, "rev-parse": full } }); await stuck.go({ space: "s3", machine: "build-box" });
  assert.equal(stuck.execs.filter(([, a, on]) => a[2] === "rev-parse" && on).length, 6, "then left until the next look");
  { // Left and back between two tries: still that folder, not the one seen meanwhile.
    const file = "build-box:/code/shop/backlog.md", git = { ...BARE }, b = await panel({ files: { [file]: FILE, "build-box:/code/other/.claude/backlog.md": "- [ ] B1 Other" }, git });
    await b.go({ space: "s3", machine: "build-box" }); shown(b, "before");
    let next; b.cx.sleep = () => new Promise((r) => { next = r; });
    b.files[file] = full; await b.wait(36000); assert.ok(next, "a try is waiting"); b.files[file] = FILE;
    delete git.remote; delete git["rev-parse"]; await b.go({ space: "s1", machine: null, folder: "/code/other" });
    Object.assign(git, BARE); await b.go({ space: "s3", machine: "build-box", folder: "/code/shop" });
    next(); await tick(); shown(b, "back"); assert.ok(!b.reads.includes("build-box:/code/other/.claude/backlog.md"));
  }
  // So is the project's, at each of its questions, with the last data still on screen.
  for (const step of ["remote", "check-ignore"]) {
    let left = 2; const git = {}, b = await panel({ files: { [`build-box:/code/shop/${backlog.FILE}`]: FILE }, git });
    git[step] = (_, on) => (on && left-- > 0 ? full() : undefined);
    await b.go({ space: "s3", machine: "build-box" }); await tick(); assert.equal(left, -1, step); assert.match(b.text(), /Gift cards/, step); assert.ok(!b.text().includes("commit"), step);
  }
  {
    const git = {}, b = await panel({ git }), nap = b.cx.sleep, next = [];
    await b.go({ space: "s3", machine: "build-box" }); b.cx.sleep = () => new Promise((r) => { next.push(r); });
    git.remote = full; await b.wait(120000); assert.equal(next.length, 1); assert.match(b.text(), /Gift cards/, "kept between two tries"); assert.doesNotMatch(b.text(), /running already/);
    // Elsewhere meanwhile: no more tries, and that place's data stays.
    delete git.remote; b.projects = [{ ...PROJECT, items: [{ ...ITEM, title: "Other cards" }] }]; b.origin = "https://github.com/acme/other.git"; await b.go({ space: "s1", machine: null, folder: "/code/other" });
    const n = b.execs.length; next[0](); await tick(); assert.equal(b.execs.length, n, "no try for a place left"); assert.match(b.text(), /Other cards/); assert.equal(b.view.loading, false);
    b.cx.sleep = nap; git.remote = full; b.execs.length = 0; await b.go({ space: "s3", machine: "build-box", folder: "/code/shop" }); await tick();
    assert.equal(b.execs.filter(([, a]) => a[2] === "remote").length, 6); assert.equal(b.view.data.failed, "`herdr.exec`: 16 execs are running already\ntry again later", "then as any failure"); assert.doesNotMatch(b.text(), /Other cards/);
  }
  for (const step of ["rev-parse", "check-ignore"]) { // Another folder of that machine: the private tab's tries for the one left end too.
    const next = [], git = { [step]: ([, folder], on) => (on && folder === "/code/shop" ? full() : undefined) }, b = await panel({ files: { [`build-box:/code/shop/${backlog.FILE}`]: FILE }, git });
    b.cx.sleep = () => new Promise((r) => { next.push(r); }); await b.go({ space: "s3", machine: "build-box" }); assert.equal(next.length, 1, step);
    await b.go({ folder: "/code/other" }); next[0](); await tick();
    assert.equal(b.execs.filter(([, a, on]) => on && a[1] === "/code/shop" && a[2] === step).length, 1, step);
  }
  const away = () => Promise.reject(new Error("`herdr.exec`: unknown machine \"build-box\""));
  const gone = await panel({ files: {}, git: { remote: away, "rev-parse": away }, projects: [] });
  gone.files[ROOT] = FILE; await gone.wait(121000); assert.ok(!gone.text().includes("Private"));
}
{ // A .git is there: a repository git refuses (another owner, broken) or can't be asked about; its backlog.md may be public.
  const above = () => ({ code: 1, stdout: "", stderr: "" });
  for (const git of [BARE, { remote: NO_GIT, "rev-parse": NO_GIT }]) {
    const w = await panel({ files: { [ROOT]: FILE }, git: { ...git, above } }); await w.wait(121000);
    assert.equal(w.blockHidden, true); assert.ok(!w.reads.includes(ROOT)); assert.ok(!w.text().includes("Private"));
  }
  // git gone for a while from a repository on screen: its tasks and its saved choice stay.
  const git = { above }, w = await panel({ files: { [HERE]: FILE }, git });
  Object.assign(git, { remote: NO_GIT, "rev-parse": NO_GIT }); await w.wait(121000);
  assert.match(w.text(), /GitHub \| Private \| 1\b.*Gift cards/); assert.equal(JSON.parse(w.config).known[ORIGIN], true);
}
{ // git init around a backlog on screen: git is asked at once, and its silence is a warning.
  const git = { ...BARE }, w = await panel({ files: { [HERE]: FILE }, git, origin: null }); assert.ok(!w.text().includes("commit"));
  delete git.remote; delete git["rev-parse"]; git["check-ignore"] = () => ({ code: 124, stdout: "", stderr: "" }); await w.wait(121000); assert.match(w.text(), /can't say/);
}
{ // backlog.md that can't be read says so, and its copy stays wordless about it.
  const w = await panel({ files: { [ROOT]: () => Promise.reject(new Error("Permission denied (os error 13)")) }, git: BARE });
  assert.equal(w.blockHidden, false); w.click("ghp-tab-private"); w.click("ghp-tab-private"); assert.match(w.text(), /can't be read \| Permission denied/);
}
{ // A worktree without the file reads the main clone's, and git is asked there.
  const w = await panel({ files: { [HERE]: FILE }, git: { "rev-parse": () => ({ code: 0, stdout: "/code/shop-cart\n/code/shop/.git\n", stderr: "" }) } });
  assert.match(w.text(), /Private \| 1\b/);
  assert.deepEqual(w.execs.find(([, a]) => a[2] === "check-ignore")[1], ["-C", "/code/shop", "check-ignore", "-q", "--", ".claude/backlog.md"]);
  w.files[":/code/shop-cart/.claude/backlog.md"] = FILE; await w.wait(6000);
  assert.equal(w.execs.filter(([, a]) => a[2] === "check-ignore").at(-1)[1][1], "/code/shop-cart", "another file is asked about at once");
}
for (const [code, listed, want, lsCode = 0] of [[0, "", null], [1, "", /doesn't ignore/], [1, ".claude/backlog.md\n", /git tracks/], [128, "", null], [128, "120000 1a2b 0\t.claude\n", null],
  [128, "160000 1a2b 0\t.claude\n", /can't say/], [128, "", /can't say/, 128], [124, "", /can't say/]]) { // What a commit could take: a linked folder, a submodule, a broken repository, no answer.
  const w = await panel({ files: { [HERE]: FILE }, git: { "check-ignore": () => ({ code, stdout: "", stderr: "" }), "ls-files": () => ({ code: lsCode, stdout: listed, stderr: "" }) } });
  hidden(w, "warned"); w.click("ghp-tab-private");
  if (want) assert.match(w.text(), want); else assert.ok(!w.text().includes("commit"));
  const asked = () => w.execs.filter(([, a]) => a[2] === "check-ignore").length, first = asked();
  delete w.files[HERE]; await w.wait(6000); w.files[HERE] = FILE; await w.wait(6000);
  assert.equal(asked(), first + 1, "a file that comes back is asked about at once");
  await w.wait(15000); assert.equal(asked(), first + 1, "not asked at each reading");
}
{ // The refresh icon goes back to rest, a change or not; git silent after an answer keeps it.
  const git = {}, w = await panel({ files: { [HERE]: FILE }, git });
  w.click("ghp-tab-private"); w.redraw = false; w.click("ghp-refresh"); w.redraw = false; await tick(); assert.ok(w.redraw, "drawn again once read");
  git["check-ignore"] = () => ({ code: 124, stdout: "", stderr: "" }); await w.wait(35000); assert.ok(!w.text().includes("commit"));
}
{ // Too big, refused, empty, unreadable lines.
  for (const [said, want] of [["`herdr.readTextFile`: Text file exceeds 1 MiB", /too big/], ["`herdr.readTextFile`: Permission denied (os error 13)", /can't be read \| Permission denied/]]) {
    const w = await panel({ files: { [HERE]: () => Promise.reject(new Error(said)) } });
    assert.ok(!w.text().includes("Permission")); w.click("ghp-tab-private"); assert.match(w.text(), want);
  }
  // "Copy the error" on the tab: words made here, whatever the failure quotes.
  for (const [said, want] of [[`Text file exceeds 1 MiB: ${SECRET}`, "over 1 MiB"], [`Permission denied: ${SECRET}`, "permission denied"], [`${SECRET}: not valid UTF-8`, "not UTF-8 text"], [`${SECRET} ate it`, "unknown reason"]]) {
    const w = await panel({ files: { [HERE]: () => Promise.reject(new Error(said)) } });
    w.click("ghp-tab-private"); w.reports.length = 0; w.draw();
    assert.deepEqual(w.reports, [{ where: "Project > Private", what: "The backlog can't be read", error: want }]);
  }
  const w = await panel({ files: { [HERE]: "" } }); w.click("ghp-tab-private"); assert.match(w.text(), /No task in the file/);
  w.files[HERE] = "- [ ]\n- [x] A1 Cart"; await w.wait(6000); assert.match(w.text(), /1 line to fix.*\(check\) \| Everything is done.*1 done/);
  w.files[HERE] = "- [ ] Cart — doing\n- [ ] Cart\n".repeat(75); await w.wait(6000); assert.match(w.text(), /50 more in the file/);
  w.click("ghp-more"); assert.equal(w.draw().texts.filter((x) => x === "Cart").length, 100);
}
{ // A line to fix is told under its task and in its card, only after the click; nothing of it is saved or sent.
  const w = await panel({ files: { [HERE]: `- [ ] ZZ-12 Zebra cart — build — doing (Zebra next)\n- [ ] A2 Zebra menu — build — blocked (after ZZ-9: Zebra)\n- [x] ZZ-9 Zebra logo — build — done\n- [ ] ZZ-7 Zebra font — qa — soon` } });
  const told = /Zebra|ZZ-|soon|to fix/;
  assert.ok(!told.test(w.text()), w.text());
  w.click("ghp-tab-private");
  assert.match(w.text(), /2 lines to fix/);
  assert.match(w.text(), /ZZ-9 is done: this can go on/);
  assert.match(w.text(), /unknown state: soon/);
  assert.ok(!w.text().includes("Zebra next"), "a text shows in the row only for a blocked task");
  w.view.hoverId = "private-1"; assert.match(w.text(), /What \| Zebra next/);
  w.view.hoverId = "private-2"; assert.match(w.text(), /Why \| after ZZ-9: Zebra \| To fix \| ZZ-9 is done/);
  assert.ok(!/Zebra|ZZ-|soon/.test(JSON.stringify([w.execs, w.runs, w.shared, w.config, w.reports])));
}
{ // The choices of an earlier version are taken over; a choice is written in data/ over what the file holds, and nothing empties.
  const second = { ...PROJECT, number: 4, title: "Warehouse" }, other = "acme/other";
  const w = await panel({ config: null, oldConfig: JSON.stringify({ project: { "acme/shop": 4 } }), projects: [PROJECT, second] });
  assert.equal(w.view.config.project["acme/shop"], 4);
  w.config = JSON.stringify({ project: { [other]: 9 } }); // another window's choice
  w.click("ghp-menu-project"); w.click("ghp-project-3"); await tick();
  assert.deepEqual(JSON.parse(w.config).project, { "acme/shop": 3, [other]: 9 });
  assert.match(w.text(), /Gift cards/);
}
// A space without a folder: load() answers before it returns (a task runs at once up to its first await). From render()
// it asks for no redraw; the timers that call it ask for their own.
{
  const w = await panel();
  w.folder = ""; w.draw(); await tick();
  assert.deepEqual([w.refused, w.view.loading, w.view.data.projects], [0, false, []]);
}
for (const ms of [1000, 120000]) {
  const w = await panel();
  w.folder = ""; w.redraw = false;
  w.timers.find((t) => t.ms === ms).f(w.cx); await tick();
  assert.deepEqual([w.redraw, w.view.data.projects], [true, []], `redrawn by the ${ms} ms timer`);
}

{ // The time gives way to the icons: drawn only in room enough for it, then told by the refresh button.
  const w = await panel({ files: { [HERE]: FILE } });
  const drawn = () => [w.draw().texts.includes("just now"), w.text().includes("Refresh · Updated at")];
  for (const [width, want] of [[69, [false, true]], [0, [false, true]], [70, [true, false]]]) { w.size("ghp-room", width); assert.deepEqual(drawn(), want, `${width} px left`); }
  w.click("ghp-tab-private"); w.size("ghp-room", 12); assert.deepEqual(drawn(), [false, true]); assert.ok(w.draw().clicks["ghp-file"] && w.draw().clicks["ghp-refresh"] !== undefined);
  w.zoom = 1.5; // sizes come with the zoom, what is drawn is written without it
  w.size("ghp-room", 104); assert.deepEqual(drawn(), [false, true]); w.size("ghp-room", 105); assert.deepEqual(drawn(), [true, false]);
  w.size("ghp-root", 449); assert.ok(w.view.narrow); w.size("ghp-root", 450); assert.ok(!w.view.narrow);
  const none = await panel();
  assert.ok(!none.draw().sizes["ghp-room"], "without tabs the title gives way, the time stays");
}

{ // What a repository answered comes back as soon as it is known again, with its time; never another's, nor another account's.
  const OTHER = "https://github.com/acme/other.git", cards = [{ ...PROJECT, items: [{ ...ITEM, title: "Other cards", repo: "acme/other" }] }];
  let hang = false;
  const w = await panel({ files: { [HERE]: FILE } });
  w.gh = (args) => (hang ? new Promise(() => {}) : JSON.stringify(args.includes(OTHER) ? { repo: "acme/other", projects: cards } : { repo: "acme/shop", projects: [PROJECT] }));
  const leave = async () => { hang = false; await w.go({ folder: "/code/other", origin: OTHER }); assert.match(w.text(), /Other cards/); assert.doesNotMatch(w.text(), /Gift cards/); };
  const back = async (to = {}) => { hang = true; await w.go({ folder: "/code/shop", origin: ORIGIN, ...to }); };
  await leave(); await w.wait(180000); await back();
  assert.match(w.text(), /just now|3 min/); assert.match(w.text(), /Gift cards/, "before GitHub answers"); assert.doesNotMatch(w.text(), /Loading|Other cards|opacity/); hidden(w, "no private title from memory");
  await w.wait(600000); assert.match(w.text(), /opacity 0\.55/, "half dimmed past 10 minutes");
  for (const to of [{ account: "someone" }, { account: null }]) { await leave(); await back(to); assert.doesNotMatch(w.text(), /Gift cards/, JSON.stringify(to)); w.account = "me"; }
  // A failed reading keeps what is on screen, even once the account can't be told; what comes after the space was left is dropped.
  const limited = () => JSON.stringify({ repo: "acme/shop", projects: [], error: "API rate limit exceeded" }), answers = w.gh;
  await leave(); await w.go({ folder: "/code/shop", origin: ORIGIN });
  w.gh = limited; w.account = null; await w.wait(120000); assert.match(w.text(), /Gift cards/, "account unknown"); assert.equal(w.view.data.stale, "API rate limit exceeded"); w.account = "me"; w.gh = answers;
  await leave(); w.gh = limited; await w.go({ folder: "/code/shop", origin: ORIGIN }); assert.match(w.text(), /Gift cards/, "from memory"); assert.equal(w.view.data.stale, "API rate limit exceeded"); w.gh = answers;
  await leave(); let late; w.gh = () => new Promise((r) => { late = r; }); await w.go({ folder: "/code/shop", origin: ORIGIN }); const shop = late; await w.go({ folder: "/code/other", origin: OTHER });
  shop(JSON.stringify({ repo: "acme/shop", projects: [PROJECT] })); await tick(); assert.doesNotMatch(w.text(), /Gift cards/, "an answer for a space left"); w.gh = answers;
  // On the spot, at a timed refresh: another remote or account clears the cards before the answer.
  for (const to of [{ account: "someone" }, { origin: "https://github.com/acme/new.git" }]) {
    await leave(); await w.go({ folder: "/code/shop", origin: ORIGIN }); assert.match(w.text(), /Gift cards/); hang = true; Object.assign(w, to); await w.wait(120000);
    assert.doesNotMatch(w.text(), /Gift cards/, JSON.stringify(to)); w.account = "me";
  }
  // Left before git named the repository: its cards don't come back on the next space.
  await leave(); let named; w.git.remote = () => new Promise((r) => { named = r; }); await w.go({ folder: "/code/shop", origin: ORIGIN }); delete w.git.remote;
  hang = true; await w.go({ folder: "/code/third", origin: "https://github.com/acme/third.git" }); named({ code: 0, stdout: ORIGIN, stderr: "" }); await tick(); assert.doesNotMatch(w.text(), /Gift cards/, "two changes in a row");
  // A project closed since is forgotten, and 24 repositories are kept at most.
  await leave(); w.gh = () => JSON.stringify({ repo: "acme/shop", projects: [] }); await w.go({ folder: "/code/shop", origin: ORIGIN }); assert.ok(!w.view.last.has(ORIGIN)); w.gh = answers;
  hang = false; for (let i = 0; i < 26; i++) await w.go({ folder: `/code/r${i}`, origin: `https://github.com/acme/r${i}.git` });
  assert.equal(w.view.last.size, 24);
  await leave(); await back({ origin: "https://github.com/acme/new.git" }); assert.doesNotMatch(w.text(), /Gift cards|Other cards/, "another remote on the same folder");
  await leave(); w.git.remote = () => new Promise(() => {}); await back(); assert.doesNotMatch(w.text(), /Gift cards|Other cards|ago|min|just now/, "repository not known yet: nothing, no time either");
}

{ // The GitHub tab: the sprint counted, else the milestone, else the progress; the backlog only counted.
  const statuses = [["Backlog", "GRAY"], ["Ready", "BLUE"], ["In progress", "YELLOW"], ["Done", "GREEN"]].map(([name, color]) => ({ name, color }));
  const item = (n, status, phaseId, more) => ({ n, title: `Task ${n}`, url: null, repo: "acme/shop", status, phaseId, who: "alex", fields: [], ...more });
  const items = [item(1, "Done", "it"), item(2, "In progress", "it"), item(3, "In progress", null), item(4, "Ready", "it"), item(5, "Ready", null), item(6, "Backlog", "it")];
  const iteration = (duration) => ({ kind: "iteration", field: "Sprint", iterations: [{ id: "it", title: "Sprint 14", startDate: new Date(1e12 - 86400000).toISOString().slice(0, 10), duration }] });
  const board = (phase, of = items) => panel({ projects: [{ ...PROJECT, statuses, phase, items: of }] });
  const w = await board(iteration(14)), text = w.text();
  assert.match(text, /Sprint 14 · \d+ \w+ → \d+ \w+ \| Sprint 14 \| 1 \/ 4 done \| \d+ d left/);
  assert.match(text, /IN PROGRESS \| 2 .*#2 \| Task 2 \| alex .*#3 \| Task 3 \| not in sprint \| alex .*READY \| 1 .*Task 4/);
  assert.match(text, /1 ready not in sprint, 1 in Backlog, on GitHub/);
  assert.doesNotMatch(text, /Task [56]|Progress/);
  w.size("ghp-root", 240);
  assert.match(w.text(), /Sprint 14 \| 1 \/ 4 \| \d+ d \|.*Task 3 \| not in sprint \|(?! alex).*1 ready not in sprint, 1 in Backlog \| 2 more, on GitHub/);
  // The person a row cuts or leaves out is in the card, once: an Agent field may say another, or the same.
  const people = await board(iteration(14), [item(1, "Ready", "it", { fields: [["Agent", "bot", null]] }), item(2, "Ready", "it", { who: "bot", fields: [["Agent", "bot", null]] })]);
  people.view.hoverId = "3-1"; assert.match(people.text(), /Agent \| bot \| Assignee \| alex/);
  people.view.hoverId = "3-2"; assert.doesNotMatch(people.text(), /Assignee/);
  const done = await board(iteration(14), [items[0], items[4]]);
  assert.match(done.text(), /\(check\) \| Everything is done in this sprint.*1 ready not in sprint, on GitHub/);
  const none = await board(null);
  assert.match(none.text(), /Progress \| 1 \/ 6 .*READY \| 2 /); assert.doesNotMatch(none.text(), /sprint/i);
  const over = await board(iteration(0));
  assert.match(over.text(), /Progress \| 1 \/ 6/, "between two sprints");
  const milestone = await board({ kind: "select", field: "Milestone", options: ["Beta"] }, items.map((it) => ({ ...it, phase: "Beta" })));
  assert.match(milestone.text(), /Milestone Beta \| 1 of 1 \| 1 \/ 6/); assert.doesNotMatch(milestone.text(), /Progress \||sprint/);
}
{ // The age of what drags, in the row and in the card.
  const statuses = [["Ready", "BLUE"], ["In progress", "YELLOW"], ["Blocked", "RED"], ["Done", "GREEN"]].map(([name, color]) => ({ name, color }));
  const item = (n, status, days) => ({ n, title: `Task ${n}`, url: null, repo: "acme/shop", status, who: "alex", fields: [["Status", status, "GRAY"], ["Size", "3", null]], since: days === undefined ? null : new Date(1e12 - days * 86400000).toISOString() });
  const w = await panel({ projects: [{ ...PROJECT, statuses, items: [item(1, "In progress", 6), item(2, "In progress", 4), item(3, "Blocked", 2), item(4, "Ready", 30), item(5, "Blocked")] }] });
  assert.match(w.text(), /#3 \| Task 3 \| 2 d \| alex \| #5 \| Task 5 \| alex .*#1 \| Task 1 \| 6 d \| alex \| #2 \| Task 2 \| alex .*#4 \| Task 4 \| alex/);
  w.view.hoverId = "3-1"; assert.match(w.text(), /Status \| In progress \| Since \| 6 d, \d+ \w+ \| Size \| 3/);
  w.view.hoverId = "3-2"; assert.doesNotMatch(w.text(), /Since/);
  w.view.hoverId = null; w.size("ghp-root", 240); assert.match(w.text(), /#1 \| Task 1 \| 6 d \| #2 \| Task 2 \| READY/, "narrow: the person leaves every row");
}
{ // No number at nothing waited for; a section without a goal keeps its words; no goal line once all is done.
  const w = await panel({ files: { [HERE]: "## Sprint\n- [ ] A1 Cart — build — doing" } });
  assert.match(w.text(), /GitHub \| Private \| Updated/, "nothing at zero");
  w.click("ghp-tab-private"); assert.match(w.text(), /On this machine only \| Sprint \| Sprint \| 1 left \| IN PROGRESS/);
  w.files[HERE] = "## Sprint: Payments\n- [x] A1 Cart"; await w.wait(6000);
  assert.match(w.text(), /\(check\) \| Everything is done/); assert.doesNotMatch(w.text(), /Payments|left/);
}
{ // One line for the project and the repository, a menu only where there is a choice; the choice is kept.
  const second = { ...PROJECT, number: 4, title: "Warehouse" }, shared = { ...PROJECT, items: [ITEM, { ...ITEM, n: 8, title: "Crates", repo: "acme/depot" }] };
  const one = await panel();
  assert.match(one.text(), /^Project \| Storefront \|/); assert.doesNotMatch(one.text(), /This repository|Whole project/);
  assert.ok(!one.draw().clicks["ghp-menu-project"] && !one.draw().clicks["ghp-menu-scope"], "no useless menu");
  const w = await panel({ projects: [shared, second] });
  assert.match(w.text(), /Storefront \| Storefront \| This repository/); assert.equal(w.text().split("Storefront").length, 3, "the title once, and its tooltip");
  assert.doesNotMatch(w.text(), /Warehouse|Whole project|Crates/, "closed");
  w.click("ghp-menu-scope"); assert.match(w.text(), /This repository \| 1 \| Whole project \| 2/);
  w.click("out:ghp-choices-scope"); assert.doesNotMatch(w.text(), /Whole project/, "a press outside");
  w.click("ghp-menu-scope"); w.press("ghp-row-3-7"); assert.doesNotMatch(w.text(), /Whole project/);
  assert.ok(!w.runs.some(([n]) => n === "link"), "a press that closes a menu does nothing else");
  const asked = w.execs.length; w.press("ghp-menu-scope"); w.press("ghp-refresh"); await tick(); assert.equal(w.execs.length, asked, "not even on Refresh"); assert.doesNotMatch(w.text(), /Whole project/);
  w.press("ghp-menu-scope"); for (const over of [true, false]) w.draw().clicks["over:ghp-menu-project"](over, w.cx);
  w.press("ghp-row-3-7"); assert.doesNotMatch(w.text(), /Warehouse|Whole project/, "the other button, only crossed, opens nothing");
  w.press("ghp-menu-scope"); assert.equal(w.press(), true, "a terminal still gets the press that closes the menu"); assert.doesNotMatch(w.text(), /Whole project/);
  w.press("ghp-menu-scope"); w.press("ghp-menu-project"); assert.match(w.text(), /Warehouse/, "the other menu's button opens it"); assert.doesNotMatch(w.text(), /Whole project/);
  w.press("ghp-menu-project"); assert.doesNotMatch(w.text(), /Warehouse/, "its own button closes it, however long the press");
  w.press("ghp-menu-scope"); w.click("ghp-menu-scope"); w.click("ghp-scope-all"); assert.match(w.text(), /Whole project.*Crates/); assert.doesNotMatch(w.text(), /This repository/);
  for (const leave of [async () => { w.blockHidden = true; await w.wait(1000); w.blockHidden = false; }, async () => { await w.go({ space: "s2" }); await w.go({ space: "s1" }); }]) {
    w.click("ghp-menu-scope"); assert.match(w.text(), /This repository/); await leave(); assert.doesNotMatch(w.text(), /This repository/, "no menu left open behind");
  }
  w.click("ghp-menu-project"); w.click("ghp-project-4"); assert.match(w.text(), /Warehouse/); assert.doesNotMatch(w.text(), /Storefront/);
  await tick();
  assert.deepEqual(JSON.parse(w.config), { project: { "acme/shop": 4 }, scope: { "acme/shop": "all" }, known: { [ORIGIN]: true } });
}
{ // Past six ready ones, five and the rest behind one row, the count whole; in both tabs, and folded again with the tab.
  const items = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ ...ITEM, n, title: `Ready ${n}` }));
  const six = await panel({ projects: [{ ...PROJECT, items: items.slice(0, 6) }] });
  assert.match(six.text(), /READY \| 6 .*Ready 6/); assert.doesNotMatch(six.text(), /more/);
  const w = await panel({ projects: [{ ...PROJECT, items }], files: { [HERE]: items.map((it) => `- [ ] R${it.n} Task ${it.n} — qa`).join("\n") } });
  for (const [name, at] of [["Ready", "github"], ["Task", "private"]]) {
    if (at === "private") w.click("ghp-tab-private");
    assert.match(w.text(), new RegExp(`READY \\| 7 .*${name} 5 .*2 more`)); assert.doesNotMatch(w.text(), new RegExp(`${name} 6`));
    w.click("ghp-more"); await w.wait(121000); assert.match(w.text(), new RegExp(`${name} 6 .*${name} 7`), "and it stays so"); assert.doesNotMatch(w.text(), /2 more/);
  }
  w.click("ghp-tab-github"); assert.match(w.text(), /2 more/, "folded again");
  assert.match(w.text(), /\| Storefront \| Storefront \| Progress/, "with the tabs, the title has its line"); assert.ok(!w.draw().clicks["ghp-menu-project"] && !w.draw().clicks["ghp-menu-scope"], "and no menu");
  // Only the ready ones fold, and another choice folds them again.
  const statuses = [...PROJECT.statuses, { name: "Blocked", color: "RED" }], other = { ...PROJECT, number: 4, title: "Warehouse", items };
  const two = await panel({ projects: [{ ...PROJECT, statuses, items: [...items, ...items.map((it) => ({ ...it, n: it.n + 10, title: `Stuck ${it.n}`, status: "Blocked" }))] }, other] });
  assert.match(two.text(), /BLOCKED \| 7 .*Stuck 7 .*READY \| 7 .*2 more/);
  two.click("ghp-more"); two.click("ghp-menu-project"); two.click("ghp-project-4"); assert.match(two.text(), /2 more/);
  // A choice kept for a project or a scope that is gone: the first project, this repository.
  const gone = await panel({ config: JSON.stringify({ project: { "acme/shop": 99 }, scope: { "acme/shop": "all" } }), projects: [PROJECT, { ...PROJECT, number: 4, title: "Warehouse" }] });
  assert.match(gone.text(), /Storefront \| Storefront.*Gift cards/); assert.doesNotMatch(gone.text(), /Warehouse|Whole project/);
}
{ // A private task's age, counted from when the panel first saw it so; nothing of the file's text reaches the disk.
  const DAY = 86400000;
  const lines = (doing) => [`- [ ] A1 ${SECRET} cart — build — ${doing}`, `- [ ] A2 ${SECRET} menu — qa — review`, `- [ ] A3 ${SECRET} mail — you — todo (${SECRET}?)`,
    `- [ ] A4 ${SECRET} logo — qa — blocked (${SECRET})`, `- [ ] A5 ${SECRET} icons — qa`, `- [ ] ${SECRET} no id — qa — doing`, `- [ ] A6 ${SECRET} tax — qa — doing`].join("\n");
  const w = await panel({ files: { [HERE]: lines("doing") } });
  const open = () => { w.click("ghp-tab-private"); return w.text(); }, entries = () => Object.values(JSON.parse(w.ages)).flatMap((m) => Object.values(m));
  assert.doesNotMatch(open(), /d\+/, "no age on the first day");
  for (const word of [SECRET, "A1", "A2", "A3", "shop", "backlog"]) assert.ok(!w.ages.includes(word), `${word} on the disk: ${w.ages}`);
  assert.deepEqual(entries().map(([s]) => s).sort(), ["answer", "doing", "doing", "review"]);
  const later = async (days) => { w.now += days * DAY; await w.wait(1000); return open(); };
  assert.match(await later(1), /menu \| in review \| 1 d\+ \| qa/);
  assert.doesNotMatch(w.text(), /(cart|mail|logo|icons|tax) \| (\S+ \| )?\d d\+/, "under its threshold, or a state that doesn't age");
  assert.match(await later(1), /cart \| 2 d\+ \| build/); assert.doesNotMatch(w.text(), /mail \| \S+ \| \d d\+|no id \| \d/);
  assert.match(await later(1), /mail \| \S+\? \| 3 d\+ \| you/);
  w.view.hoverId = "private-3"; assert.match(w.text(), /Since \| at least 3 d/); w.view.hoverId = null;
  // Kept over a restart; another state starts again, a finished task leaves.
  const again = await panel({ files: { [HERE]: lines("review").replace("[ ] A2", "[x] A2") }, ages: JSON.stringify({ ...JSON.parse(w.ages), other: {} }), now: w.now });
  again.click("ghp-tab-private");
  assert.match(again.text(), /tax \| 3 d\+/); assert.doesNotMatch(again.text(), /cart \| (in review \| )?\d d\+/);
  assert.equal(Object.values(JSON.parse(again.ages)).flatMap((m) => Object.values(m)).length, 3);
  assert.ok(JSON.parse(again.ages).other, "another repository's stay");
  // All finished, or the file gone: nothing of it stays. A damaged state file starts again.
  const other = { other: { x: ["doing", "2001-01-01T00:00:00.000Z"] } }, all = JSON.stringify({ ...JSON.parse(w.ages), ...other });
  for (const last of [lines("doing").replaceAll("[ ]", "[x]"), undefined]) {
    const end = await panel({ files: { [HERE]: lines("doing") }, ages: all, now: w.now });
    end.files[HERE] = last; await end.wait(5000); assert.deepEqual(JSON.parse(end.ages), other);
  }
  for (const ages of ["{", "null", "5", "[]", `{"${Object.keys(JSON.parse(w.ages))[0]}":7}`]) {
    const bad = await panel({ files: { [HERE]: lines("doing") }, ages, now: w.now });
    bad.click("ghp-tab-private"); assert.match(bad.text(), /cart/); assert.doesNotMatch(bad.text(), /d\+/);
    assert.equal(Object.values(JSON.parse(bad.ages)).flatMap((m) => Object.values(m)).length, 4, ages);
  }
}
{ // The keyboard: taken by the command only, arrows and Enter on the rows, Escape gives it back.
  const item = (n) => ({ ...ITEM, n, title: `Task ${n}`, url: `https://github.com/acme/shop/issues/${n}` });
  const second = { ...PROJECT, number: 4, title: "Warehouse" };
  const w = await panel({ projects: [{ ...PROJECT, items: [1, 2, 3, 4, 5, 6, 7].map(item) }, second] });
  const lit = () => w.draw().lit.filter((id) => !id.startsWith("ghp-tab")), links = () => w.runs.filter(([n]) => n === "link").map(([, u]) => u.split("/").pop());
  const focusRuns = () => w.runs.filter(([n]) => n === "pane.focus").map(([, a]) => a);
  const key = async (keystroke, is_held = false) => { w.draw().events.key({ keystroke, is_held }, w.cx); await tick(); };
  const command = async () => { w.commands.shift()("keys"); await tick(); };
  assert.ok(!w.draw().events.key && !w.draw().events.focus && !w.draw().events.context && !w.cx.bound.length && !lit().length, "no keyboard before the command");
  await command();
  assert.ok(w.has.keys && w.draw().events.focus); assert.deepEqual(lit(), ["ghp-row-3-1"], "the first row is lit");
  await key("down"); await key("down"); await key("up"); assert.deepEqual(lit(), ["ghp-row-3-2"]); assert.deepEqual(w.scrolled, [0, 2, 3, 2], "the first row with its group's head");
  let stopped = 0; w.cx.stop_propagation = () => { stopped++; };
  await key("a"); assert.equal(stopped, 0, "another key goes on"); await key("up"); await key("down"); assert.equal(stopped, 2);
  await key("enter"); await key("enter", true); assert.deepEqual(links(), ["2"], "Enter held opens one page");
  // Tab is Herdr's unless the panel binds it, in its own context: it moves as the arrows do and keeps the keyboard.
  const tab = async (keystroke) => { const e = w.draw().events, b = w.cx.bound.find((x) => x.keystroke === keystroke && x.context === e.context); assert.ok(b && e[b.action], `${keystroke} is Herdr's`); e[b.action]({}, w.cx); await tick(); };
  await tab("tab"); assert.deepEqual(lit(), ["ghp-row-3-3"]); await tab("shift-tab"); assert.deepEqual(lit(), ["ghp-row-3-2"]); assert.ok(w.has.keys);
  // Back up to the first row, the list shows its top again, the group's title with it.
  await key("up"); assert.equal(w.scrolled.at(-1), 0); await key("down");
  // A refresh reorders: the same ticket stays lit, and Enter opens it.
  w.view.data.projects[0].items.splice(0, 0, w.view.data.projects[0].items.splice(2, 1)[0]); assert.deepEqual(lit(), ["ghp-row-3-2"]); await key("enter"); assert.deepEqual(links(), ["2", "2"]);
  // Gone by then: Enter opens nothing.
  w.view.data.projects[0].items = w.view.data.projects[0].items.filter((it) => it.n !== 2); await key("enter"); assert.deepEqual(links(), ["2", "2"]); assert.deepEqual(lit(), []);
  // The folded end unfolds, and the first row it showed is lit.
  w.view.data.projects[0].items = [1, 2, 3, 4, 5, 6, 7].map(item);
  for (let i = 0; i < 9; i++) await key("down");
  assert.deepEqual(lit(), ["ghp-more"]); await key("enter"); assert.deepEqual(lit(), ["ghp-row-3-6"]);
  // Escape closes an open menu first, then gives the keyboard back.
  w.click("ghp-menu-project"); await key("escape"); assert.doesNotMatch(w.text(), /Warehouse/); assert.deepEqual(focusRuns(), []);
  await key("escape"); assert.deepEqual(focusRuns(), [{ terminal: "@t" }]); assert.ok(!w.draw().events.key && !lit().length);
  // The place followed stays while it has the keyboard, and a click elsewhere takes it back within a second.
  w.has.keys = false; w.cx.bound = []; await command(); const place = w.view.place;
  await tab("tab"); await tab("shift-tab"); // though a change of keys.json forgot the first bindings
  w.at = { pane: null, tab: "t", terminal: null }; w.folder = "/code/other"; await w.wait(1000); assert.equal(w.view.place, place);
  w.has.keys = false; await w.wait(1000); assert.ok(!w.draw().events.key); assert.notEqual(w.view.place, place);
  // The block gone from the screen gives it back too.
  w.at = { pane: "p", tab: "t", terminal: "@t" }; await command(); w.blockHidden = true; await w.wait(1000);
  assert.deepEqual(focusRuns().at(-1), { terminal: "@t" }); assert.equal(focusRuns().length, 2); assert.ok(!w.draw().events.key);
  // Hidden: the command takes nothing. Clicked elsewhere, then hidden: the keyboard stays where it went.
  w.has.keys = false; await command(); assert.ok(!w.has.keys && !w.draw().events.key);
  w.blockHidden = false; await command(); w.has.keys = false; w.blockHidden = true; await w.wait(1000); assert.equal(focusRuns().length, 2); assert.ok(!w.draw().events.key);
  // Back from a dialog, the keys work again.
  w.blockHidden = false; w.has.keys = true; await w.wait(1000); assert.ok(w.draw().events.key);
  // Another tab, though the panel kept the keyboard: its place is followed.
  w.at = { pane: "p9", tab: "t9", terminal: null }; w.folder = "/code/third"; await w.wait(1000); assert.match(w.view.place, /third$/);
  // Its terminal closed meanwhile: to the pane shown, not to another tab's.
  w.terminals = []; w.otherPanes = [{ pane: "far", tab: "t2", focused: true }]; w.at = { pane: null, tab: "t", terminal: null };
  await key("escape"); assert.deepEqual(focusRuns().at(-1), { pane: "p" });
}
{ // Private, from the keyboard: a task keeps its light when lines are added above it, and Enter opens the file.
  const w = await panel({ files: { [HERE]: "- [ ] A1 Cart — qa\n- [ ] A2 Menu — qa" } });
  w.click("ghp-tab-private"); w.commands.shift()("keys"); await tick();
  w.draw().events.key({ keystroke: "down" }, w.cx);
  w.files[HERE] = "- [ ] A0 New — qa\n- [ ] A1 Cart — qa\n- [ ] A2 Menu — qa"; await w.wait(6000);
  assert.deepEqual(w.draw().lit.filter((id) => id.startsWith("ghp-row")), ["ghp-row-private-3"]);
  w.otherPanes = [{ pane: "far", tab: "t2" }];
  w.draw().events.key({ keystroke: "enter" }, w.cx); assert.ok(w.runs.some(([n, a]) => n === "pane.split" && a.mod === "file-viewer" && a.pane === "p"));
  // Two lines that say the same: one is lit at a time, and the arrows pass them.
  w.files[HERE] = "- [ ] Tidy — qa\n- [ ] Tidy — qa\n- [ ] Last — qa"; await w.wait(6000);
  for (const id of [1, 2, 3]) { w.draw().events.key({ keystroke: "down" }, w.cx); assert.deepEqual(w.draw().lit.filter((x) => x.startsWith("ghp-row")), [`ghp-row-private-${id}`]); }
}
{ // Under a blocked ticket, what it waits for: its row and its card, nowhere else.
  const statuses = [{ name: "Ready", color: "BLUE" }, { name: "Blocked", color: "RED" }, { name: "Done", color: "GREEN" }];
  const blockers = [{ n: 58, title: "Retry webhooks", repo: "acme/shop" }, { n: 9, title: "Depot keys", repo: "acme/depot" }];
  const w = await panel({ projects: [{ ...PROJECT, statuses, items: [{ ...ITEM, n: 1, status: "Blocked", blockers }, { ...ITEM, n: 2, status: "Ready", blockers }, { ...ITEM, n: 3, status: "Blocked", blockers: [blockers[1]] }] }] });
  assert.match(w.text(), /#1 \| Gift cards \| waits for #58 Retry webhooks \| \+1 .*#3 \| Gift cards \| waits for acme\/depot#9 Depot keys \|/);
  assert.equal(w.text().split("waits for").length, 3, "not under a ready one");
  w.view.hoverId = "3-1"; assert.match(w.text(), /Waits for \| #58 Retry webhooks \| acme\/depot#9 Depot keys/);
  w.view.hoverId = "3-2"; assert.doesNotMatch(w.text(), /Waits for/);
}
{ // Refused once, the blockers aren't asked for again; another account asks for itself.
  let plain = true;
  const w = await panel({ gh: (args) => JSON.stringify(args.includes("--check") ? { repo: "acme/shop", has: true } : { repo: "acme/shop", projects: [PROJECT], plain }) });
  const asks = async () => { w.execs.length = 0; w.view.load(w.cx, true); await tick(); return w.execs.filter(([, a]) => a.some((x) => /bin\/gh-project$/.test(x))).map(([, a]) => a.includes("--plain")); };
  assert.deepEqual(await asks(), [true]); plain = false; w.account = "other"; assert.deepEqual(await asks(), [false]); 
  w.account = null; plain = true; await asks(); assert.deepEqual(await asks(), [false], "an unknown account may be another one");
}
{ // What waits to be accepted comes first, under the status's own name; with two such statuses, under the group's.
  const of = async (...names) => {
    const statuses = [{ name: "Blocked", color: "RED" }, ...names.map((name) => ({ name, color: "PURPLE" })), { name: "Done", color: "GREEN" }];
    return (await panel({ projects: [{ ...PROJECT, statuses, items: ["Blocked", ...names].map((status, n) => ({ ...ITEM, n, status })) }] })).text();
  };
  assert.match(await of("Recette"), /RECETTE \| 1 .*BLOCKED \| 1/);
  assert.match(await of("Recette", "UAT"), /TO ACCEPT \| 2 .*BLOCKED \| 1/);
}
{ // "+1" for what entered the sprint after its start: named in the line's tooltip, dated in its card.
  const day = (n) => new Date(1e12 + n * 86400000).toISOString();
  const phase = { kind: "iteration", field: "Sprint", iterations: [{ id: "c", title: "Sprint 14", startDate: day(-5).slice(0, 10), duration: 14 }] };
  const item = (n, added) => ({ ...ITEM, n, phaseId: "c", added, fields: [["Sprint", "Sprint 14", null]] });
  const w = await panel({ projects: [{ ...PROJECT, phase, items: [item(1, day(-5)), item(2, day(-1))] }] });
  assert.match(w.text(), /added since the start: #2 .*0 \/ 2 done \| \+1 /);
  w.view.hoverId = "3-2"; assert.match(w.text(), /Sprint 14, added \d+ \w+/);
  w.view.hoverId = "3-1"; assert.doesNotMatch(w.text(), /, added/);
  w.view.data.projects[0].items = Array.from({ length: 12 }, (_, n) => item(n + 1, day(-1))); assert.match(w.text(), /start: #1, .*#10… /, "ten named at most");
}
{ // Narrow: a GitHub row leaves its person to the card, a private row its issue too.
  const w = await panel({ projects: [{ ...PROJECT, items: [{ ...ITEM, who: "alex" }] }], files: { [HERE]: "- [ ] A1 Cart (#64) — qa — doing" } });
  assert.ok(w.draw().ellipsed.includes("alex"), "a long name ends in an ellipsis");
  w.size("ghp-root", 240); assert.doesNotMatch(w.text(), /alex/);
  w.view.hoverId = "3-7"; assert.match(w.text(), /Assignee \| alex/); w.view.hoverId = null;
  w.click("ghp-tab-private"); assert.doesNotMatch(w.text(), /#64|qa/);
  w.view.hoverId = "private-1"; assert.match(w.text(), /Agent \| qa \| Public issue \| #64/);
}
console.log("private check: ok");
