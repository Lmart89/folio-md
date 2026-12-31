'use strict';

const { contextBridge, ipcRenderer, webUtils } = require('electron');
const { renderMarkdown } = require('./markdown');

function subscribe(channel, callback) {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('studio', {
  renderMarkdown: (source) => renderMarkdown(typeof source === 'string' ? source : ''),
  setPagePreview: (source) => ipcRenderer.invoke('preview:setPage', typeof source === 'string' ? source : ''),

  openDialog: () => ipcRenderer.invoke('file:openDialog'),
  openPath: (filePath) => ipcRenderer.invoke('file:openPath', filePath),
  save: (filePath, content) => ipcRenderer.invoke('file:save', { filePath, content }),
  saveAs: (content, suggestedName) => ipcRenderer.invoke('file:saveAs', { content, suggestedName }),

  getLaunchFile: () => ipcRenderer.invoke('app:getLaunchFile'),
  confirmDiscard: (name) => ipcRenderer.invoke('app:confirmDiscard', name),
  openExternal: (url) => ipcRenderer.invoke('app:openExternal', url),

  setDirty: (dirty) => ipcRenderer.send('window:setDirty', Boolean(dirty)),
  setTitle: (title) => ipcRenderer.send('window:setTitle', title),
  closeWindow: () => ipcRenderer.send('window:close'),

  pathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return '';
    }
  },

  onOpenPath: (callback) => subscribe('app:open-path', (filePath) => callback(filePath)),
  onRequestClose: (callback) => subscribe('app:request-close', () => callback()),
});
