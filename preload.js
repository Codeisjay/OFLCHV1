const { contextBridge, ipcRenderer } = require('electron');

// Expose safe APIs to the renderer process
contextBridge.exposeInMainWorld('api', {
  // Add any safe APIs you want to expose here
  version: require('./package.json').version,
});

// Expose ipcRenderer for audio/media handling
contextBridge.exposeInMainWorld('ipcRenderer', {
  invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args),
  send: (channel, ...args) => ipcRenderer.send(channel, ...args),
  on: (channel, handler) => ipcRenderer.on(channel, handler),
  off: (channel, handler) => ipcRenderer.off(channel, handler),
});

// Expose desktopCapturer for audio access (if in sandbox)
try {
  const { desktopCapturer } = require('electron');
  contextBridge.exposeInMainWorld('desktopCapturer', {
    getSources: (options) => desktopCapturer.getSources(options),
  });
} catch (e) {
  console.log('desktopCapturer not available:', e.message);
}

