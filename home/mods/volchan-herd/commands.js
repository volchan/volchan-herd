import { div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { exec, theme, window, appHome, run, spaces, focused, readTextFile, checking } from "herdr";
import { t, loadStrings, lang } from "./i18n.js";
import { watchFocus, focused as inputFocused, tabStop } from "./dialog.js";
import { readSetup, readJson } from "./setup.js";
import { thrown } from "./error-report.js";
import { machineWord, reachable, railHidden } from "./herd.js";
import { EVERYDAY, commandsOf, groupsOf, fileBindings, compare, pasteOf, keyLabel, keyOf, matches } from "./command-keys.js";

/** @typedef {import("./main.js").default} VolchanHerd */
/** @typedef {import("./herd.js").Theme} Theme */
/** @typedef {import("./herd.js").Element} Element */
/** @typedef {import("./herd.js").Context} Context */
/** @typedef {import("./main.js").Model} Model */
/** @typedef {import("./main.js").SectionView} SectionView */
/** @typedef {import("./command-keys.js").Command} Command */
/** @typedef {import("./command-keys.js").Binding} Binding */
/** @typedef {import("./command-keys.js").ModJson} ModJson */
/** @typedef {ReturnType<typeof compare>} Compared */

/**
 * The section's own fields (initCommands), in one object.
 * @typedef {object} CommandsState
 * @property {{ commands: Command[] | null, texts: Record<string, Record<string, string>>, defaults: Binding[] | null | undefined,
 *   applied: Binding[] | null, before: Binding[] | null, text: string | null, refused: string | null, seen: string | null, failed: import("./error-report.js").Failed | null, input: InputState | null, copied: string | null, turn: number }} cm
 *   defaults: undefined until read, null without the setup's file; applied: the last valid keys.json, null when none was
 *   read; before: the one it replaced; text: its file; refused: why Herdr doesn't apply the file; seen: the files last read (keysRead);
 *   failed: why setup.json can't be read
 */

const RAIL = ["islands-spaces", "islands-workspace-chrome"];
const mac = () => window()?.platform === "macos";
const keysFile = () => (mac() ? "keys.json" : "keys.windows-linux.json");
const label = (/** @type {string} */ k) => keyLabel(k, mac(), lang());

// Volchan's Herd's Commands section, read only: the setup's commands (the installed mods' palette entries) and Herdr's of
// every day, with the keys Herdr applies here, and what differs from the setup's own.
export default {
  /** @this {VolchanHerd} @returns {void} */
  initCommands() {
    this.cm = { commands: null, texts: { fr: {}, en: {} }, defaults: undefined, applied: null, before: null, text: null, refused: null, seen: null, failed: null, input: null, copied: null, turn: 0 };
  },

  // keys.json and what Herdr says of it. Not keys(): on a file that can't be read, it lists Herdr's own keys, when Herdr
  // still applies the last valid ones.
  /** @this {VolchanHerd} @returns {Promise<[string | null, string | null]>} */
  keysRead() {
    const read = (/** @type {string} */ f) => readTextFile(`${appHome()}/${f}`).catch(() => /** @type {null} */ (null));
    return Promise.all([read("keys.json"), read("keys.error")]);
  },

  // The list first, then what it is compared with.
  /** @this {VolchanHerd} @param {Context | import("gpui-kit").AsyncContext} cx @returns {void} */
  loadCommands(cx) {
    const turn = ++this.cm.turn;
    cx.spawn(async (cx) => {
      const [text, error] = await this.keysRead();
      if (turn !== this.cm.turn) return;
      this.cm.seen = JSON.stringify([text, error]);
      await loadStrings();
      const home = appHome(), setup = await readSetup().catch((e) => {
        if (turn === this.cm.turn && !this.cm.failed) { this.cm.failed = thrown(e); cx.notify(); }
        return /** @type {null} */ (null);
      });
      if (turn !== this.cm.turn) return;
      // setup.json held by another program: what shows stays (nothing yet: it says so), and commandsFresh reads again.
      if (!setup) { this.cm.seen = ""; return; }
      const { answers, clone } = setup;
      // setup.json records every file the setup put here: its mods, the external ones included.
      const ids = Object.keys(answers?.files ?? {}).map((f) => /^mods\/([^/]+)\/mod\.json$/.exec(f)?.[1]).filter(Boolean);
      const mods = await Promise.all(ids.map(async (id) => /** @type {[string, ModJson | null]} */ ([id, await readJson(`${home}/mods/${id}/mod.json`)])));
      const fr = await readJson(`${home}/mods/volchan-herd/i18n/fr.json`), en = await readJson(`${home}/mods/volchan-herd/i18n/en.json`);
      if (turn !== this.cm.turn) return;
      this.cm.commands = commandsOf(mods); this.cm.texts = { fr: fr ?? {}, en: en ?? {} };
      this.cm.refused = error?.trim().replace(/^keys\.json was not applied: /, "") || null;
      this.commandsApplied(text);
      if (!this.cm.input) this.commandsSearch();
      cx.notify();
      const defaults = clone ? fileBindings(await readTextFile(`${clone}/home/${keysFile()}`).catch(() => /** @type {null} */ (null))) : null;
      if (turn !== this.cm.turn) return;
      this.cm.defaults = defaults;
      cx.notify();
    });
  },

  // The last valid keys.json. A new one can be read before Herdr refuses it (keys.error comes after): the one before is back.
  /** @this {VolchanHerd} @param {string | null} text @returns {void} */
  commandsApplied(text) {
    const cm = this.cm, list = fileBindings(text);
    if (cm.refused) { if (text === cm.text) cm.applied = cm.before; return; }
    if (!list || text === cm.text) return;
    cm.before = cm.applied; cm.applied = list; cm.text = text;
  },

  // On the window's clock while the section shows: Herdr redraws nothing when keys.json changes.
  /** @this {VolchanHerd} @param {import("gpui-kit").AsyncContext} cx @returns {void} */
  commandsFresh(cx) {
    if (this.section !== "commands" || this.welcome || this.cm.seen === null) return;
    cx.spawn(async (cx) => { if (JSON.stringify(await this.keysRead()) !== this.cm.seen) this.loadCommands(cx); });
  },

  // A new field at each change of language (setLang): a placeholder is set once.
  /** @this {VolchanHerd} @returns {void} */
  commandsSearch() {
    const value = this.cm.input?.value() ?? "";
    this.cm.input = watchFocus(InputState.new({ placeholder: t("cm.search") }));
    if (value) this.cm.input.set_value(value);
    this.cm.input.on("change", (_e, cx) => cx.notify());
  },

  // ⌘F on a Mac, Ctrl+F elsewhere: into the search. A wrapper, so the kit's keyboard keeps Esc, Enter and the arrows.
  /** @this {VolchanHerd} @param {Element} el @returns {Element} */
  commandsFind(el) {
    return v_flex().size_full().on_key_down((e, cx) => {
      const { control, platform } = e.modifiers ?? {};
      if (e.key !== "f" || !(mac() ? platform : control) || !this.cm.input) return;
      this.cm.input.focus(); cx.stop_propagation(); cx.notify();
    }).child(el);
  },

  // Esc in the search empties it, then leaves it; false: the search doesn't have the keyboard.
  /** @this {VolchanHerd} @param {Context} cx @returns {boolean} */
  commandsEsc(cx) {
    const input = this.cm.input;
    if (this.section !== "commands" || !input || !inputFocused(input)) return false;
    if (input.value()) input.set_value(""); else { input.blur(); this.keys.focus(); }
    cx.notify();
    return true;
  },

  /** @this {VolchanHerd} @param {Theme} th @param {Model} m @returns {SectionView} */
  commandsView(th, m) {
    const { sec, sub, list, button } = this.ui, cm = this.cm;
    if (!cm.commands && cm.failed) {
      return { state: t("state.readFailed"), tone: th.blocked, body: [this.ui.message(th.blocked, "failed", t("state.readFailed"), t("state.readFailedText"), { detail: cm.failed.error,
        report: { where: "Volchan's Herd > Commands", what: "Could not read the setup's state", ...cm.failed },
        extra: [h_flex().child(button("vh-cm-retry", t("button.retry"), (cx) => this.loadCommands(cx), { sm: true }))] })] };
    }
    if (!cm.commands) return { state: t("state.checking"), tone: th.dim, body: [sub(t("state.checking"))] };
    const applied = cm.applied ?? [];
    const actions = [...cm.commands.map((c) => c.action), ...EVERYDAY];
    const diff = compare(actions, applied, cm.defaults ?? null, Boolean(cm.refused));
    const name = (/** @type {string} */ a) => cm.texts[lang()][`cmd.${a}.name`] ?? cm.commands.find((c) => c.action === a)?.title ?? a;
    const query = cm.input?.value().trim() ?? "";
    const found = (/** @type {Command} */ c) => !query || matches(query, [cm.texts.fr[`cmd.${c.action}.name`] ?? "", cm.texts.en[`cmd.${c.action}.name`] ?? "", c.title, c.words,
      ...diff.keys[c.action].keys.flatMap((k) => [k, label(k)])]);
    const groups = [...groupsOf(cm.commands), /** @type {const} */ (["everyday", EVERYDAY.map((action) => ({ action, mod: "", title: "", words: "" }))])]
      .map(([g, rows]) => ({ g, rows: rows.filter(found) })).filter((x) => x.rows.length);
    const help = keyOf(applied, "app.help");
    const refused = cm.refused ? this.commandsRefused(th) : null;
    const none = query && !groups.length ? this.commandsNote("search", [t("cm.noResult", { text: query }), help ? t("cm.allKeys", { key: label(help) }) : ""].join(" ")) : null;
    const other = !query && m.out.some((x) => cm.texts.en[`cmdMod.${x.id}`]) ? this.commandsNote("package", t("cm.otherMods"),
      button("vh-cm-mods", t("cm.seeMods"), (cx) => this.openSection("mods", cx), { kind: "ghost", sm: true })) : null;
    return {
      ...this.commandsState(th, diff),
      pinned: this.commandsField(th),
      body: [refused, diff.missing.length ? this.commandsMissing(th, diff, name, applied) : null,
        cm.commands.length ? null : this.commandsNote("info", t("cm.noSetup")),
        ...groups.map(({ g, rows }) => sec(t(`cm.${g}`), list(...rows.map((c) => this.commandsRow(th, c, diff.keys[c.action], name(c.action), applied))))),
        none, other],
      actions: [
        button("vh-cm-help", help ? t("cm.helpKey", { key: label(help) }) : t("cm.help"), () => run("app.help"), { kind: "ghost", sm: true, icon: "keyboard" }),
        button("vh-cm-open", t("cm.openKeys"), (cx) => cx.spawn(async () => {
          const os = window()?.platform;
          await exec(os === "macos" ? "open" : os === "windows" ? "explorer" : "xdg-open", [`${appHome()}${os === "windows" ? "\\" : "/"}keys.json`]).catch(() => /** @type {null} */ (null));
        }), { kind: "soft", sm: true, icon: "external-link" }),
      ],
    };
  },

  // The header's line: how many of the setup's commands, whose keys, and in the accent colour what is missing.
  /** @this {VolchanHerd} @param {Theme} th @param {Compared} diff @returns {{ state: string | Element, tone: import("./herd.js").Color }} */
  commandsState(th, diff) {
    const n = this.cm.commands.length, machine = spaces()?.find((s) => s.id === focused()?.space)?.machine;
    const whose = this.cm.defaults === undefined ? t("cm.checking") : t(`cm.keysOf.${machineWord()}`) + (machine ? `, ${t("cm.alsoFor", { machine })}` : "");
    const line = `${t("cm.count", { n })} · ${whose}`, tone = this.cm.defaults === undefined ? th.dim : th.muted;
    if (!diff.missing.length) return { state: line, tone };
    const state = h_flex().gap(4).child(`${line} ·`).child(div().text_color(th.accent).child(t("cm.missingCount", { n: diff.missing.length })));
    return { state, tone };
  },

  /** @this {VolchanHerd} @param {string} text @returns {Element} */
  commandsKey(text) {
    const th = /** @type {Theme} */ (theme());
    return div().flex_none().flex().gap(2).px(7).rounded(6).border_1().border_color(`${th.foreground}24`).text_size(12).line_height("18px")
      .children(text.match(/[⌃⌥⇧⌘]|[^⌃⌥⇧⌘]+/g).map((s) => div().child(s)));
  },

  /** @this {VolchanHerd} @param {Theme} th @returns {Element | null} */
  commandsField(th) {
    const input = this.cm.input;
    if (!input) return null;
    return h_flex().id("vh-cm-search").flex_none().h(30).px(10).gap(8).items_center().rounded(7).cursor_text()
      .bg(`${th.foreground}0d`).border_1().border_color(inputFocused(input) ? th.accent : `${th.foreground}24`)
      .on_mouse_down("left", (_e, cx) => { cx.stop_propagation(); input.focus(); })
      .child(this.ui.icon("search", 13, th.dim))
      .child(Input.new(tabStop(input)).flex_1().text_size(12.5).text_color(th.foreground))
      .children(input.value() ? [] : [this.commandsKey(label(mac() ? "cmd-f" : "ctrl-f"))]);
  },

  /** A quiet line under the lists. @this {VolchanHerd} @param {string} icon @param {string} text @param {Element | null} [action] @returns {Element} */
  commandsNote(icon, text, action = null) {
    const th = /** @type {Theme} */ (theme());
    return h_flex().flex_none().min_h(30).gap(8).items_center().child(this.ui.icon(icon, 13, th.dim))
      .child(div().flex_1().min_w(0).whitespace_normal().text_size(11.5).text_color(th.dim).child(text)).children([action].filter(Boolean));
  },

  /** @this {VolchanHerd} @param {Theme} th @returns {Element} */
  commandsRefused(th) {
    const detail = this.cm.refused;
    return this.ui.message(th.ansi3, "warning", t("cm.invalidTitle"), t("cm.invalidText", { detail }),
      { report: { where: "Volchan's Herd > Commands", what: "keys.json was not applied", output: detail } });
  },

  // What keys.json lacks of the setup's, each with the line to paste, or the command alone when its key is taken.
  /** @this {VolchanHerd} @param {Theme} th @param {Compared} diff @param {(action: string) => string} name @param {Binding[]} applied @returns {Element} */
  commandsMissing(th, diff, name, applied) {
    const { button, message, mono } = this.ui;
    const items = diff.missing.map((x, i) => {
      const code = pasteOf(x, applied);
      const copy = (/** @type {Context} */ cx) => {
        cx.write_to_clipboard(code); this.cm.copied = code; cx.notify();
        cx.spawn(async (cx) => { await cx.sleep(2000); if (this.cm.copied === code) { this.cm.copied = null; cx.notify(); } });
      };
      return v_flex().gap(4)
        .child(div().text_size(11.5).line_height("16px").whitespace_normal().text_color(th.muted)
          .child(t(x.takenBy ? "cm.taken" : "cm.add", { name: name(x.action), key: label(x.key), other: x.takenBy })))
        .child(h_flex().gap(8).items_center()
          .child(div().flex_1().min_w(0).truncate().font_family(mono).text_size(10.5).text_color(th.muted).child(code))
          .child(button(`vh-cm-copy-${i}`, this.cm.copied === code ? t("need.copied") : t(x.takenBy ? "cm.copyCommand" : "cm.copyLine"), copy, { kind: "ghost", sm: true, icon: "copy" })));
    });
    return message(th.accent, "info", t("cm.cardTitle", { n: diff.missing.length }), null, { extra: items });
  },

  /**
   * @this {VolchanHerd} @param {Theme} th @param {Command} c @param {import("./command-keys.js").Keys} k @param {string} name
   * @param {Binding[]} applied @returns {Element}
   */
  commandsRow(th, c, k, name, applied) {
    const { chip } = this.ui, id = `vh-cm-${c.action}`, narrow = this.winW() < 760;
    // A mod's command reaches a shown block only.
    const off = !reachable(c.action), rail = RAIL.includes(c.mod), toggle = rail && railHidden() ? keyOf(applied, "layout.toggle:sidebar") : null;
    const mod = this.cm.texts[lang()][`cmdMod.${c.mod}`];
    const line = off ? (toggle ? t("cm.needsRailKey", { key: label(toggle) }) : t(rail ? "cm.needsRail" : "cm.needsBlock", { mod })) : this.cm.texts[lang()][`cmd.${c.action}.line`] ?? "";
    const differs = k.state === "missing" ? chip(t("cm.absent"), th.accent)
      : k.state === "changed" ? div().id(`${id}-changed`).flex_none().tooltip(k.defaults.length ? t("cm.default", { key: k.defaults.map(label).join(", ") }) : t("cm.noDefault"))
        .child(chip(t("cm.changed"), th.muted, `${th.foreground}0d`)) : null;
    return h_flex().id(id).flex_none().min_h(40).py(4).px(12).gap(10).items_center()
      .child(v_flex().flex_1().min_w(0).when(off, (el) => el.opacity(0.45))
        .child(div().id(`${id}-name`).truncate().text_size(12.5).line_height("17px").font_semibold().tooltip(name).child(name))
        .child(div().id(`${id}-line`).truncate().text_size(11.5).line_height("16px").text_color(th.muted).tooltip(line).child(line)))
      .children([differs, mod && !narrow ? div().flex_none().text_size(11).text_color(th.dim).child(mod) : null].filter(Boolean))
      .child(h_flex().flex_none().min_w(84).gap(12).justify_end().items_center()
        .children(k.keys.length ? k.keys.map((x) => this.commandsKey(label(x))) : this.cm.applied ? [div().px(8).text_size(12).text_color(th.dim).child(t("cm.none"))] : []));
  },
};
