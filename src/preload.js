'use strict';

const { contextBridge, ipcRenderer, webUtils } = require('electron');
const { renderMarkdown, renderCode } = require('./markdown');

function subscribe(channel, callback) {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('studio', {
  renderMarkdown: (source) => renderMarkdown(typeof source === 'string' ? source : ''),
  renderCode: (source, languageId) => renderCode(typeof source === 'string' ? source : '', typeof languageId === 'string' ? languageId : 'plaintext'),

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
