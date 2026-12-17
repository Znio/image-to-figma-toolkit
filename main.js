const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const path = require('path');
const bridge = require('./bridge');

ipcMain.handle('send-structure-to-figma', (_event, payload) => ({ connected: bridge.sendStructure(payload), port: bridge.port }));

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 950,
    minWidth: 320,
    minHeight: 560,
    backgroundColor: '#f5f7fb',
    title: 'Image to Figma Toolkit',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  window.loadFile('index.html');
  if (!app.isPackaged) window.webContents.openDevTools({ mode: 'detach' });
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

