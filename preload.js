const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApp', {
  platform: process.platform,
  version: '0.1.0',
  sendStructure: (payload) => ipcRenderer.invoke('send-structure-to-figma', payload)
});

