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
  };

  const DEFAULT_LANGUAGE = Object.freeze({ id: 'markdown', name: 'Markdown', badge: 'MD', markdown: true });

  const state = {
    path: null,
    name: 'Untitled.md',
    savedContent: '',
    hasDoc: false,
    dirty: false,
    editorVisible: true,
    language: DEFAULT_LANGUAGE,
  };

  let previewTimer = null;
  let toastTimer = null;
  let closePending = false;
  let openPending = false;
  let dragDepth = 0;

  if (!api) {
    els.fileState.textContent = 'Preload bridge is not available';
    return;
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

    els.welcome.hidden = state.hasDoc;
    els.workspace.hidden = !state.hasDoc;
    els.workspace.classList.toggle('editor-hidden', !state.editorVisible);

    els.editorToggleBtn.setAttribute('aria-pressed', String(!state.editorVisible));
    els.editorToggleLabel.textContent = state.editorVisible ? 'Hide editor' : 'Show editor';
    els.editorToggleBtn.title = state.editorVisible ? 'Hide editor (Ctrl+E)' : 'Show editor (Ctrl+E)';

    const lang = state.language;
    els.editorBadge.textContent = lang.badge;
    els.editorMeta.textContent = lang.markdown ? 'Markdown source' : `${lang.name} source`;
    els.previewBadge.textContent = lang.markdown ? 'HTML' : lang.badge;
    els.previewMetaLabel.textContent = lang.markdown ? 'Updates as you type' : 'Highlighted as you type';
    els.docLanguage.textContent = lang.name;

    const title = `${state.name}${state.dirty ? ' •' : ''} — Folio MD`;
    document.title = title;
    api.setTitle(title);
    api.setDirty(state.dirty);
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
    const value = els.editor.value;
    const position = els.editor.selectionStart;
    const lines = value.slice(0, position).split('\n');
    const line = lines.length;
    const column = lines[lines.length - 1].length + 1;
    els.positionInfo.textContent = `Ln ${line}, Col ${column}`;
  }

  function updateWordCount() {
    const text = els.editor.value.trim();
    const words = text ? text.split(/\s+/).length : 0;
    const chars = els.editor.value.length;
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

  function renderPreviewNow() {
    window.clearTimeout(previewTimer);
    previewTimer = null;

    const source = els.editor.value;
    const empty = source.trim().length === 0;
    if (empty) {
      els.preview.innerHTML = '';
    } else if (state.language.markdown) {
      els.preview.innerHTML = api.renderMarkdown(source);
    } else {
      els.preview.innerHTML = api.renderCode(source, state.language.id);
    }
    els.previewEmpty.hidden = !empty;
  }

  function schedulePreview() {
    window.clearTimeout(previewTimer);
    previewTimer = window.setTimeout(renderPreviewNow, 40);
  }

  /* ---------- Editor change flow ---------- */

  function refreshDirtyState() {
    const dirty = state.hasDoc && els.editor.value !== state.savedContent;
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

    els.editor.value = file.content;
    els.editor.scrollTop = 0;
    els.previewScroll.scrollTop = 0;

    updateChrome();
    updateStatus();
    renderPreviewNow();

    els.editor.focus({ preventScroll: true });
    els.editor.setSelectionRange(0, 0);
    updateCursor();
  }

  async function saveFile() {
    if (!state.hasDoc) return false;

    const content = els.editor.value;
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
    state.dirty = els.editor.value !== content;
    if (result.file.language) state.language = result.file.language;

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

    const content = els.editor.value;
    const result = await api.saveAs(content, state.name || 'Untitled.md');

    if (result.canceled) return false;
    if (result.error) {
      showToast(`Could not save the file: ${result.error}`, 'error');
      return false;
    }

    state.path = result.file.path;
    state.name = result.file.name;
    state.savedContent = content;
    state.dirty = els.editor.value !== content;
    if (result.file.language) state.language = result.file.language;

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

    els.editor.value = '';
    els.editor.scrollTop = 0;
    els.previewScroll.scrollTop = 0;

    updateChrome();
    updateStatus();
    renderPreviewNow();
    els.editor.focus();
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

  els.newBtn.addEventListener('click', newDocument);
  els.welcomeNewBtn.addEventListener('click', newDocument);
  els.openBtn.addEventListener('click', openFromDialog);
  els.welcomeOpenBtn.addEventListener('click', openFromDialog);
  els.saveBtn.addEventListener('click', saveFile);
  els.saveAsBtn.addEventListener('click', saveFileAs);

  els.editor.addEventListener('input', handleEditorChange);
  els.editor.addEventListener('keyup', updateCursor);
  els.editor.addEventListener('click', updateCursor);
  els.editor.addEventListener('select', updateCursor);

  els.editor.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;

    event.preventDefault();
    const start = els.editor.selectionStart;
    const end = els.editor.selectionEnd;
    const value = els.editor.value;
    const inserted = '  ';

    els.editor.value = `${value.slice(0, start)}${inserted}${value.slice(end)}`;
    const caret = start + inserted.length;
    els.editor.setSelectionRange(caret, caret);
    handleEditorChange();
  });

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
      if (state.hasDoc) setEditorVisible(!state.editorVisible);
    }
  });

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

  api.onRequestClose(async () => {
    if (closePending) return;
    closePending = true;
    try {
      if (await confirmLeave()) {
        api.closeWindow();
      }
    } finally {
      closePending = false;
    }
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
    if (visible && state.hasDoc) {
      els.editor.focus({ preventScroll: true });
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
  updateChrome();
  updateStatus();

  api.getLaunchFile().then((filePath) => {
    if (filePath) openExternalPath(filePath, { confirmFirst: false });
  }).catch(() => {
    // Start on the welcome screen if launch arguments cannot be read.
  });
})();
