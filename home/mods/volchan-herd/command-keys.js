// The Commands section's pure logic (commands.js draws it): the setup's commands from the mods' palette entries, the keys
// Herdr applies compared with the setup's own, keys as each system writes them. No import: commands.check.mjs runs it.

/** @typedef {{ section: string, keys: string, action: string }} Binding */
/** @typedef {{ action: string, mod: string, title: string, words: string }} Command action: as keys.json writes it */
/** @typedef {{ palette?: { title: string, command: string, args?: { name?: string }, group?: string, words?: string }[] }} ModJson */
/** @typedef {"same" | "changed" | "missing"} KeyState missing: a default key is gone and nothing replaces it */
/** @typedef {{ keys: string[], defaults: string[], state: KeyState }} Keys */
/** @typedef {{ action: string, key: string, takenBy: string | null }} Missing */

export const GROUP = "Volchan's Herd";

// Herdr's own commands of every day, listed after the setup's.
export const EVERYDAY = ["space.new", "space.next", "space.prev", "mod.open:picker",
  "tab.new", "tab.close", "tab.next", "tab.prev", "pane.split:right", "pane.split:down", "pane.close", "pane.zoom"];

// The order inside the groups; a command not named here goes after, in the mods' order.
const ORDER = ["mod.open:agents-window", "islands-spaces.next-waiting",
  "mod.open:volchan-herd", "mod.open:auto-title", "mod.open:revive", "mod.open:containers", "mod.open:reviews", "mod.open:branch-cleanup", "mod.open:filetree",
  "calendar-day.morning", "stats-panel.card",
  ...["agents", "mods", "rules", "wallpaper", "updates", "commands", "general", "revive-settings"].map((s) => `islands-workspace-chrome.${s}`),
  "calendar-day.setup", "stats-panel.settings", "stats-panel.sensors", "timesheet.settings"];

/** The setup's commands in these mods' palette entries. @param {[string, ModJson | null][]} mods [id, mod.json] @returns {Command[]} */
export function commandsOf(mods) {
  /** @type {Map<string, Command>} */
  const found = new Map();
  for (const [mod, json] of mods) for (const p of json?.palette ?? []) {
    if (p.group !== GROUP) continue;
    const action = p.command === "mod.open" ? `mod.open:${p.args?.name}` : p.command;
    if (!found.has(action)) found.set(action, { action, mod, title: p.title, words: p.words ?? "" });
  }
  const at = (/** @type {Command} */ c) => (ORDER.indexOf(c.action) + 1) || ORDER.length + 1;
  return [...found.values()].sort((a, b) => at(a) - at(b));
}

/** @param {Command[]} commands @returns {["agents" | "open" | "settings", Command[]][]} */
export function groupsOf(commands) {
  const group = (/** @type {Command} */ { action }) => (action.startsWith("islands-spaces.") || action === "mod.open:agents-window" ? "agents"
    : action.startsWith("islands-workspace-chrome.") || /\.(settings|setup|sensors)$/.test(action) ? "settings" : "open");
  return /** @type {const} */ (["agents", "open", "settings"]).map((g) => [g, commands.filter((c) => group(c) === g)]);
}

/** As Herdr reads them: super and win are cmd, a capital letter is shift and the letter. @param {string} keys as keys.json writes them @returns {{ mods: string[], key: string }} */
function parts(keys) {
  /** @type {Set<string>} */
  const mods = new Set();
  let key = keys, m;
  while ((m = /^(cmd|super|win|ctrl|alt|shift)-(?=.)/i.exec(key))) { mods.add(m[1].toLowerCase().replace(/^(super|win)$/, "cmd")); key = key.slice(m[0].length); }
  if (/^[A-Z]$/.test(key)) mods.add("shift");
  return { mods: [...mods], key: key.toLowerCase() };
}
// The same keys written another way are the same shortcut.
const chord = (/** @type {string} */ keys) => { const { mods, key } = parts(keys); return [...mods.sort(), key].join("-"); };

/** A binding's value as one string: an object with one argument is its short form. @param {unknown} value @returns {string} */
function actionOf(value) {
  if (typeof value === "string") return value;
  const { command, args } = /** @type {{ command?: string, args?: Record<string, unknown> }} */ (value ?? {}), values = Object.values(args ?? {});
  return values.length > 1 ? JSON.stringify(value) : values.length ? `${command}:${values[0]}` : String(command);
}

/** A keys file's bindings; null when it isn't one. @param {string | null | undefined} text @returns {Binding[] | null} */
export function fileBindings(text) {
  try {
    return Object.entries(JSON.parse(/** @type {string} */ (text))).flatMap(([section, map]) =>
      Object.entries(/** @type {Record<string, unknown>} */ (map)).map(([keys, value]) => ({ section, keys, action: actionOf(value) })));
  } catch { return null; }
}

