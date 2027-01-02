// Self-check of the docker probe (PROBE + probe() against a fake docker), the row helpers and the i18n keys: node mods/containers/containers.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime (no fs, assert, URL or child_process types there)
import fs from "fs"; import path from "path"; import net from "net"; import assert from "assert"; import { execFileSync, spawnSync } from "child_process";

const src = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
const fn = (name) => new Function(`${new RegExp(`const ${name} = [\\s\\S]*?;\\n`).exec(src)[0]} return ${name};`)();
const jsonLines = fn("jsonLines"), lastLine = fn("lastLine"), label = fn("label"), hostPorts = fn("hostPorts");
const containerState = new Function("c", /containerState\(c\) \{ (return [^\n]*) \}/.exec(src)[1]);
const raw = (name) => new RegExp(`const ${name} = String\\.raw\`([\\s\\S]*?)\`;`).exec(src)[1];
const PROBE = raw("PROBE").replace("${RUNTIME}", raw("RUNTIME"));
const probe = new Function("exec", "window", "PROBE", `${/export async function probe[\s\S]*?\n}\n/.exec(src)[0].replace("export ", "")} return probe;`);

assert.deepEqual(jsonLines('{"a":1}\nnot json\n\n{"b":2}'), [{ a: 1 }, { b: 2 }]);
assert.equal(lastLine({ stdout: "x", stderr: "warn\nError: no such container\n" }), "Error: no such container", "stderr first, its last line");
assert.equal(lastLine({ stdout: "a\nb" }), "b");
const NO_ENGINE = fn("NO_ENGINE");
for (const x of ["Cannot connect to the Docker daemon at unix:///var/run/docker.sock. Is the docker daemon running?", "failed to connect to the docker API at npipe:////./pipe/docker_engine", "error during connect: this error may indicate that the docker daemon is not running"]) assert.ok(NO_ENGINE.test(x), x);
assert.ok(!NO_ENGINE.test("Error response from daemon: conflict: volume is in use"), "an action's own error stays in the footer");
assert.equal(label("com.docker.compose.project=shop,com.docker.compose.service=db", "com.docker.compose.service"), "db");
assert.equal(label("x.project=a", "project"), null, "a key is matched whole");
assert.equal(label(undefined, "k"), null);
assert.deepEqual(hostPorts("0.0.0.0:8080->80/tcp, [::]:8080->80/tcp, 5432/tcp, 127.0.0.1:3000-3001->3000-3001/tcp"), ["8080", "3000-3001"], "published host ports, IPv6 duplicates and unpublished ones out");
assert.deepEqual(hostPorts(""), []);
assert.equal(containerState({ State: "running", Status: "Up 2 hours" }), "success");
assert.equal(containerState({ State: "restarting", Status: "Restarting (1) 3 seconds ago" }), "paused");
assert.equal(containerState({ State: "exited", Status: "Exited (0) 2 days ago" }), "stopped", "a clean exit is not a failure");
assert.equal(containerState({ State: "exited", Status: "Exited (137) 5 minutes ago" }), "failed");
assert.equal(containerState({ State: "dead", Status: "Dead" }), "failed");

