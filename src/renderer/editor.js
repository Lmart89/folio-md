import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, dropCursor, highlightSpecialChars, placeholder } from '@codemirror/view';
import { EditorState, Compartment } from '@codemirror/state';
import { defaultKeymap, history, historyKeymap, indentWithTab, undo as undoCommand, redo as redoCommand, selectAll as selectAllCommand } from '@codemirror/commands';
import { syntaxHighlighting, HighlightStyle, bracketMatching, indentUnit, indentOnInput, StreamLanguage } from '@codemirror/language';
import { searchKeymap, highlightSelectionMatches, openSearchPanel } from '@codemirror/search';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { tags as t } from '@lezer/highlight';

import { cpp } from '@codemirror/lang-cpp';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { json } from '@codemirror/lang-json';
import { html } from '@codemirror/lang-html';
import { xml } from '@codemirror/lang-xml';
import { css } from '@codemirror/lang-css';
import { markdown } from '@codemirror/lang-markdown';
import { yaml } from '@codemirror/lang-yaml';
import { sql } from '@codemirror/lang-sql';
import { java } from '@codemirror/lang-java';
import { go } from '@codemirror/lang-go';
import { rust } from '@codemirror/lang-rust';
import { php } from '@codemirror/lang-php';

import { shell } from '@codemirror/legacy-modes/mode/shell';
import { ruby } from '@codemirror/legacy-modes/mode/ruby';
import { diff } from '@codemirror/legacy-modes/mode/diff';
import { lua } from '@codemirror/legacy-modes/mode/lua';
import { perl } from '@codemirror/legacy-modes/mode/perl';
import { r } from '@codemirror/legacy-modes/mode/r';
import { swift } from '@codemirror/legacy-modes/mode/swift';
import { properties } from '@codemirror/legacy-modes/mode/properties';
import { csharp, kotlin } from '@codemirror/legacy-modes/mode/clike';

// Language id from src/languages.js -> CodeMirror language extension.
function languageSupport(id) {
  switch (id) {
    case 'c':
    case 'cpp':
      return cpp();
    case 'javascript':
      return javascript();
    case 'typescript':
      return javascript({ typescript: true });
    case 'python':
      return python();
    case 'json':
      return json();
    case 'html':
      return html();
    case 'xml':
    case 'svg':
      return xml();
    case 'css':
    case 'scss':
    case 'less':
      return css();
    case 'markdown':
      return markdown();
    case 'yaml':
      return yaml();
    case 'sql':
      return sql();
    case 'java':
      return java();
    case 'go':
      return go();
    case 'rust':
      return rust();
    case 'php':
      return php();
    case 'ruby':
      return StreamLanguage.define(ruby);
    case 'csharp':
      return StreamLanguage.define(csharp);
    case 'kotlin':
      return StreamLanguage.define(kotlin);
    case 'swift':
      return StreamLanguage.define(swift);
    case 'lua':
      return StreamLanguage.define(lua);
    case 'perl':
      return StreamLanguage.define(perl);
    case 'r':
      return StreamLanguage.define(r);
    case 'bash':
      return StreamLanguage.define(shell);
    case 'diff':
      return StreamLanguage.define(diff);
    case 'ini':
      return StreamLanguage.define(properties);
    default:
      return [];
  }
}

const highlightStyle = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword, t.definitionKeyword], color: '#b1441f' },
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], color: '#8a938c', fontStyle: 'italic' },
  { tag: [t.string, t.special(t.string), t.regexp, t.character], color: '#3f7a4e' },
  { tag: [t.number, t.bool, t.null, t.atom, t.literal], color: '#a16207' },
  { tag: [t.typeName, t.className, t.namespace, t.standard(t.typeName)], color: '#2b6a7a' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.function(t.variableName))], color: '#6b4ea3' },
  { tag: [t.propertyName, t.attributeName, t.labelName], color: '#2b6a7a' },
  { tag: [t.tagName], color: '#b1441f' },
  { tag: [t.meta, t.processingInstruction, t.documentMeta, t.annotation], color: '#8a6a2f' },
  { tag: [t.heading], fontWeight: '700', color: '#1b2924' },
  { tag: [t.emphasis], fontStyle: 'italic' },
  { tag: [t.strong], fontWeight: '700' },
  { tag: [t.link, t.url], color: '#a83c1a', textDecoration: 'underline' },
  { tag: [t.invalid], color: '#b91c1c' },
  { tag: [t.operator, t.punctuation, t.bracket, t.separator], color: '#5b675f' },
  { tag: [t.variableName], color: '#2b3631' },
]);

