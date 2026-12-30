// Where a clicked "path:line" leads: the path in its text, made absolute, and where the line starts in the file. Nothing of
// Herdr's here: place.check.mjs reads it as it is.

/**
 * The path in a link's text: "src/a.ts:42", ":42:7", ":5-12", "#L5", "#L5-L12".
 * @param {string} raw
 * @param {number} line the line Herdr read in it
 * @returns {string | null} null: the text doesn't end with that line
 */
export function linkPath(raw, line) {
  const m = /^(.+?)(?::(\d+)(?::\d+|-\d+)?|#L(\d+)(?:-L?\d+)?)$/.exec(raw);
  return m && Number(m[2] ?? m[3]) === line ? m[1] : null;
}

const NETWORK = /^[\\/]{2}/;

/**
 * @param {string} path
 * @param {string | null} folder the terminal's
 * @param {string | null} home that machine's, for "~/"
 * @returns {string | null} null: nothing tells where it starts, or it is on the network ("//server/share")
 */
export function absolutePath(path, folder, home) {
  if (NETWORK.test(path)) return null;
  if (/^(\/|[a-z]:[\\/])/i.test(path)) return path;
  const inHome = path.startsWith("~/"), base = inHome ? home : folder;
  if (!base || NETWORK.test(base) || /^[~$]/.test(path) && !inHome) return null;
  return `${base.replace(/[\\/]+$/, "")}/${path.replace(inHome ? /^~\/+/ : /^(\.\/+)+/, "")}`;
}

/**
 * @param {string} text
 * @param {number} line from 1; past the end: the last one
 * @returns {number} where it starts in the text
 */
export function lineStart(text, line) {
  let at = 0;
  for (let n = 1; n < line; n++) {
    const end = text.indexOf("\n", at);
    if (end < 0) break;
    at = end + 1;
  }
  return at;
}
