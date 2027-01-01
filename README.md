# Folio MD

A minimal Code & Markdown editor for Windows. The Markdown source and the rendered HTML page sit side by side and update together.

Folio MD is the desktop member of the Folio family. It is separate from Folio Text Editor for Kindle, and it is not affiliated with foliomd.app.

Built with Electron, `markdown-it`, `highlight.js`, and CodeMirror 6.

## Features

- Opens Markdown, code, and plain text files.
- Top menu bar with File, Edit, View, and Settings menus:
  - **File**: New, Open, Save, Save as, Exit.
  - **Edit**: Undo, Redo, Find, Replace, Select all.
  - **View**: show or hide the editor pane, line numbers, word wrap, spell check, and the status bar.
  - **Settings**: Light or Dark theme, editor font size, preview text size, and Reset settings.
- Theme, font sizes, and view options are saved and restored on the next start.
- Three ways to view a file, based on its type:
  - **Markdown**: the editor and the rendered HTML preview sit side by side and update together.
  - **HTML, XHTML, and SVG**: the editor and the rendered web page sit side by side. The page runs its own scripts and loads local CSS, JavaScript, and images from the same folder.
  - **Other code and text files**: only the editor is shown, at full width, with syntax highlighting as you type.
- The editor has line numbers and syntax highlighting for C, C++, JavaScript, TypeScript, Python, JSON, HTML, XML, CSS, Markdown, YAML, SQL, Java, Go, Rust, PHP, Ruby, C#, Kotlin, Swift, Lua, Perl, R, Shell, and Diff.
- Hide the editor (Ctrl+E) to read the preview at full width when a preview is shown. The app remembers your choice.
- Open, new, save, and save as, with a prompt before discarding unsaved changes.
- Local images, tables, lists, quotes, and strikethrough in Markdown.
- Draggable divider between the editor and the preview, with a remembered position.
- Drag and drop any text file onto the window to open it.
- Opens `.md` files from Explorer after installation, in the running app window.
- Raw HTML inside Markdown is shown as text, not rendered, for safety.

## Run from source

Requires Node.js.

```sh
npm install
npm start
```

## Build the Windows installer

```sh
npm run dist
```

The installer is written to `dist/Folio-MD-Setup-1.0.0.exe`. The unpacked app is in `dist/win-unpacked/`.

The installer is not code-signed, so Windows may show a SmartScreen warning.

## Logo

The app icon comes from the Folio mark (`build/folio-mark.svg`). `build/make-icon.ps1` draws it into `build/icon.ico`, `build/icon.png`, and `src/icon.ico`.

## Shortcuts

| Key | Action |
| --- | --- |
| Ctrl+O | Open a file |
| Ctrl+N | New document |
| Ctrl+S | Save |
| Ctrl+Shift+S | Save as |
| Ctrl+E | Hide or show the editor (when a preview is shown) |
| Tab | Indent in the editor |
| Ctrl+F | Find in the editor |
| Ctrl+H | Replace in the editor |
| Ctrl+= / Ctrl+- | Increase or decrease the editor font size |

## Notes

- Markdown previews render the page; HTML-family previews render the page in a sandboxed frame; other text files have no preview.
- Binary files (for example images or programs) are not opened.
- Relative paths resolve from the folder of the open file.
- The window title shows the file name and a dot when there are unsaved changes.

## License

MIT. See [LICENSE](LICENSE).
