// Self-check of the private backlog's reading: node mods/gh-project/backlog.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime (no fs, assert or URL types there)
import assert from "assert";
import { backlogReport, parseBacklog, rootsOf, privateShown, issueUrl, PRIVATE_MS } from "./backlog.js";

const read = async (...lines) => {
  const r = await parseBacklog(lines.join("\n"));
  return { ...r, all: [...r.groups.answer, ...r.groups.blocked, ...r.groups.progress, ...r.groups.ready] };
};
const one = async (line) => (await read(line)).all[0];
const same = async (line, want, why) => { const got = await one(line); assert.deepEqual(Object.fromEntries(Object.keys(want).map((k) => [k, got?.[k]])), want, why ?? line); };

// The format, whole.
assert.deepEqual(await one("- [ ] F2 Gift card page (#64) — designer — blocked (waiting for the logo)"),
  { line: 1, id: "F2", title: "Gift card page", issue: 64, who: "designer", state: "blocked", text: "waiting for the logo", fix: "", ref: "" });
const file = await read("## Shop, this week", "", "- [ ] A1 Cart — build — doing", "- [ ] A2 Search — qa — review", "- [ ] A3 Menu — build — blocked", "- [ ] A4 Footer — build — todo",
  "- [ ] A5 Banner — build — someday", "- [x] A6 Logo — build — done", "- [x] A7 Icons — build — doing", "- [ ] A8 Fonts — build — done", "Some words.");
assert.deepEqual(Object.fromEntries(Object.entries(file.groups).map(([g, l]) => [g, l.map((x) => x.id)])), { answer: [], blocked: ["A3"], progress: ["A1", "A2"], ready: ["A4", "A5"] });
assert.deepEqual([file.open, file.done, file.unreadable], [5, 3, 0], "a checked box is done, whatever its state");
assert.equal(file.groups.ready[0].line, 6, "the line in the file");

// A missing agent, state, id; an unknown state; "-" is nobody.
await same("- [ ] S3 Size guide — doing", { id: "S3", title: "Size guide", who: "", state: "doing" });
await same("- [ ] S3 Size guide — build", { title: "Size guide", who: "build", state: "todo" });
await same("- [ ] S3 Size guide", { title: "Size guide", who: "", state: "todo" });
await same("- [ ] Size guide — - — todo", { id: "", title: "Size guide", who: "", state: "todo" });
await same("- [ ] Size guide — build — someday", { title: "Size guide", who: "build", state: "todo" });
await same("- [ ] Cart — the small one — build — doing", { title: "Cart — the small one", who: "build" }, "a dash inside the title");
await same("- [ ] Cart — the small one — doing", { title: "Cart — the small one", who: "" }, "an agent is one word");
await same("- [ ] Menu — build — blocked", { state: "blocked", text: "" });
await same("- [ ] Menu — build — blocked (the logo (new) — see Sam)", { title: "Menu", who: "build", text: "the logo (new) — see Sam" });
await same("- [ ] Menu — build — blocked (the logo", { state: "blocked", text: "the logo" }, "a parenthesis left open");
await same("- [ ] Menu — blocked (old) page — build — doing", { title: "Menu — blocked (old) page", state: "doing" }, "only the last state counts");

// Both dashes, spaces, capitals, Markdown.
await same("- [ ] S-4 Wishlist -- build -- Doing", { id: "S-4", title: "Wishlist", who: "build", state: "doing" });
await same("- [ ] Wishlist – build – doing", { title: "Wishlist", who: "build", state: "doing" });
await same("- [ ] S-4 Gift-card page - build - blocked (the logo - new)", { id: "S-4", title: "Gift-card page", who: "build", state: "blocked", text: "the logo - new" }, "a lone hyphen before a state");
await same("- [ ] Cart - the small one — build", { title: "Cart - the small one", who: "build" }, "a lone hyphen in a title");
await same("- [ ] Cart - small — doing", { title: "Cart - small", who: "" });
await same("- [ ] Add the --done option", { title: "Add the --done option", state: "todo" }, "an option isn't a state");
await same("\t* [ ]\u00a0**S3**  `Size`   ~~old~~ guide ([#64](https://example.com/64)) — *build* — **doing**", { id: "S3", title: "Size old guide", issue: 64, state: "doing" });
await same("1. [ ] Size guide", { title: "Size guide" });
await same("- [ ] A\u0000B\u001b[1m", { title: "A B [1m" }, "control characters");
assert.equal((await parseBacklog("\ufeff- [ ] A1 Cart\r\n- [ ] A2 Menu — qa — blocked (logo)\r\n- [x] A3 Icons\r\n")).open, 2, "BOM and CRLF");
await same("- [ ] A2 Menu — qa — blocked (logo)\r", { text: "logo" });

