// NGuard Authenticator — main process (app-er bhetorer ongsho).
// Web project-e eta holo "server"-er moto: file, crypto ar secret ekhanei thakbe.
// Kintu Express/port/internet nei — shob ek app-er bhetorei chole.
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 430,
    height: 760,
    minWidth: 380,
    minHeight: 600,
    title: 'NGuard Authenticator',
    icon: path.join(__dirname, '..', 'assets', 'icon.ico'),
    backgroundColor: '#0b1220',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, // screen alada thakbe, secret dekhte pabe na
      nodeIntegration: false, // screen theke file/system access bondho
      sandbox: true,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.on('closed', () => { mainWindow = null; });
}

// Step 1 test: screen theke main-e message giye uttor ashe kina.
// Porer step-e ei pothei unlock, code, account add — shob hobe.
ipcMain.handle('app:ping', () => ({
  ok: true,
  message: 'Main process connected',
  electron: process.versions.electron,
  node: process.versions.node,
}));

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
