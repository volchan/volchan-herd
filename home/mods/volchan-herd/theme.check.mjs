// @ts-nocheck
// Contrast of the shipped theme's text: 4.5:1 (WCAG AA) wherever the mods draw it; no colour or icon glyph written out.
// node theme.check.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const home = new URL("../../", import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, home), "utf8"));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const over = (top, alpha, under) => top.map((v, i) => v * alpha / 255 + under[i] * (1 - alpha / 255));
const lum = (c) => c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

const settings = read("settings.json"), theme = read(`themes/${settings.theme}.json`);
const set = { background: theme.background, ...theme.colors, ...settings.colors };
for (const token of ["muted", "dim", "blocked", "ansi3", "ansi9", "accent"]) assert.ok(set[token], `set "${token}" in the theme or in settings.json: the app's own value is in neither`);
// foreground: what theme() gives on a dark theme; the theme file's is the terminals'.
const c = Object.fromEntries(Object.entries({ foreground: "#eeeeef", ...set }).filter(([, v]) => /^#[0-9a-f]{6}$/i.test(v)).map(([k, v]) => [k, rgb(v)]));

const low = [];
for (const surface of ["background", "chrome", "surface", "popover"]) {
  const bg = c[surface] ?? c.background, card = over(c.foreground, 0x0d, bg);
  for (const [name, under] of [[surface, bg], [`card on ${surface}`, card]]) {
    const on = (token, alpha) => over(c[token], alpha, under);
    // Any text: a field or a chip, a selected row, a row with a warning, the message cards.
    const fills = { [name]: under, field: on("foreground", 0x14), selected: on("accent", 0x1f), "warning row": on("ansi3", 0x0d), "warning card": on("ansi3", 0x14), "error card": on("blocked", 0x14) };
    for (const token of ["foreground", "muted", "dim", "blocked", "ansi9"]) {
      // Red also sits on its own tint: buttons, chips and pills.
      const all = token === "blocked" || token === "ansi9" ? { ...fills, "red tint": on(token, 0x26) } : fills;
      for (const [where, fill] of Object.entries(all)) if (ratio(c[token], fill) < 4.5) low.push(`${token}, ${where} (${name}): ${ratio(c[token], fill).toFixed(2)}`);
    }
  }
}
// The delete button: the background's colour on a red fill.
if (ratio(c.background, c.blocked) < 4.5) low.push("background on a blocked fill");
assert.deepEqual(low, [], "text under 4.5:1");
// The three text levels stay apart.
const [a, b, d] = ["foreground", "muted", "dim"].map((t) => ratio(c[t], c.background));
assert.ok(a / b >= 1.4 && b / d >= 1.4, `primary, secondary and dim too close (${a.toFixed(1)}, ${b.toFixed(1)}, ${d.toFixed(1)})`);

// ansi1 is the terminal's red: the setup's mods use "blocked" for errors and destructive actions, "ansi9" for a plain red.
// Terminal output only, by name: [file, start of the line]. The stats panel's console reads `ansi${n}` from the output.
const TERMINAL = [["containers/main.js", "const level ="]]; // container log lines
// Left out: the external mods, and Herdr's own (installed.json, in an install only).
const others = new Set([...Object.keys(read("upstream.json").mods), ...(existsSync(new URL("installed.json", home)) ? Object.keys(read("installed.json")) : [])]);
const files = readdirSync(new URL("mods/", home), { recursive: true }).map((f) => f.replaceAll("\\", "/")).filter((f) => f.endsWith(".js") && !others.has(f.split("/")[0]));
assert.ok(files.length, "no mod read");
/** @returns the lines of the mods that match, but for those kept by name */
const lines = (pattern, kept) => files.flatMap((file) => readFileSync(new URL(`mods/${file}`, home), "utf8").split("\n")
  .flatMap((line, i) => (pattern.test(line) && !kept.some(([f, start]) => f === file && line.trim().startsWith(start)) ? [`${file}:${i + 1}`] : [])));
const stray = lines(/\bansi1\b/, TERMINAL);
assert.deepEqual(stray, [], "ansi1 outside terminal output: use blocked, or ansi9 for a plain red");
// Colours come from the theme, icons from Lucide (DESIGN.md, 2 and 5). Kept, by name: [file, start of the line].
const OWN_COLOR = [
  ["containers/main.js", ".when(Boolean(this.confirm)"], // the veil under a confirmation
  ["timesheet/data.js", "export const VIOLET ="], ["timesheet/data.js", "export const HOLIDAY ="], ["timesheet/data.js", "export const TODAY ="], // the calendar's own
];
// A colour written out (not the clear "#00000000"), or a string that is nothing but a glyph drawn as an icon.
const HARD = /["'`](?!#00000000)#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})["'`]|\b(?:rgba?|hsla?)\([\d.]|["'`][⋯⋮×✕✖✓✔▸▾◂▴►▼◉○●↻⟳⧉⌂↗★☆⚙✎]["'`]/iu;
assert.deepEqual(lines(HARD, OWN_COLOR), [], "a colour or a glyph written out: use a theme token or a Lucide icon, or name the line in OWN_COLOR");
console.log("theme contrast ok");
