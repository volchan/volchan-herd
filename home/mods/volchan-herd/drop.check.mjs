// Self-check of the presses around an open list (browsers.js, brDrop), with the elements played here:
// node mods/volchan-herd/drop.check.mjs
// @ts-nocheck: a Node script, not Herdr runtime code.
import fs from "fs"; import assert from "assert";

const source = fs.readFileSync(new URL("./browsers.js", import.meta.url), "utf8");
// An element that keeps the handlers it is given, and a popup's content.
const element = () => { const own = {}; const self = new Proxy(own, { get: (o, k) => (k in o ? o[k] : (...args) => {
  if (k === "when") { if (args[0]) args[1](self); } else own[k === "content" ? "list" : `_${String(k)}`] = args[0];
  return self;
}) }); return self; };
const brDrop = new Function("Popup", `return function ${/^  (brDrop\([^]*?^  \})/m.exec(source)[1]}`)({ new: (_id, trigger) => { const popup = element(); popup.trigger = trigger; return popup; } });
const cx = { notify() {} };

const view = { br: { drop: null }, brDrop };
let drawn;
const draw = () => { drawn = Object.fromEntries(["a", "b"].map((k) => [k, view.brDrop(k, element(), element())])); };
/** The pointer goes to a trigger, or beside, and presses; released late, Herdr gives the click unless the press was ended. */
const press = (on) => {
  draw();
  const trigger = drawn[on]?.trigger, open = drawn[view.br.drop];
  trigger?._on_hover(true, cx);
  let ended = false;
  open?.list._on_mouse_down_out({}, { ...cx, stop_propagation() { ended = true; } });
  draw();
  if (!ended) drawn[on]?.trigger._on_click({}, cx);
  drawn[on]?.trigger._on_hover(false, cx);
  return !ended;
};
/** The pointer goes over triggers without a press: it enters the next one before it leaves the last. */
const over = (...keys) => { draw(); keys.forEach((k, i) => { if (k) drawn[k].trigger._on_hover(true, cx); if (keys[i - 1]) drawn[keys[i - 1]].trigger._on_hover(false, cx); }); };

press("a"); assert.equal(view.br.drop, "a");
assert.equal(press("beside"), false, "a press outside closes and does nothing else: no channel, no button behind"); assert.equal(view.br.drop, null);
press("a"); press("a"); assert.equal(view.br.drop, null, "its own trigger closes it, however long the press");
press("a"); press("b"); assert.equal(view.br.drop, "b", "another trigger opens its list");
over("a", null); press("beside"); assert.equal(view.br.drop, null, "a trigger only passed over stays closed");
over("a", "b"); assert.equal(view.br.overDrop, "b", "the trigger left last doesn't hide the one entered");
console.log("volchan-herd drop check: ok");
