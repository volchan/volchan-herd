// Self-check of setup.js with a fake "herdr" and i18n.js: commands per system, the setup's role and version, the
// catalogue's words and the doctor's answers: node lib/setup.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "setup-check-"));
const APP = path.join(tmp, "app"), CLONE = path.join(tmp, "clone");
const write = (f, text) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
fs.writeFileSync(path.join(tmp, "herdr.mjs"), `import fs from "fs";
export const S = { os: "macos", lang: "fr", calls: [], out: "" };
export const appHome = () => ${JSON.stringify(APP)};
export const window = () => ({ platform: S.os });
export const readTextFile = async (p) => { try { return fs.readFileSync(p, "utf8"); } catch (e) { if (e.code === "ENOENT") return null; throw e; } };
export const exec = async (cmd, args, opts) => { S.calls.push({ cmd, args, opts }); return { code: 0, stdout: S.out, stderr: "" }; };`);
fs.writeFileSync(path.join(tmp, "i18n.mjs"), `import { S } from "./herdr.mjs"; export const lang = () => S.lang;`);
for (const f of ["setup", "tool"]) fs.writeFileSync(path.join(tmp, `${f}.mjs`), fs.readFileSync(new URL(`./${f}.js`, import.meta.url), "utf8")
  .replace('from "herdr"', 'from "./herdr.mjs"').replace('from "./i18n.js"', 'from "./i18n.mjs"').replace('from "./tool.js"', 'from "./tool.mjs"'));
const H = await import(pathToFileURL(path.join(tmp, "herdr.mjs")).href);
const s = await import(pathToFileURL(path.join(tmp, "setup.mjs")).href);
const last = () => H.S.calls.at(-1);

try {
  // Tools: through sh with brew's folders on macOS / Linux, straight on Windows; python with UTF-8 output.
  await s.tool("gh", ["auth", "status"], { timeout: 9 });
  assert.equal(last().cmd, "sh");
  assert.deepEqual(last().args, ["-c", 'PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin" exec "$@"', "sh", "gh", "auth", "status"]);
  assert.deepEqual(last().opts, { timeout: 9 });
  await s.py("/c/configure.py", ["--doctor"], 60);
  assert.deepEqual(last().args.slice(2), ["sh", "python3", "-X", "utf8", "/c/configure.py", "--doctor"]);
  H.S.os = "windows";
  assert.equal(s.windows(), true);
  await s.py("C:\\c\\configure.py", [], 60);
  assert.deepEqual(last(), { cmd: "python", args: ["-X", "utf8", "C:\\c\\configure.py"], opts: { timeout: 60 } });
  H.S.os = "linux";

  assert.equal(s.lastLine({ code: 1, stdout: "a\nb\n", stderr: "" }), "b");
  assert.equal(s.lastLine({ code: 1, stdout: "out", stderr: "warn\nfatal: no\n" }), "fatal: no", "stderr first");
  assert.deepEqual(s.failed({ code: 1, stdout: "out\n", stderr: "warn\nfatal: no\n" }), { error: "fatal: no", output: "out\nwarn\nfatal: no" });
  const m = { id: "x", label: "Étiquette", desc: "Desc", label_en: "Label" };
  assert.equal(s.loc(m, "label"), "Étiquette");
  H.S.lang = "en";
  assert.equal(s.loc(m, "label"), "Label");
  assert.equal(s.loc(m, "desc"), "Desc", "no English text: the French one");
  assert.equal(s.HERD, "Volchan's Herd");
  // The real catalogue: a card of the welcome shows 40 characters uncut.
  for (const o of JSON.parse(fs.readFileSync(new URL("../setup/mods.json", import.meta.url), "utf8")).optional)
    for (const k of ["desc", "desc_en"]) assert.ok(o[k] && o[k].length <= 40, `${o.id}: ${k} missing or over 40 characters`);

  // readSetup: neither, a published source (.publish-repo), an installed copy (setup.json).
  assert.deepEqual(await s.readSetup(), { role: null, clone: null, version: null, answers: null, catalogue: [], cloneMissing: false });
  write(path.join(CLONE, "VERSION"), "2026.12.25.1\n");
  write(path.join(CLONE, "setup/mods.json"), JSON.stringify({ optional: [{ id: "timesheet", os: ["macos"] }, { id: "filetree" }] }));
  write(path.join(APP, ".publish-repo"), `${CLONE}\n`);
  let r = await s.readSetup();
  assert.equal(r.role, "source");
  assert.equal(r.clone, CLONE);
  assert.equal(r.version, "2026.12.25.1");
  assert.deepEqual(r.catalogue.map((x) => x.id), ["timesheet", "filetree"]);
  write(path.join(APP, "setup.json"), JSON.stringify({ source: CLONE, version: "2026.12.20.1", lang: "en" }));
  r = await s.readSetup();
  assert.equal(r.role, "install", "setup.json wins over .publish-repo");
  assert.equal(r.version, "2026.12.20.1", "the installed version, not the clone's");
  assert.equal(r.answers.lang, "en");
  assert.equal(r.cloneMissing, true, "no setup/configure.py in the clone");
  write(path.join(CLONE, "setup/configure.py"), "# configure\n");
  assert.equal((await s.readSetup()).cloneMissing, false);
  write(path.join(APP, "setup.json"), JSON.stringify({ source: "/Users/me/herdr-setup", version: "2026.12.20.1" }));
  assert.equal((await s.readSetup()).cloneMissing, true, "a clone moved away");
  write(path.join(APP, "setup.json"), "{broken");
  assert.equal((await s.readSetup()).role, "source", "a broken setup.json reads as none");
  assert.equal(await s.readJson(path.join(tmp, "missing.json")), null);
  // There but unreadable (a folder here; a file another program holds): neither "no install" nor the publishing machine.
  for (const f of ["setup.json", ".publish-repo"]) {
    fs.rmSync(path.join(APP, "setup.json"), { recursive: true, force: true });
    fs.rmSync(path.join(APP, f), { force: true });
    fs.mkdirSync(path.join(APP, f));
    await assert.rejects(s.readSetup(), f);
    fs.rmdirSync(path.join(APP, f));
  }

  // Doctor: parsed from configure.py's output, null without a clone or on garbage.
  assert.equal(await s.readDoctor(null), null);
  H.S.out = JSON.stringify({ mods: [{ id: "timesheet", installed: true, supported: false, missing: [] }] });
  const doc = await s.readDoctor(CLONE);
  assert.deepEqual(last().args.slice(-3), ["--doctor", "--home", APP]);
  assert.equal(s.doctorMod(doc, "timesheet").installed, true);
  assert.equal(s.doctorMod(doc, "nope"), null);
  assert.equal(s.doctorMod(null, "timesheet"), null);
  H.S.out = "Traceback…";
  assert.equal(await s.readDoctor(CLONE), null);

  // supported: the doctor's answer first, else the catalogue's os list.
  assert.equal(s.supported({ id: "timesheet", os: ["linux"] }, doc), false);
  assert.equal(s.supported({ id: "filetree", os: ["linux"] }, doc), true);
  assert.equal(s.supported({ id: "filetree", os: ["macos"] }, doc), false);
  assert.equal(s.supported({ id: "filetree", os: [] }, null), true);
  assert.equal(s.supported({ id: "filetree" }, null), true);
  // A doctor that gives no answer: null, and what it said for "Copy the error".
  let said = null;
  H.S.out = "Traceback\nKeyError: 'x'";
  assert.equal(await s.readDoctor(CLONE, (output) => { said = output; }), null);
  assert.equal(said, "Traceback\nKeyError: 'x'");
  console.log("setup check: ok");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
