// The height of a side-column block, changed with a slide. The same file sits in every mod that resizes its block (mods
// can't import each other): edit lib/slide.js, then run setup/helpers.py.
import { layout, run } from "herdr";

/** @typedef {{ id?: string, hidden?: boolean, size?: { px?: number }, children?: LayoutNode[] }} LayoutNode a node of layout()'s tree (what is read of it) */
/** @typedef {{ cancel(): void }} Task */
/** @typedef {{ slideTask?: Task | null, slid?: boolean }} SlideOwner what slideBlock keeps on its owner */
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

// Herdr's layout doesn't animate: resizes block `id` to `to` px by steps (220 ms, ease-out) so its neighbours
// slide. Starts from the block's current size; a newer slide on the same owner stops this one. The first one is instant.
// A block that isn't in the layout on screen (a mod being uninstalled, another layout) is left alone: Herdr toasts a resize of it.
/** @param {SlideOwner} owner @param {Timers} cx @param {string} id @param {number} to px @param {(() => void) | null} [done] @returns {void} */
export function slideBlock(owner, cx, id, to, done) {
  owner.slideTask?.cancel(); owner.slideTask = null;
  const node = find(layout(), id);
  if (!node) return;
  const from = node.size?.px ?? to, start = Date.now();
  if (!owner.slid || from === to) { owner.slid = true; run("layout.resize", { id, px: to }); return done?.(); }
  owner.slideTask = cx.timer.every(16, () => {
    // layout() is a moment late: a layout changed within these 220 ms can still get one toast, accepted.
    if (!find(layout(), id)) { owner.slideTask?.cancel(); owner.slideTask = null; return; }
    const k = Math.min(1, (Date.now() - start) / 220), eased = 1 - Math.pow(1 - k, 3);
    run("layout.resize", { id, px: Math.round(from + (to - from) * eased) });
    if (k < 1) return;
    owner.slideTask?.cancel(); owner.slideTask = null; done?.();
  });
}