const imageRef = fn("imageRef");
assert.equal(imageRef({ Repository: "acme/web", Tag: "1.2", ID: "sha256:0123456789abcdef" }), "acme/web:1.2");
for (const Repository of ["<none>", "acme/web"]) assert.equal(imageRef({ Repository, Tag: "<none>", ID: "sha256:0123456789abcdef" }), "0123456789ab", "no tag: built over, or pulled by digest");
// A port of another machine opens where the Ports mod forwarded it, else after a question; of this computer, as it is.
const localPort = new Function(`${/const localPort = .*;\n/.exec(src)[0]} return localPort;`)();
const published = /setShared\("([^"]+)", map\)/.exec(fs.readFileSync(new URL("../port-forward/main.js", import.meta.url), "utf8"))[1];
assert.ok(src.includes(`shared("${published}")`), "the key the Ports mod publishes its forwards under");
assert.equal(localPort(null, "8080", null), 8080);
assert.equal(localPort("build-box", "8080", { "build-box": { 8080: 8081 } }), 8081);
assert.equal(localPort("build-box", "3000-3001", { "build-box": { 3000: 3000 } }), 3000);
for (const forwarded of [null, undefined, {}, { "build-box": {} }, { staging: { 8080: 8080 } }]) assert.equal(localPort("build-box", "8080", forwarded), null, "not forwarded, or no Ports mod");
const method = (name) => new RegExp(`\n  ${name}\\([^\n]*\\{\n[\\s\\S]*?\n  \\}\n`).exec(src)[0].trim();
const click = (machine, forwarded) => {
  const out = { opened: [], asked: [] }, cx = { spawn: (f) => f({}), notify() {} };
  const View = new Function("localPort", "shared", "tr", "safeUrl", "spaces", "openLink", `return class { ${["portLink", "openPort", "openLocal"].map(method).join("\n")} }`)(
    localPort, () => forwarded, (k, v) => `${k} ${v.port} ${v.machine}`, () => true, () => [], (url) => out.opened.push(url));
  Object.assign(new View(), { machine, ask: (title, body, action, run) => { out.asked.push(title, action); out.yes = () => run(cx); } }).openPort(cx, "8080");
  return out;
};
assert.deepEqual(click(null, null), { opened: ["http://localhost:8080"], asked: [] });
assert.deepEqual(click("build-box", { "build-box": { 8080: 8081 } }), { opened: ["http://localhost:8081"], asked: [] });
const { opened, asked, yes } = click("build-box", null);
assert.deepEqual([opened, asked], [[], ["confirm.openPort.title 8080 build-box", "containers.openPort 8080 build-box"]], "maybe another program's page: asked first");
yes();
assert.deepEqual(opened, ["http://localhost:8080"], "forwarded by hand");

