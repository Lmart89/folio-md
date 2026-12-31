'use strict';

const path = require('node:path');

// Extension -> [highlight.js language id, display name, short badge]
const EXTENSION_LANGUAGES = {
  // Markdown
  md: ['markdown', 'Markdown', 'MD'],
  markdown: ['markdown', 'Markdown', 'MD'],
  mdown: ['markdown', 'Markdown', 'MD'],
  mkd: ['markdown', 'Markdown', 'MD'],
  mdwn: ['markdown', 'Markdown', 'MD'],
  mdtxt: ['markdown', 'Markdown', 'MD'],
  mdtext: ['markdown', 'Markdown', 'MD'],

  // C and C++
  c: ['c', 'C', 'C'],
  h: ['c', 'C', 'C'],
  cpp: ['cpp', 'C++', 'C++'],
  cc: ['cpp', 'C++', 'C++'],
  cxx: ['cpp', 'C++', 'C++'],
  hpp: ['cpp', 'C++', 'C++'],
  hh: ['cpp', 'C++', 'C++'],
  hxx: ['cpp', 'C++', 'C++'],

  // JavaScript and TypeScript
  js: ['javascript', 'JavaScript', 'JS'],
  mjs: ['javascript', 'JavaScript', 'JS'],
  cjs: ['javascript', 'JavaScript', 'JS'],
  jsx: ['javascript', 'JavaScript', 'JS'],
  ts: ['typescript', 'TypeScript', 'TS'],
  tsx: ['typescript', 'TypeScript', 'TS'],

  // Python
  py: ['python', 'Python', 'PY'],

  // Web and data
  json: ['json', 'JSON', 'JSON'],
  html: ['html', 'HTML', 'HTML'],
  htm: ['html', 'HTML', 'HTML'],
  xhtml: ['html', 'XHTML', 'HTML'],
  xml: ['xml', 'XML', 'XML'],
  svg: ['xml', 'SVG', 'SVG'],
  css: ['css', 'CSS', 'CSS'],
  scss: ['scss', 'SCSS', 'SCSS'],
  less: ['less', 'Less', 'LESS'],
  yml: ['yaml', 'YAML', 'YAML'],
  yaml: ['yaml', 'YAML', 'YAML'],
  ini: ['ini', 'INI', 'INI'],
  cfg: ['ini', 'INI', 'INI'],
  conf: ['ini', 'INI', 'INI'],
  sql: ['sql', 'SQL', 'SQL'],

  // Other common languages
  java: ['java', 'Java', 'JAVA'],
  cs: ['csharp', 'C#', 'C#'],
  go: ['go', 'Go', 'GO'],
  rs: ['rust', 'Rust', 'RS'],
  rb: ['ruby', 'Ruby', 'RB'],
  php: ['php', 'PHP', 'PHP'],
  swift: ['swift', 'Swift', 'SWIFT'],
  kt: ['kotlin', 'Kotlin', 'KT'],
  kts: ['kotlin', 'Kotlin', 'KT'],
  lua: ['lua', 'Lua', 'LUA'],
  pl: ['perl', 'Perl', 'PL'],
  r: ['r', 'R', 'R'],
  sh: ['bash', 'Shell', 'SH'],
  bash: ['bash', 'Bash', 'SH'],
  zsh: ['bash', 'Shell', 'SH'],
  diff: ['diff', 'Diff', 'DIFF'],
  patch: ['diff', 'Diff', 'DIFF'],

  // Plain text
  txt: ['plaintext', 'Plain text', 'TXT'],
  text: ['plaintext', 'Plain text', 'TXT'],
  log: ['plaintext', 'Plain text', 'TXT'],
};

const PLAIN_TEXT = Object.freeze({ id: 'plaintext', name: 'Plain text', badge: 'TXT', markdown: false, preview: 'none' });

// Web page files: shown as a rendered page beside the editor, like Markdown.
const PAGE_EXTENSIONS = new Set(['html', 'htm', 'xhtml', 'svg']);

// Extensions without the dot, for the Open and Save dialogs.
const TEXT_EXTENSIONS = Object.keys(EXTENSION_LANGUAGES);

function detectLanguage(filePath) {
  const ext = path.extname(String(filePath || '')).toLowerCase().replace(/^\./, '');
  const entry = EXTENSION_LANGUAGES[ext];
  if (!entry) return { ...PLAIN_TEXT };
  const [id, name, badge] = entry;
  const markdown = id === 'markdown';
  let preview = 'none';
  if (markdown) preview = 'markdown';
  else if (PAGE_EXTENSIONS.has(ext)) preview = 'page';
  return { id, name, badge, markdown, preview };
}

module.exports = { detectLanguage, TEXT_EXTENSIONS };
