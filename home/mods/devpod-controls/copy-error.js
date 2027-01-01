// "Copy the error": the report, masked, goes to the clipboard. For the button of a card (dialog.js, message) and, drawn
// here, for an error of one line (DESIGN.md section 6): a small icon at its end, then what was masked under it. The same
// file in every mod that uses it but for COPY_MOD: edit lib/copy-error.js, then run setup/helpers.py. The mod gives
// copy.svg, check.svg and the "dialog." texts.
import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, readTextFile, appHome, home, window, exec, hc, machines, spaces, updates } from "herdr";
import { t } from "./i18n.js";
import { errorReport } from "./error-report.js";

/** @typedef {import("gpui-kit").Element} Element */
/** @typedef {import("gpui-kit").Context} Context */
/** @typedef {import("gpui-kit").Color} Color */
/** @typedef {import("./error-report.js").ErrorCard} ErrorCard */
/** @typedef {{ text: string, masked: number, unread: boolean }} Copied what went to the clipboard; unread: without all the names to mask */

const COPY_MOD = "devpod-controls";
const COPIED_MS = 4000, FACTS_MS = 3000, MAKING_MS = 15000;
// The errors copied, by the window and the error. at: the click, then the copy; without copied, the report is being made.
/** @type {Map<string, { at: number, copied?: Copied }>} */
const copies = new Map();
/** @param {ErrorCard} report @returns {string} */
const keyOf = (report) => JSON.stringify([props()?.overlay, report]);
/** @param {string | null | undefined} s a theme token @returns {Color} */
const hex = (s) => /** @type {Color} */ (s);

/**
 * Where the copy of an error is: making its report, just copied ("Copied" shows), what was copied. A view that goes takes
 * its task with it: a report never made is given up.
 * @param {ErrorCard} report
 * @returns {{ making: boolean, fresh: boolean, copied: Copied | null }}
 */
export function copyOf(report) {
  const { at = 0, copied = null } = copies.get(keyOf(report)) ?? {}, age = Date.now() - at;
  return { making: !copied && age < MAKING_MS, fresh: Boolean(copied) && age < COPIED_MS, copied };
}

/**
 * What a report says of this machine, and the names to mask in it. What can't be read is left out (unread: a name to mask
 * among them), and a core that doesn't answer isn't waited for.
 * @param {Context} cx
 * @returns {Promise<{ versions: import("./error-report.js").Versions, known: import("./error-report.js").Known, unread: boolean }>}
 */
async function reportFacts(cx) {
  /** @type {<T>(read: () => T | Promise<T>) => Promise<T | null>} */
  const attempt = async (read) => { try { return await Promise.race([read(), cx.sleep(FACTS_MS).then(() => /** @type {null} */ (null))]); } catch { return null; } };
  const [setup, listed, hostname] = await Promise.all([
    attempt(async () => JSON.parse(await readTextFile(`${appHome()}/setup.json`))),
    attempt(async () => /** @type {{ name?: string, target?: string, host?: string }[]} */ (JSON.parse((await hc(["machine", "ls", "--json"])).stdout).machines)),
    attempt(async () => (await exec("hostname", [], { timeout: FACTS_MS })).stdout.trim())]);
  const herdr = await attempt(() => updates().app.version), names = await attempt(() => machines().map((m) => m.name)), open = await attempt(() => spaces());
  const system = { macos: "macOS", linux: "Linux", windows: "Windows" }[/** @type {string} */ (window()?.platform)];
  return { versions: { setup: setup?.version ? `${setup.version} (${setup.channel ?? "stable"})` : null, herdr, system },
    known: { home: home(), machines: [hostname, ...(names ?? []), ...(listed ?? []).map((m) => m.name)], targets: (listed ?? []).flatMap((m) => [m.target, m.host]), spaces: open ?? [] }, unread: !listed || !hostname || !open };
}

/** @param {ErrorCard} report @param {Context} cx @returns {void} */
export function copyError(report, cx) {
  const key = keyOf(report);
  copies.set(key, { at: Date.now() }); cx.notify();
  cx.spawn(async (cx) => {
    try {
      const { versions, known, unread } = await reportFacts(cx);
      const { text, masked } = await errorReport(report, versions, known, () => cx.sleep(0));
      cx.write_to_clipboard(text);
      copies.set(key, { at: Date.now(), copied: { text, masked, unread } });
    } catch (e) { copies.delete(key); console.error(e); }
    cx.notify();
    await cx.sleep(COPIED_MS);
    cx.notify();
  });
}

/** @param {Copied} copied @returns {string} */
export const maskedText = ({ masked, unread }) => (masked || unread ? t("dialog.masked", { n: masked }) : t("dialog.maskedNone"));

/** Whether this error is being copied, or just was: a message that hides by itself waits. @param {ErrorCard | null | undefined} report @returns {boolean} */
export function copying(report) {
  const { making, fresh } = report ? copyOf(report) : { making: false, fresh: false };
  return making || fresh;
}

// What was masked, under the error. One line for a name that may be left, the rest in the tooltip: a footer and the
// calendar's island have a set height.
/** @param {Record<string, string>} th @param {string} id @param {Copied} copied @param {boolean} fresh @returns {Element} */
function copiedLine(th, id, copied, fresh) {
  const line = div().id(id).text_size(11).line_height("15px"), count = maskedText(copied);
  if (copied.unread) return line.truncate().text_color(hex(th.ansi3)).tooltip(`${count}. ${t("dialog.unread")} ${t("dialog.readCopied")}`).child(t("dialog.unread"));
  return line.whitespace_normal().text_color(hex(fresh ? th.ansi2 : th.dim)).tooltip(t("dialog.readCopied")).child(fresh ? `${t("dialog.copied")} · ${count}` : count);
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
  const { making, fresh, copied } = copyOf(report);
  const glyph = making ? "state-icons/working.svg" : `mods/${COPY_MOD}/${fresh ? "check" : "copy"}.svg`;
  return v_flex().min_w(0).gap(2)
    .child(h_flex().min_w(0).gap(4).items_start()
      .child(div().flex_1().min_w(0).child(line))
      .child(div().id(`${id}-copy`).size(20).mt(-2).flex_none().flex().items_center().justify_center().rounded(5).cursor_pointer().tooltip(t("dialog.copyError"))
        .hover((s) => s.bg(hex(th.hover))).on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click((_e, cx) => { cx.stop_propagation(); copyError(report, cx); })
        .child(svg(glyph).size(12).flex_none().text_color(hex(fresh ? th.ansi2 : th.dim)))))
    .when(Boolean(copied), (el) => el.child(copiedLine(th, `${id}-copied`, copied, fresh)));
}
