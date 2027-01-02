// @ts-nocheck
// Self-check of a dialog's keyboard and of the focused field (dialog.js), with elements that keep what they were given:
// node lib/dialog.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dialog-check-")), write = (f, text) => fs.writeFileSync(path.join(tmp, f), text);
write("kit.mjs", `const element = () => {
  const own = {};
  const self = new Proxy({}, { get: (_o, k) => (k === "own" ? own : (...a) => {
    if (k === "when") { if (a[0]) a[1](self); } else if (k === "on_action") (own.actions ??= {})[a[0]] = a[1]; else own[k] = a.length > 1 ? a : a[0];
    return self;
  }) });
  return self;
};
export const div = element, v_flex = element, h_flex = element, svg = element, Switch = { new: element }, Input = { new: element };`);
write("herdr.mjs", `export const shared = () => globalThis.MARK ?? null, setShared = (_k, v) => { globalThis.MARK = v; }, props = () => ({ overlay: globalThis.VIEW }), openOverlay = () => "", closeOverlay = (id) => { globalThis.OPEN?.delete(id); }, keys = () => globalThis.KEYS, appHome = () => "/app", window = () => ({ platform: globalThis.OS }), checking = () => false, exec = async (...a) => globalThis.DATE(...a);`);
write("i18n.mjs", `export const t = (key) => key;`);
write("copy.mjs", `export const copyError = () => null, copyOf = () => ({}), maskedText = () => "";`);
write("dialog.mjs", fs.readFileSync(new URL("./dialog.js", import.meta.url), "utf8").replace('"gpui-kit"', '"./kit.mjs"').replace('"gpui-base"', '"./kit.mjs"')
  .replace('"herdr"', '"./herdr.mjs"').replace('"./i18n.js"', '"./i18n.mjs"').replace('"./copy-error.js"', '"./copy.mjs"'));

