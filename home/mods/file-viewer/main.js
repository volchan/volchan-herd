import { View, div, image } from "gpui-kit";
import { v_flex, Editor, EditorState, TextView } from "gpui-base";
import { exec, readTextFile, theme, settings, props, appHome, checking } from "herdr";
import { t as tr, loadStrings } from "./i18n.js";
import { errorLine } from "./copy-error.js";
import { thrown } from "./error-report.js";
import { sshTarget, download } from "./ssh.js";
import { islandFill } from "./island.js";
import { lineStart } from "./place.js";
import * as fs from "fs/promises";

/** @typedef {import("gpui-kit").Color} Color */
/** @typedef {Record<string, Color>} Theme theme()'s tokens: the host types them as plain strings, they are #rrggbb colours */
/** @typedef {{ file?: string, on?: string | null, line?: number }} ViewerProps props(): an absolute path, the machine it is on (null: here), and the line to show, from 1 */
/** @typedef {"loading" | "error" | "image" | "markdown" | "code"} Kind what the pane shows */

// An error in the language shown; english: what "Copy the error" says instead, with the command's output.
/** @param {string} key @param {string} english @param {Record<string, unknown>} [vars] @param {string} [output] @returns {Error} */
const fail = (key, english, vars, output) => Object.assign(new Error(tr(key, vars)), { english, output });
// A command stopped at its time limit (124: by hc exec) or that couldn't start, said in this language.
/** @returns {never} */
const noAnswer = () => { throw fail("noAnswer", "no answer in time"); };
/** @param {Promise<import("herdr").ExecResult>} p @returns {Promise<import("herdr").ExecResult>} */
const answered = (p) => p.then((r) => (r.code === 124 ? noAnswer() : r), noAnswer);
/** @param {import("herdr").ExecResult} r @returns {string} */
const lastLine = (r) => r.stderr.trim().split("\n").pop();


// A file in a pane, opened by the file tree or by a click in a terminal (link.js): highlighted text, rendered markdown or an image.
// Props: { file: absolute path, on: machine name or null, line: the line to show, in the source even for markdown }.
/** @type {Record<string, string>} extensions highlighted as another language */
const LANG = { ts: "js", tsx: "js", mts: "js", cts: "js", jsx: "js", mjs: "js", cjs: "js", toml: "yaml", yml: "yaml", jsonc: "json", svelte: "html", vue: "html", htm: "html", sh: "bash", zsh: "bash" };
const IMAGES = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "ico", "svg", "avif"]);
const MARKDOWN = new Set(["md", "markdown", "mdx"]);
/** @param {string} file @returns {string} its extension, lower case ("txt" without a dot) */
const extOf = (file) => (file.includes(".") ? file.split(".").pop().toLowerCase() : "txt");
/** @param {string} name a staged copy's name, "<random>-<ms in base 36>.<ext>" @returns {number} when it was made, ms (NaN for another name) */
const madeAt = (name) => parseInt(name.split(".")[0].split("-").pop(), 36);

export default class FileViewer extends View {
  /**
   * @param {import("gpui-shell").Props | undefined} _p
   * @param {import("gpui-kit").AsyncContext} cx
   */
  init(_p, cx) {
    /** @type {Kind} */
    this.kind = "loading";
    /** @type {string | null} */
    this.error = null;
    /** @type {import("./error-report.js").Failed | null} that error, for "Copy the error" */
    this.failure = null;
    /** @type {string | null} the file's text (code, markdown) */
    this.value = null;
    /** @type {import("gpui-base").EditorState | null} */
    this.code = null;
    /** @type {string | null} the staged picture, relative to the Herdr home */
    this.image = null;
    /** @type {string | null} the staged picture's absolute path, removed on close */
    this.staged = null;
    if (checking()) return;
    this.load(cx);
  }

