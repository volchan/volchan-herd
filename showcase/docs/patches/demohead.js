import { readTextFile as __demoRead, setShared as __demoSet, props as __demoProps } from "herdr"; /*DEMO*/
async function __demoPut(p, text) { /*DEMO*/
  __demoSet("demo." + p.split("/").pop(), text);
}
async function __demoOps(ops, view, cx) { /*DEMO*/
  const out = [];
  const at = (path) => { let o = view; const ks = path ? path.split(".") : []; const last = ks.pop(); for (const k of ks) o = o[k]; return [o, last]; };
  const val = (v) => v === "$cx" ? cx : (typeof v === "string" && v.startsWith("$get:")) ? (() => { const [o, k] = at(v.slice(5)); return o[k]; })() : v;
  for (const op of (Array.isArray(ops) ? ops : [ops])) {
    if (op.set) for (const [p, v] of Object.entries(op.set)) { const [o, k] = at(p); o[k] = val(v); }
    if (op.call) { const [p, ...args] = op.call; const [o, k] = at(p); await o[k](...args.map(val)); }
    if (op.sleep) await cx.sleep(op.sleep);
    if (op.setShared) for (const [k, v] of Object.entries(op.setShared)) __demoSet(k, v);
    if (op.nonce) out.push(op.nonce);
    if (op.whenProps) { const p = __demoProps() ?? {}; if (!Object.entries(op.whenProps).every(([k, v]) => JSON.stringify(p[k]) === JSON.stringify(v))) return undefined; }
    if (op.whenView) { if (!Object.entries(op.whenView).every(([k, v]) => { const [o, kk] = at(k); return JSON.stringify(o?.[kk]) === JSON.stringify(v); })) return undefined; }
  }
  return out.length ? out : undefined;
}
function __demoHook(view, cx, key) { /*DEMO*/
  let last = null;
  const run = (cx) => cx.spawn(async (cx) => {
    const src = await __demoRead(`/tmp/hdemo/demo-sel/eval-${key}.js`).catch(() => null);
    if (!src || src === last) return;
    last = src;
    try { const r = await __demoOps(JSON.parse(src), view, cx); __demoSet("demo.err-" + key + ".txt", null); if (r !== undefined) await __demoPut(`/tmp/hdemo/demo-sel/out-${key}.txt`, String(typeof r === "string" ? r : JSON.stringify(r))); }
    catch (e) { await __demoPut(`/tmp/hdemo/demo-sel/err-${key}.txt`, String(e) + " | " + String(e?.stack)); }
    cx.notify();
  });
  cx.timer.every(700, run);
}
