'use strict';

const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  ipcMain,
  shell,
  protocol,
  net,
} = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const APP_NAME = 'Folio MD';
const MARKDOWN_EXTENSIONS = new Set(['.md', '.markdown', '.mdown', '.mkd', '.mdwn', '.mdtxt', '.mdtext']);
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.avif']);
const OPEN_FILTERS = [
  { name: 'Markdown files', extensions: ['md', 'markdown', 'mdown', 'mkd'] },
  { name: 'All files', extensions: ['*'] },
];
const SAVE_FILTERS = [{ name: 'Markdown file', extensions: ['md'] }];

let mainWindow = null;
let assetBaseDir = null;
let rendererDirty = false;
let allowClose = false;
let pendingOpenPath = null;

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'md-asset',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
    },
  },
]);

function findMarkdownArg(args) {
  const start = app.isPackaged ? 1 : 2;
  for (const arg of args.slice(start)) {
    if (!arg || arg.startsWith('-')) continue;
    const clean = arg.replace(/^"|"$/g, '');
    if (MARKDOWN_EXTENSIONS.has(path.extname(clean).toLowerCase())) {
      return path.resolve(clean);
    }
  }
  return null;
}

function isSafeExternalUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:', 'mailto:'].includes(url.protocol);
  } catch {
    return false;
  }
}

async function readMarkdownFile(filePath) {
  const resolved = path.resolve(filePath);
  const content = await fs.readFile(resolved, 'utf8');
  assetBaseDir = path.dirname(resolved);
  return {
    path: resolved,
    name: path.basename(resolved),
    content: content.replace(/^\uFEFF/, ''),
  };
}

function withMarkdownExtension(filePath) {
  return path.extname(filePath) ? filePath : `${filePath}.md`;
}

async function writeMarkdownFile(filePath, content) {
  const target = path.resolve(filePath);
  await fs.writeFile(target, content, 'utf8');
  assetBaseDir = path.dirname(target);
  return { path: target, name: path.basename(target) };
}

function registerIpc() {
  ipcMain.handle('file:openDialog', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Open Markdown file',
      properties: ['openFile'],
      filters: OPEN_FILTERS,
    });
    if (result.canceled || result.filePaths.length === 0) return { canceled: true };

    try {
      return { file: await readMarkdownFile(result.filePaths[0]) };
    } catch (error) {
      return { error: error.message };
    }
  });

  ipcMain.handle('file:openPath', async (_event, filePath) => {
    if (typeof filePath !== 'string' || !filePath.trim()) {
      return { error: 'Invalid file path.' };
    }
    try {
      return { file: await readMarkdownFile(filePath) };
    } catch (error) {
      return { error: error.message };
    }
  });

  ipcMain.handle('file:save', async (_event, payload) => {
    const { filePath, content } = payload || {};
    if (typeof content !== 'string') return { error: 'Invalid document content.' };
    if (typeof filePath !== 'string' || !filePath) return { error: 'Missing file path.' };

    try {
      return { file: await writeMarkdownFile(filePath, content) };
    } catch (error) {
      return { error: error.message };
    }
  });

  ipcMain.handle('file:saveAs', async (_event, payload) => {
    const { content, suggestedName } = payload || {};
    if (typeof content !== 'string') return { error: 'Invalid document content.' };

    const defaultName = typeof suggestedName === 'string' && suggestedName.trim()
      ? suggestedName.trim()
      : 'Untitled.md';
    const defaultDir = assetBaseDir || app.getPath('documents');

    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Markdown file',
      defaultPath: path.join(defaultDir, defaultName),
      filters: SAVE_FILTERS,
    });
    if (result.canceled || !result.filePath) return { canceled: true };

    try {
      return { file: await writeMarkdownFile(withMarkdownExtension(result.filePath), content) };
    } catch (error) {
      return { error: error.message };
    }
  });

  ipcMain.handle('app:getLaunchFile', () => {
    const file = pendingOpenPath;
    pendingOpenPath = null;
    return file;
  });

  ipcMain.handle('app:confirmDiscard', async (_event, name) => {
    const label = typeof name === 'string' && name ? name : 'Untitled.md';
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      title: 'Unsaved changes',
      message: `Do you want to save your changes to “${label}”?`,
      detail: 'Your changes will be lost if you do not save them.',
      buttons: ['Save', "Don't Save", 'Cancel'],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
    });
    return ['save', 'discard', 'cancel'][response] || 'cancel';
  });

  ipcMain.handle('app:openExternal', async (_event, url) => {
    if (typeof url === 'string' && isSafeExternalUrl(url)) {
      await shell.openExternal(url);
    }
  });

  ipcMain.on('window:setDirty', (_event, dirty) => {
    rendererDirty = Boolean(dirty);
  });

  ipcMain.on('window:setTitle', (_event, title) => {
    if (typeof title === 'string' && title && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setTitle(title);
    }
  });

  ipcMain.on('window:close', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    allowClose = true;
    mainWindow.close();
  });
}

function registerAssetProtocol() {
  protocol.handle('md-asset', async (request) => {
    try {
      if (!assetBaseDir) return new Response(null, { status: 404 });

      const requestUrl = new URL(request.url);
      const relative = requestUrl.searchParams.get('p');
      if (!relative) return new Response(null, { status: 404 });

      const target = path.resolve(assetBaseDir, relative.replace(/\\/g, '/'));
      const insideBase = path.relative(assetBaseDir, target);
      if (!insideBase || insideBase.startsWith('..') || path.isAbsolute(insideBase)) {
        return new Response(null, { status: 403 });
      }
      if (!IMAGE_EXTENSIONS.has(path.extname(target).toLowerCase())) {
        return new Response(null, { status: 403 });
      }

      return await net.fetch(pathToFileURL(target).toString());
    } catch {
      return new Response(null, { status: 404 });
    }
  });
}

function createWindow() {
  allowClose = false;
  rendererDirty = false;

  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 620,
    show: false,
    title: APP_NAME,
    backgroundColor: '#f5f1e8',
    icon: path.join(__dirname, 'icon.ico'),
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#1f2d28',
      symbolColor: '#f4efe4',
      height: 46,
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: true,
    },
  });

  mainWindow = win;

  win.once('ready-to-show', () => {
    win.show();
  });

  win.on('close', (event) => {
    if (allowClose || !rendererDirty || win.webContents.isCrashed()) return;
    event.preventDefault();
    win.webContents.send('app:request-close');
  });

  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (url !== win.webContents.getURL()) event.preventDefault();
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();

    const file = findMarkdownArg(commandLine);
    if (file) mainWindow.webContents.send('app:open-path', file);
  });

  app.whenReady().then(() => {
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.lmart89.foliomd');
    }

    pendingOpenPath = findMarkdownArg(process.argv);
    Menu.setApplicationMenu(null);
    registerIpc();
    registerAssetProtocol();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
