// Self-check of what bin/gh-project reads from GitHub's answer, without network: node mods/gh-project/reader.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime (no fs, assert or URL types there)
import assert from "assert"; import { execFileSync } from "child_process"; import { fileURLToPath } from "url";

const script = `import json, sys
reader = {"__name__": "reader"}
exec(open(sys.argv[1], encoding="utf-8").read(), reader)
assert "name color updatedAt" in reader["ITEMS"] and "iterationId updatedAt" in reader["ITEMS"], "a date is not asked"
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
// When it entered the sprint: the date of that value alone.
const moved = { ...sprint, updatedAt: "2026-12-22T10:00:00Z" };
assert.deepEqual(read([field("Sprint")], [item("in", [{ ...quarter, updatedAt: "2026-01-01T00:00:00Z" }, moved]), item("out", [])]).map((it) => it.added), ["2026-12-22T10:00:00Z", null]);
// How long an item has been so counts from its Status value, not from another field's nor from its last edit.
const set = (name, updatedAt) => value(name, { name: "x", updatedAt }), edited = { updatedAt: "2026-12-30T00:00:00Z" };
assert.deepEqual(read([], [item("dated", [set("Priority", "2026-01-01T00:00:00Z"), set("Status", "2026-12-24T00:00:00Z")], edited), item("no status", [set("Priority", "2026-01-01T00:00:00Z")], edited)]).map((it) => it.since),
  ["2026-12-24T00:00:00Z", null]);
// What blocks an issue: the open ones the token reads, whatever their repository; refused, the list is read without.
const blocker = (number, state, nameWithOwner = "acme/shop") => ({ number, title: `T${number}`, state, repository: { nameWithOwner } });
const waits = read([], [item("waits", [], { content: { title: "waits", blockedBy: { nodes: [blocker(1, "OPEN"), blocker(2, "CLOSED"), null, blocker(3, "OPEN", "acme/depot")] } } })]);
assert.deepEqual(waits[0].blockers, [{ n: 1, title: "T1", repo: "acme/shop" }, { n: 3, title: "T3", repo: "acme/depot" }]);
assert.deepEqual(read([], [item("none", [])])[0].blockers, []);
const refused = `import json, subprocess, sys
reader = {"__name__": "reader"}
exec(open(sys.argv[1], encoding="utf-8").read(), reader)
assert "blockedBy" in reader["ITEMS"] and "blockedBy" not in reader["PLAIN"] and reader["PLAIN"].count("{") == reader["PLAIN"].count("}")
item = {"type": "ISSUE", "content": {"title": "kept"}, "fieldValues": {"nodes": []}}
page = {"data": {"node": {"items": {"nodes": [item], "pageInfo": {"hasNextPage": False, "endCursor": None}}}}}
node = {"id": "p", "number": 1, "title": "P", "url": "u", "closed": False, "fields": {"nodes": []}}
asked, answer = [], json.loads(sys.argv[2])
def run(argv, **kw):
    q = argv[4]
    if "projectsV2" in q:
        said = {"data": {"repository": {"projectsV2": {"nodes": [node, node]}}}}
    else:
        asked.append("blockedBy" in q)
        said = answer if asked[-1] else page
    return subprocess.CompletedProcess(argv, 1 if "errors" in said else 0, json.dumps(said), "")
reader["subprocess"].run = run
sys.argv = ["gh-project", *sys.argv[3:], "https://github.com/acme/shop"]
reader["main"]()
print(json.dumps(asked))`;
const answers = (said, ...options) => execFileSync(process.platform === "win32" ? "python" : "python3", ["-c", refused, fileURLToPath(new URL("../../bin/gh-project", import.meta.url)), JSON.stringify(said), ...options])
  .toString().trim().split("\n").map((l) => JSON.parse(l));
for (const said of [{ errors: [{ message: "Field 'blockedBy' doesn't exist on type 'Issue'" }] }, { errors: [{ type: "INSUFFICIENT_SCOPES", message: "The 'blockedBy' field requires one of the following scopes" }] },
  { data: { node: { items: { nodes: [], pageInfo: {} } } }, errors: [{ type: "FORBIDDEN", path: ["node", "items", "nodes", 0, "content", "blockedBy"] }] }]) {
  const [out, asked] = answers(said);
  assert.deepEqual([out.projects.map((p) => p.items[0].title), out.plain, asked], [["kept", "kept"], true, [true, false, false]], JSON.stringify(said));
  assert.deepEqual(answers(said, "--plain")[1], [false, false], "told not to ask");
}
// Another failure is told as before, and nothing more is asked.
const [limited, once] = answers({ errors: [{ type: "RATE_LIMITED", message: "API rate limit exceeded" }] });
assert.deepEqual([limited.error, once], ["API rate limit exceeded", [true]]);
console.log("reader check: ok");
