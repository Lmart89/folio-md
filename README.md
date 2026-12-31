# Folio MD

A minimal Code & Markdown editor for Windows. The Markdown source and the rendered HTML page sit side by side and update together.

Folio MD is the desktop member of the Folio family. It is separate from Folio Text Editor for Kindle, and it is not affiliated with foliomd.app.

Built with Electron, `markdown-it`, and `highlight.js`.

## Features

- Side-by-side view: Markdown editor on the left, live HTML preview on the right.
- Hide the editor (Ctrl+E) to read the preview at full width. The app remembers your choice.
- Open, new, save, and save as, with a prompt before discarding unsaved changes.
- Live preview as you type, with syntax highlighting for code blocks.
- Local images, tables, lists, quotes, and strikethrough.
- Draggable divider between the editor and the preview, with a remembered position.
- Drag and drop a `.md` file onto the window to open it.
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
| Ctrl+O | Open a Markdown file |
| Ctrl+N | New document |
| Ctrl+S | Save |
| Ctrl+Shift+S | Save as |
| Ctrl+E | Hide or show the editor |
| Tab | Insert two spaces in the editor |

## Notes

- Relative image paths resolve from the folder of the open Markdown file.
- The window title shows the file name and a dot when there are unsaved changes.

## License

MIT. See [LICENSE](LICENSE).
