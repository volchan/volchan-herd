// The texts themselves: en.json and fr.json hold the same keys, plural pairs and {placeholders}, in every mod stored here
// and in setup/i18n: node lib/i18n-files.check.mjs
import fs from "fs"; import path from "path"; import assert from "assert";
import { fileURLToPath } from "url";

/** @typedef {Record<string, string>} Strings */

/** @param {string} text @returns {string} its {placeholders}, sorted */
const holes = (text) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort().join(" ");

/** @param {Strings} en @param {Strings} fr @returns {string[]} what differs, one line each */
export function problems(en, fr) {
  const found = [];
  for (const key of new Set([...Object.keys(en), ...Object.keys(fr)])) {
    const lost = !(key in en) ? "en" : !(key in fr) ? "fr" : null;
    if (lost) { found.push(`${key}: missing in ${lost}.json`); continue; }
    if (typeof en[key] !== "string" || typeof fr[key] !== "string") { found.push(`${key}: not a text`); continue; }
    // "one" may spell its count out in one language only ("1 day" / "{n} jour").
    const [a, b] = [en[key], fr[key]].map((s) => holes(key.endsWith(".one") ? s.replaceAll("{n}", "") : s));
    if (a !== b) found.push(`${key}: en has ${a || "no placeholder"}, fr has ${b || "no placeholder"}`);
    if (key.endsWith(".one") && !(key.replace(/one$/, "other") in en)) found.push(`${key}: no .other beside it`);
    // A machine word (.pc) is said per system.
    if (key.endsWith(".pc") && !["mac", "linux"].every((os) => key.replace(/pc$/, os) in en)) found.push(`${key}: no .mac and .linux beside it`);
  }
  return found;
}

assert.deepEqual(problems({ a: "Hi {name}", "d.one": "1 day", "d.other": "{n} days" }, { a: "Salut {name}", "d.one": "{n} jour", "d.other": "{n} jours" }), []);
assert.deepEqual(problems({ a: "{x}", b: "b", "c.one": "c", "d.pc": "d" }, { a: "{y}", "c.one": "c", "d.pc": "d" }),
  ["a: en has {x}, fr has {y}", "b: missing in fr.json", "c.one: no .other beside it", "d.pc: no .mac and .linux beside it"]);

const repo = fileURLToPath(new URL("..", import.meta.url)), mods = path.join(repo, "home/mods"), setup = path.join(repo, "setup/i18n");
const dirs = fs.readdirSync(mods).map((m) => path.join(mods, m, "i18n")).filter((d) => fs.existsSync(d));
assert.ok(dirs.length, "no mod with an i18n folder");
dirs.push(setup);

const found = dirs.flatMap((dir) => {
  const read = (/** @type {string} */ lang) => fs.readFileSync(path.join(dir, `${lang}.json`), "utf8");
  const bad = problems(JSON.parse(read("en")), JSON.parse(read("fr")));
  // install.sh reads these with sed: one `  "key": "text"` per line.
  if (dir === setup) for (const lang of ["en", "fr"]) {
    const lines = read(lang).split(/\r?\n/).filter((l) => /^ {2}"[^"]+": ".*",?$/.test(l)).length, keys = Object.keys(JSON.parse(read(lang))).length;
    if (lines !== keys) bad.push(`${lang}.json: ${keys} keys on ${lines} lines, install.sh needs one per line`);
  }
  return bad.map((b) => `${path.relative(path.dirname(path.dirname(dir)), dir)} ${b}`);
});
if (found.length) { console.error(found.join("\n")); process.exit(1); }
console.log(`${dirs.length} folders: same keys and placeholders in en.json and fr.json`);
