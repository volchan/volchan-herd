// Self-check of island.js, the islands' fill: node lib/island.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "island-check-")), write = (f, text) => fs.writeFileSync(path.join(tmp, f), text);
write("herdr.mjs", "export const shared = (key) => globalThis.SHARED[key];");
write("island.mjs", fs.readFileSync(new URL("./island.js", import.meta.url), "utf8").replace('"herdr"', '"./herdr.mjs"'));

try {
  const { islandFill } = await import(pathToFileURL(path.join(tmp, "island.mjs")).href);
  const at = (opacity, colour = "#1a2b3c") => { globalThis.SHARED = { "islands.opacity": opacity }; return islandFill(colour); };
  assert.equal(at(0.5), "#1a2b3c80");
  assert.equal(at(0.02), "#1a2b3c05", "two digits");
  assert.equal(at(-1), "#1a2b3c00");
  for (const full of [undefined, "0.5", 1, 2]) assert.equal(at(full), "#1a2b3c", `${full}`);
  for (const other of ["#1a2b3c80", "#abc", "red"]) assert.equal(at(0.5, other), other);
  console.log("island check: ok");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