  /** @param {import("gpui-kit").AsyncContext} cx */
  load(cx) {
    const { file, on, line } = /** @type {ViewerProps} */ (props() ?? {});
    cx.spawn(async (cx) => {
      await loadStrings();
      if (!file) { this.kind = "error"; this.error = tr("noFile"); cx.notify(); return; }
      const ext = extOf(file);
      try {
        if (IMAGES.has(ext) && !line) {
          // image() only takes paths under the Herdr home: copy a local picture there, fetch a remote one
          this.image = await this.stage(file, on, ext);
          this.kind = "image";
        } else {
          /** @type {string | null} */
          let text = null;
          /** @type {string | null} why it can't be read; null: it isn't there */
          let why = null;
          try { text = await readTextFile(file, { on }); } catch (e) { why = String(/** @type {Error} */ (e)?.message ?? e); }
          // macOS keeps Downloads, Documents and Desktop closed to the window app: herdr-core reads them
          if (text === null && !on) {
            const r = await answered(exec("hc", ["exec", "cat", file], { timeout: 60000 }));
            if (r.code === 0) text = r.stdout; else if (why) why = lastLine(r) || why;
          }
          if (text === null) throw why ? fail("readFailed", why, { error: why }) : fail("gone", "the file is no longer there");
          if (text.includes("\0")) throw fail("binary", "binary file");
          this.value = text.length > 400000 ? text.slice(0, 400000) + "\n" + tr("truncated") : text;
          if (MARKDOWN.has(ext) && !line) this.kind = "markdown";
          else {
            const t = /** @type {Theme} */ (theme());
            this.code = EditorState.new({ language: LANG[ext] ?? ext, readonly: true, value: this.value,
              font_family: /** @type {string} */ (settings().font_family), font_size: 12,
              syntax: { keyword: t.ansi5, string: t.ansi2, comment: t.dim, function: t.ansi4, type: t.ansi3, number: t.ansi9, constant: t.ansi6 } });
            this.kind = "code";
            if (line) this.showLine(line, cx);
          }
        }
      } catch (e) { this.kind = "error"; this.error = String(/** @type {Error} */ (e)?.message ?? e); this.failure = thrown(e); }
      cx.notify();
    });
  }

  /**
   * The editor scrolls just enough to show its cursor, so the line would be the last one shown: the first frame is made for
   * a line further down, then the cursor goes up to the right one, already on screen.
   * @param {number} line
   * @param {import("gpui-kit").AsyncContext} cx
   */
  showLine(line, cx) {
    const code = this.code, text = code.value();
    /** @param {number} n */
    const cursor = (n) => { const at = lineStart(text, n); code.set_selected_range({ start: at, end: at }); };
    cursor(line + 15);
    cx.spawn(async (cx) => { await cx.sleep(150); cursor(line); cx.notify(); });
  }

  /**
   * Copies a picture under the Herdr home, where image() can read it.
   * @param {string} file
   * @param {string | null | undefined} on
   * @param {string} ext
   * @returns {Promise<string>} its path, relative to the Herdr home
   */
  async stage(file, on, ext) {
    const dir = `${appHome()}/data/file-viewer`, now = Date.now();
    const rel = `data/file-viewer/${Math.random().toString(36).slice(2, 10)}-${now.toString(36)}.${ext}`, abs = `${appHome()}/${rel}`;
    await fs.mkdir(dir, { recursive: true });
    // copies left by panes that never got to clean up (a crash, a quit): the name ends with when it was made
    fs.readdir(dir).then((names) => Promise.all(names
      .filter((n) => now - madeAt(n) > 86400000)
      .map((n) => fs.unlink(`${dir}/${n}`).catch(() => {})))).catch(() => {});
    this.staged = abs;
    if (!on) {
      // through herdr-core: macOS keeps Downloads, Documents and Desktop closed to the window app
      const r = await answered(exec("hc", ["exec", "cp", "-f", file, abs], { timeout: 60000 }));
      if (r.code !== 0) throw fail("copyFailed", lastLine(r), { error: lastLine(r) }, r.stderr);
      return rel;
    }
    const target = await sshTarget(on);
    if (!target) throw fail("noSshTarget", `no ssh target for ${on}`, { machine: on });
    const r = await answered(download(on, target, file, abs));
    if (r.code !== 0) throw lastLine(r) ? Object.assign(new Error(lastLine(r)), { output: r.stderr }) : fail("scpFailed", "scp failed");
    return rel;
  }

  // The picture's copy goes with its pane.
  /** @returns {Promise<void>} */
  async close() {
    if (this.staged) await fs.unlink(this.staged).catch(() => {});
  }

  render() {
    const t = /** @type {Theme} */ (theme()), { file, line } = /** @type {ViewerProps} */ (props() ?? {});
    /** @param {string} text @param {Color} [color] */
    const note = (text, color) => div().text_size(12.5).text_color(color ?? t.dim).child(text);
    let body;
    if (this.kind === "code") body = Editor.new(this.code).flex_1().min_h(0);
    else if (this.kind === "markdown") body = div().id("fv-md").flex_1().min_h(0).overflow_y_scrollbar().px(16).py(12).child(TextView.markdown("fv-md-text", this.value).selectable(true));
    else if (this.kind === "image") body = div().id("fv-img").flex_1().min_h(0).flex().items_center().justify_center().p(12).overflow_hidden().child(image(this.image).size_full());
    else body = div().p(14).child(this.kind !== "error" ? note(tr("loading"))
      : errorLine(t, "fv-error", note(this.error, t.blocked), this.failure && { where: "File viewer", what: "The file can't be shown", ...this.failure }));
    return v_flex().size_full().min_h(0).bg(islandFill(t.chrome)).text_color(t.foreground)
      .child(div().h(24).flex_none().px(12).flex().items_center().text_size(11).text_color(t.dim).truncate().child(line ? `${file}:${line}` : file ?? ""))
      .child(body);
  }
}