// What isn't a task, and what looks like one.
assert.deepEqual((({ open, done, unreadable }) => [open, done, unreadable])(await read("- a note", "- [the page](https://example.com)", "- [x](https://example.com)", "text [ ] here", "| [ ] | a |")), [0, 0, 0]);
assert.equal((await read("- [ ]", "- [?] Cart", "- [] Cart", "- [ ] — build — doing")).unreadable, 4);
assert.deepEqual((({ open, unreadable }) => [open, unreadable])(await read("```md", "- [ ] A1 Example", "```", "~~~", "```", "- [ ] A2 Example", "~~~", "- [ ] A3 Cart")), [1, 0], "code blocks");
assert.deepEqual((({ open, unreadable }) => [open, unreadable])(await read("<!-- - [ ] A1 Old", "- [ ] A2 Old", "--> ", "- [ ] A3 Cart <!-- note --> — qa", "<!-- a --> text")), [1, 0], "comments");
assert.equal((await one("- [ ] A3 Cart <!-- note --> — qa — doing")).title, "Cart");
for (const open of ["```", "<!-- note"]) assert.deepEqual((({ open, unreadable }) => [open, unreadable])(await read("- [ ] A1 Cart", open, "- [ ] A2 Menu")), [1, 1], `${open} left open says so`);

// The text of any state is kept; an issue before a comma; several agents; a ticket's key as id.
for (const state of ["todo", "doing", "review"]) await same(`- [ ] Cart — build — ${state} (next: the date)`, { title: "Cart", text: "next: the date" });
await same("- [ ] F13 Search (#301), design B — build — doing", { title: "Search, design B", issue: 301 });
await same("- [ ] Cart — reviewer, docs-writer — doing", { title: "Cart", who: "reviewer, docs-writer" });
await same("- [ ] Sizes — S, M, L", { title: "Sizes — S, M, L", who: "" }, "a list without a state after it may be the title's");
await same("- [ ] Colours — red, green — build", { title: "Colours — red, green", who: "build", fix: "" });
await same("- [ ] Sizes — small, medium and large", { title: "Sizes — small, medium and large", who: "" });
for (const id of ["PROJECT-12", "#41", "AB-7"]) await same(`- [ ] ${id} Cart (#64) — build — doing`, { id, title: "Cart", issue: 64 });

