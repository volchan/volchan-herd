// Whether a folder is outside any git repository. git's exit code 128 doesn't tell: it also stands for a repository of
// another owner or a broken one, in words that follow the machine's language. The same file sits in every mod that asks
// (mods can't import each other): edit lib/no-git.js, then run setup/helpers.py.
import { readTextFile } from "herdr";

/** Readings at once: on another machine each one runs a program, and its core refuses more than 16 for all the mods. */
const AT_ONCE = 4;

/** @param {unknown} e @returns {string} */
const said = (e) => String(/** @type {Error} */ (e)?.message ?? e);

/** @param {unknown} e what exec failed with @returns {boolean} whether git can't be started there */
export const noGit = (e) => /cannot (?:run|start) git:/.test(said(e));

/**
 * Asked once git has answered 128 or can't be started: is there no .git in the folder nor above it? One that can't be read
 * counts as there; on another machine a folder reads as nothing, hence the HEAD in it too. "../" goes up from where a linked
 * folder really is, maybe deeper than its path says: hence 20 folders at least. Past the root, it stays there. On Windows,
 * it goes up from the link itself: a repository behind it isn't seen.
 * @param {{ folder: string, machine: string | null }} where
 * @returns {Promise<boolean>} rejects when the machine doesn't answer
 */
export async function outsideGit({ folder, machine: on }) {
  const ups = Math.max(20, folder.split(/[\\/]+/).filter(Boolean).length);
  const files = Array.from({ length: ups + 1 }, (_, n) => `${folder}/${"../".repeat(n)}.git`).flatMap((git) => on ? [git, `${git}/HEAD`] : [git]);
  /** @param {string} file @returns {Promise<boolean>} */
  const there = (file) => readTextFile(file, { on }).then((text) => text !== null, (e) => {
    if (on && !/regular file|is a directory|denied|utf-?8|exceeds/i.test(said(e))) throw e;
    return true; // a folder: the usual .git
  });
  for (let i = 0; i < files.length; i += AT_ONCE) {
    if ((await Promise.all(files.slice(i, i + AT_ONCE).map(there))).includes(true)) return false;
  }
  return true;
}
