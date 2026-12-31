// Self-check of what bin/gh-project reads from GitHub's answer, without network: node mods/gh-project/reader.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime (no fs, assert or URL types there)
import assert from "assert"; import { execFileSync } from "child_process"; import { fileURLToPath } from "url";

const script = `import json, sys
reader = {"__name__": "reader"}
exec(open(sys.argv[1], encoding="utf-8").read(), reader)
assert "name color updatedAt" in reader["ITEMS"], "the date is not asked"
fields, pages = json.loads(sys.argv[2])
reader["gql"] = lambda query, c=None, **v: {"node": {"items": {"nodes": pages[int(c or 0)], "pageInfo": {"hasNextPage": int(c or 0) + 1 < len(pages), "endCursor": str(int(c or 0) + 1)}}}}
print(json.dumps(reader["project"]({"id": "p", "number": 1, "title": "P", "url": "u", "fields": {"nodes": fields}})["items"]))`;
const read = (fields, ...pages) => JSON.parse(execFileSync(process.platform === "win32" ? "python" : "python3",
  ["-c", script, fileURLToPath(new URL("../../bin/gh-project", import.meta.url)), JSON.stringify([fields, pages])]));
const field = (name) => ({ __typename: "ProjectV2IterationField", name, configuration: { iterations: [] } });
const value = (name, more) => ({ field: { name }, ...more });
const item = (title, values, more) => ({ type: "ISSUE", content: { title }, fieldValues: { nodes: values }, ...more });

// Every page is read, but for the archived items; of two iteration fields, the id is that of the one that is counted.
const sprint = value("Sprint", { title: "Sprint 14", iterationId: "it14" }), quarter = value("Quarter", { title: "Q4", iterationId: "q4" });
const items = read([field("Sprint"), field("Quarter")], [item("both", [quarter, sprint]), item("archived", [sprint], { isArchived: true })], [item("other", [quarter]), item("none", [])]);
assert.deepEqual(items.map((it) => [it.title, it.phase, it.phaseId]), [["both", "Sprint 14", "it14"], ["other", null, null], ["none", null, null]]);
assert.deepEqual(read([], [item("no iteration field", [])]).map((it) => it.phaseId), [null]);
// How long an item has been so counts from its Status value, not from another field's nor from its last edit.
const set = (name, updatedAt) => value(name, { name: "x", updatedAt }), edited = { updatedAt: "2026-12-30T00:00:00Z" };
assert.deepEqual(read([], [item("dated", [set("Priority", "2026-01-01T00:00:00Z"), set("Status", "2026-12-24T00:00:00Z")], edited), item("no status", [set("Priority", "2026-01-01T00:00:00Z")], edited)]).map((it) => it.since),
  ["2026-12-24T00:00:00Z", null]);
console.log("reader check: ok");