// Esc: a confirmation first, then a text field is emptied, then left (the window takes the keyboard), then the window.
// The footer's word follows each step.
const Esc = new Function("focused", `return class { ${["typing", "leaveField", "escStep", "escape"].map(method).join("\n")} }`)((s) => s.on);
const field = (text, on) => ({ text, on, value() { return this.text; }, set_value(v) { this.text = v; }, blur() { this.on = false; } });
const FIELDS = [...src.matchAll(/this\.(\w+) = input\(/g)].map((m) => m[1]);
assert.equal(FIELDS.length, 6, "every text field of the window");
const fields = () => Object.fromEntries(FIELDS.map((f) => [f, field("", false)]));
for (const which of FIELDS) {
  const said = [], v = Object.assign(new Esc(), { ...fields(), confirm: {}, keys: { focus: () => said.push("window") } });
  v[which] = field("db", true);
  const press = () => { said.length = 0; const word = v.escStep(); v.escape({ notify() {} }, () => said.push("closed")); return [word, Boolean(v.confirm), v[which].text, v[which].on, said.join()]; };
  assert.deepEqual([press(), press(), press(), press()], [["cancel", false, "db", true, ""], ["clear", false, "", true, ""], ["leave", false, "", false, "window"], ["close", false, "", false, "closed"]], which);
}
assert.ok(src.includes("toClose: tr(ESC_WORDS[this.escStep()])"), "the footer says what Esc does now");
assert.ok(src.includes("esc: (cx) => this.escape(cx, close),"), "Esc goes through it");
// A second name entered while a pull runs: nothing starts, but the emptied field changes the footer's word.
let redraws = 0;
new Function(`return class { ${method("act")} }`)().prototype.act.call({ busy: new Set(["pull"]) }, { notify: () => { redraws++; } }, "pull", []);
assert.equal(redraws, 1, "a refused action redraws");
// Herdr draws a click's change only when asked to: a confirmation shows at once, whoever asks for it, and goes at once.
// The window itself, drawn with elements that keep their clicks.
const element = () => {
  const clicks = {};
  let id = "";
  const add = (x) => Object.assign(clicks, x?.clicks);
  const self = new Proxy({}, { get: (_, k) => (k === "clicks" ? clicks : k === "then" ? undefined : (...args) => {
    if (k === "id") id = args[0];
    else if (k === "on_click") clicks[id] = args[0];
    else if (k === "child") add(args[0]);
    else if (k === "children") [args[0]].flat(2).forEach(add);
    else if (k === "when" && args[0]) args[1](self);
    return self;
  }) });
  return self;
};
let update = null, platform = "macos", execs = [], panes = [], answer = async () => ({ code: 0, stdout: "", stderr: "" });
const colors = new Proxy({}, { get: () => "#101010" });
const kit = { head: ({ right }) => element().children(right), footer: (...parts) => element().children(parts), mark: element, chip: element, keys: (el) => el,
  iconButton: (id, _glyph, _tip, onClick) => element().id(id).on_click((_e, cx) => onClick(cx)) };
const Waiting = new Function(`${fs.readFileSync(new URL("./waiting.js", import.meta.url), "utf8").replace(/^import .*$/gm, "").replace(/^export /gm, "")} return Waiting;`)();
let waits = 0, stops = 0;
const names = {
  Waiting, waitRows: () => { waits++; return "rows"; },
  View: class {}, div: element, svg: element, stateIcon: element, v_flex: element, h_flex: element, Input: { new: element }, v_virtual_list: element,
  theme: () => colors, window: () => ({ platform }), shared: (k) => (k === "containers.update" ? update : undefined), setShared() {}, run: (_c, { argv }) => { panes.push(argv.join(" ")); }, spaces: () => [],
  checking: () => false, home: () => "/Users/me", exec: (cmd, args, o) => { execs.push([cmd, args, o?.on]); return answer(cmd, args); }, tr: (k, v) => (k === "state.start.failed" ? `${k} ${v.error}` : k), lang: () => "en", errorLine: (_t, _id, line) => line, copying: () => false, focused: () => false,
  dialogKit: () => kit, closeDialog() {}, tabStop: (s, on = true) => { stops += Number(on); return s; }, safeUrl: () => true, openLink() {},
};
const body = src.replace(/^import .*\n/gm, "").replace(/^export default class/m, "return class").replace(/^export /gm, "");
const Window = new Function(...Object.keys(names), body)(...Object.values(names));
const container = (Names, State, more) => ({ Names, State, Status: "", Image: "acme/web", ID: "0123456789abcdef", Ports: "", ...more });
const data = {
  containers: [container("web", "running", { project: "shop", Ports: "0.0.0.0:8080->80/tcp" }), container("old", "exited")],
  df: { Images: [{ Repository: "acme/web", Tag: "1", ID: "a", Containers: "0" }], Volumes: [{ Name: "db", Size: "1MB", Links: "0" }] },
  networks: [{ ID: "n", Name: "shop", subnet: "–", members: [] }], disk: [{ Type: "Images", Size: "1GB", Reclaimable: "1GB" }], contexts: [], info: {},
};
redraws = 0;
const cx = { notify: () => { redraws++; }, spawn() {}, stop_propagation() {}, timer: { after() {} } };
const drawn = (more) => Object.assign(new Window(), { ...fields(), machine: null, viaHost: null, tab: "containers", show: "all", detail: null, engine: { state: "up", runtime: { kind: "desktop" } },
  data, stats: {}, late: {}, wait: new Waiting(), fresh: new Set(["containers", "images", "volumes", "networks", "system"]), busy: new Set(), bg: new Set(), closed: new Set(), confirm: null, flash: null, loadError: null, loading: false, keys: {}, ...more });
const orb = { state: "up", runtime: { kind: "orbstack" } };
const SCREENS = [[{}], [{ machine: "build-box" }], [{ tab: "images" }], [{ tab: "volumes" }], [{ tab: "networks" }], [{ tab: "system" }], [{ tab: "system", engine: orb }],
  [{ engine: { state: "denied" } }], [{}, { kind: "desktop", latest: "2" }], [{}, { kind: "orbstack", latest: "2", pm: "brew" }]];
const confirmations = new Set();
for (const [more, up] of SCREENS) {
  update = up ? { "": up } : null;
  const v = drawn(more);
  stops = 0; v.render();
  if (more.tab === "images") assert.equal(stops, 2, "Tab goes to the filter and to the pull field");
  for (const [id, click] of Object.entries(v.render().clicks)) {
    Object.assign(v, { confirm: null }); redraws = 0;
    click({}, cx);
    if (!v.confirm) continue;
    confirmations.add(v.confirm.title);
    assert.ok(redraws, `${id}: the confirmation shows at once`);
    for (const answer of ["confirm-no", "confirm-yes"]) {
      v.confirm = { title: "t", body: "b", action: "a", run() {}, tone: "danger", icon: "x" };
      stops = 0;
      const click = v.render().clicks[answer];
      assert.equal(stops, 0, `${more.tab}: Tab stays out of the fields under a confirmation`);
      redraws = 0; click({}, cx);
      assert.deepEqual([v.confirm, redraws > 0], [null, true], answer);
    }
  }
}
assert.equal(confirmations.size, src.match(/this\.ask\(/g).length, `every confirmation of the window: ${[...confirmations]}`);
// Before any answer: rows and no empty state; a remembered listing says its age and isn't "Live".
{
  for (const more of [{ engine: null }, {}, { tab: "images" }]) {
    waits = 0; drawn({ data: {}, fresh: new Set(), ...more }).render();
    assert.ok(waits, `rows before an answer: ${JSON.stringify(more)}`);
  }
  assert.match(src, /this\.wait\.start\(cx, this\.known\(\)\);\n\s+if \(up\)/, "a probe starts a wait");
  let asked = 0;
  const v = drawn({ fresh: new Set(), readAt: Date.now() - 360000, refresh() { asked++; }, loading: true });
  v.retry(cx); v.retry(cx);
  assert.deepEqual([asked, v.loading, v.wait.phase], [2, false, null], "Retry reads again, twice too");
}
// Lists only remembered: every button of every section is off, and asks nothing first; what was typed stays. An engine that is
// not running has no list: its own buttons work.
for (const tab of ["containers", "images", "volumes", "networks"]) {
  const v = drawn({ tab, fresh: new Set() });
  let acted = 0; v.act = v.term = () => { acted++; }; v.pull.value = () => "acme/web"; v.pull.set_value = () => { acted++; };
  for (const [id, click] of Object.entries(v.render().clicks)) {
    if (!/^(stop|start|restart|term|rm|g[rsd]|prune|pull|vol|net|nrm|run|browse|export|eng)-/.test(id)) continue;
    v.flash = null; click({}, cx);
    assert.deepEqual([acted, v.confirm, v.flash?.text, v.flash?.error], [0, null, "flash.notRead", "warn"], `${tab}: ${id}`);
  }
}
assert.deepEqual([{}, { fresh: new Set() }, { fresh: new Set(), data: {} }, { fresh: new Set(), engine: { state: "down" } },
  { fresh: new Set(), tab: "images", data: { containers: [] } }, { fresh: new Set(), tab: "system" }].map((more) => drawn(more).kept()), [false, true, false, false, false, false],
  "only a remembered list is off: a section never read, or System whose reading fails, keeps its buttons");
assert.deepEqual([null, { text: "no" }].map((loadError) => drawn({ loadError }).keptWhy()), ["flash.notRead", "flash.readFailed"]);
// Refresh shows its mark at once, not when the reading is over.
redraws = 0; drawn({}).render().clicks.refresh({}, cx);
assert.ok(redraws, "refresh redraws");

// A field that goes (another section, a container opened, another tab of it, back to the list) leaves the keyboard to the window.
for (const leaving of [/\n  go\(tab, cx\) \{(.*)\}\n/, /\n  openDetail\(name, cx\) \{(.*)\}\n/,
  /on_click\(\(_e, cx\) => \{([^}]*this\.dtab = id;[^}]*)\}\)/, /on_click\(\(_e, cx\) => \{([^}]*this\.detail = null;[^}]*)\}\)/]) {
  const said = [], v = Object.assign(new Esc(), { ...fields(), logFilter: field("db", true), wait: { done() {} }, keys: { focus: () => said.push("window") } });
  new Function("cx", "tab", "name", "id", leaving.exec(src)[1]).call(v, { notify() {}, spawn() {} });
  assert.deepEqual([v.logFilter.on, said.join()], [false, "window"], String(leaving));
}

