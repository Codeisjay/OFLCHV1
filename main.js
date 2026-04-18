const { app, BrowserWindow, Menu, ipcMain, session } = require('electron');
const path = require('path');
const isDev = require('electron-is-dev');
const { spawn } = require('child_process');
const os = require('os');

// Disable certificate verification for self-signed certificates on local development
// This is safe because we're only accessing local development servers (localhost, 192.168.x.x)
if (isDev) {
  app.commandLine.appendSwitch('ignore-certificate-errors');
  app.commandLine.appendSwitch('no-network-connection-allowed', 'false');
}

// Handle security headers before app ready
app.on('before-quit', () => {
  if (serverProcess) {
    serverProcess.kill();
  }
});

let mainWindow;
let serverProcess;

// Get local IP address for LAN access
function getLocalIpAddress() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      // Skip internal and non-IPv4 addresses
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

// Create the browser window
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      sandbox: false, // Required for WebRTC and desktopCapturer
      webRtcUdpPortRange: [32768, 65535], // Allocate UDP port range for WebRTC
    },
    icon: path.join(__dirname, 'assets', 'icon.png'), // Optional: add icon
  });

  // Load the app - use HTTPS for LAN access (now that server supports it)
  const localIp = getLocalIpAddress();
  const startUrl = isDev 
    ? `https://${localIp}:3000` 
    : `file://${path.join(__dirname, 'public/index.html')}`;
  
  console.log('[Electron] Loading URL:', startUrl);
  
  // Handle certificate/loading errors
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    console.error('[Electron] Failed to load:', validatedURL);
    console.error('[Electron] Error:', errorCode, errorDescription);
    
    // If HTTPS fails, try HTTP fallback
    if (validatedURL.includes('https')) {
      console.warn('[Electron] HTTPS failed, attempting HTTP fallback...');
      const httpUrl = validatedURL.replace('https://', 'http://');
      mainWindow.loadURL(httpUrl);
    }
  });

  mainWindow.webContents.on('certificate-error', (event, url, error, certificate, callback) => {
    console.log('[Electron] Certificate error for:', url);
    console.log('[Electron] Error:', error);
    if (isDev) {
      event.preventDefault();
      callback(true); // Allow loading with certificate error in dev mode
    } else {
      callback(false);
    }
  });

  mainWindow.loadURL(startUrl);

  // Open DevTools in development
  if (isDev) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Start the Express server
function startServer() {
  return new Promise((resolve) => {
    serverProcess = spawn('node', [path.join(__dirname, 'server.js')], {
      cwd: __dirname,
      stdio: 'inherit',
    });

    serverProcess.on('error', (err) => {
      console.error('Failed to start server:', err);
    });

    // Wait a bit for server to start
    setTimeout(resolve, 2000);
  });
}

// Handle microphone permissions for WebRTC
app.on('ready', async () => {
  // ⚠️ IMPORTANT: Set certificate verification handler BEFORE window creation
  // This bypasses self-signed cert validation for local development
  if (isDev) {
    session.defaultSession.setCertificateVerifyProc((request, callback) => {
      console.log('[Electron] Certificate verification for:', request.hostname);
      // Allow all certificates for local development (safe for 192.168.x.x and localhost)
      callback(0); // 0 = allow, -2 = deny
    });
  }

  // Set default permissions for media devices
  session.defaultSession.setPermissionCheckHandler((webContents, permission, requestingOrigin, details) => {
    if (permission === 'media') {
      console.log('[Electron] Media permission requested');
      return true; // Allow media access
    }
    return false;
  });

  // Handle specific media stream access
  session.defaultSession.setDevicePermissionHandler(({ permission }) => {
    if (permission === 'microphone' || permission === 'camera' || permission === 'display-capture') {
      console.log(`[Electron] ${permission} permission requested - granting access`);
      return true; // Grant microphone and camera access automatically for WebRTC
    }
    return false;
  });

  await startServer();
  createWindow();
});

// IPC handler for getting audio stream (if needed)
ipcMain.handle('get-audio-stream', async (event) => {
  try {
    console.log('[Electron IPC] Audio stream requested');
    // In a real scenario, you might do more complex audio handling here
    return { success: true, message: 'Audio access granted' };
  } catch (error) {
    console.error('[Electron IPC] Error handling audio request:', error);
    return { success: false, error: error.message };
  }
});

app.on('window-all-closed', () => {
  // Kill server process
  if (serverProcess) {
    serverProcess.kill();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// Create application menu
const template = [
  {
    label: 'File',
    submenu: [
      {
        label: 'Exit',
        accelerator: 'CmdOrCtrl+Q',
        click: () => {
          if (serverProcess) {
            serverProcess.kill();
          }
          app.quit();
        },
      },
    ],
  },
  {
    label: 'Edit',
    submenu: [
      { role: 'undo' },
      { role: 'redo' },
      { type: 'separator' },
      { role: 'cut' },
      { role: 'copy' },
      { role: 'paste' },
    ],
  },
  {
    label: 'View',
    submenu: [
      { role: 'reload' },
      { role: 'toggleDevTools' },
    ],
  },
];

const menu = Menu.buildFromTemplate(template);
Menu.setApplicationMenu(menu);
