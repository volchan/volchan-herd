// "Copy the error" on an error of one line, in a panel or a window (DESIGN.md section 6): a small icon at its end, then
// what was masked under it. A card has its own button (dialog.js, message). The same file in every mod that uses it but for
// COPY_MOD: edit lib/copy-error.js, then run setup/helpers.py. The mod gives copy.svg, check.svg and the "dialog." texts.
import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, readTextFile, appHome, home, window, exec, hc, machines, updates } from "herdr";
import { t } from "./i18n.js";
import { errorReport } from "./error-report.js";

/** @typedef {import("gpui-kit").Element} Element */
/** @typedef {import("gpui-kit").Context} Context */
/** @typedef {import("gpui-kit").Color} Color */
/** @typedef {import("./error-report.js").ErrorCard} ErrorCard */
/** @typedef {{ masked: number, unread: boolean, copiedAt: number }} Copied unread: without all the machines' names to mask */

const COPY_MOD = "islands-changes";
const COPIED_MS = 4000, FACTS_MS = 3000;
// The errors copied, by the window and the error; null while the report is made.
/** @type {Map<string, Copied | null>} */
const copies = new Map();
/** @param {ErrorCard} report @returns {string} */
const keyOf = (report) => JSON.stringify([props()?.overlay, report]);
/** @param {string | null | undefined} s a theme token @returns {Color} */
const hex = (s) => /** @type {Color} */ (s);

// ponytail: the same reading as dialog.js, which can take it from here.
/** @param {Context} cx @returns {Promise<{ versions: import("./error-report.js").Versions, known: import("./error-report.js").Known, unread: boolean }>} */
async function reportFacts(cx) {
  /** @type {<T>(read: () => T | Promise<T>) => Promise<T | null>} */
  const attempt = async (read) => { try { return await Promise.race([read(), cx.sleep(FACTS_MS).then(() => /** @type {null} */ (null))]); } catch { return null; } };
  const [setup, listed, hostname] = await Promise.all([
    attempt(async () => JSON.parse(await readTextFile(`${appHome()}/setup.json`))),
    attempt(async () => /** @type {{ name?: string, target?: string, host?: string }[]} */ (JSON.parse((await hc(["machine", "ls", "--json"])).stdout).machines)),
    attempt(async () => (await exec("hostname", [], { timeout: FACTS_MS })).stdout.trim())]);
  const herdr = await attempt(() => updates().app.version), names = await attempt(() => machines().map((m) => m.name));
  const system = { macos: "macOS", linux: "Linux", windows: "Windows" }[/** @type {string} */ (window()?.platform)];
  return { versions: { setup: setup?.version ? `${setup.version} (${setup.channel ?? "stable"})` : null, herdr, system },
    known: { home: home(), machines: [hostname, ...(names ?? []), ...(listed ?? []).map((m) => m.name)], targets: (listed ?? []).flatMap((m) => [m.target, m.host]) }, unread: !listed || !hostname };
}

/** @param {ErrorCard} report @param {Context} cx @returns {void} */
function copy(report, cx) {
  const key = keyOf(report);
  copies.set(key, null); cx.notify();
  cx.spawn(async (cx) => {
    try {
      const { versions, known, unread } = await reportFacts(cx);
      const { text, masked } = await errorReport(report, versions, known, () => cx.sleep(0));
      cx.write_to_clipboard(text);
      copies.set(key, { masked, unread, copiedAt: Date.now() });
    } catch (e) { copies.delete(key); console.error(e); }
    cx.notify();
    await cx.sleep(COPIED_MS);
    cx.notify();
  });
}

/** @param {Copied | null | undefined} copied @returns {boolean} whether "Copied" shows */
const isFresh = (copied) => Boolean(copied) && Date.now() - copied.copiedAt < COPIED_MS;
/** Whether this error is being copied, or just was: a message that hides by itself waits. @param {ErrorCard | null | undefined} report @returns {boolean} */
export function copying(report) {
  const copied = report ? copies.get(keyOf(report)) : undefined;
  return copied === null || isFresh(copied);
}

/**
 * An error of one line, as the mod draws it, with its icon.
 * @param {Record<string, string>} th theme()'s tokens
 * @param {string} id
 * @param {Element} line
 * @param {ErrorCard | null | undefined} report none: the line alone (it only says what to do)
 * @returns {Element}
 */
export function errorLine(th, id, line, report) {
  if (!report) return line;
  const copied = copies.get(keyOf(report)), just = isFresh(copied);
  const glyph = copied === null ? "state-icons/working.svg" : `mods/${COPY_MOD}/${just ? "check" : "copy"}.svg`;
  const masked = copied && (copied.masked || copied.unread ? t("dialog.masked", { n: copied.masked }) : t("dialog.maskedNone"));
  return v_flex().min_w(0).gap(2)
    .child(h_flex().min_w(0).gap(4).items_start()
      .child(div().flex_1().min_w(0).child(line))
      .child(div().id(`${id}-copy`).size(20).mt(-2).flex_none().flex().items_center().justify_center().rounded(5).cursor_pointer().tooltip(t("dialog.copyError"))
        .hover((s) => s.bg(hex(th.hover))).on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click((_e, cx) => { cx.stop_propagation(); copy(report, cx); })
        .child(svg(glyph).size(12).flex_none().text_color(hex(just ? th.ansi2 : th.dim)))))
    .when(Boolean(copied), (el) => el.child(div().id(`${id}-copied`).text_size(11).line_height("15px").whitespace_normal().text_color(hex(just ? th.ansi2 : th.dim)).tooltip(t("dialog.readCopied"))
      .child(just ? `${t("dialog.copied")} · ${masked}` : masked)))
    .when(Boolean(copied?.unread), (el) => el.child(div().text_size(11).line_height("15px").whitespace_normal().text_color(hex(th.ansi3)).child(t("dialog.unread"))));
}
