const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('phonecam', {
  discoverPhone: () => ipcRenderer.invoke('discover-phone'),
  onLog: (callback) => ipcRenderer.on('log', (_event, msg) => callback(msg)),
});
