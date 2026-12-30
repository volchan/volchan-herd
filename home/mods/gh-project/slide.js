// The height of a side-column block, changed with a slide. The same file sits in every mod that resizes its block (mods
// can't import each other): edit lib/slide.js, then run setup/helpers.py.
import { exec, layout, run } from "herdr";

/** @typedef {{ id?: string, hidden?: boolean, size?: { px?: number }, children?: LayoutNode[] }} LayoutNode a node of layout()'s tree (what is read of it) */
/** @typedef {{ cancel(): void }} Task */
/** @typedef {{ slideTask?: Task | null, slid?: boolean, sent?: Promise<boolean> }} SlideOwner what slideBlock keeps on its owner */
/** @typedef {{ timer: { every(ms: number, step: () => void): Task } }} Timers */

/** @param {unknown} node layout() or a node of it @param {string} id @returns {LayoutNode | null} */
export function find(node, id) {
  const at = /** @type {LayoutNode | null | undefined} */ (node);
  if (at?.id === id) return at;
  for (const child of at?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// Sent through the command line, whose answer comes back here: run() toasts a refusal, and layout() is a moment late, so the
// block can be gone already (another layout, an uninstall). That refusal alone is left unsaid; Herdr shows any other.
/** @param {string} id @param {number} px @returns {Promise<boolean>} false: the block is gone */
async function resize(id, px) {
  const r = await exec("herdr-app", ["do", "layout.resize", JSON.stringify({ id, px })], { timeout: 5000 }).catch(() => /** @type {null} */ (null));
  if (r?.code === 0) return true;
  if (r && /\bno node\b/.test(r.stdout + r.stderr)) return false;
  run("layout.resize", { id, px });
  return true;
}

// Herdr's layout doesn't animate: resizes block `id` to `to` px by steps (220 ms, ease-out) so its neighbours
// slide. Starts from the block's current size; a newer slide on the same owner stops this one. The first one is instant.
// A block that isn't in the layout on screen is left alone, and `done` isn't called.
/** @param {SlideOwner} owner @param {Timers} cx @param {string} id @param {number} to px @param {(() => void) | null} [done] @returns {void} */
export function slideBlock(owner, cx, id, to, done) {
  owner.slideTask?.cancel(); owner.slideTask = null;
  const node = find(layout(), id);
  if (!node) return;
  const from = node.size?.px ?? to, start = Date.now();
  // One after the other, an older slide's included: each is a program of its own, and the last one must win.
  const send = (/** @type {number} */ px) => (owner.sent = (owner.sent ?? Promise.resolve(true)).then(() => resize(id, px)));
  if (!owner.slid || from === to) {
    owner.slid = true;
    const sent = send(to);
    sent.then((there) => { if (there && owner.sent === sent && !owner.slideTask) done?.(); });
    return;
  }
  let sending = false;
  const task = owner.slideTask = cx.timer.every(16, async () => {
    if (sending) return;
    sending = true;
    const k = Math.min(1, (Date.now() - start) / 220), eased = 1 - Math.pow(1 - k, 3);
    const there = await send(Math.round(from + (to - from) * eased));
    sending = false;
    if ((there && k < 1) || owner.slideTask !== task) return;
    task.cancel(); owner.slideTask = null;
    if (there) done?.();
  });
}
