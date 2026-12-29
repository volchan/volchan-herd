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

/** @type {Promise<any>} one save at a time */
let queue = Promise.resolve();
// Read again before writing, so another window's choices stay. writeTextFile refuses a stale snapshot: one retry.
/** @param {string} mod @param {(kept: any) => object} merge the file's content -> the new one @returns {Promise<any>} never rejects: the error, when it wasn't written */
export function saveChoices(mod, merge) {
  const write = async () => {
    const raw = await readTextFile(path(mod));
    await writeTextFile(path(mod), JSON.stringify(merge(await parse(mod, raw)), null, 2) + "\n", raw);
    // A new file and its folder are their owner's only, then keep their mode; Windows: the profile folder is already private.
    if (raw === null && window()?.platform !== "windows") await exec("chmod", ["go=", `${appHome()}/data/${mod}`, path(mod)], { timeout: 10000 }).catch(() => {});
  };
  queue = queue.then(() => write().catch(write)).catch((e) => e);
  return queue;
}
