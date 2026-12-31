# islands-tabs

Used twice by the layout: `part: "tabs"` (top bar) and `part: "panels"` (Files / Changes / Git buttons).

- Bilingual.
- Top bar: space name, tabs as pills, `+` and close inside the strip, no traffic-light padding.
- Panel buttons show the change count and only show a panel, never hide it; upstream's per-space panel memory is removed.
- `drag.js` from `lib/` moves the files island.
- Files dropped on the strip open in file-viewer; context menus are `islands-menu`, opened at 230 x 112 (its default is wider and taller).
- One tab per wheel gesture. Static state icons, no spinner.
- Lucide icons for close, program and window buttons; Windows keeps the `win-*.svg` drawings.
- Check: `tabs.check.mjs`.
