// Whether a folder is outside any git repository. git's exit code 128 doesn't tell: it also stands for a repository of
// another owner or a broken one, in words that follow the machine's language. The same file sits in every mod that asks
// (mods can't import each other): edit lib/no-git.js, then run setup/helpers.py.
import { exec } from "herdr";

// 0, no .git from that folder up to the root; 1, there is one, or it can't be told. In PowerShell, Get-Location takes the
// brackets of a path for a pattern, and Test-Path says no, without an error, behind a junction that Windows refuses to follow.
const UP_SH = 'cd -P -- "$1" || exit 1; until [ -e .git ] || [ -L .git ]; do case "$(pwd -P)" in /|//) exit 0; esac; cd -P .. || exit 1; done; exit 1';
const UP_PS = "$ErrorActionPreference = 'Stop'; $d = Get-Item -LiteralPath ([Environment]::CurrentDirectory) -Force; "
  + "while ($d) { try { [void][IO.File]::GetAttributes((Join-Path $d.FullName '.git')); exit 1 } catch [IO.FileNotFoundException] { }; $d = $d.Parent }; exit 0";

/** @param {unknown} e @returns {string} */
const said = (e) => String(/** @type {Error} */ (e)?.message ?? e);

/** @param {unknown} e what exec failed with @returns {boolean} whether git can't be started there */
export const noGit = (e) => /cannot (?:run|start) git:/.test(said(e));

/**
 * Asked once git has answered 128 or can't be started: is there no .git in the folder nor above it? One that can't be read
 * counts as there. A linked folder goes up from where it really is; on Windows, from the link itself: a repository behind it
 * isn't seen. One program goes up, not a reading per folder: on another machine a .git folder reads as missing, and its core
 * refuses more than 16 programs at once.
 * @param {{ folder: string, machine: string | null }} where
 * @returns {Promise<boolean>} rejects when the machine doesn't answer
 */
export async function outsideGit({ folder, machine: on }) {
  const { code, stderr } = await (/^(?:[a-z]:|\\\\)/i.test(folder) // the folder tells the system of its machine
    ? exec("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", UP_PS], { on, cwd: folder, timeout: 20000 })
    : exec("sh", ["-c", UP_SH, "sh", folder], { on, timeout: 20000 }));
  if (code !== 0 && code !== 1) throw new Error(stderr || `.git: ${code}`);
  return code === 0;
}
