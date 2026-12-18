const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  minimize: () => ipcRenderer.send('window-minimize'),
  close: () => ipcRenderer.send('window-close'),
  toggleAlwaysOnTop: (flag) => ipcRenderer.invoke('window-always-on-top', flag),
  setWindowSize: (width, height) => ipcRenderer.send('window-set-size', width, height),
  openAudioFiles: () => ipcRenderer.invoke('dialog-open-audio'),
});
