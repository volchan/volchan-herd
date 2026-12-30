// A mod's saved choices: data/<mod>/config.json, as a write in the mod's own folder reloads the mod. The same file sits in
// every mod that needs it (mods can't import each other): edit lib/choices.js, then run setup/helpers.py.
import { appHome, exec, readTextFile, window, writeTextFile } from "herdr";

/** @param {string} mod @returns {string} */
const path = (mod) => `${appHome()}/data/${mod}/config.json`;
// Earlier versions wrote in the mod's folder: read until the first save.
/** @param {string} mod @param {string | null} raw path's text @returns {Promise<any>} {} for a damaged file */
const parse = async (mod, raw) => { try { return JSON.parse(raw ?? (await readTextFile(`${appHome()}/mods/${mod}/config.json`)) ?? "{}") ?? {}; } catch { return {}; } };

/** @typedef {{ mod: string, merge: (kept: any) => object, sent?: number }} Change sent: when it went to writeTextFile, until the answer */
/** @type {Change[]} chosen and not known to be in the file, oldest first */
let unsaved = [];
// Herdr finishes the write of a view that closes, without an answer (seen, not documented): one sent long ago is in the file.
/** @param {string} mod @returns {Change[]} what its file lacks */
const waiting = (mod) => {
  unsaved = unsaved.filter((c) => !c.sent || Date.now() - c.sent < 5000);
  return unsaved.filter((c) => c.mod === mod);
};
/** @param {any} kept @param {Change[]} changes @returns {any} */
const merged = (kept, changes) => changes.reduce((all, c) => c.merge(all), kept);

/** @param {string} mod @returns {Promise<any>} the file's content, with what it lacks */
export const loadChoices = async (mod) => merged(await parse(mod, await readTextFile(path(mod))), waiting(mod));

// No save waits for another: a view that closes during one cancels its task, whose promise then stays pending for ever.
// Each save writes all that the file lacks, in order: what a cancelled or failed one left too. writeTextFile refuses a save that
// read the file before another write: it reads again, once.
/** @param {string} mod @param {(kept: any) => object} merge the file's content -> the new one, never throws @returns {Promise<any>} never rejects: the error, when it wasn't written */
export function saveChoices(mod, merge) {
  /** @type {Change} */
  const change = { mod, merge };
  unsaved.push(change);
  const write = async () => {
    const raw = await readTextFile(path(mod));
    // A new file is its owner's only, then keeps its mode: its folder is closed first, so that nobody reads it before its own
    // chmod. A folder that is a link stays as it is. Windows: the profile folder is already private.
    const own = raw === null && window()?.platform !== "windows";
    if (own) await exec("sh", ["-c", '[ -L "$1" ] || { mkdir -p "$1" && chmod go= "$1"; }', "sh", `${appHome()}/data/${mod}`], { timeout: 10000 }).catch(() => {});
    const kept = await parse(mod, raw);
    // Nothing is awaited from here to the write: a save that another one wrote meanwhile leaves the file alone.
    if (!unsaved.includes(change)) return;
    const batch = waiting(mod), text = JSON.stringify(merged(kept, batch), null, 2) + "\n";
    for (const c of batch) c.sent = Date.now();
    try { await writeTextFile(path(mod), text, raw); } catch (e) { for (const c of batch) c.sent = undefined; throw e; }
    unsaved = unsaved.filter((c) => !batch.includes(c));
    if (own) await exec("chmod", ["go=", path(mod)], { timeout: 10000 }).catch(() => {});
  };
  // Refused twice, but written by another save: no error.
  return write().catch(write).catch((e) => (unsaved.includes(change) ? e : undefined));
}
