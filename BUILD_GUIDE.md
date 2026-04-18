# OFLCHV1 - Build Instructions for Windows .exe

## Prerequisites
- Node.js 14+ (https://nodejs.org/)
- npm (comes with Node.js)

## Setup Instructions

### 1. Install Dependencies
Open PowerShell in the project folder and run:
```powershell
npm install
```

This will install:
- Electron (framework for desktop apps)
- Electron-builder (tool for creating .exe)
- Express & Socket.IO (server libraries)

### 2. Create App Icon (Optional but Recommended)
Create an `assets` folder in the root directory and add an icon:
- `assets/icon.ico` - Windows icon file (at least 256x256)

Without an icon, Windows will use a default one.

### 3. Build the .exe

To create the Windows executable, run:
```powershell
npm run build:win
```

This will create:
- **OFLCHV1-1.0.0.exe** - Stand-alone executable (portable, no installation needed)
- **OFLCHV1 Setup 1.0.0.exe** - Installer version (installs to Program Files)

Output location: `dist/` folder

### 4. Distribution
You can now:
- **Share the portable .exe** with anyone - they just download and double-click to run
- **Share the installer .exe** - users run it to install the app to their computer

Both versions work on Windows 10/11 with no additional setup required!

## Development Mode
If you want to test the app before building:
```powershell
npm start
```

## How It Works
- The .exe launches a lightweight Electron wrapper
- Inside, it automatically starts the Node.js server (port 3000)
- Then opens the chat interface in a desktop window
- When you close the app, everything stops cleanly

## System Requirements for Users
- Windows 7 or later (Windows 10/11 recommended)
- No installation of Node.js or npm required
- ~150MB disk space for the .exe and dependencies

## Troubleshooting
If the build fails:
1. Make sure Node.js is installed: `node --version`
2. Delete `node_modules` folder and run `npm install` again
3. Check that you have at least 500MB free disk space
4. Try running as Administrator

## File Structure
```
chat_offline/
├── main.js              (Electron main process)
├── preload.js           (Security layer)
├── server.js            (Express server)
├── public/              (HTML, CSS, JS files)
├── package.json         (App configuration)
├── assets/              (Icons - optional)
└── dist/                (Built .exe files - created after build)
```

After building, you'll have .exe files in the `dist/` folder that you can distribute!
