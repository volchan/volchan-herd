// Self-check of place.js, what a click on "path:line" leads to: node mods/file-viewer/place.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime
import assert from "assert";
import { linkPath, absolutePath, lineStart } from "./place.js";

for (const [raw, line, path] of [["src/a.ts:42", 42, "src/a.ts"], ["src/a.ts:42:7", 42, "src/a.ts"], ["./a.ts:5-12", 5, "./a.ts"], ["a/b.md#L5", 5, "a/b.md"],
  ["a/b.md#L5-L12", 5, "a/b.md"], ["a/b.md#L5-12", 5, "a/b.md"], ["/a/my dir/b.ts:12:3", 12, "/a/my dir/b.ts"], ["C:/x/a.cs:12", 12, "C:/x/a.cs"], ["~/a.ts:3", 3, "~/a.ts"]])
  assert.equal(linkPath(raw, line), path, raw);
for (const [raw, line] of [["src/a.ts", 42], ["src/a.ts:42", 7], ["src/a.ts(42,7)", 42], [":42", 42], ["src/a.ts:42 ", 42]]) assert.equal(linkPath(raw, line), null, `${raw} isn't sure`);

const at = (path, folder = "/srv/shop", home = "/home/me") => absolutePath(path, folder, home);
assert.equal(at("/x/a.ts"), "/x/a.ts");
assert.equal(at("src/my dir/a.ts"), "/srv/shop/src/my dir/a.ts");
assert.equal(at("././a.ts"), "/srv/shop/a.ts");
assert.equal(at(".env"), "/srv/shop/.env");
assert.equal(at("../a.ts"), "/srv/shop/../a.ts", "a folder may be a link: only its machine knows its parent");
assert.equal(at("a.ts", "/"), "/a.ts");
assert.equal(at("~/a.ts"), "/home/me/a.ts");
assert.equal(at("src/a.cs", "C:\\code\\"), "C:\\code/src/a.cs");
assert.equal(at("D:\\x\\a.cs"), "D:\\x\\a.cs");
assert.equal(at("C:/x/a.cs", "//server/share"), "C:/x/a.cs");
for (const network of [at("//server/share/a.ts"), at("/\\server/share/a.ts"), at("a.ts", "\\\\server\\share"), at("a.ts", "//server/share")]) assert.equal(network, null, "Windows would ask that server");
for (const unknown of [at("a.ts", null), at("~/a.ts", "/srv", null), at("~bob/a.ts"), at("$HOME/a.ts")]) assert.equal(unknown, null);

const text = "one\ntwo\r\n\nfour";
assert.deepEqual([1, 2, 3, 4].map((n) => lineStart(text, n)), [0, 4, 9, 10]);
assert.deepEqual([0, 5, 99].map((n) => lineStart(text, n)), [0, 10, 10], "past the end: the last line");
assert.equal(lineStart("é😀\nb", 2), 4, "UTF-16 offsets, as the editor counts");
assert.equal(lineStart("", 9), 0);
console.log("place check: ok");
