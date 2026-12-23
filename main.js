'use strict';
const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, session, ipcMain, safeStorage, dialog } = require('electron');
const { bindSmartSpectraIpc } = require('@smartspectra/node-sdk/main');

const keyFile = () => path.join(app.getPath('userData'), 'api-key.bin');

// The key is encrypted by the operating system (Keychain on a Mac). If that isn't available, it is only kept until the app closes.
let sessionKey = '';
function readKey() {
  if (sessionKey) return sessionKey;
  try { return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(fs.readFileSync(keyFile())) : ''; } catch { return ''; }
}
function saveKey(key) {
  sessionKey = String(key || '').trim();
  if (!sessionKey) { fs.rmSync(keyFile(), { force: true }); return; }
  if (safeStorage.isEncryptionAvailable()) fs.writeFileSync(keyFile(), safeStorage.encryptString(sessionKey), { mode: 0o600 });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 900, minHeight: 620, backgroundColor: '#1a0f1f', title: 'Make a Wish',
    webPreferences: { preload: path.join(__dirname, 'dist', 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  bindSmartSpectraIpc(win);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadFile('index.html');
}

app.whenReady().then(() => {
  // Camera only, for our own page only. Never the microphone.
  session.defaultSession.setPermissionRequestHandler((wc, permission, done, details) => {
    const types = details.mediaTypes || [];
    done(permission === 'media' && types.length === 1 && types[0] === 'video' && (details.requestingUrl || '').startsWith('file://'));
  });
  ipcMain.handle('key:get', () => readKey());
  ipcMain.handle('key:set', (_e, key) => saveKey(key));
  ipcMain.handle('card:save', async (_e, dataUrl) => {
    const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!m) return false;
    const r = await dialog.showSaveDialog({ defaultPath: 'birthday-card.png', filters: [{ name: 'Image', extensions: ['png'] }] });
    if (r.canceled) return false;
    fs.writeFileSync(r.filePath, Buffer.from(m[1], 'base64'));
    return true;
  });
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => app.quit());
