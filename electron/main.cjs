const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

// Windows 11 AppUserModelId for taskbar grouping & media integration
if (process.platform === 'win32') {
  app.setAppUserModelId('com.alienmorph.wmp.player');
}

let mainWindow = null;

function createWindow() {
  const isDev = !app.isPackaged && process.env.ELECTRON_START_URL;

  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 460,
    minHeight: 580,
    transparent: true,
    frame: false,
    hasShadow: false,
    backgroundColor: '#00000000',
    resizable: true,
    maximizable: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL(process.env.ELECTRON_START_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Window Controls IPC
ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window-close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('window-always-on-top', (_event, flag) => {
  if (!mainWindow) return false;
  mainWindow.setAlwaysOnTop(Boolean(flag), 'floating');
  return mainWindow.isAlwaysOnTop();
});

ipcMain.on('window-set-size', (_event, width, height) => {
  if (!mainWindow) return;
  const w = Math.max(460, Math.round(Number(width) || 1180));
  const h = Math.max(580, Math.round(Number(height) || 760));
  mainWindow.setSize(w, h, true);
});

// Native Windows 11 Audio File Picker
ipcMain.handle('dialog-open-audio', async () => {
  if (!mainWindow) return [];
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Seleziona file audio',
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: 'File Audio',
        extensions: ['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac', 'wma', 'opus', 'webm'],
      },
    ],
  });

  if (result.canceled || !result.filePaths.length) return [];

  const items = [];
  for (const filePath of result.filePaths) {
    try {
      const buf = fs.readFileSync(filePath);
      items.push({
        name: path.basename(filePath),
        ext: path.extname(filePath).replace('.', '').toUpperCase() || 'AUDIO',
        buffer: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
      });
    } catch {
      // Skip unreadable files
    }
  }
  return items;
});
