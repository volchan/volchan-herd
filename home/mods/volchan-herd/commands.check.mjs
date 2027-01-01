// The Commands section's logic (command-keys.js), and a name and a line in both languages for every command the setup's
// mods put in the palette. setup/checks runs it over all the mods, the external ones patched: node mods/volchan-herd/commands.check.mjs
// @ts-nocheck: a Node script (fs, assert, import.meta.url), not Herdr runtime code: the mod's jsconfig has no Node types.
import fs from "fs"; import assert from "assert"; import { EVERYDAY, commandsOf, groupsOf, fileBindings, compare, pasteOf, keyLabel, keyOf, matches } from "./command-keys.js";

const read = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8");

// Names and lines.
const mods = fs.readdirSync(new URL("..", import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(new URL(`../${d.name}/mod.json`, import.meta.url)))
  .map((d) => [d.name, JSON.parse(read(`../${d.name}/mod.json`))]);
const commands = commandsOf(mods), actions = [...commands.map((c) => c.action), ...EVERYDAY];
assert.ok(commands.length, "no palette entry found");
for (const lang of ["fr", "en"]) {
  const texts = JSON.parse(read(`i18n/${lang}.json`));
  for (const a of actions) for (const k of ["name", "line"]) assert.ok(texts[`cmd.${a}.${k}`], `i18n/${lang}.json: cmd.${a}.${k}`);
  // The mods of this window's own pages have no name on their rows.
  for (const { mod } of commands) if (!["volchan-herd", "islands-workspace-chrome"].includes(mod)) assert.ok(texts[`cmdMod.${mod}`], `i18n/${lang}.json: cmdMod.${mod}`);
}

// Both systems' files hold every everyday command, and compared with itself a file differs in nothing.
for (const file of ["keys.json", "keys.windows-linux.json"]) {
  const shipped = fileBindings(read(`../../${file}`));
  const same = compare(actions, shipped, shipped);
  assert.deepEqual(same.missing, [], file);
  assert.ok(Object.values(same.keys).every((k) => k.state === "same"), file);
  for (const a of EVERYDAY) assert.ok(same.keys[a].keys.length, `${file}: ${a}`);
}

const file = (global, terminal = {}) => fileBindings(JSON.stringify({ global, terminal }));
const shipped = file({ "cmd-alt-j": "go", "cmd-t": "tab.new", "ctrl-tab": "tab.next", "cmd-shift-]": "tab.next" });
const all = { "cmd-alt-j": "go", "cmd-t": "tab.new", "ctrl-tab": "tab.next", "cmd-shift-]": "tab.next" };
const diff = (global, ...rest) => compare(["go", "tab.new", "tab.next", "bare"], file(global, ...rest), shipped);
const without = (k) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== k));

// Missing: the key and the line to paste; one of two keys gone too.
let d = diff(without("cmd-alt-j"));
assert.deepEqual(d.missing, [{ action: "go", key: "cmd-alt-j", takenBy: null }]);
assert.equal(d.keys.go.state, "missing");
assert.deepEqual(diff(without("ctrl-tab")).missing, [{ action: "tab.next", key: "ctrl-tab", takenBy: null }]);
// The default key taken by another command.
d = diff({ ...all, "cmd-alt-j": "space.new" });
assert.deepEqual(d.missing, [{ action: "go", key: "cmd-alt-j", takenBy: "space.new" }]);
// Changed, or an extra key: no card.
d = diff({ ...without("cmd-alt-j"), "ctrl-alt-r": "go" });
assert.deepEqual([d.keys.go.state, d.keys.go.keys, d.keys.go.defaults, d.missing], ["changed", ["ctrl-alt-r"], ["cmd-alt-j"], []]);
d = diff({ ...all, "f5": "go", "f6": "bare" });
assert.deepEqual([d.keys.go.state, d.keys.go.keys, d.keys.bare.state], ["changed", ["cmd-alt-j", "f5"], "changed"]);
// A key given back to the terminal is a choice.
d = diff({ ...all, "cmd-alt-j": "terminal" });
assert.deepEqual([d.keys.go.state, d.keys.go.keys, d.missing], ["same", [], []]);
// The line to paste keeps the file valid, in an empty "global" too; a taken key gives the command alone.
for (const global of [{}, without("cmd-alt-j")]) {
  const line = pasteOf(diff(global).missing[0], file(global)), text = JSON.stringify({ global }).replace("{\"global\":{", (s) => s + line);
  assert.deepEqual(diff(JSON.parse(text).global).keys.go.keys, ["cmd-alt-j"], text);
}
assert.equal(pasteOf({ action: "go", key: "cmd-alt-j", takenBy: "space.new" }, []), '"go"');
// As Herdr reads keys: any order, super and win for cmd, a capital letter for shift; an object for one argument.
for (const keys of ["Alt-Cmd-j", "super-alt-j", "win-alt-j"]) {
  d = diff({ ...without("cmd-alt-j"), [keys]: "go" });
  assert.deepEqual([d.keys.go.state, d.missing], ["same", []], keys);
}
assert.equal(diff({ ...without("cmd-alt-j"), "cmd-alt-J": "go" }).keys.go.state, "changed");
assert.equal(keyLabel("cmd-J", true, "en"), "⇧⌘J");
assert.equal(file({ "cmd-d": { command: "pane.split", args: { direction: "right" } } })[0].action, "pane.split:right");
// A terminal section's binding is not the command's key.
assert.equal(diff(without("cmd-t"), { "cmd-t": "tab.new" }).keys["tab.new"].state, "missing");
// Invalid keys.json, or no setup folder (or a broken file there): nothing is compared.
for (const none of [compare(["go"], file({}), shipped, true), compare(["go"], file({}), null)])
  assert.deepEqual([none.keys.go.state, none.missing], ["same", []]);
assert.equal(fileBindings("{ nope"), null);
assert.equal(fileBindings(null), null);

assert.equal(keyLabel("cmd-alt-j", true, "fr"), "⌥⌘J");
assert.equal(keyLabel("cmd-shift-enter", true, "en"), "⇧⌘↩");
assert.equal(keyLabel("ctrl-alt-j", false, "fr"), "Ctrl+Alt+J");
assert.equal(keyLabel("ctrl-shift-a", false, "fr"), "Ctrl+Maj+A");
assert.equal(keyLabel("cmd--", true, "en"), "⌘-");
assert.equal(keyOf(file({ "cmd-shift-/": "app.help", "cmd-/": "app.help" }), "app.help"), "cmd-/");

assert.ok(matches("REGLAGES du", ["Réglages du calendrier"]));
assert.ok(matches("l'onglet", ["Fermer l’onglet"]));
assert.ok(!matches("imprimer", ["Onglet"]));

assert.deepEqual(commandsOf([["a", { palette: [{ title: "Other", command: "a.x", group: "Mod" }] }]]), []);
const groups = Object.fromEntries(groupsOf(commandsOf([["a", { palette: ["islands-spaces.next-waiting", "stats-panel.card", "timesheet.settings", "mod.open"]
  .map((command) => ({ title: command, command, args: { name: "agents-window" }, group: "Volchan's Herd" })) }]])).map(([g, list]) => [g, list.map((c) => c.action)]));
assert.deepEqual(groups, { agents: ["mod.open:agents-window", "islands-spaces.next-waiting"], open: ["stats-panel.card"], settings: ["timesheet.settings"] });

console.log("ok");
