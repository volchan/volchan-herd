# File viewer

[Français](file-viewer.fr.md)

The file viewer opens a file read-only in a pane next to the terminal: code with syntax colours, Markdown
rendered, or a picture. It works for files of remote spaces too. It is part of the base setup.

![A TypeScript file and a Markdown file side by side](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/file-viewer-code.png)

## Main gestures

| Gesture | Result |
|---|---|
| Double-click a file in the File tree, or **Enter** | open it in a viewer pane |
| Drop up to 4 files on the tabs | one viewer each |
| **Cmd+Shift+W** (Windows and Linux: **Ctrl+Shift+X**) | close the pane |

Every shortcut of the setup: [Keyboard shortcuts](shortcuts.md).

## Where to find it

There is no button: it opens from other parts of the setup, as a pane split to the right of the focused pane.

- **File tree**: double-click a file, or select it and press **Enter** (the default way to open files). Pictures
  always open here. The tree's right-click menu also has a formatted preview item for Markdown files. A viewer
  already open in the tab is replaced by the new one. See [File tree](filetree.md).
- **Tab strip**: drop up to 4 files from Finder or Explorer on the tabs at the top; each opens in its own viewer
  (viewers already open in that tab are closed first). See [Islands](islands.md#tabs).

Close it like any pane: the **x** in its header, or **Cmd+Shift+W** on macOS (**Ctrl+Shift+X** on Windows and Linux).

## Requirements

- herdr-core (`hc`), installed with Herdr.
- For pictures from a remote machine: `scp` with key-based SSH login to that machine.
- macOS, Linux or Windows.

## Settings

None. The font follows Herdr's terminal font and the colours follow the theme.

## Features

- **Path bar**: the file's full path at the top, dimmed, cut when too long.
- **Code and text**: read-only, in the terminal font, with syntax colours from the theme. The language comes from
  the file extension (TypeScript and JavaScript variants, JSON, YAML, TOML, HTML, Vue, Svelte, shell scripts, and
  every extension the editor knows). Files without an extension are shown as plain text. Text can be selected,
  copied and scrolled.
- **Markdown** (`.md`, `.markdown`, `.mdx`): rendered, selectable and scrollable.
- **Pictures** (png, jpg, jpeg, gif, webp, bmp, ico, svg, avif): fitted in the pane.
- **Large files**: cut after 400,000 characters, with "… (file truncated)" at the end.
- **Remote files**: text is read through Herdr on the space's machine; pictures are copied over `scp` first
  (in SFTP mode, so a name with spaces or shell characters is taken as it is; through the Ports card's connection
  when it is up).
- **Protected folders on macOS**: files in Downloads, Documents or Desktop are read through herdr-core, so they open
  even though the app itself has no access to those folders.
- Picture copies are deleted when the pane closes; leftovers older than a day are cleaned up.

![A picture in the viewer](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/file-viewer-image.png)

### States

- **Loading…** while the file is read.
- **No file**: the pane was opened without a file.
- **This file is no longer available**: the file was moved or deleted.
- **Reading the file failed: …** / **Copying the file failed: …**: the reason follows.
- **No answer in time: open the file again**: the machine took too long.
- **Binary file · no preview**: the file is not text and not a supported picture.
- **scp failed** (or scp's own message): a remote picture could not be copied.
- **No ssh target for {machine}**: Herdr does not know how to reach that machine over SSH.

## Troubleshooting

- **"This file is no longer available"**: the file was renamed, moved or deleted since the viewer opened. Open it
  again from the file tree.
- **"Binary file · no preview"**: archives, compiled files and other binary formats cannot be shown. Open them with
  their own app (file tree right-click menu, or **o** in the tree's preview).
- **"scp failed"** on a remote picture: check that `ssh <machine>` works without a password prompt (key-based login).
- **To send an error to someone**: **Copy the error**, the small icon at the end of its line, copies it with its names
  masked ([how it works](volchan-herd.md#troubleshooting)).
- **The file ends with "… (file truncated)"**: it is larger than 400,000 characters; open it in an editor to see the rest.