/**
 * Each command's keys, and how they differ from the setup's. No comparison (every state "same", nothing missing) without
 * the setup's file, or while keys.json is refused: what it holds isn't applied.
 * @param {string[]} actions
 * @param {Binding[]} applied what Herdr applies: the last valid keys.json
 * @param {Binding[] | null} defaults the setup's file (fileBindings)
 * @param {boolean} [refused] keys.json is invalid
 * @returns {{ keys: Record<string, Keys>, missing: Missing[] }}
 */
export function compare(actions, applied, defaults, refused = false) {
  // The terminal section only speaks while a terminal has the keyboard.
  const global = (/** @type {Binding[]} */ list) => list.filter((b) => b.section !== "terminal").map((b) => ({ ...b, chord: chord(b.keys) }));
  const here = global(applied), shipped = refused || !defaults ? null : global(defaults);
  /** @type {Record<string, Keys>} */
  const keys = {};
  /** @type {Missing[]} */
  const missing = [];
  for (const action of actions) {
    const mine = here.filter((b) => b.action === action), theirs = shipped?.filter((b) => b.action === action) ?? [];
    const rank = (/** @type {{ chord: string }} */ b) => (theirs.findIndex((d) => d.chord === b.chord) + 1) || theirs.length + 1;
    /** @type {KeyState} */
    let state = "same";
    if (shipped && mine.some((b) => !theirs.some((d) => d.chord === b.chord))) state = "changed";
    else {
      // A default key given back to the terminal's program is a choice.
      const gone = theirs.filter((d) => !here.some((b) => b.chord === d.chord && (b.action === action || b.action === "terminal")));
      for (const d of gone) missing.push({ action, key: d.keys, takenBy: here.find((b) => b.chord === d.chord)?.action ?? null });
      if (gone.length) state = "missing";
    }
    keys[action] = { keys: mine.sort((a, b) => rank(a) - rank(b)).map((b) => b.keys), defaults: theirs.map((d) => d.keys), state };
  }
  return { keys, missing };
}

/**
 * What to paste for a missing shortcut: its line at the top of "global" (an empty one takes no comma), or the command
 * alone when another one has its key.
 * @param {Missing} missing @param {Binding[]} applied @returns {string}
 */
export const pasteOf = ({ action, key, takenBy }, applied) => (takenBy ? JSON.stringify(action)
  : `${JSON.stringify(key)}: ${JSON.stringify(action)}${applied.some((b) => b.section === "global") ? "," : ""}`);

const MAC_MODS = /** @type {const} */ ([["ctrl", "⌃"], ["alt", "⌥"], ["shift", "⇧"], ["cmd", "⌘"]]);
const PC_MODS = /** @type {const} */ ([["ctrl", "Ctrl"], ["cmd", "Win"], ["alt", "Alt"], ["shift", "Shift"]]);
const ARROWS = { left: "←", right: "→", up: "↑", down: "↓" };
/** @type {Record<string, string>} */
const MAC_KEYS = { ...ARROWS, enter: "↩", tab: "⇥", backspace: "⌫", escape: "⎋", pageup: "⇞", pagedown: "⇟" };
/** @type {Record<string, string>} */
const PC_KEYS = { ...ARROWS, enter: "Enter", tab: "Tab", backspace: "Backspace", escape: "Esc", pageup: "Page Up", pagedown: "Page Down", insert: "Insert" };
/** @type {Record<string, string>} */
const FRENCH = { Shift: "Maj", Enter: "Entrée", Backspace: "Retour arrière", Esc: "Échap" };

/** Keys as the system shows them: ⌥⌘J on a Mac, Ctrl+Alt+J elsewhere. @param {string} keys @param {boolean} mac @param {string} lang @returns {string} */
export function keyLabel(keys, mac, lang) {
  const { mods, key } = parts(keys);
  const names = [...(mac ? MAC_MODS : PC_MODS).filter(([m]) => mods.includes(m)).map(([, n]) => n), (mac ? MAC_KEYS : PC_KEYS)[key] ?? key.toUpperCase()];
  return mac ? names.join("") : names.map((n) => (lang === "fr" ? FRENCH[n] ?? n : n)).join("+");
}

/** The shortest shortcut of a command, for a button's label. @param {Binding[]} applied @param {string} action @returns {string | null} */
export const keyOf = (applied, action) => applied.filter((b) => b.action === action && b.section !== "terminal").map((b) => b.keys)
  .sort((a, b) => a.length - b.length)[0] ?? null;

// Accents, case and the typographic apostrophe never count in a search.
const plain = (/** @type {string} */ s) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/’/g, "'").toLowerCase();
/** Whether what is typed is in one of these texts. @param {string} query @param {string[]} texts @returns {boolean} */
export const matches = (query, texts) => texts.some((s) => plain(s).includes(plain(query.trim())));
