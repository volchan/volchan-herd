// Self-check of i18n.js with a fake "herdr" (files, shared FR / EN switch, system language): node lib/i18n.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { fileURLToPath, pathToFileURL } from "url";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "i18n-check-"));
const APP = path.join(tmp, "app");
const write = (f, text) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
write(path.join(APP, "mods/demo/i18n/fr.json"), JSON.stringify({ hello: "Bonjour {name}", "days.one": "{n} jour", "days.other": "{n} jours", only: "fr seul" }));
write(path.join(APP, "mods/demo/i18n/en.json"), JSON.stringify({ hello: "Hello {name}", "days.one": "{n} day", "days.other": "{n} days" }));
fs.writeFileSync(path.join(tmp, "herdr.mjs"), `import fs from "fs";
export const S = { shared: {}, os: "macos", out: "", calls: [] };
export const appHome = () => ${JSON.stringify(APP)};
export const shared = (k) => S.shared[k];
export const window = () => ({ platform: S.os });
export const readTextFile = async (p) => { try { return fs.readFileSync(p, "utf8"); } catch { return null; } };
export const exec = async (cmd, args) => { S.calls.push([cmd, ...args]); return { code: 0, stdout: S.out, stderr: "" }; };`);
const H = await import(pathToFileURL(path.join(tmp, "herdr.mjs")).href);
const src = fs.readFileSync(new URL("./i18n.js", import.meta.url), "utf8").replace('from "herdr"', 'from "./herdr.mjs"').replace("@MOD@", "demo");
let n = 0;
// A fresh copy of the module (its language and system language are module state).
const fresh = async () => { const f = path.join(tmp, `i18n${n++}.mjs`); fs.writeFileSync(f, src); return import(pathToFileURL(f).href); };

try {
  let i = await fresh();
  assert.equal(i.t("hello"), "", "nothing before loadStrings");

  // setup.json's lang wins over the system's; no system call then.
  write(path.join(APP, "setup.json"), JSON.stringify({ lang: "en" }));
  await i.loadStrings();
  assert.equal(i.lang(), "en");
  assert.deepEqual(H.S.calls, []);
  assert.equal(i.t("hello", { name: "Ada" }), "Hello Ada");
  assert.equal(i.t("hello"), "Hello {name}", "an unknown placeholder stays");
  assert.equal(i.t("days", { n: 1 }), "1 day");
  assert.equal(i.t("days", { n: 0 }), "0 days");
  assert.equal(i.t("days", { n: 2 }), "2 days");
  assert.equal(i.t("only"), "only", "a key missing in the language shows the key");
  assert.equal(i.t("hello", { n: 3, name: "Ada" }), "Hello Ada", "no plural forms: the key itself");

  // The FR / EN switch (shared "i18n.lang") overrides at once.
  H.S.shared["i18n.lang"] = "fr";
  assert.equal(i.lang(), "fr");
  assert.equal(i.t("days", { n: 0 }), "0 jour", "French: 0 and 1 are singular");
  assert.equal(i.t("days", { n: 1 }), "1 jour");
  assert.equal(i.t("days", { n: 2 }), "2 jours");
  assert.equal(i.t("days", { n: 1.5 }), "1.5 jour");
  H.S.shared["i18n.lang"] = "de";
  assert.equal(i.lang(), "en", "anything else: the loaded language");
  delete H.S.shared["i18n.lang"];

  // No lang in setup.json: the system's, asked once per module.
  write(path.join(APP, "setup.json"), "{}");
  const sys = async (os, out) => { H.S.os = os; H.S.out = out; H.S.calls = []; const m = await fresh(); await m.loadStrings(); return [m.lang(), H.S.calls[0]?.[0]]; };
  assert.deepEqual(await sys("macos", '(\n    "fr-FR",\n    "en-FR"\n)\n'), ["fr", "defaults"]);
  assert.deepEqual(await sys("macos", '(\n    "en-GB",\n    "fr-FR"\n)\n'), ["en", "defaults"]);
  assert.deepEqual(await sys("windows", "\r\nHKEY_CURRENT_USER\\Control Panel\\International\r\n    LocaleName    REG_SZ    fr-CA\r\n"), ["fr", "reg"]);
  assert.deepEqual(await sys("linux", "fr_FR.UTF-8\n"), ["fr", "sh"]);
  assert.deepEqual(await sys("linux", "C.UTF-8\n"), ["en", "sh"]);
  assert.deepEqual(await sys("linux", "\n"), ["en", "sh"]);
  i = await fresh(); H.S.os = "linux"; H.S.out = "fr_FR.UTF-8\n"; H.S.calls = [];
  await i.loadStrings(); await i.loadStrings();
  assert.equal(H.S.calls.length, 1, "the system language is asked once");

  // A broken setup.json or missing strings don't throw.
  write(path.join(APP, "setup.json"), "{oops");
  fs.rmSync(path.join(APP, "mods/demo/i18n/en.json"));
  i = await fresh(); H.S.out = "en_US.UTF-8\n";
  await i.loadStrings();
  assert.equal(i.lang(), "en");
  assert.equal(i.t("hello", { name: "Ada" }), "hello");
  // The strings of every mod stored here (lib/manifest.json's i18n.js list): the same keys in both languages, and a machine word
  // (.pc) has its .mac and .linux twins.
  const MODS = fileURLToPath(new URL("../home/mods/", import.meta.url));
  for (const mod of JSON.parse(fs.readFileSync(new URL("./manifest.json", import.meta.url), "utf8"))["i18n.js"]) {
    const [en, fr] = ["en", "fr"].map((l) => { try { return JSON.parse(fs.readFileSync(path.join(MODS, mod, "i18n", `${l}.json`), "utf8")); } catch { return null; } });
    if (!en || !fr) continue;
    assert.deepEqual(Object.keys(fr).filter((k) => !(k in en)), [], `${mod}: keys in fr.json only`);
    assert.deepEqual(Object.keys(en).filter((k) => !(k in fr)), [], `${mod}: keys in en.json only`);
    const pc = Object.keys(en).filter((k) => k.endsWith(".pc") && !(`${k.slice(0, -3)}.mac` in en && `${k.slice(0, -3)}.linux` in en));
    assert.deepEqual(pc, [], `${mod}: .pc keys without their .mac and .linux twins`);
  }
  console.log("i18n check: ok");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