const darkHighlightStyle = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword, t.definitionKeyword], color: '#f08a62' },
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], color: '#7c8a82', fontStyle: 'italic' },
  { tag: [t.string, t.special(t.string), t.regexp, t.character], color: '#a8c98a' },
  { tag: [t.number, t.bool, t.null, t.atom, t.literal], color: '#e9c46a' },
  { tag: [t.typeName, t.className, t.namespace, t.standard(t.typeName)], color: '#6fb3c0' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.function(t.variableName))], color: '#c3a6e8' },
  { tag: [t.propertyName, t.attributeName, t.labelName], color: '#8cc7c0' },
  { tag: [t.tagName], color: '#f08a62' },
  { tag: [t.meta, t.processingInstruction, t.documentMeta, t.annotation], color: '#d4b483' },
  { tag: [t.heading], fontWeight: '700', color: '#f2ede2' },
  { tag: [t.emphasis], fontStyle: 'italic' },
  { tag: [t.strong], fontWeight: '700' },
  { tag: [t.link, t.url], color: '#f0916d', textDecoration: 'underline' },
  { tag: [t.invalid], color: '#ff7a6b' },
  { tag: [t.operator, t.punctuation, t.bracket, t.separator], color: '#9aa6a0' },
  { tag: [t.variableName], color: '#d9ded8' },
]);

const folioTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: 'transparent',
    color: '#2b3631',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '.cm-scroller': {
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--editor-font-size, 14px)',
    lineHeight: '1.78',
    overflow: 'auto',
  },
  '.cm-content': {
    padding: '28px 30px 70px 4px',
    caretColor: '#d5532c',
  },
  '.cm-line': {
    padding: '0 4px',
  },
  '.cm-gutters': {
    padding: '28px 0 0 14px',
    border: '0',
    backgroundColor: 'transparent',
    color: '#b3ab9c',
    fontSize: 'calc(var(--editor-font-size, 14px) * 0.89)',
  },
  '.cm-lineNumbers .cm-gutterElement': {
    padding: '0 10px 0 4px',
    minWidth: '30px',
  },
  '.cm-activeLine': {
    backgroundColor: 'rgba(213, 83, 44, 0.055)',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'transparent',
    color: '#a83c1a',
  },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
    backgroundColor: '#f3c6b4',
  },
  '.cm-cursor, .cm-dropCursor': {
    borderLeftColor: '#d5532c',
    borderLeftWidth: '1.6px',
  },
  '.cm-matchingBracket': {
    backgroundColor: 'rgba(213, 83, 44, 0.14)',
    outline: '1px solid rgba(213, 83, 44, 0.35)',
  },
  '.cm-selectionMatch': {
    backgroundColor: 'rgba(243, 198, 180, 0.55)',
  },
  '.cm-placeholder': {
    color: '#a4aaa2',
  },
  '.cm-panels': {
    backgroundColor: '#f4efe5',
    color: '#2b3631',
  },
  '.cm-panels.cm-panels-bottom': {
    borderTop: '1px solid #e3dacb',
  },
  '.cm-searchMatch': {
    backgroundColor: '#f6de9f',
  },
  '.cm-textfield': {
    border: '1px solid #d6ccbb',
    backgroundColor: '#fffdf8',
    color: '#2b3631',
  },
});

const folioDarkTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: 'transparent',
    color: '#d9ded8',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '.cm-scroller': {
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--editor-font-size, 14px)',
    lineHeight: '1.78',
    overflow: 'auto',
  },
  '.cm-content': {
    padding: '28px 30px 70px 4px',
    caretColor: '#e9764f',
  },
  '.cm-line': {
    padding: '0 4px',
  },
  '.cm-gutters': {
    padding: '28px 0 0 14px',
    border: '0',
    backgroundColor: 'transparent',
    color: '#5e6b64',
    fontSize: 'calc(var(--editor-font-size, 14px) * 0.89)',
  },
  '.cm-lineNumbers .cm-gutterElement': {
    padding: '0 10px 0 4px',
    minWidth: '30px',
  },
  '.cm-activeLine': {
    backgroundColor: 'rgba(240, 138, 98, 0.07)',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'transparent',
    color: '#f0916d',
  },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
    backgroundColor: '#4a3a33',
  },
  '.cm-cursor, .cm-dropCursor': {
    borderLeftColor: '#e9764f',
    borderLeftWidth: '1.6px',
  },
  '.cm-matchingBracket': {
    backgroundColor: 'rgba(240, 138, 98, 0.16)',
    outline: '1px solid rgba(240, 138, 98, 0.4)',
  },
  '.cm-selectionMatch': {
    backgroundColor: 'rgba(240, 138, 98, 0.24)',
  },
  '.cm-placeholder': {
    color: '#6c7972',
  },
  '.cm-panels': {
    backgroundColor: '#202b27',
    color: '#d9ded8',
  },
  '.cm-panels.cm-panels-bottom': {
    borderTop: '1px solid #2c3833',
  },
  '.cm-searchMatch': {
    backgroundColor: '#6b5520',
  },
  '.cm-textfield': {
    border: '1px solid #3a4842',
    backgroundColor: '#161d1a',
    color: '#d9ded8',
  },
  '.cm-button': {
    backgroundColor: '#2a3732',
    backgroundImage: 'none',
    border: '1px solid #3a4842',
    color: '#d9ded8',
  },
}, { dark: true });

