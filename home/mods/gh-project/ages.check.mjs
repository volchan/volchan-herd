// Self-check of the ages (thresholds, a date missing or odd) and of the date the reader gives: node mods/gh-project/ages.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime (no fs, assert or URL types there)
import assert from "assert"; import { execFileSync } from "child_process"; import { fileURLToPath } from "url";
import { ageOf } from "./ages.js";

const now = Date.parse("2026-12-30T12:00:00Z"), ago = (days) => new Date(now - days * 86400000).toISOString();
assert.deepEqual([4.9, 5, 6].map((d) => ageOf("progress", ago(d), now)), [null, 5, 6]);
assert.deepEqual([1.9, 2].map((d) => ageOf("blocked", ago(d), now)), [null, 2]);
for (const kind of ["ready", "backlog", "done", undefined]) assert.equal(ageOf(kind, ago(30), now), null, `${kind}: no age`);
for (const since of [undefined, null, "", "soon", ago(-3)]) assert.equal(ageOf("blocked", since, now), null, `${since}: no age`);

// bin/gh-project: an item's date is that of its Status value, asked with the items.
const value = (field, updatedAt) => ({ field: { name: field }, name: "x", updatedAt });
const item = (values) => ({ type: "ISSUE", content: { title: "t" }, fieldValues: { nodes: values } });
const script = `import json, sys
reader = {"__name__": "reader"}
exec(open(sys.argv[1], encoding="utf-8").read(), reader)
assert "name color updatedAt" in reader["ITEMS"], "the date is not asked"
reader["gql"] = lambda query, **v: {"node": {"items": {"nodes": json.loads(sys.argv[2]), "pageInfo": {"hasNextPage": False}}}}
node = {"id": "p", "number": 1, "title": "P", "url": "u", "fields": {"nodes": []}}
print(json.dumps([i["since"] for i in reader["project"](node)["items"]]))`;
const items = [item([value("Priority", "2026-01-01T00:00:00Z"), value("Status", "2026-12-24T00:00:00Z")]), item([value("Priority", "2026-01-01T00:00:00Z")])];
const out = execFileSync(process.platform === "win32" ? "python" : "python3", ["-c", script, fileURLToPath(new URL("../../bin/gh-project", import.meta.url)), JSON.stringify(items)]);
assert.deepEqual(JSON.parse(out), ["2026-12-24T00:00:00Z", null]);
console.log("ages check: ok");