// Lines to fix: on open tasks only.
const faults = async (...lines) => { const r = await read(...lines); return [r.toFix, ...r.all.map((x) => [x.fix, x.ref].join(" ").trim())]; };
assert.deepEqual(await faults("- [ ] Cart — build — waiting", "- [ ] Menu — you — soon (ask Sam)"), [2, "state waiting", "state soon"]);
await same("- [ ] Cart — build — waiting", { title: "Cart", who: "build", state: "todo" });
await same("- [ ] Export — CSV — Excel (xlsx)", { title: "Export — CSV — Excel (xlsx)" }, "parentheses: the title is left whole");
assert.deepEqual(await faults("- [ ] A1 Cart — build — blocked", "- [ ] A2 Menu — you — todo", "- [ ] A3 Logo — you — blocked ()", "- [ ] A4 Font — build, you — doing", "- [ ] A5 Icon — build — blocked ( )"), [5, "what", "reason", "reason", "reason", "what"]);
assert.deepEqual(await faults("- [ ] F1 Cart", "- [ ] F1 Menu", "- [ ] #41 Logo", "- [x] #41 Font", "- [ ] F2 Icon", "- [x] #42 Mail"), [3, "twice F1", "twice F1", "twice #41", ""]);
assert.deepEqual(await faults("- [ ] #41 Cart", "- [ ] #41 Menu"), [2, "twice #41", "twice #41"], "#n is never a word of the titles");
assert.deepEqual(await faults("- [ ] MP3 export", "- [ ] MP3 import", "- [ ] COVID-19 page", "- [x] COVID-19 banner", "- [ ] S4 Cart"), [0, "", "", "", ""], "words of the titles, not ids");
assert.deepEqual(await faults("- [ ] F15 Print — build — blocked (after F12: same columns)", "- [ ] F16 Pay — build — blocked (After #7)", "- [x] F12 Export — build — done", "- [ ] #7 Mail — build — done"), [2, "after F12", "after #7"]);
assert.deepEqual(await faults("- [ ] F15 Print — build — blocked (after F12: same columns)", "- [ ] F16 Pay — build — blocked (after the release)", "- [ ] F12 Export — build — doing", "- [ ] F17 Gift — build — doing (after F9)"), [0, "", "", "", ""]);
assert.deepEqual(await faults("- [ ] F15 Print — build — blocked (after F12, F13)", "- [ ] F16 Pay — build — blocked (after F12 and F13: same columns)", "- [ ] F13 Font — qa — doing", "- [x] F12 Export"), [0, "", "", ""], "it waits for two");
assert.deepEqual(await faults("- [x] odd_1 Cart — build — waiting", "- [x] F1 Menu", "- [x] F1 Logo — you — done", `- [ ] F2 ${"long ".repeat(60)}— build — doing`), [0, ""], "never a done line or a long one");
assert.deepEqual(await faults("- [?] Cart", "- [ ] Menu — build — blocked"), [2, "reason"], "with the unreadable ones");

// Answers waited for: the person's "todo", and what says it is blocked on them; in the file's order.
const asked = await read("- [ ] Q1 Mail — you — todo (choose: daily)", "- [ ] Q2 Try — build, you — todo", "- [ ] Q3 Logo — build — blocked (your logo)", "- [ ] Q4 Price — build — blocked (User: which one)",
  "- [ ] B1 Token — you — blocked (not before March)", "- [ ] B2 Pay — build — blocked (yours truly)", "- [ ] P1 Cart — you — doing", "- [ ] R1 Menu — youth — todo", "- [ ] R2 Ask you, the user: your logo — build — todo (user: your logo)", "- [ ] R3 Trip — you — paused", "- [x] Q5 Font — you — todo");
assert.deepEqual(Object.fromEntries(Object.entries(asked.groups).map(([g, l]) => [g, l.map((x) => x.id)])), { answer: ["Q1", "Q2", "Q3", "Q4"], blocked: ["B1", "B2"], progress: ["P1"], ready: ["R1", "R2", "R3"] });

// The goal: the first "##" section, named "Next version" or "Sprint", and what is left in it.
const goal = async (...lines) => (await parseBacklog(lines.join("\n"))).goal;
assert.deepEqual(await goal("# Backlog", "", "## Next version: Pay from a **phone**", "- [ ] A1 Cart", "### Later in it", "- [ ] A2 Menu", "- [x] A3 Logo", "## Later", "- [ ] A4 Font"), { sprint: false, text: "Pay from a phone", left: 2 });
assert.deepEqual(await goal("\ufeff## Sprint : payments\r", "- [ ] A1 Cart\r", "# Another file part", "- [ ] A2 Menu"), { sprint: true, text: "payments", left: 1 });
for (const [head, sprint] of [["## Next version", false], ["## next VERSION:", false], ["## Sprint:  ", true]]) assert.deepEqual(await goal(head), { sprint, text: "", left: 0 }, head);
for (const lines of [["## Sprint 14"], ["## Suppliers", "## Next version: x"], ["### Next version: x"], ["# Next version: x"], ["```", "## Sprint: x", "```"], ["<!--", "## Sprint: x", "-->"], ["##", "## Sprint: x"], ["- [ ] Cart"]])
  assert.equal(await goal(...lines), null, lines.join(" / "));

// Long lines and texts.
assert.equal((await read("```", `- [ ] ${"a".repeat(5000)}`, "```")).unreadable, 0);
assert.equal((await read(`- [ ] ${"a".repeat(5000)}`, "b".repeat(5000), "- [ ] Cart")).unreadable, 1);
const long = await one(`- [ ] ${"a".repeat(299)}\u{1f6d2}b — qa — blocked (${"c".repeat(400)})`);
assert.equal(long.title, `${"a".repeat(299)}…`, "never half a character");
assert.equal(long.text.length, 301);

