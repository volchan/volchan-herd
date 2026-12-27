# revive

`lib/`, `revive.mjs` and the agent plugins stay upstream's: never edit them.

- Bilingual window. `ago()` is local; `engine-fr.js` maps the engine's English texts to French: add new or reworded engine texts there.
- Settings and reboot messages live in Volchan's Herd (Revive section): upstream's messages page is gone, the settings button opens that window. Port upstream changes to the messages logic into `home/mods/volchan-herd` (`rv*` methods).
- "Warn the agents" stays here: footer button (key P) and a confirmation above the footer (`warnStrip()`); it takes the keys only on the sessions page.
- Upstream's new-release strip is removed: its prompt has an agent replace the folder, which drops the patch.
- Theme tokens: the OTHER SESSIONS frame is a light tint, not `t.raised`; the switch thumb is `t.foreground`, not white.
- Check: `engine-fr.check.mjs`, which fails on a text or key not ported.
