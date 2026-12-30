// Self-check of the click on "path:line" with a fake "herdr": what link.js opens or leaves alone, then the viewer it opens
// (main.js), at its line: node mods/file-viewer/link.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url";

const read = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8");
assert.deepEqual(JSON.parse(read("./mod.json")).link_handlers, [{ kind: "file", pattern: "." }], "Herdr offers it every file");
assert.ok(JSON.parse(read("../../layouts/islands.json")).link_handlers.includes("file-viewer"), "the layout turns it on");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "link-check-")), write = (f, text) => fs.writeFileSync(path.join(tmp, f), text);
write("herdr.mjs", `export const S = { ran: [], execs: [], panes: [], texts: {}, props: {} };
export const run = (name, args) => { if (S.refuses === name) throw new Error("no"); S.ran.push([name, args]); }, panes = () => S.panes;
export const exec = async (...a) => { S.execs.push(a); const r = S.exec(...a); if (!r) throw new Error("unreachable"); return { stdout: "", stderr: "", ...r }; };
export const props = () => S.props, readTextFile = async (f) => S.texts[f] ?? null, theme = () => ({}), settings = () => ({}), appHome = () => "/app", checking = () => false;`);
write("kit.mjs", `const element = () => { const texts = []; const self = new Proxy({}, { get: (_, k) => (k === "texts" ? texts : (...a) => {
  if (k === "child") texts.push(...(typeof a[0] === "string" ? [a[0]] : a[0]?.texts ?? [])); return self; }) }); return self; };
export class View {} export const div = element, v_flex = element, image = element, Editor = { new: element }, TextView = { markdown: element };
export const EditorState = { new: (o) => ({ at: [], value: () => o.value, set_selected_range(r) { this.at.push(r); } }) };`);
write("i18n.mjs", `export const t = (key) => key, loadStrings = async () => {};`);
write("rest.mjs", `export const errorLine = () => null, thrown = () => null, sshTarget = null, download = null, islandFill = () => "";`);
const FAKES = { "gpui-kit": "kit", "gpui-base": "kit", herdr: "herdr", "./i18n.js": "i18n", "./copy-error.js": "rest", "./error-report.js": "rest", "./ssh.js": "rest", "./island.js": "rest", "./place.js": "place" };
for (const f of ["place", "link", "main"]) write(`${f}.mjs`, read(`./${f}.js`).replace(/ from "([^"]+)"/g, (all, m) => (FAKES[m] ? ` from "./${FAKES[m]}.mjs"` : all)));
const load = (f) => import(pathToFileURL(path.join(tmp, f)).href);

