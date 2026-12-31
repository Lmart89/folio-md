'use strict';

const MarkdownIt = require('markdown-it');
const hljs = require('highlight.js/lib/common');

function toAssetUrl(source) {
  const value = String(source || '').trim();
  if (!value) return '';

  if (value.startsWith('//')) return `https:${value}`;
  if (/^(https?:|data:image\/)/i.test(value)) return value;

  // Block scripts and local file URLs. Relative paths go through the safe asset protocol.
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return '';

  const clean = value
    .split('#')[0]
    .split('?')[0]
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');
  if (!clean) return '';

  let decoded = clean;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    // Keep the raw path when it is not valid URL encoding.
  }

  return `md-asset://local/?p=${encodeURIComponent(decoded)}`;
}

const md = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
  breaks: false,
  highlight(code, language) {
    if (language && hljs.getLanguage(language)) {
      try {
        const highlighted = hljs.highlight(code, {
          language,
          ignoreIllegals: true,
        }).value;
        return `<pre class="hljs"><code>${highlighted}</code></pre>`;
      } catch {
        // Fall through to plain escaped code.
      }
    }
    return `<pre class="hljs"><code>${md.utils.escapeHtml(code)}</code></pre>`;
  },
});

const defaultImageRule = md.renderer.rules.image
  || ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

md.renderer.rules.image = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  token.attrSet('src', toAssetUrl(token.attrGet('src')));
  token.attrSet('loading', 'lazy');
  token.attrSet('decoding', 'async');
  return defaultImageRule(tokens, idx, options, env, self);
};

const defaultLinkOpenRule = md.renderer.rules.link_open
  || ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  const href = token.attrGet('href') || '';
  if (/^(https?:|mailto:)/i.test(href)) {
    token.attrSet('target', '_blank');
    token.attrSet('rel', 'noopener noreferrer');
  }
  return defaultLinkOpenRule(tokens, idx, options, env, self);
};

function renderMarkdown(source) {
  return md.render(source);
}

// Very large files stay readable without blocking the window.
const MAX_HIGHLIGHT_LENGTH = 200000;

function renderCode(source, languageId) {
  const code = String(source ?? '');
  const escaped = md.utils.escapeHtml(code);
  const requested = typeof languageId === 'string' ? languageId : 'plaintext';
  const safeId = /^[a-z0-9-]+$/i.test(requested) ? requested : 'plaintext';

  if (code.length > MAX_HIGHLIGHT_LENGTH || safeId === 'plaintext' || !hljs.getLanguage(safeId)) {
    return `<pre class="hljs code-view"><code class="language-${safeId}">${escaped}</code></pre>`;
  }

  try {
    const highlighted = hljs.highlight(code, {
      language: safeId,
      ignoreIllegals: true,
    }).value;
    return `<pre class="hljs code-view"><code class="language-${safeId}">${highlighted}</code></pre>`;
  } catch {
    return `<pre class="hljs code-view"><code class="language-${safeId}">${escaped}</code></pre>`;
  }
}

module.exports = { renderMarkdown, renderCode };
