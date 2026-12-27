// @ts-nocheck
// Contrast of the theme's text tokens: 4.5:1 (WCAG AA) on the backgrounds and on cards. node theme.check.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const home = new URL("../../", import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, home), "utf8"));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const over = (top, alpha, under) => top.map((v, i) => v * alpha / 255 + under[i] * (1 - alpha / 255));
const lum = (c) => c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

const settings = read("settings.json");
const low = [];
// win98.json stays on the publishing machine: the setup does not ship it.
for (const file of readdirSync(new URL("themes/", home)).filter((f) => f.endsWith(".json") && f !== "win98.json")) {
  const theme = read(`themes/${file}`);
  // foreground: the app's ink on a dark theme, which neither file sets.
  const c = { background: theme.background, foreground: "#eeeeef", ...theme.colors, ...settings.colors };
  for (const token of ["muted", "dim", "blocked"]) assert.ok(c[token], `${file}: set "${token}" in settings.json colors (the app's own value is not in the files)`);
  const fg = rgb(c.foreground);
  for (const surface of ["background", "chrome", "surface", "popover"].filter((s) => c[s])) {
    const bg = rgb(c[surface]), card = over(fg, 0x0d, bg);
    for (const token of ["foreground", "muted", "dim", "blocked"]) {
      const text = rgb(c[token]);
      const on = { [surface]: bg, card };
      // Error text also sits on its own tint: message cards (14) and danger buttons, chips and pills (up to 26).
      if (token === "blocked") Object.assign(on, { "message card": over(text, 0x14, card), "red tint": over(text, 0x26, bg) });
      // A message card's text and detail row sit on the red tint.
      if (token === "muted" || token === "dim") on["error card"] = over(rgb(c.blocked), 0x14, bg);
      for (const [where, under] of Object.entries(on)) if (ratio(text, under) < 4.5) low.push(`${file}: ${token} on ${where} ${ratio(text, under).toFixed(2)}`);
    }
  }
  // Text and marks on a red fill (delete buttons) are written in the background colour.
  if (ratio(rgb(c.background), rgb(c.blocked)) < 4.5) low.push(`${file}: background on a blocked fill`);
  // The three text levels stay apart.
  const [a, b, d] = ["foreground", "muted", "dim"].map((t) => ratio(rgb(c[t]), rgb(c.background)));
  assert.ok(a / b >= 1.4 && b / d >= 1.4, `${file}: primary, secondary and dim too close (${a.toFixed(1)}, ${b.toFixed(1)}, ${d.toFixed(1)})`);
}
assert.deepEqual([...new Set(low)], [], "text under 4.5:1");

// ansi1 is the terminal's red: the mods' errors and destructive actions use "blocked".
// Terminal output only, by name: [file, start of the line]. The stats panel's console reads `ansi${n}` from the output.
const TERMINAL = [["containers/main.js", "const level ="]]; // container log lines
const stray = [];
for (const file of readdirSync(new URL("mods/", home), { recursive: true }).map((f) => f.replaceAll("\\", "/")).filter((f) => f.endsWith(".js"))) {
  readFileSync(new URL(`mods/${file}`, home), "utf8").split("\n").forEach((line, i) => {
    if (/\bansi1\b/.test(line) && !TERMINAL.some(([f, start]) => f === file && line.trim().startsWith(start))) stray.push(`${file}:${i + 1}`);
  });
}
assert.deepEqual(stray, [], "ansi1 outside terminal output: use blocked");
console.log("theme contrast ok");
