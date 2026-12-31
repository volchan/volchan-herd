// A machine's core takes 16 programs at once, for all the mods, and refuses the next ones: asked again for a moment. The same
// file sits in every mod that asks (mods can't import each other): edit lib/busy.js, then run setup/helpers.py.
const BUSY = /execs are running already/;

/**
 * Asks, then every 2 s up to 5 times while the core is full. Any other failure, or the last one, is the caller's.
 * @template T
 * @param {{ sleep: (ms: number) => Promise<unknown> }} cx
 * @param {() => boolean} current whether the answer is still wanted
 * @param {() => Promise<T>} ask
 * @returns {Promise<T>}
 */
export async function whenFree(cx, current, ask) {
  for (let left = 5; ; left--) {
    try { return await ask(); } catch (e) {
      if (!left || !BUSY.test(String(/** @type {Error} */ (e)?.message ?? e))) throw e;
      if (current()) await cx.sleep(2000);
      if (!current()) throw e;
    }
  }
}
