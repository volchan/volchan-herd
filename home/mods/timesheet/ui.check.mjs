// Self-check of the dropdowns' presses, with the elements played here: node mods/timesheet/ui.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime
import fs from "fs"; import assert from "assert";

const read = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8");
const source = read("./ui.js").replace(/^import .*\n/gm, "").replace(/^export /gm, "");
// An element that keeps the handlers it is given, and a popup's content.
const element = () => { const own = {}; const self = new Proxy(own, { get: (o, k) => (k in o ? o[k] : (...args) => {
  if (k === "when") { if (args[0]) args[1](self); } else own[k === "content" ? "list" : `_${String(k)}`] = args[0];
  return self;
}) }); return self; };
const dropdown = new Function("Popup", `${source}; return dropdown;`)({ new: (_id, trigger) => { const popup = element(); popup.trigger = trigger; return popup; } });
const cx = { notify() {} };

/** Two lists on one view; press(on): the pointer goes to a trigger, "panel" or "terminal", and presses. Whether it went on. */
function view(state) {
  const v = { openDrop: null, ...state };
  let drawn;
  const draw = () => { drawn = Object.fromEntries(["a", "b"].map((k) => [k, dropdown(v, k, element(), element())])); };
  const press = (on) => {
    draw();
    const trigger = drawn[on]?.trigger, open = drawn[v.openDrop];
    if ("overPanel" in v) v.overPanel = on !== "terminal";
    trigger?._on_hover(true, cx);
    let ended = false;
    open?.list._on_mouse_down_out({}, { ...cx, stop_propagation() { ended = true; } });
    draw();
    // Released late: Herdr gives the click when the press was not ended.
    if (!ended) drawn[on]?.trigger._on_click({}, cx);
    drawn[on]?.trigger._on_hover(false, cx);
    return !ended;
  };
  /** The pointer goes over triggers without a press: it enters the next one before it leaves the last. */
  const over = (...keys) => { draw(); keys.forEach((k, i) => { if (k) drawn[k].trigger._on_hover(true, cx); if (keys[i - 1]) drawn[keys[i - 1]].trigger._on_hover(false, cx); }); };
  return { v, press, over };
}

for (const state of [{}, { overPanel: false }]) { // a dialog, the panel
  const { v, press, over } = view(state);
  press("a"); assert.equal(v.openDrop, "a");
  assert.equal(press("panel"), false, "a press outside closes and does nothing else"); assert.equal(v.openDrop, null);
  press("a"); press("a"); assert.equal(v.openDrop, null, "its own trigger closes it, however long the press");
  press("a"); press("b"); assert.equal(v.openDrop, "b", "another trigger opens its list");
  over("a", null); press("panel"); assert.equal(v.openDrop, null, "a trigger only passed over stays closed");
  over("a", "b"); assert.equal(v.overDrop, "b", "the trigger left last doesn't hide the one entered");
}
const { v, press } = view({ overPanel: false });
press("a"); assert.equal(press("terminal"), true, "a terminal still gets the press that closes the list"); assert.equal(v.openDrop, null);

// The panel says where the pointer is; a dialog never does.
const main = read("./main.js");
assert.match(main, /return this\.initSettings\(cx\);\n.*\n\s*this\.overPanel = false;/);
assert.match(main, /id\("timesheet-root"\).*on_hover\(\(over\) => \{ this\.overPanel = over; \}\)/);
console.log("ui check: ok");