// Never throws, whatever the text; quick on 1 MB, with a pause every few lines.
for (const odd of [null, undefined, "", 12, "\n\n", "- [", "- [ ] (", "—", "\ud800", "- [ ] \ud800"]) await parseBacklog(odd);
const MB = 1048576, fill = (s) => s.repeat(Math.floor(MB / s.length));
for (const s of ["- [ ] S-4 Share a wishlist (#212) — build — doing\n", `- [ ] ${"[".repeat(3900)}\n`, `- [ ] ${"[a](b".repeat(780)}\n`, `- [ ] ${"(#1".repeat(1300)}\n`, `- [ ] a${" — blocked (".repeat(300)}\n`, `- [ ] a${" - blocked (".repeat(300)}\n`,
  `${"<!--x-->".repeat(490)}\n`, " ".repeat(3900) + "\n", "<!--", "```\n", "\n", "- [ ] a"]) {
  const start = process.cpuUsage(); // not the clock: a busy machine makes it late
  await parseBacklog(fill(s));
  const ms = process.cpuUsage(start).user / 1000;
  assert.ok(ms < 1000, `${JSON.stringify(s.slice(0, 20))}: ${ms} ms`);
}
let pauses = 0;
await parseBacklog("- [ ] Cart\n".repeat(1000), () => { pauses++; });
assert.ok(pauses >= 20, `${pauses} pauses`);

// The file of a worktree, else the main clone's.
assert.deepEqual(rootsOf("/code/shop\n/code/shop/.git\n"), ["/code/shop"]);
assert.deepEqual(rootsOf("/code/shop-cart\n/code/shop/.git\n"), ["/code/shop-cart", "/code/shop"]);
assert.deepEqual(rootsOf("C:/code/shop-cart\r\nC:/code/shop/.git\r\n"), ["C:/code/shop-cart", "C:/code/shop"]);
assert.deepEqual(rootsOf("/code/shop/lib\n/code/shop/.git/modules/lib\n"), ["/code/shop/lib"], "a submodule");
assert.deepEqual(rootsOf(""), []);

// Private shows in the place where it was clicked, for 5 minutes.
const now = 1e12, opened = { place: "s1||/code/shop", at: now };
assert.equal(privateShown(null, "s1||/code/shop", now), false, "never by itself");
assert.equal(privateShown(opened, "s1||/code/shop", now), true);
assert.equal(privateShown(opened, "s1||/code/shop", now + PRIVATE_MS - 1), true);
assert.equal(privateShown(opened, "s1||/code/shop", now + PRIVATE_MS), false);
assert.equal(privateShown(opened, "s2||/code/shop", now), false, "another space");
assert.equal(privateShown(opened, "s1||/code/shop", now - 1), false, "a clock set back");
assert.equal(PRIVATE_MS, 300000);

for (const url of ["git@github.com:acme/shop.git", "https://github.com/acme/shop", "https://git@github.com/acme/shop.git/", "ssh://git@github.com/acme/shop.git"])
  assert.equal(issueUrl(url, 64), "https://github.com/acme/shop/issues/64", url);
for (const url of [null, "", "https://dev.example.com/acme/shop", "https://notgithub.com/acme/shop", "https://example.com/github.com/acme/shop"]) assert.equal(issueUrl(url, 64), null, String(url));
// "Copy the error": why, never what the failure quotes.
for (const [failed, want] of [[{ error: "big", why: "Zebra" }, "over 1 MiB"], [{ error: "away", why: "Zebra took longer than 20 s" }, "no answer in time"], [{ error: "away", why: "Zebra is unreachable" }, "the machine doesn't answer"],
  [{ error: "read", why: "Zebra: Operation not permitted" }, "permission denied"], [{ error: "read", why: "Zebra" }, "unknown reason"], [{}, "unknown reason"]])
  assert.deepEqual(backlogReport(failed), { where: "Project > Private", what: "The backlog can't be read", error: want });
console.log("backlog check: ok");
