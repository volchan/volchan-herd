// The command palette finds every command a mod answers and every window mod.open gives: node lib/palette.check.mjs, on
// the built mods (setup/checks).
// ponytail: read from the source, as `=== "name"` or a PAGES key; another shape of handler goes here too.
import fs from "fs"; import assert from "assert";

const mods = new URL("../home/mods/", import.meta.url);
const read = (path) => { try { return fs.readFileSync(new URL(path, mods), "utf8"); } catch { return ""; } };

for (const mod of fs.readdirSync(mods)) {
  const src = read(`${mod}/main.js`), { palette = [], overlay } = JSON.parse(read(`${mod}/mod.json`) || "{}");
  for (const p of palette) assert.equal(p.group, "Volchan's Herd", `${mod}/mod.json: the group of "${p.title}"`);
  // A window has a kind; a mod's menus have only a size.
  if (overlay?.kind) assert.ok(palette.some((p) => p.command === "mod.open" && p.args?.name === mod), `${mod}: its window needs a mod.open entry in "palette" of its mod.json`);
  if (!src.includes("await nextCommand()")) continue;
  const pages = /const PAGES = \{([^}]*)\}/.exec(src)?.[1] ?? "";
  const handled = [
    ...[...src.matchAll(/(?:\bc|await nextCommand\(\)\)?) *[!=]== *"([\w-]+)"/g)].map((m) => m[1]),
    ...[...pages.matchAll(/(?:^|,) *"?([\w-]+)"?:/g)].map((m) => m[1]),
  ];
  assert.ok(handled.length, `${mod}: no command read in main.js`);
  const listed = palette.map((p) => p.command);
  for (const name of handled) assert.ok(listed.includes(`${mod}.${name}`), `${mod}.${name}: needs an entry in "palette" of ${mod}/mod.json`);
  for (const c of listed) if (c.startsWith(`${mod}.`)) assert.ok(handled.includes(c.slice(mod.length + 1)), `${c}: in "palette", but main.js does not answer it`);
}
console.log("ok");