function placeholderText(id) {
  return id === 'markdown' ? 'Start writing in Markdown…' : 'Start typing…';
}

export function createEditor({
  parent,
  initialValue = '',
  languageId = 'plaintext',
  dark = false,
  showLineNumbers = true,
  lineWrapping = true,
  spellcheck = true,
  onChange,
  onCursor,
}) {
  const languageSlot = new Compartment();
  const numbersSlot = new Compartment();
  const wrapSlot = new Compartment();
  const spellSlot = new Compartment();
  const themeSlot = new Compartment();
  let silent = false;

  const languageExtensions = (id) => [languageSupport(id), placeholder(placeholderText(id))];
  const numbersExtensions = (on) => (on ? [lineNumbers(), highlightActiveLineGutter()] : []);
  const wrapExtensions = (on) => (on ? EditorView.lineWrapping : []);
  const spellExtensions = (on) => EditorView.contentAttributes.of({
    spellcheck: on ? 'true' : 'false',
    autocapitalize: 'off',
    autocomplete: 'off',
  });
  const themeExtensions = (isDark) => (isDark
    ? [folioDarkTheme, syntaxHighlighting(darkHighlightStyle)]
    : [folioTheme, syntaxHighlighting(highlightStyle)]);

  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: String(initialValue ?? ''),
      extensions: [
        numbersSlot.of(numbersExtensions(Boolean(showLineNumbers))),
        highlightSpecialChars(),
        history(),
        drawSelection(),
        dropCursor(),
        EditorState.allowMultipleSelections.of(true),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        highlightActiveLine(),
        highlightSelectionMatches(),
        wrapSlot.of(wrapExtensions(Boolean(lineWrapping))),
        indentUnit.of('  '),
        EditorState.tabSize.of(2),
        keymap.of([
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...searchKeymap,
          ...historyKeymap,
          indentWithTab,
        ]),
        languageSlot.of(languageExtensions(languageId)),
        spellSlot.of(spellExtensions(Boolean(spellcheck))),
        themeSlot.of(themeExtensions(Boolean(dark))),
        EditorView.updateListener.of((update) => {
          if (silent) return;
          if (update.docChanged) {
            if (onChange) onChange();
          }
          if (update.docChanged || update.selectionSet) {
            if (onCursor) onCursor();
          }
        }),
      ],
    }),
  });

  function getValue() {
    return view.state.doc.toString();
  }

  function setValue(text) {
    silent = true;
    try {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: String(text ?? '') },
        selection: { anchor: 0 },
      });
    } finally {
      silent = false;
    }
    view.scrollDOM.scrollTop = 0;
  }

  function setLanguage(id) {
    view.dispatch({
      effects: languageSlot.reconfigure(languageExtensions(id)),
    });
  }

  function setDark(isDark) {
    view.dispatch({
      effects: themeSlot.reconfigure(themeExtensions(Boolean(isDark))),
    });
  }

  function setLineNumbers(on) {
    view.dispatch({
      effects: numbersSlot.reconfigure(numbersExtensions(Boolean(on))),
    });
  }

  function setLineWrapping(on) {
    view.dispatch({
      effects: wrapSlot.reconfigure(wrapExtensions(Boolean(on))),
    });
  }

  function setSpellcheck(on) {
    view.dispatch({
      effects: spellSlot.reconfigure(spellExtensions(Boolean(on))),
    });
  }

  function getCursor() {
    const head = view.state.selection.main.head;
    const line = view.state.doc.lineAt(head);
    return { line: line.number, column: head - line.from + 1 };
  }

  function focus() {
    view.focus();
  }

  function goToStart() {
    silent = true;
    try {
      view.dispatch({ selection: { anchor: 0 }, scrollIntoView: true });
    } finally {
      silent = false;
    }
    view.scrollDOM.scrollTop = 0;
  }

  function undo() {
    undoCommand(view);
    view.focus();
  }

  function redo() {
    redoCommand(view);
    view.focus();
  }

  function selectAll() {
    selectAllCommand(view);
    view.focus();
  }

  function openSearch() {
    openSearchPanel(view);
  }

  return {
    getValue,
    setValue,
    setLanguage,
    setDark,
    setLineNumbers,
    setLineWrapping,
    setSpellcheck,
    getCursor,
    focus,
    goToStart,
    undo,
    redo,
    selectAll,
    openSearch,
  };
}
