// A mod's saved choices: data/<mod>/config.json, as a write in the mod's own folder reloads the mod. The same file sits in
// every mod that needs it (mods can't import each other): edit lib/choices.js, then run setup/helpers.py.
import { appHome, exec, readTextFile, window, writeTextFile } from "herdr";

/** @param {string} mod @returns {string} */
const path = (mod) => `${appHome()}/data/${mod}/config.json`;
// Earlier versions wrote in the mod's folder: read until the first save.
/** @param {string} mod @param {string | null} raw path's text @returns {Promise<any>} {} for a damaged file */
const parse = async (mod, raw) => { try { return JSON.parse(raw ?? (await readTextFile(`${appHome()}/mods/${mod}/config.json`)) ?? "{}") ?? {}; } catch { return {}; } };

/** @param {string} mod @returns {Promise<any>} */
export const loadChoices = async (mod) => parse(mod, await readTextFile(path(mod)));

/** @typedef {{ mod: string, merge: (kept: any) => object }} Change */
/** @type {Change[]} chosen and not in the file yet, oldest first */
const unsaved = [];
/** @param {Change[]} done */
const drop = (done) => { for (const c of done) { const i = unsaved.indexOf(c); if (i >= 0) unsaved.splice(i, 1); } };
// No save waits for another: a view that closes during one cancels its task, whose promise then stays pending for ever.
// Each save writes all that is unsaved, in order. Of two that overlap, writeTextFile refuses the one that read before the
// other wrote: it reads again, once. A change left by a cancelled save goes with the next one.
/** @param {string} mod @param {(kept: any) => object} merge the file's content -> the new one @returns {Promise<any>} never rejects: the error, when it wasn't written */
export function saveChoices(mod, merge) {
  const change = { mod, merge };
  unsaved.push(change);
  const write = async () => {
    const raw = await readTextFile(path(mod));
    // A new file is its owner's only, then keeps its mode: its folder is closed first, so that nobody reads it before its own
    // chmod. A folder that is a link stays as it is. Windows: the profile folder is already private.
    const own = raw === null && window()?.platform !== "windows";
    if (own) await exec("sh", ["-c", '[ -L "$1" ] || { mkdir -p "$1" && chmod go= "$1"; }', "sh", `${appHome()}/data/${mod}`], { timeout: 10000 }).catch(() => {});
    let next = await parse(mod, raw);
    // Nothing is awaited from here to the write: a save that ends late finds its change written, and leaves the file alone.
    if (!unsaved.includes(change)) return;
    const batch = unsaved.filter((c) => c.mod === mod);
    for (const c of batch) next = c.merge(next);
    await writeTextFile(path(mod), JSON.stringify(next, null, 2) + "\n", raw);
    drop(batch);
    if (own) await exec("chmod", ["go=", path(mod)], { timeout: 10000 }).catch(() => {});
  };
  return write().catch(write).catch((e) => { drop([change]); return e; });
}