// A Windows machine, this one or another, has neither sudo nor systemctl: Docker Desktop is opened there, and the button says so.
for (const machine of [null, "build-box"]) {
  platform = machine ? "macos" : "windows";
  const win = (state, kind = "desktop") => ({ state, runtime: { kind }, windows: true });
  const start = async (answers, engine = win("down")) => {
    const v = drawn({ machine, engine, starting: false, startError: null }), now = Date.now;
    let clock = now(), read = 0, ended;
    Object.assign(v, { refresh() { read++; } }); execs = []; panes = []; answer = answers; Date.now = () => clock;
    const spawned = [], cx = { notify() {}, sleep: async (ms) => { clock += ms; }, spawn: (f) => spawned.push(f(cx)) };
    try { v.render().clicks["state-act"]({}, cx); v.render().clicks["state-act"]({}, cx); ended = [v.starting, spawned.length]; await Promise.all(spawned); v.render(); } finally { Date.now = now; }
    return { ended, read, starting: v.starting, error: v.startError?.text, report: v.startError?.report?.output };
  };
  // The engine's answer: docker info on this machine, the probe's two lines on another.
  const says = (up) => (machine ? { code: 0, stdout: `${up ? "up win plain 27.3.1" : "down win"}\nrt desktop 4.37.1` } : { code: up ? 0 : 1, stdout: up ? "27.3.1|Docker Desktop" : "", stderr: "" });
  let asked = 0;
  const opened = await start(async (cmd, args) => (cmd === "powershell" || args[0] === "desktop" ? { code: 0, stdout: "", stderr: "" } : says(++asked > 3)));
  assert.deepEqual(opened, { ended: [true, 1], read: 1, starting: false, error: undefined, report: undefined }, "asked until it answers, started once");
  assert.deepEqual([execs[0][0], execs[0][1].at(-1).includes("'Docker Desktop.exe'"), execs[0][2], panes], ["powershell", true, machine, []]);
  const closed = await start(async (cmd) => (cmd === "powershell" ? { code: 0, stdout: "", stderr: "" }
    : machine ? { code: 0, stdout: "denied win\nrt desktop 4.37.1" } : { code: 1, stdout: "", stderr: "permission denied" }));
  assert.deepEqual([closed.read, closed.error], [1, undefined], "an engine that refuses the user has answered");
  const failure = (r) => start(async (cmd) => (cmd === "powershell" ? { stdout: "", stderr: "", ...r } : says(false)));
  assert.equal((await failure({ code: 0 })).error, "state.start.late");
  assert.equal((await failure({ code: 3 })).error, "state.start.session");
  assert.equal((await failure({ code: 4 })).error, "state.start.missing");
  const refused = await failure({ code: 1, stderr: "Access denied" });
  assert.deepEqual([refused.error, refused.report, refused.starting, refused.read], ["state.start.failed Access denied", "Access denied", false, 0]);
  const lost = await start(async () => { throw new Error("unreachable"); });
  assert.deepEqual([lost.error, lost.report], ["state.start.failed unreachable", "unreachable"]);
  assert.equal((await failure({ code: 5 })).error, "state.start.failed PowerShell: 5", "a reason, always");
  for (const state of ["absent", "denied"]) assert.ok(!("state-act" in drawn({ machine, engine: win(state) }).render().clicks), `${state}: nothing of Linux offered`);
  assert.ok(!("eng-restart" in drawn({ machine, tab: "system", engine: win("up", "engine") }).render().clicks), "no systemctl");
}
{ const v = drawn({ startError: { text: "old" } }); v.refresh(cx); assert.equal(v.startError, null, "read again, an old failure goes"); }
platform = "macos"; panes = []; drawn({ machine: "build-box", engine: { state: "down", runtime: { kind: "engine" } } }).render().clicks["state-act"]({}, cx);
assert.deepEqual(panes, ["sudo systemctl enable --now docker"], "a Linux machine as before");

