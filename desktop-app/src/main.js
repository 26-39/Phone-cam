const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { discoverPhone } = require('./discovery');

/**
 * The renderer process is just Chromium, so it already has a full, native WebRTC
 * implementation — no need for the 'wrtc' native Node module or any extra plumbing to get a
 * decoded video frame onto a <video> element. Main process's only job here is mDNS discovery
 * (Node-side; Electron's renderer sandbox doesn't do raw UDP multicast) and handing the
 * resolved {host, port} to the renderer, which owns the WebSocket + RTCPeerConnection.
 */
let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 650,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
    },
  });
  mainWindow.loadFile(path.join(__dirname, 'preview.html'));
}

ipcMain.handle('discover-phone', async () => discoverPhone());

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
