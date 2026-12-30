// @ts-nocheck
// Self-check of a dialog's keyboard and of the focused field (dialog.js), with elements that keep what they were given:
// node lib/dialog.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dialog-check-")), write = (f, text) => fs.writeFileSync(path.join(tmp, f), text);
write("kit.mjs", `const element = () => {
  const own = {};
  const self = new Proxy({}, { get: (_o, k) => (k === "own" ? own : (...a) => {
    if (k === "when") { if (a[0]) a[1](self); } else own[k] = a.length > 1 ? a : a[0];
    return self;
  }) });
  return self;
};
export const div = element, v_flex = element, h_flex = element, svg = element, Switch = { new: element }, Input = { new: element };`);
write("herdr.mjs", `export const shared = () => null, setShared = () => null, props = () => ({}), openOverlay = () => "", closeOverlay = () => null;`);
write("i18n.mjs", `export const t = (key) => key;`);
write("copy.mjs", `export const copyError = () => null, copyOf = () => ({}), maskedText = () => "";`);
write("dialog.mjs", fs.readFileSync(new URL("./dialog.js", import.meta.url), "utf8").replace('"gpui-kit"', '"./kit.mjs"').replace('"gpui-base"', '"./kit.mjs"')
  .replace('"herdr"', '"./herdr.mjs"').replace('"./i18n.js"', '"./i18n.mjs"').replace('"./copy-error.js"', '"./copy.mjs"'));

try {
  const { dialogKit, markDialog, watchFocus, focused } = await import(pathToFileURL(path.join(tmp, "dialog.mjs")).href);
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
  markDialog();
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
    const [name, run] = el.own.on_action;
    assert.equal(name, "overlay.close");
    run({}, { notify() {}, propagate: said("passed on") });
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

  console.log("dialog.check.mjs: ok");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