try {
  const { dialogKit, openDialog, markDialog, unmarkDialog, holdDialog, closeDialog, lockDialog, dialogLocked, dialogOpen, onTab, tabStop, watchFocus, onEnter, focused } = await import(pathToFileURL(path.join(tmp, "dialog.mjs")).href);
  const { div } = await import(pathToFileURL(path.join(tmp, "kit.mjs")).href);
  const ran = [], said = (what) => () => ran.push(what);
  const kit = () => dialogKit({ accent: "#aa0000", foreground: "#ffffff" }, { close: said("close"), esc: "", toClose: "", closeTip: "" });
  let own = true;
  const handle = { is_focused: () => own };
  /** The keys a dialog got, then what they ran. */
  const press = (el, key, more = {}) => {
    ran.length = 0;
    el.own.on_key_down({ key, modifiers: {}, ...more }, { notify() {}, stop_propagation() {} });
    return ran.join();
  };
  const withFoot = (o, opts) => {
    const k = kit();
    k.footer(k.button("no", "No", said("no"), { kind: "ghost" }), k.button("go", "Go", said("go"), o));
    return k.keys(div(), handle, opts);
  };

  const plain = withFoot({ kind: "primary" });
  assert.equal(press(plain, "enter"), "go", "Enter runs the footer's primary button");
  assert.equal(press(plain, "enter", { is_held: true }), "", "a key held down runs nothing again");
  assert.equal(press(plain, "enter", { modifiers: { platform: true } }), "");
  assert.equal(press(plain, "escape"), "close");
  const now = Date.now;
  let bound = [];
  const jobs = [], cx = { bind_keys: (list) => { bound.push(...list); }, spawn: (run) => { jobs.push(run(cx)); }, sleep: async () => {} };
  let saved = "1", asked = null;
  globalThis.DATE = (...a) => { asked = a; return { code: 0, stdout: `${saved}\n` }; };
  /** A dialog opens: how many bindings Herdr is given. */
  const opens = async (at) => { saved = at; bound = []; markDialog(cx); await Promise.all(jobs); return bound.length; };
  globalThis.KEYS = [{ section: "global", keys: "f1", action: "app.help" }];
  markDialog(cx); markDialog(cx);
  assert.equal(bound.length, 2, "Herdr keeps each binding it is given: the next dialog gives none");
  await Promise.all(jobs);
  assert.deepEqual([await opens("1"), await opens("2"), await opens("2")], [0, 2, 0], "keys.json saved again as it was: Herdr dropped them");
  assert.deepEqual([asked[0], asked[1].at(-1)], ["python3", "/app/keys.json"]);
  globalThis.OS = "windows"; await opens("2"); assert.equal(asked[0], "python");
  globalThis.DATE = () => ({ code: 1, stdout: "" }); assert.equal(await opens("3"), 0, "no date: as before");
  globalThis.DATE = () => { throw new Error("no python"); }; assert.equal(await opens("3"), 0);
  globalThis.KEYS = [2]; assert.equal(await opens("3"), 2, "a change is seen without the date");
  globalThis.DATE = () => ({ code: 0, stdout: saved });
  globalThis.KEYS = []; assert.deepEqual([await opens("4"), await opens("4")], [2, 0], "keys.json changed: Herdr dropped them");
  globalThis.KEYS = [3]; globalThis.DATE = () => new Promise(() => {}); bound = []; markDialog(cx); jobs.length = 0;
  assert.equal(bound.length, 2, "and this dialog closes before the date is read");
  globalThis.DATE = () => ({ code: 0, stdout: saved });
  assert.deepEqual([await opens("5"), await opens("5")], [2, 0], "a save since then can't be told: bound again, once");
  const fresh = `${Date.now()}000000`;
  globalThis.KEYS = [4];
  assert.deepEqual([await opens(fresh), await opens(fresh)], [2, 2], "a save so recent that Herdr may not have read it yet: bound again at the next dialog");
  Date.now = () => now() + 3000;
  assert.deepEqual([await opens(fresh), await opens(fresh)], [2, 0], "then once Herdr has");
  Date.now = now;
  const ahead = `${Date.now() + 3600000}000000`;
  assert.deepEqual([await opens(ahead), await opens(ahead)], [2, 0], "a clock set back since the save");
  globalThis.KEYS = [1]; await opens("5"); // the bindings that Tab takes below
  assert.equal(press(plain, "enter"), "", "an Enter typed as the dialog opens was for something else");
  assert.equal(press(plain, "escape"), "close");
  Date.now = () => now() + 1500;
  assert.equal(press(plain, "enter"), "go");
  for (const o of [{ kind: "primary", off: true }, { kind: "primary", busy: true }, { kind: "danger" }])
    assert.equal(press(withFoot(o), "enter"), "", JSON.stringify(o));
  assert.equal(press(withFoot({ kind: "primary" }, { enter: null }), "enter"), "", "told none");
  assert.equal(press(withFoot({ kind: "danger" }, { enter: said("told") }), "enter"), "told");

  // On a Herdr dialog, Esc is the "overlay.close" action: taken, never passed on, whatever esc returns.
  const action = (el) => {
    ran.length = 0;
    el.own.actions["overlay.close"]({}, { notify() {}, propagate: said("passed on") });
    return ran.join();
  };
  assert.equal(action(plain), "close", "nothing inner: the window closes, once");
  assert.equal(action(withFoot({ kind: "primary" }, { esc: said("inner") })), "inner", "the mod's own step, not the window");
  for (const back of [undefined, false]) assert.equal(action(withFoot({ kind: "primary" }, { esc: () => { ran.push("esc"); return back; } })), "esc", String(back));

  const side = (at) => ({ side: { items: ["a", "b", "c"], at, go: (to) => ran.push(to) }, esc: said("esc") });
  assert.equal(press(withFoot({ kind: "primary" }, side("a")), "down"), "b");
  assert.equal(press(withFoot({ kind: "primary" }, side("b")), "up"), "a");
  assert.equal(press(withFoot({ kind: "primary" }, side("a")), "up"), "", "no wrapping");
  assert.equal(press(withFoot({ kind: "primary" }, side("c")), "down"), "");
  own = false; // a text field holds the keyboard
  const typing = withFoot({ kind: "primary" }, side("a"));
  assert.equal(press(typing, "down") + press(typing, "enter"), "", "a field keeps Enter and the arrows");
  assert.equal(press(typing, "escape"), "esc");

  const handlers = {}, input = { on: (event, run) => { handlers[event] = run; return true; } };
  const border = () => kit().field("f", input, 100).own.border_color;
  assert.equal(watchFocus(input, { blur: said("tidy") }), input);
  const calm = border();
  handlers.focus({}, { notify() {} });
  assert.ok(focused(input) && border() === "#aa0000" && calm !== "#aa0000", "the active field has the accent border");
  ran.length = 0;
  handlers.blur({}, { notify() {} });
  assert.ok(!focused(input) && border() === calm && ran.join() === "tidy", "the mod's own blur still runs");

  // Tab, as Herdr takes it: a binding of the dialog's own key context comes first, else the keyboard ends nowhere.
  let holds = "";
  const state = (name) => {
    const on = {}, s = { on: (event, run) => { on[event] = run; return true; }, focus: () => { all.find((x) => x.name === holds)?.on.blur({}, { notify() {} }); holds = name; on.focus({}, { notify() {} }); } };
    all.push({ name, on }); return watchFocus(s);
  };
  const all = [], tab = (el, chord = "tab") => {
    const b = bound.find((x) => x.keystroke === chord && x.context === el.own.key_context);
    if (b) el.own.actions[b.action]({}, { notify() {} }); else holds = "nowhere";
    return holds;
  };
  const start = state("start"), end = state("end"), note = state("note");
  const drawn = (...inputs) => { const k = kit(); for (const i of inputs) if (i === note) tabStop(i); else k.field("f", i, 72); return k.keys(div(), handle); };
  drawn(); // takes what the borders above drew
  holds = "dialog";
  assert.equal(tab(drawn()), "dialog", "no field: the keyboard stays");
  let el = drawn(start, end, note);
  assert.deepEqual([tab(el), tab(el), tab(el), tab(el)], ["start", "end", "note", "start"], "round the fields, a mod's own too");
  assert.deepEqual([tab(el, "shift-tab"), tab(el, "shift-tab")], ["note", "end"], "and backwards");
  el = drawn(end); assert.deepEqual([tab(el), tab(el, "shift-tab")], ["end", "end"], "one field: it keeps the keyboard, and those of the last drawing are gone");
  el = drawn(start, note); assert.equal(tab(el, "shift-tab"), "note", "from a field that went, or from the dialog: the last one");
  assert.equal(tab(onTab(div())), "note", "a dialog that has its own keys");
  tabStop(start, false); assert.equal(tab(onTab(div())), "note", "a field under an open list is no stop");

  // One dialog, however often it is asked for: overlays open at once, then each one's init runs.
  globalThis.DATE = () => ({ code: 1, stdout: "" });
  const shown = (globalThis.OPEN = new Set());
  const as = (id, run) => { globalThis.VIEW = id; run(); };
  const inits = (...ids) => { ids.forEach((id) => shown.add(id)); ids.forEach((id) => as(id, () => markDialog(cx))); return [...shown].join(); };
  assert.equal(inits("a", "b", "c"), "c", "three quick clicks: one dialog");
  as("a", unmarkDialog);
  assert.equal(globalThis.MARK.modal, "c", "a replaced dialog leaves the mark of the next");
  assert.equal(inits("c"), "c", "its mod reloads: it stays");
  shown.clear(); // gone without a close: a failed view, a reload
  assert.equal(inits("d"), "d", "a mark left behind blocks nothing");
  // A dialog that was used may hold a text or run a job: the next one opens over it.
  const bounds = { x: 100, y: 100, width: 640, height: 480 };
  const click = (el, x, y) => { el.own.on_mouse_down_out?.({}, cx); el.own.child?.own.on_mouse_down_out?.({}, cx); el.own.on_window_mouse_up?.[1]({ position: { x, y }, bounds }, cx); };
  const root = withFoot({ kind: "primary" }), uses = {
    press: () => click(root, 400, 300), Enter: () => { const at = Date.now(); Date.now = () => at + 1500; press(root, "enter"); }, Tab: () => tab(drawn(start)), typing: holdDialog,
  };
  own = true;
  const none = () => { shown.clear(); globalThis[Symbol.for("herd.dialog.open")] = []; };
  for (const [how, use] of Object.entries(uses)) {
    none(); inits("d"); as("d", use); inits("d");
    assert.equal(inits("e"), "d,e", `${how}: kept, its mod reloaded too`);
    as("d", use);
    assert.equal(inits("f"), "d,f", `${how}: it holds itself only, not the one over it`);
  }
  none(); inits("d"); as("d", () => { press(root, "escape"); tab(drawn()); });
  assert.equal(inits("g"), "g", "nothing used: it makes way");
  // The gear of a card above the dimmed app: clicked again, it is outside the dialog it opened.
  for (const [x, y] of [[40, 300], [740, 300], [400, 99], [400, 580]]) {
    none(); inits("g"); as("g", () => click(root, x, y));
    assert.equal(inits("h"), "h", `a click beside it, at ${x},${y}, is no use of it`);
  }
  as("h", unmarkDialog);
  assert.ok(!dialogOpen());

  // A locked dialog: closed by nothing until it is unlocked, and the next one opens over it. The presses beside it are taken,
  // not those on a dialog over it.
  {
    const drawnAs = (id) => { let el; as(id, () => { el = kit().keys(div(), handle); }); return el.own; };
    const beside = (id, button = "left") => { let taken = false; const { on_mouse_down_out } = drawnAs(id); on_mouse_down_out({ position: { x: 7, y: 9 }, button }, { stop_propagation() { taken = true; } }); return taken; };
    const keysOf = (id) => Object.keys(drawnAs(id).actions).filter((a) => /^(tab|pane)\.close$/.test(a)).length;
    none(); inits("job"); assert.deepEqual([beside("job"), keysOf("job")], [false, 0], "nothing runs: a click beside it is Herdr's");
    as("job", () => lockDialog(true)); assert.deepEqual([beside("job"), keysOf("job"), dialogLocked()], [true, 2, true]);
    assert.deepEqual(globalThis[Symbol.for("herd.dialog.open")].at(-1).press, { x: 7, y: 9 }, "a toast there acts on its release");
    const top = () => globalThis[Symbol.for("herd.dialog.open")].at(-1), release = () => { const up = drawnAs("job").on_window_mouse_up[1]; as("job", () => up({ position: { x: 7, y: 9 } }, cx)); };
    top().press = { x: 7, y: 9 }; release(); assert.ok(top().press, "the toast hears it after the dialog"); await Promise.all(jobs); assert.equal(top().press, null, "then it is over: a later drag to that toast does nothing");
    beside("job", "right"); assert.equal(top().press, null, "only the left button's");
    as("job", closeDialog); as("job", () => openDialog(1)); assert.ok(shown.has("job"), "nor by the dialog it opens");
    assert.equal(inits("over"), "job,over"); assert.equal(beside("job"), false, "a press on the one over it");
    assert.equal(inits("job"), "job,over", "its mod reloads: the one over it stays"); as("job", () => lockDialog(true)); assert.equal(beside("job"), false, "and takes its presses");
    as("over", closeDialog); assert.equal([...shown].join(), "job"); as("over", unmarkDialog); inits("job");
    as("job", () => lockDialog(false)); assert.deepEqual([beside("job"), dialogLocked()], [false, false]); as("job", closeDialog); assert.equal(shown.size, 0, "unlocked: it closes");
    as("job", unmarkDialog);
  }

  // The dialog over this one closes: Herdr gives the keyboard to none, and this one takes it back once it is drawn again.
  const views = {};
  let drawing = false;
  /** A dialog with these fields: where the keyboard goes is in holds. */
  const view = (id, ...fields) => { views[id] = { fields, handle: { is_focused: () => holds === id, focus: () => { assert.ok(!drawing, "Herdr refuses a handle's focus() during a render"); all.find((x) => x.name === holds)?.on.blur({}, { notify() {} }); holds = id; } } }; };
  /** The mark changed: every open dialog is drawn, the lowest first, then the tasks run. */
  const redraw = async () => {
    for (const id of shown) as(id, () => { const k = kit(); for (const i of views[id].fields) k.field("f", i, 72); drawing = true; k.keys(div(), views[id].handle); drawing = false; });
    await Promise.all(jobs);
  };
  const opensOver = async (id) => { shown.add(id); as(id, () => { views[id].handle.focus(); markDialog(cx); }); await redraw(); };
  const closes = async (id, how = unmarkDialog) => { shown.delete(id); holds = "nowhere"; as(id, how); await redraw(); return holds; };
  const named = state("name"), other = state("other");
  view("low", named, other); view("mid"); view("top"); view("replaces");
  const typed = async () => { shown.clear(); globalThis.MARK = null; await opensOver("low"); as("low", () => { named.focus(); holdDialog(); }); await redraw(); };
  await typed(); await opensOver("top");
  assert.equal(holds, "top", "the one over it keeps the keyboard");
  await redraw(); assert.equal(holds, "top", "however often the one below is drawn");
  assert.equal(await closes("top"), "name", "the field that had it");
  assert.deepEqual([globalThis.MARK?.modal, globalThis.MARK?.held], ["low", true], "the mark is its own again, and it is still a used one");
  holds = "nowhere"; await redraw(); assert.equal(holds, "nowhere", "once: a later drawing takes nothing");
  // The Enter that closed the one over it, held or pressed twice, must not run this one's field or button.
  const clock = Date.now, sent = onEnter(said("sent")), enters = (...ats) => { ran.length = 0; const from = clock(); for (const at of ats) { Date.now = () => from + at; sent({}, cx); } Date.now = clock; return ran.length; };
  await typed(); await opensOver("top"); await closes("top");
  assert.equal(enters(250, 500, 950, 1000, 1040, 1080, 1120), 0, "however long it is held");
  assert.equal(enters(1400), 1, "another press, later");
  ran.length = 0; Date.now = () => clock() + 5000; sent({ is_held: true }, cx); Date.now = clock;
  assert.equal(ran.length, 0, "a key held down never runs it, however slowly it repeats");
  await typed(); await opensOver("top"); await closes("top");
  own = true; assert.equal(press(withFoot({ kind: "primary" }), "enter"), "", "nor its button");
  await typed(); as("low", () => other.focus()); await opensOver("top"); assert.equal(await closes("top"), "other", "the last field");
  await typed(); as("low", () => views.low.handle.focus()); await redraw(); await opensOver("top");
  assert.equal(await closes("top"), "low", "the field was left: the dialog itself, for its arrows");
  await typed(); views.low.fields = [other]; await opensOver("top"); assert.equal(await closes("top"), "low", "a field that is no longer drawn takes nothing");
  views.low.fields = [named, other]; await typed(); await opensOver("top");
  const drew = closes("top"); views.low.fields = [other]; as("low", () => { const k = kit(); k.field("f", other, 72); k.keys(div(), views.low.handle); });
  assert.equal(await drew, "low", "nor one that a drawing takes away before the keyboard is given");
  views.low.fields = [named, other];
  await typed(); holds = "palette"; await redraw(); await opensOver("top"); assert.equal(await closes("top"), "name", "opened from Herdr's palette, which had the keyboard in between");
  await typed(); shown.add("top"); as("top", () => { views.top.handle.focus(); markDialog(cx); });
  assert.equal(await closes("top"), "name", "closed before the one below was drawn again");
  // The one below reloads, and its init takes the keyboard.
  const reloads = async (id) => { const was = globalThis.MARK; as(id, () => { views[id].handle.focus(); markDialog(cx); }); assert.notEqual(globalThis.MARK, was, "the mark is set again, for the mods to be drawn"); await redraw(); return holds; };
  await typed(); await opensOver("top"); assert.equal(await reloads("low"), "top", "the one over it takes it back");
  views.top.fields = [other]; await redraw(); as("top", () => other.focus()); assert.equal(await reloads("low"), "other", "in its field"); views.top.fields = [];
  assert.equal(await closes("top"), "low", "and it still goes to the one below when that one closes");
  await typed(); await opensOver("mid"); as("mid", holdDialog); await opensOver("top");
  assert.deepEqual([await closes("top"), await closes("mid")], ["mid", "name"], "three of them: one after the other");
  await typed(); await opensOver("top"); shown.add("replaces"); as("replaces", () => { views.replaces.handle.focus(); markDialog(cx); });
  let mark = globalThis.MARK;
  assert.equal(await closes("top"), "replaces", "one that makes way for another: that one takes the keyboard, the one below waits");
  assert.ok(globalThis.MARK !== mark && !globalThis.MARK.held, "the mark is set again, for the mods to be drawn; nobody used this one yet");
  holds = "nowhere"; await redraw(); assert.equal(holds, "nowhere", "once");
  assert.equal(await closes("replaces"), "name");
  shown.clear(); globalThis.MARK = null; await opensOver("top"); await opensOver("low"); as("low", () => other.focus()); await redraw();
  assert.equal(await closes("top"), "other", "its field already had the keyboard: it keeps it");
  mark = globalThis.MARK; as(undefined, unmarkDialog); assert.equal(globalThis.MARK, mark, "a block of the layout closes: no dialog lost anything");
  await typed(); globalThis.MARK = { mod: "git-graph", modal: "graph" }; holds = "graph"; await redraw();
  assert.equal(holds, "graph"); globalThis.MARK = null; holds = "nowhere"; await redraw(); assert.equal(holds, "name", "Git graph and Revive only set the mark");
  assert.equal(await closes("low"), "nowhere", "the last one: the keyboard is Herdr's, for its terminal");

  // Every window of the setup says so: markDialog(cx) binds Tab, and a field that a mod draws itself is one of its stops.
  // Not a mod that marks no dialog: its panel has fields of its own.
  const mods = new URL("../home/mods/", import.meta.url), users = JSON.parse(fs.readFileSync(new URL("./manifest.json", import.meta.url), "utf8"))["dialog.js"];
  for (const mod of users.filter((m) => fs.existsSync(new URL(m, mods)) && /\bmarkDialog\(/.test(fs.readFileSync(new URL(`${m}/main.js`, mods), "utf8")))) for (const f of fs.readdirSync(new URL(mod, mods)).filter((x) => /(?<!\.check)\.m?js$/.test(x) && x !== "dialog.js")) {
    const src = fs.readFileSync(new URL(`${mod}/${f}`, mods), "utf8");
    assert.doesNotMatch(src, /\bmarkDialog\(\)|\b(?:Input|Textarea)\.new\((?!tabStop\()|\.on\("submit", (?!onEnter\()/, `${mod}/${f}`);
    if (/\.track_focus\(/.test(src) && /\bmarkDialog\(cx\)/.test(src)) assert.match(src, /onTab\(|\.keys\(/, `${mod}/${f}`);
    // ⌘↩ or Ctrl+Enter too: pressed twice, it allowed an agent's request in the window below.
    assert.doesNotMatch(src, /=== "enter"(?! \?)(?!.*\bonEnter\()|^(?!.*\bonEnter\().*\bthis\.answer\(.*\bact,/m, `${mod}/${f}`);
  }

  // Git graph and Revive have the same rules in their own code: read there once they are built, as setup/checks does.
  const herdr = await import(pathToFileURL(path.join(tmp, "herdr.mjs")).href), names = ["shared", "setShared", "closeOverlay", "props"];
  for (const mod of ["git-graph", "revive"].filter((m) => fs.existsSync(new URL(`${m}/main.js`, mods)))) {
    const code = ["main.js", "dialog.js"].map((f) => new URL(`${mod}/${f}`, mods)).filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, "utf8")).join("\n");
    const methods = ["oneDialog", "close", "hold"].map((name) => new RegExp(`\\n(?: {2}|function )(${name}\\(\\) \\{[\\s\\S]*?\\n(?: {2})?})\\n`).exec(code)[1]);
    const rules = new Function(...names, `return { ${methods.join(",")} };`)(...names.map((n) => herdr[n]));
    const does = (id, what) => as(id, () => rules[what]()), asked = (id) => { shown.add(id); does(id, "oneDialog"); return [...shown].join(); };
    shown.clear(); globalThis.MARK = null;
    assert.deepEqual([asked("a"), asked("b")], ["a", "b"], `${mod}: one dialog`);
    does("a", "hold"); does("a", "close"); assert.deepEqual([globalThis.MARK.modal, globalThis.MARK.held], ["b", undefined], `${mod}: a replaced one leaves the mark of the next`);
    does("b", "hold"); asked("b"); assert.equal(asked("c"), "b,c", `${mod}: a used one is kept, its mod reloaded too`);
    does("c", "close"); assert.equal(globalThis.MARK, null, `${mod}: closed`);
  }

  console.log("dialog.check.mjs: ok");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