// Every key the window asks for exists in both languages (plurals as .one / .other).
const strings = (l) => JSON.parse(fs.readFileSync(new URL(`./i18n/${l}.json`, import.meta.url), "utf8"));
const fr = strings("fr"), en = strings("en");
assert.deepEqual(Object.keys(fr).sort(), Object.keys(en).sort(), "same keys in fr.json and en.json");
const keys = new Set([...src.matchAll(/\btr\("([^"]+)"/g)].map((m) => m[1]));
for (const k of ["state.absent.windows", "state.absent.body", "state.start.busy", "state.down.desktop"]) keys.add(k);
for (const k of ["up", "absent", "down", "denied", "unreachable", "searching"]) keys.add(`pill.${k}`);
for (const k of ["orbstack", "desktop", "engine"]) keys.add(`runtime.${k}`);
for (const [tab] of fn("NAV")) keys.add(`nav.${tab}`);
for (const k of Object.values(fn("ESC_WORDS"))) keys.add(k);
for (const k of keys) assert.ok(k in fr || (`${k}.one` in fr && `${k}.other` in fr), `missing string ${k}`);

assert.equal((await probe(() => Promise.reject(new Error("unreachable")), () => null, PROBE)("box")).state, "unreachable");
if (process.platform === "win32") execFileSync("powershell", ["-NoProfile", "-NonInteractive", "-Command", `[void]{ ${raw("START_PS")} }`]); // read, not run
if (process.platform === "win32") { console.log("containers check: skipped from the docker probe on, it needs a POSIX sh"); process.exit(2); }
// Layers and build logs in less: each word of the command reaches docker (here printf) as it is.
const oneLine = (name) => new RegExp(`^  ${name}\\(.*\\) \\{.*\\}$`, "m").exec(src)[0];
const view = new Function(`return { ${oneLine("dockerArgv")}, ${oneLine("paged")} };`)();
view.engine = { mode: "rootless", host: "unix:///run/a b;$(id)/docker.sock" };
const bin = fs.mkdtempSync("/tmp/containers-check-"); // not os.tmpdir(): a socket's path is short, and XDG_RUNTIME_DIR has no space
const script = (name, body) => fs.writeFileSync(path.join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
script("less", "cat"); // a minimal Linux has none
const paged = view.paged("-S", ["[%s]", "x:<none>", "a;b $(id) `id`"]);
assert.ok(paged.includes("DOCKER_HOST=unix:///run/a b;$(id)/docker.sock"), "the socket too");
assert.equal(spawnSync("/bin/sh", paged.slice(1).map((a) => (a === "docker" ? "printf" : a)), { encoding: "utf8", env: { PATH: `${bin}:${process.env.PATH}` } }).stdout, "[x:<none>][a;b $(id) `id`]");
// A fake docker: FAKE says which way docker info answers (plain, rootless only, sudo only, denied, down).
for (const tool of ["grep", "head", "cut", "id", "sed"]) fs.symlinkSync(execFileSync("/bin/sh", ["-c", `command -v ${tool}`]).toString().trim(), path.join(bin, tool));
script("readlink", "exit 1");
script("sudo", '[ "$1" = -n ] && shift; VIA_SUDO=1 exec "$@"');
const docker = `case "$1" in
context) echo "\${CTX:-default}";;
--version) echo "Docker version 27.3.1, build ce12230";;
desktop) [ "$CTX" = desktop-linux ] && echo "Docker Desktop 4.37.1 (178610)" || exit 1;;
info) ok=; case "$FAKE" in plain) ok=1;; rootless) [ -n "$DOCKER_HOST" ] && ok=1;; sudo) [ -n "$VIA_SUDO" ] && ok=1;; esac
  if [ -n "$ok" ]; then echo "27.3.1|\${OSNAME:-Ubuntu 24.04.1 LTS}"; exit 0; fi
  [ "$FAKE" = denied ] && echo "permission denied while trying to connect to the Docker daemon socket" >&2 || echo "Cannot connect to the Docker daemon" >&2; exit 1;;
esac`;
const run = (env) => probe((cmd, args) => {
  const r = spawnSync(cmd === "sh" ? "/bin/sh" : cmd, args, { env: { PATH: bin, XDG_RUNTIME_DIR: bin, ...env } });
  return Promise.resolve({ code: r.status, stdout: r.stdout.toString(), stderr: r.stderr.toString() });
}, () => ({ platform: "macos" }), PROBE)("box");

assert.deepEqual(await run({}), { state: "absent", mode: "plain", version: undefined, host: undefined, container: false, runtime: null });
script("docker", docker);
const engine = { kind: "engine", version: "27.3.1" };
assert.deepEqual(await run({ FAKE: "plain" }), { state: "up", mode: "plain", version: "27.3.1", host: undefined, container: false, runtime: engine });
assert.deepEqual(await run({ FAKE: "sudo" }), { state: "up", mode: "sudo", version: "27.3.1", host: undefined, container: false, runtime: engine });
assert.deepEqual(await run({ FAKE: "denied" }), { state: "denied", mode: "plain", version: undefined, host: undefined, container: false, runtime: engine });
assert.deepEqual(await run({ FAKE: "down" }), { state: "down", mode: "plain", version: undefined, host: undefined, container: false, runtime: engine });
assert.deepEqual((await run({ FAKE: "plain", CTX: "desktop-linux", OSNAME: "Docker Desktop" })).runtime, { kind: "desktop", version: "4.37.1" });
// Windows, in Git's sh: said so, and its own sudo is never asked.
assert.deepEqual(await run({ FAKE: "sudo", OS: "Windows_NT", CTX: "desktop-linux" }), { state: "down", mode: "plain", version: undefined, host: undefined, container: false, runtime: { kind: "desktop", version: "4.37.1" }, windows: true });
// An orb command alone makes it OrbStack.
script("orb", 'echo "Version: 1.9.2 (19002)"');
assert.deepEqual((await run({ FAKE: "plain", OSNAME: "Ubuntu 24.04.1 LTS" })).runtime, { kind: "orbstack", version: "1.9.2" });
assert.deepEqual((await run({ FAKE: "plain", CTX: "orbstack", OSNAME: "OrbStack" })).runtime, { kind: "orbstack", version: "1.9.2" });
// A rootless daemon: its socket in XDG_RUNTIME_DIR, not in DOCKER_HOST.
const sock = path.join(bin, "docker.sock"), server = net.createServer();
await new Promise((ok) => server.listen(sock, ok));
const rootless = await run({ FAKE: "rootless" });
server.close();
assert.deepEqual([rootless.state, rootless.mode, rootless.version, rootless.host], ["up", "rootless", "27.3.1", `unix://${sock}`]);
// Windows: too slow isn't missing.
const onWindows = (error) => probe(() => Promise.reject(new Error(error)), () => ({ platform: "windows" }), PROBE)(null);
assert.equal((await onWindows("docker took longer than 20 s and was stopped")).state, "unreachable");
assert.equal((await onWindows("docker: not found")).state, "absent");

// Refresh: no answer keeps the engine and its lists, a missing Docker replaces them, another machine starts from its own.
const refresh = /  refresh\(cx\) \{[\s\S]*?\n  \}\n/.exec(src)[0].trim();
const refreshed = async (states, view = {}) => {
  const v = { machine: "box", viaHost: null, engine: { state: "up" }, data: { containers: [1] }, stats: {}, late: {}, load: async () => {}, preload() {}, say(text) { this.said = text; }, wait: new Waiting(), known: () => true, ...view };
  const cx = { spawn: (f) => f(cx), notify() {}, timer: { after: () => ({ cancel() {} }) } };
  new Function("probe", "tr", "CACHE", `return function ${refresh}`)(async (m) => states[m ?? ""], (k) => k, {}).call(v, cx);
  await new Promise((ok) => setTimeout(ok, 0));
  return v;
};
let v = await refreshed({ box: { state: "unreachable" } });
assert.deepEqual([v.engine.state, v.data.containers, v.said], ["up", [1], "flash.refreshFailed"]);
assert.equal((await refreshed({ box: { state: "absent" } })).engine.state, "absent");
assert.equal((await refreshed({ box: { state: "down" } }, { fresh: new Set(["images"]) })).fresh.size, 0, "started again, an engine is read again");
v = await refreshed({ box: { state: "absent", container: true }, "": { state: "up" } });
assert.deepEqual([v.machine, v.viaHost, v.data], [null, "box", {}], "the host's engine never shows the devcontainer's lists");
v = await refreshed({ box: { state: "absent", container: true }, "": { state: "up" } }, { machine: null, viaHost: "box" });
assert.deepEqual([v.machine, v.viaHost, v.data.containers], [null, "box", [1]]);
// The wait ends with an answer that ends the search; a machine change starts another one.
assert.equal((await refreshed({ box: { state: "absent" } }, { engine: null, known: () => false })).wait.phase, null);
assert.equal((await refreshed({ box: { state: "up" } }, { engine: null, known: () => false })).wait.phase, "quiet", "the listing is still to come");
fs.rmSync(bin, { recursive: true });
// A listing only remembered takes no action; read again, it does.
{
  const act = new Function("tr", `return class { ${method("act")} }`)((k) => k).prototype.act;
  const run = (kept) => { const said = []; let spawned = 0; act.call({ kept: () => kept, keptWhy: () => "flash.notRead", busy: new Set(), say: (...a) => said.push(a.join(" ")) }, { notify() {}, spawn: () => spawned++ }, "rm-x", ["rm", "-f", "x"]); return [spawned, said]; };
  assert.deepEqual([run(true), run(false)], [[0, ["flash.notRead warn"]], [1, []]]);
  assert.match(src, /this\.flash\.error === "warn" \? t\.ansi3/, "a refusal isn't drawn as a success");
  // Enter in a field: refused the same way, what was typed stays.
  const submits = [], told = [];
  const { inputs } = new Function("InputState", "watchFocus", "onEnter", "tr", `return { ${method("inputs")} };`)({ new: () => ({ on: (e, f) => { if (e === "submit") submits.push(f); }, value: () => "acme/web", set_value: () => told.push("emptied") }) }, () => {}, (run) => run, (k) => k);
  inputs.call({ kept: () => true, keptWhy: () => "flash.notRead", say: (...a) => told.push(a.join(" ")), act: () => told.push("acted"), searchHub: () => told.push("searched") });
  for (const submit of submits) submit({}, { notify() {} });
  assert.deepEqual(told, Array(4).fill("flash.notRead warn"));
  const asyncMethod = (name) => new RegExp(`  async ${name}\\(.*\\) \\{\\n[\\s\\S]*?\\n  \\}\\n`).exec(src)[0];
  const Read = new Function("failed", "done", "json", "jsonLines", `return class { ${asyncMethod("load")} ${asyncMethod("fetch")} ${/  kept\(\) \{[\s\S]*?\n  \}\n/.exec(src)[0]} ${/  read\(data, tab\) \{[\s\S]*?\n  \}\n/.exec(src)[0]} }`)((e) => ({ text: String(e) }), (r) => r, () => [], () => []);
  const cx = { notify() {}, timer: { after: () => ({ cancel() {} }) } };
  const view = (more) => Object.assign(new Read(), { data: { containers: [1] }, engine: { state: "up" }, fresh: new Set(), detail: null, tab: "networks", wait: new Waiting(), save() {}, readAs() {}, later() {}, d: async () => ({ stdout: "" }), ps: async () => [], ...more });
  // A section read says nothing of the others: a remembered list stays off until its own reading.
  const v = view();
  await v.load(cx);
  assert.deepEqual([v.kept(), v.readAt], [false, undefined], "the networks are read");
  v.tab = "containers";
  assert.equal(v.kept(), true, "the containers are not");
  await v.load(cx);
  assert.equal(v.kept(), false);
  const bad = view({ tab: "containers", ps: async () => { throw new Error("no"); } });
  await bad.load(cx);
  assert.deepEqual([bad.kept(), bad.wait.phase], [true, null], "a failed reading changes nothing");
  const noLogs = view({ tab: "containers", detail: "web", loadDetail: async () => { throw new Error("no logs"); } });
  await noLogs.load(cx);
  assert.equal(noLogs.kept(), false, "the containers were read, whatever the logs say");
  const moved = view({ tab: "networks" }), left = moved.load(cx); moved.data = { networks: [1] }; await left;
  assert.equal(moved.kept(), true, "the answer of a machine left reads nothing of this one");
  // A load left (Retry) neither ends the later one's wait nor says its error.
  const reads = [], said = [];
  const r = view({ tab: "containers", ps: () => new Promise((ok, no) => reads.push({ ok, no })), readAs: (e) => said.push(e) });
  const old = r.load(cx); r.wait.done(); const next = r.load(cx);
  reads[0].no(new Error("late")); await old;
  assert.deepEqual([r.wait.phase !== null, r.loading, said], [true, true, []]);
  reads[1].ok([]); await next;
  assert.deepEqual([r.wait.phase, r.loading, said], [null, false, [null]]);
  r.fresh.clear(); const slow = r.load(cx); r.load(cx);
  reads[2].ok([]); await slow;
  assert.deepEqual([r.wait.phase, r.loading, r.kept()], [null, true, false], "the first list that comes shows, a later load still out");
}

console.log("containers check: ok");
