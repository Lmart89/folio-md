(() => {
  'use strict';

  const api = window.studio;
  const $ = (id) => document.getElementById(id);

  const els = {
    welcome: $('welcome'),
    workspace: $('workspace'),
    docChip: $('docChip'),
    docName: $('docName'),
    dirtyDot: $('dirtyDot'),
    newBtn: $('newBtn'),
    openBtn: $('openBtn'),
    saveBtn: $('saveBtn'),
    saveAsBtn: $('saveAsBtn'),
    editorToggleBtn: $('editorToggleBtn'),
    editorToggleLabel: $('editorToggleLabel'),
    welcomeOpenBtn: $('welcomeOpenBtn'),
    welcomeNewBtn: $('welcomeNewBtn'),
    editor: $('editor'),
    preview: $('preview'),
    pageFrame: $('pageFrame'),
    previewScroll: $('previewScroll'),
    previewEmpty: $('previewEmpty'),
    divider: $('divider'),
    positionInfo: $('positionInfo'),
    positionSep: $('positionSep'),
    wordInfo: $('wordInfo'),
    wordSep: $('wordSep'),
    fileState: $('fileState'),
    editorBadge: $('editorBadge'),
    editorMeta: $('editorMeta'),
    previewBadge: $('previewBadge'),
    previewMetaLabel: $('previewMetaLabel'),
    docLanguage: $('docLanguage'),
    dropOverlay: $('dropOverlay'),
    toast: $('toast'),
    menubar: $('menubar'),
    app: document.querySelector('.app'),
  };

  const DEFAULT_LANGUAGE = Object.freeze({ id: 'markdown', name: 'Markdown', badge: 'MD', markdown: true, preview: 'markdown' });

  const SETTINGS_KEY = 'foliomd.settings';
  const DEFAULT_SETTINGS = Object.freeze({
    theme: 'light',
    editorFont: 'medium',
    previewFont: 'medium',
    lineNumbers: true,
    lineWrap: true,
    spellcheck: true,
    statusBar: true,
  });
  const EDITOR_FONT_SIZES = { small: '12.5px', medium: '14px', large: '16.5px' };
  const PREVIEW_FONT_SIZES = { small: '15px', medium: '16.5px', large: '18.5px' };

  function loadSettings() {
    const result = { ...DEFAULT_SETTINGS };
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (!raw) return result;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return result;
      if (saved.theme === 'light' || saved.theme === 'dark') result.theme = saved.theme;
      if (EDITOR_FONT_SIZES[saved.editorFont]) result.editorFont = saved.editorFont;
      if (PREVIEW_FONT_SIZES[saved.previewFont]) result.previewFont = saved.previewFont;
      for (const key of ['lineNumbers', 'lineWrap', 'spellcheck', 'statusBar']) {
        if (typeof saved[key] === 'boolean') result[key] = saved[key];
      }
    } catch {
      // Use the default settings.
    }
    return result;
  }

  const settings = loadSettings();

  const state = {
    path: null,
    name: 'Untitled.md',
    savedContent: '',
    hasDoc: false,
    dirty: false,
    editorVisible: true,
    language: DEFAULT_LANGUAGE,
  };

  let editor = null;
  let previewTimer = null;
  let previewSeq = 0;
  let toastTimer = null;
  let closePending = false;
  let openPending = false;
  let dragDepth = 0;

  if (!api) {
    els.fileState.textContent = 'Preload bridge is not available';
    return;
  }

  if (window.FolioEditor && typeof window.FolioEditor.createEditor === 'function') {
    editor = window.FolioEditor.createEditor({
      parent: els.editor,
      initialValue: '',
      languageId: DEFAULT_LANGUAGE.id,
      dark: settings.theme === 'dark',
      showLineNumbers: settings.lineNumbers,
      lineWrapping: settings.lineWrap,
      spellcheck: settings.spellcheck,
      onChange: handleEditorChange,
      onCursor: updateCursor,
    });
  } else {
    showToast('Editor engine is not available.', 'error');
  }

  /* ---------- Small UI helpers ---------- */

  function showToast(message, type = 'success') {
    window.clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.classList.toggle('error', type === 'error');
    els.toast.classList.add('show');
    toastTimer = window.setTimeout(() => {
      els.toast.classList.remove('show');
    }, 2800);
  }

  function pluralize(count, singular, plural) {
    return count === 1 ? singular : plural;
  }

  /* ---------- Chrome: chip, title, status ---------- */

  function updateChrome() {
    els.docChip.hidden = !state.hasDoc;
    els.docName.textContent = state.name;
    els.docName.title = state.path || state.name;
    els.dirtyDot.hidden = !state.dirty;

    els.saveBtn.disabled = !state.hasDoc;
    els.saveAsBtn.disabled = !state.hasDoc;

    const lang = state.language;
    const hasPreview = lang.preview !== 'none';
    const editorShown = !hasPreview || state.editorVisible;

    els.welcome.hidden = state.hasDoc;
    els.workspace.hidden = !state.hasDoc;
    els.workspace.classList.toggle('preview-hidden', !hasPreview);
    els.workspace.classList.toggle('editor-hidden', !editorShown);

    els.editorToggleBtn.hidden = !hasPreview;
    els.editorToggleBtn.setAttribute('aria-pressed', String(!state.editorVisible));
    els.editorToggleLabel.textContent = state.editorVisible ? 'Hide editor' : 'Show editor';
    els.editorToggleBtn.title = state.editorVisible ? 'Hide editor (Ctrl+E)' : 'Show editor (Ctrl+E)';

    els.editorBadge.textContent = lang.badge;
    els.editorMeta.textContent = lang.markdown ? 'Markdown source' : `${lang.name} source`;
    els.previewBadge.textContent = lang.markdown ? 'HTML' : lang.badge;
    els.previewMetaLabel.textContent = lang.markdown ? 'Updates as you type' : 'Rendered as you type';
    els.docLanguage.textContent = lang.name;

    const title = `${state.name}${state.dirty ? ' •' : ''} — Folio MD`;
    document.title = title;
    api.setTitle(title);
    api.setDirty(state.dirty);
    syncMenu();
  }

  function updateFileState() {
    if (!state.hasDoc) {
      els.fileState.textContent = 'No file open';
      els.fileState.classList.remove('dirty');
    } else if (state.dirty) {
      els.fileState.textContent = 'Unsaved changes';
      els.fileState.classList.add('dirty');
    } else {
      els.fileState.textContent = state.path ? 'All changes saved' : 'New document';
      els.fileState.classList.remove('dirty');
    }
  }

  function updateCursor() {
    if (!editor) return;
    const { line, column } = editor.getCursor();
    els.positionInfo.textContent = `Ln ${line}, Col ${column}`;
  }

  function updateWordCount() {
    if (!editor) return;
    const value = editor.getValue();
    const text = value.trim();
    const words = text ? text.split(/\s+/).length : 0;
    const chars = value.length;
    els.wordInfo.textContent = `${words.toLocaleString()} ${pluralize(words, 'word', 'words')} · ${chars.toLocaleString()} ${pluralize(chars, 'character', 'characters')}`;
  }

  function updateStatus() {
    const visible = state.hasDoc;
    els.positionInfo.hidden = !visible;
    els.positionSep.hidden = !visible;
    els.wordInfo.hidden = !visible;
    els.wordSep.hidden = !visible;

    if (visible) {
      updateCursor();
      updateWordCount();
    }
    updateFileState();
  }

  /* ---------- Preview ---------- */

  function showPageFrame(src) {
    if (src) {
      els.pageFrame.hidden = false;
      els.pageFrame.src = src;
    } else {
      els.pageFrame.hidden = true;
      els.pageFrame.removeAttribute('src');
    }
  }

  function renderPreviewNow() {
    window.clearTimeout(previewTimer);
    previewTimer = null;
    previewSeq += 1;
    const seq = previewSeq;

    if (!editor) return;
    const source = editor.getValue();
    const empty = source.trim().length === 0;
    const mode = state.language.preview;

    if (mode === 'none') {
      els.preview.innerHTML = '';
      els.pageFrame.hidden = true;
      els.pageFrame.removeAttribute('src');
      els.previewEmpty.hidden = true;
      els.previewScroll.classList.remove('page-mode');
      return;
    }

    if (mode === 'markdown') {
      els.previewScroll.classList.remove('page-mode');
      els.preview.hidden = false;
      showPageFrame('');
      els.preview.innerHTML = empty ? '' : api.renderMarkdown(source);
      els.previewEmpty.hidden = !empty;
      return;
    }

    // Web page file: render the result in a sandboxed frame.
    els.previewScroll.classList.add('page-mode');
    els.preview.hidden = true;
    els.preview.innerHTML = '';
    els.previewEmpty.hidden = !empty;

    if (empty) {
      showPageFrame('');
      return;
    }

    api.setPagePreview(source).then(() => {
      if (seq !== previewSeq) return;
      showPageFrame(`page-preview://local/__doc__?t=${seq}`);
    }).catch(() => {
      if (seq === previewSeq) showPageFrame('');
    });
  }

  function schedulePreview() {
    window.clearTimeout(previewTimer);
    previewTimer = window.setTimeout(renderPreviewNow, 40);
  }

  /* ---------- Editor change flow ---------- */

  function refreshDirtyState() {
    if (!editor) return;
    const dirty = state.hasDoc && editor.getValue() !== state.savedContent;
    if (dirty !== state.dirty) {
      state.dirty = dirty;
      updateChrome();
      updateFileState();
    }
  }

  function handleEditorChange() {
    refreshDirtyState();
    updateStatus();
    schedulePreview();
  }

  /* ---------- Document lifecycle ---------- */

  function applyDocument(file) {
    state.path = file.path;
    state.name = file.name;
    state.savedContent = file.content;
    state.hasDoc = true;
    state.dirty = false;
    state.language = file.language || DEFAULT_LANGUAGE;

    editor.setLanguage(state.language.id);
    editor.setValue(file.content);
    els.previewScroll.scrollTop = 0;

    updateChrome();
    updateStatus();
    renderPreviewNow();

    editor.focus();
    editor.goToStart();
    updateCursor();
  }

  async function saveFile() {
    if (!state.hasDoc) return false;

    const content = editor.getValue();
    let result;

    if (state.path) {
      result = await api.save(state.path, content);
    } else {
      result = await api.saveAs(content, state.name || 'Untitled.md');
    }

    if (result.canceled) return false;
    if (result.error) {
      showToast(`Could not save the file: ${result.error}`, 'error');
      return false;
    }

    const previousPath = state.path;
    state.path = result.file.path;
    state.name = result.file.name;
    state.savedContent = content;
    state.dirty = editor.getValue() !== content;
    if (result.file.language) state.language = result.file.language;
    editor.setLanguage(state.language.id);

    updateChrome();
    updateStatus();

    if (state.path !== previousPath) {
      renderPreviewNow();
    }
    showToast(`Saved ${state.name}`);
    return true;
  }

  async function saveFileAs() {
    if (!state.hasDoc) return false;

    const content = editor.getValue();
    const result = await api.saveAs(content, state.name || 'Untitled.md');

    if (result.canceled) return false;
    if (result.error) {
      showToast(`Could not save the file: ${result.error}`, 'error');
      return false;
    }

    state.path = result.file.path;
    state.name = result.file.name;
    state.savedContent = content;
    state.dirty = editor.getValue() !== content;
    if (result.file.language) state.language = result.file.language;
    editor.setLanguage(state.language.id);

    updateChrome();
    updateStatus();
    renderPreviewNow();
    showToast(`Saved ${state.name}`);
    return true;
  }

  async function confirmLeave() {
    if (!state.hasDoc || !state.dirty) return true;

    const choice = await api.confirmDiscard(state.name || 'Untitled.md');
    if (choice === 'cancel') return false;
    if (choice === 'save') return saveFile();
    return true;
  }

  async function newDocument() {
    if (closePending || openPending) return;
    if (!(await confirmLeave())) return;

    state.path = null;
    state.name = 'Untitled.md';
    state.savedContent = '';
    state.hasDoc = true;
    state.dirty = false;
    state.language = DEFAULT_LANGUAGE;

    editor.setLanguage(state.language.id);
    editor.setValue('');
    els.previewScroll.scrollTop = 0;

    updateChrome();
    updateStatus();
    renderPreviewNow();
    editor.focus();
  }

  async function openFromDialog() {
    if (closePending || openPending) return;
    openPending = true;
    try {
      if (!(await confirmLeave())) return;

      const result = await api.openDialog();
      if (result.canceled) return;
      if (result.error) {
        showToast(`Could not open the file: ${result.error}`, 'error');
        return;
      }
      applyDocument(result.file);
    } finally {
      openPending = false;
    }
  }

  async function openExternalPath(filePath, { confirmFirst = true } = {}) {
    if (!filePath || closePending || openPending) return;
    openPending = true;
    try {
      if (confirmFirst && !(await confirmLeave())) return;

      const result = await api.openPath(filePath);
      if (result.canceled) return;
      if (result.error) {
        showToast(`Could not open the file: ${result.error}`, 'error');
        return;
      }
      applyDocument(result.file);
    } finally {
      openPending = false;
    }
  }

  /* ---------- Events: file actions ---------- */

  /* ---------- Settings and menu bar ---------- */

  function saveSettings() {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Settings still apply for this session.
    }
  }

  function applySettings() {
    const root = document.documentElement;
    root.dataset.theme = settings.theme === 'dark' ? 'dark' : 'light';
    root.style.setProperty('--editor-font-size', EDITOR_FONT_SIZES[settings.editorFont] || EDITOR_FONT_SIZES.medium);
    root.style.setProperty('--preview-font-size', PREVIEW_FONT_SIZES[settings.previewFont] || PREVIEW_FONT_SIZES.medium);
    if (els.app) els.app.classList.toggle('statusbar-hidden', !settings.statusBar);
    if (editor) {
      editor.setDark(settings.theme === 'dark');
      editor.setLineNumbers(settings.lineNumbers);
      editor.setLineWrapping(settings.lineWrap);
      editor.setSpellcheck(settings.spellcheck);
    }
    syncMenu();
  }

  function syncMenu() {
    if (!els.menubar) return;

    els.menubar.querySelectorAll('[data-setting]').forEach((item) => {
      const key = item.dataset.setting;
      const checked = item.dataset.value !== undefined
        ? settings[key] === item.dataset.value
        : Boolean(settings[key]);
      item.classList.toggle('checked', checked);
      item.setAttribute('aria-checked', String(checked));
    });

    const editorItem = els.menubar.querySelector('[data-command="toggleEditor"]');
    if (editorItem) {
      const hasPreview = state.hasDoc && state.language.preview !== 'none';
      const shown = hasPreview && state.editorVisible;
      editorItem.disabled = !hasPreview;
      editorItem.classList.toggle('checked', shown);
      editorItem.setAttribute('aria-checked', String(shown));
    }

    const needsDoc = ['save', 'saveAs', 'undo', 'redo', 'find', 'replace', 'selectAll'];
    els.menubar.querySelectorAll('.menu-item[data-command]').forEach((item) => {
      if (needsDoc.includes(item.dataset.command)) {
        item.disabled = !state.hasDoc;
      }
    });
  }

  function closeMenus() {
    if (!els.menubar) return;
    els.menubar.querySelectorAll('.menu.open').forEach((menu) => {
      menu.classList.remove('open');
      const label = menu.querySelector('.menu-label');
      if (label) label.setAttribute('aria-expanded', 'false');
    });
  }

  function runMenuCommand(item) {
    const setting = item.dataset.setting;
    if (setting) {
      if (item.dataset.value !== undefined) settings[setting] = item.dataset.value;
      else settings[setting] = !settings[setting];
      saveSettings();
      applySettings();
      return;
    }

    switch (item.dataset.command) {
      case 'new':
        newDocument();
        break;
      case 'open':
        openFromDialog();
        break;
      case 'save':
        saveFile();
        break;
      case 'saveAs':
        saveFileAs();
        break;
      case 'exit':
        tryClose();
        break;
      case 'undo':
        if (editor && state.hasDoc) editor.undo();
        break;
      case 'redo':
        if (editor && state.hasDoc) editor.redo();
        break;
      case 'find':
      case 'replace':
        if (editor && state.hasDoc) editor.openSearch();
        break;
      case 'selectAll':
        if (editor && state.hasDoc) editor.selectAll();
        break;
      case 'toggleEditor':
        if (state.hasDoc && state.language.preview !== 'none') setEditorVisible(!state.editorVisible);
        break;
      case 'resetSettings':
        Object.assign(settings, DEFAULT_SETTINGS);
        saveSettings();
        applySettings();
        showToast('Settings reset to defaults');
        break;
      default:
        break;
    }
  }

  if (els.menubar) {
    els.menubar.addEventListener('click', (event) => {
      const label = event.target.closest('.menu-label');
      if (label) {
        const menu = label.closest('.menu');
        const wasOpen = menu.classList.contains('open');
        closeMenus();
        if (!wasOpen) {
          menu.classList.add('open');
          label.setAttribute('aria-expanded', 'true');
        }
        return;
      }

      const item = event.target.closest('.menu-item');
      if (item && !item.disabled) {
        runMenuCommand(item);
        closeMenus();
      }
    });

    els.menubar.addEventListener('mouseover', (event) => {
      if (!els.menubar.querySelector('.menu.open')) return;
      const label = event.target.closest('.menu-label');
      if (!label) return;
      const menu = label.closest('.menu');
      if (menu.classList.contains('open')) return;
      closeMenus();
      menu.classList.add('open');
      label.setAttribute('aria-expanded', 'true');
    });

    els.menubar.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeMenus();
      }
    });

    document.addEventListener('pointerdown', (event) => {
      if (!els.menubar.contains(event.target)) closeMenus();
    });
  }

  els.newBtn.addEventListener('click', newDocument);
  els.welcomeNewBtn.addEventListener('click', newDocument);
  els.openBtn.addEventListener('click', openFromDialog);
  els.welcomeOpenBtn.addEventListener('click', openFromDialog);
  els.saveBtn.addEventListener('click', saveFile);
  els.saveAsBtn.addEventListener('click', saveFileAs);

  document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;

    const key = event.key.toLowerCase();
    if (key === 's') {
      event.preventDefault();
      if (!state.hasDoc) return;
      if (event.shiftKey) saveFileAs();
      else saveFile();
    } else if (key === 'o') {
      event.preventDefault();
      openFromDialog();
    } else if (key === 'n') {
      event.preventDefault();
      newDocument();
    } else if (key === 'e' && !event.shiftKey) {
      event.preventDefault();
      if (state.hasDoc && state.language.preview !== 'none') setEditorVisible(!state.editorVisible);
    } else if ((key === 'f' || key === 'h') && !event.shiftKey) {
      event.preventDefault();
      if (editor && state.hasDoc) editor.openSearch();
    } else if (key === '=' || key === '+') {
      event.preventDefault();
      stepEditorFont(1);
    } else if (key === '-') {
      event.preventDefault();
      stepEditorFont(-1);
    }
  });

  function stepEditorFont(direction) {
    const order = ['small', 'medium', 'large'];
    const index = order.indexOf(settings.editorFont);
    const next = order[Math.min(order.length - 1, Math.max(0, (index < 0 ? 1 : index) + direction))];
    if (next !== settings.editorFont) {
      settings.editorFont = next;
      saveSettings();
      applySettings();
    }
  }

  /* ---------- Events: preview links ---------- */

  els.preview.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link) return;

    event.preventDefault();
    const href = link.getAttribute('href') || '';
    if (/^(https?:|mailto:)/i.test(href)) {
      api.openExternal(href);
    } else if (href.startsWith('#')) {
      const target = document.getElementById(decodeURIComponent(href.slice(1)));
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      showToast('Only web links and in-page links open from the preview.');
    }
  });

  /* ---------- Events: split divider ---------- */

  const workspace = els.workspace;

  function setSplitPercent(percent, persist = true) {
    const clamped = Math.min(72, Math.max(28, percent));
    workspace.style.setProperty('--editor-width', `${clamped}%`);
    els.divider.setAttribute('aria-valuenow', String(Math.round(clamped)));
    if (persist) {
      try {
        window.localStorage.setItem('foliomd.split', String(clamped));
      } catch {
        // The split still works without saved preferences.
      }
    }
  }

  function restoreSplit() {
    try {
      const saved = Number(window.localStorage.getItem('foliomd.split'));
      if (Number.isFinite(saved) && saved >= 28 && saved <= 72) {
        setSplitPercent(saved, false);
      }
    } catch {
      // Use the default split.
    }
  }

  let dragging = false;

  function splitFromPointer(event) {
    const rect = workspace.getBoundingClientRect();
    if (rect.width <= 0) return;
    setSplitPercent(((event.clientX - rect.left) / rect.width) * 100, false);
  }

  els.divider.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    dragging = true;
    els.divider.classList.add('dragging');
    els.divider.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  els.divider.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    splitFromPointer(event);
  });

  function endDrag(event) {
    if (!dragging) return;
    dragging = false;
    els.divider.classList.remove('dragging');
    if (els.divider.hasPointerCapture(event.pointerId)) {
      els.divider.releasePointerCapture(event.pointerId);
    }
    const current = Number(els.divider.getAttribute('aria-valuenow')) || 50;
    setSplitPercent(current, true);
  }

  els.divider.addEventListener('pointerup', endDrag);
  els.divider.addEventListener('pointercancel', endDrag);

  els.divider.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const current = Number(els.divider.getAttribute('aria-valuenow')) || 50;
    setSplitPercent(current + (event.key === 'ArrowRight' ? 2 : -2));
  });

  /* ---------- Events: window and second-instance messages ---------- */

  async function tryClose() {
    if (closePending) return;
    closePending = true;
    try {
      if (await confirmLeave()) {
        api.closeWindow();
      }
    } finally {
      closePending = false;
    }
  }

  api.onRequestClose(() => {
    tryClose();
  });

  api.onOpenPath((filePath) => {
    openExternalPath(filePath);
  });

  /* ---------- Events: drag and drop ---------- */

  function hasDraggedFiles(event) {
    const types = event.dataTransfer && event.dataTransfer.types;
    if (!types) return false;
    return Array.from(types).includes('Files');
  }

  window.addEventListener('dragenter', (event) => {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    dragDepth += 1;
    els.dropOverlay.hidden = false;
  });

  window.addEventListener('dragover', (event) => {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    els.dropOverlay.hidden = false;
  });

  window.addEventListener('dragleave', (event) => {
    if (!hasDraggedFiles(event)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) els.dropOverlay.hidden = true;
  });

  window.addEventListener('drop', async (event) => {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    dragDepth = 0;
    els.dropOverlay.hidden = true;

    const file = event.dataTransfer.files && event.dataTransfer.files[0];
    if (!file) return;

    const filePath = api.pathForFile(file);
    if (!filePath) {
      showToast('Could not read the dropped file path.', 'error');
      return;
    }
    await openExternalPath(filePath);
  });

  /* ---------- Editor visibility toggle ---------- */

  function setEditorVisible(visible, persist = true) {
    state.editorVisible = visible;
    updateChrome();
    updateStatus();
    if (persist) {
      try {
        window.localStorage.setItem('foliomd.editorVisible', visible ? '1' : '0');
      } catch {
        // The toggle still works without saved preferences.
      }
    }
    if (visible && state.hasDoc && editor) {
      editor.focus();
    }
  }

  function restoreEditorVisibility() {
    try {
      const saved = window.localStorage.getItem('foliomd.editorVisible');
      if (saved === '0') state.editorVisible = false;
    } catch {
      // Keep both panes visible.
    }
  }

  els.editorToggleBtn.addEventListener('click', () => {
    setEditorVisible(!state.editorVisible);
  });

  /* ---------- Start ---------- */

  restoreSplit();
  restoreEditorVisibility();
  applySettings();
  updateChrome();
  updateStatus();

  api.getLaunchFile().then((filePath) => {
    if (filePath) openExternalPath(filePath, { confirmFirst: false });
  }).catch(() => {
    // Start on the welcome screen if launch arguments cannot be read.
  });
})();