try {
  const { S } = await load("herdr.mjs"), { handleLink } = await load("link.mjs");
  const found = () => ({ code: 0 }), missing = () => ({ code: 3 });
  /** Clicks a link; the answer, and what Herdr was asked to do. */
  const click = async (link, source = {}, exec = found) => {
    Object.assign(S, { ran: [], execs: [], exec, panes: [{ pane: "p1", tab: "t1", focused: false }, { pane: "p9", tab: "t2", focused: true }, { pane: "v1", tab: "t1", mod: "file-viewer" }, { pane: "v2", tab: "t2", mod: "file-viewer" }] });
    return [await handleLink({ link: { kind: "file", raw: "src/a.ts:42", path: "/srv/shop/src/a.ts", line: 42, ...link }, source: { machine: null, cwd: "/srv/shop", pane: "p1", tab: "t1", ...source } }), S.ran];
  };
  const opens = (file, on = null) => ["handled", [["pane.close", { pane: "v1" }], ["pane.split", { direction: "right", pane: "p1", mod: "file-viewer", props: { file, on, line: 42 } }]]];
  const pass = ["pass", []];

  assert.deepEqual(await click({}), opens("/srv/shop/src/a.ts"), "beside the clicked terminal, in place of its tab's viewer");
  assert.deepEqual(S.execs.map((a) => a.slice(0, 2)), [["hc", ["file", "read", "--limit", "1", "--", "/srv/shop/src/a.ts"]]]);
  assert.deepEqual(await click({ line: undefined }), pass, "without a line: as today");
  for (const line of [0, -1, 1.5, "42"]) assert.deepEqual(await click({ line }), pass, `line ${line}`);
  for (const odd of [undefined, {}, { link: null }, { link: { kind: "file", path: "/a.ts", line: 1 } }]) assert.equal(await handleLink(odd), "pass", "a shape this mod doesn't know");
  assert.deepEqual(await click({ kind: "url", url: "https://example.com:42" }), pass);
  assert.deepEqual(await click({ path: null }), pass, "Herdr didn't find it here");
  assert.deepEqual(await click({}, {}, missing), pass, "missing, a folder or not text");
  assert.deepEqual(await click({}, {}, () => null), pass, "hc can't start");
  for (const pane of [null, "peek"]) assert.deepEqual(await click({}, { pane }), pass, "a terminal outside the tabs");
  S.refuses = "pane.split";
  assert.equal((await click({}))[0], "pass", "Herdr refuses the pane");
  S.refuses = null;

  const box = { machine: "build-box" }, far = { path: null };
  assert.deepEqual(await click(far, box), opens("/srv/shop/src/a.ts", "build-box"));
  assert.deepEqual(S.execs.map((a) => a.slice(0, 2)), [["hc", ["file", "read", "--limit", "1", "--on", "build-box", "--", "/srv/shop/src/a.ts"]]]);
  const inHome = { ...far, raw: "~/$(id) a.ts:42" }, home = (program) => (program === "sh" ? { code: 0, stdout: "/home/me" } : { code: 0 });
  assert.deepEqual(await click(inHome, box, home), opens("/home/me/$(id) a.ts", "build-box"));
  assert.equal(S.execs[0][2].on, "build-box", "that machine's home");
  assert.ok(S.execs.reduce((sum, a) => sum + a[2].timeout, 0) <= 20000, "all of it well before Herdr gives up (30 s)");
  assert.ok(!S.execs[0][1].join().includes("id"), "no path in a command's text");
  assert.deepEqual(await click(inHome, box, (program) => (program === "sh" ? { code: 127 } : { code: 0 })), pass, "a machine without sh");
  assert.deepEqual(await click(far, box, () => null), pass, "offline");
  assert.deepEqual(await click(far, { ...box, cwd: null }), pass);
  assert.deepEqual(await click({ ...far, raw: "src/a.ts" }, box), pass, "a text that doesn't say the line");

  const { default: Viewer } = await load("main.mjs");
  /** A viewer once loaded, with what its editor was asked to show. */
  const view = async (props) => {
    S.props = props;
    const v = new Viewer(), work = [], cx = { notify() {}, sleep: async () => {}, spawn: (f) => { work.push(f(cx)); } };
    v.init(null, cx);
    for (const w of work) await w; // showLine adds its own
    return { kind: v.kind, at: v.code?.at.map((r) => [r.start, r.end]), texts: v.render().texts };
  };
  S.texts = { "/a.ts": "ab\n".repeat(100), "/a.md": "ab\n".repeat(100), "/a.svg": "<svg/>" };
  const code = await view({ file: "/a.ts", on: null, line: 42 });
  assert.deepEqual(code, { kind: "code", at: [[56 * 3, 56 * 3], [41 * 3, 41 * 3]], texts: ["/a.ts:42"] }, "15 lines further, then the line");
  assert.deepEqual(await view({ file: "/a.ts", on: null }), { kind: "code", at: [], texts: ["/a.ts"] });
  assert.equal((await view({ file: "/a.md", line: 42 })).kind, "code", "a line is in the source");
  assert.equal((await view({ file: "/a.md" })).kind, "markdown");
  assert.equal((await view({ file: "/a.svg", line: 1 })).kind, "code");
  console.log("link check: ok");
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
