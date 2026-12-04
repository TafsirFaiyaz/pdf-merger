const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pdfMergerDesktop', {
  version: () => ipcRenderer.invoke('app:version'),
  openDataDir: () => ipcRenderer.invoke('app:openDataDir'),
  pickSavePath: (suggestedName) => ipcRenderer.invoke('app:pickSavePath', suggestedName),
  isDesktop: true,
});
