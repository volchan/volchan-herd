// Whether a folder is outside any git repository. git's exit code 128 doesn't tell: it also stands for a repository of
// another owner or a broken one, in words that follow the machine's language. The same file sits in every mod that asks
// (mods can't import each other): edit lib/no-git.js, then run setup/helpers.py.
import { exec, readTextFile } from "herdr";

// On another machine: 0, no .git from that folder up to the root; 1, there is one, or a folder on the way can't be entered.
const UP_SH = 'cd -P -- "$1" || exit 1; until [ -e .git ] || [ -L .git ]; do case "$(pwd -P)" in /|//) exit 0; esac; cd -P .. || exit 1; done; exit 1';
const UP_PS = "$ErrorActionPreference = 'Stop'; $d = Get-Item -LiteralPath (Get-Location).ProviderPath -Force; "
  + "while ($d) { if (Test-Path -LiteralPath (Join-Path $d.FullName '.git')) { exit 1 }; $d = $d.Parent }; exit 0";

/** @param {unknown} e @returns {string} */
const said = (e) => String(/** @type {Error} */ (e)?.message ?? e);

/** @param {unknown} e what exec failed with @returns {boolean} whether git can't be started there */
export const noGit = (e) => /cannot (?:run|start) git:/.test(said(e));

/**
 * Asked once git has answered 128 or can't be started: is there no .git in the folder nor above it? One that can't be read
 * counts as there. "../" goes up from where a linked folder really is, maybe deeper than its path says: hence 20 folders at
 * least. Past the root, it stays there. On Windows, it goes up from the link itself: a repository behind it isn't seen.
 * Another machine is asked by one program: a folder reads as missing there, and its core refuses more than 16 programs at once.
 * @param {{ folder: string, machine: string | null }} where
 * @returns {Promise<boolean>} rejects when the machine doesn't answer
 */
export async function outsideGit({ folder, machine: on }) {
  if (on) {
    const { code, stderr } = await (/^(?:[a-z]:|\\\\)/i.test(folder)
      ? exec("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", UP_PS], { on, cwd: folder, timeout: 20000 })
      : exec("sh", ["-c", UP_SH, "sh", folder], { on, timeout: 20000 }));
    if (code !== 0 && code !== 1) throw new Error(stderr || `.git: ${code}`);
    return code === 0;
  }
  const ups = Math.max(20, folder.split(/[\\/]+/).filter(Boolean).length);
  const found = await Promise.all(Array.from({ length: ups + 1 }, (_, n) => readTextFile(`${folder}/${"../".repeat(n)}.git`)
    .then((text) => text !== null, () => true))); // a folder: the usual .git
  return !found.includes(true);
}
