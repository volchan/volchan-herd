// The command palette finds every command a mod answers: node lib/palette.check.mjs, on the built mods (setup/checks).
// ponytail: read from the source, as `=== "name"` or a PAGES key; another shape of handler goes here too.
import fs from "fs"; import assert from "assert";

const INTERNAL = new Set(["focus"]); // Herdr's own, not a person's
const mods = new URL("../home/mods/", import.meta.url);
const read = (path) => { try { return fs.readFileSync(new URL(path, mods), "utf8"); } catch { return ""; } };

for (const mod of fs.readdirSync(mods)) {
  const src = read(`${mod}/main.js`);
  if (!src.includes("await nextCommand()")) continue;
  const pages = /const PAGES = \{([^}]*)\}/.exec(src)?.[1] ?? "";
  const handled = [
    ...[...src.matchAll(/(?:\bc|await nextCommand\(\)\)?) *[!=]== *"([\w-]+)"/g)].map((m) => m[1]),
    ...[...pages.matchAll(/(?:^|,) *"?([\w-]+)"?:/g)].map((m) => m[1]),
  ];
  assert.ok(handled.length, `${mod}: no command read in main.js`);
  const listed = (JSON.parse(read(`${mod}/mod.json`)).palette ?? []).map((p) => p.command);
  for (const name of handled) if (!INTERNAL.has(name)) assert.ok(listed.includes(`${mod}.${name}`), `${mod}.${name}: not in mod.json's palette`);
  for (const c of listed) if (c.startsWith(`${mod}.`)) assert.ok(handled.includes(c.slice(mod.length + 1)), `${c}: listed, not handled`);
}
console.log("ok");
