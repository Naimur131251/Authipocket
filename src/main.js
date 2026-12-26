// NGuard Authenticator — main process (app-er bhetorer "server").
// Vault file ar secret shudhu ekhanei thake.
//
// Default: app direct khule (Google Authenticator-er moto). Vault key
// Windows account-er key diye wrap kora (safeStorage/DPAPI), tai vault
// file onno PC ba onno Windows user khulte parbe na.
// Optional: Settings theke master password lock chalu kora jay.
const { app, BrowserWindow, ipcMain, safeStorage } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const {
  generateVaultKey, encryptVault, decryptVault,
  wrapKeyWithPassword, unwrapKeyWithPassword, decryptLegacyVault,
  emptyVaultData, writeVaultFile, readVaultObject,
} = require('./core/vault');

app.setName('NGuard Authenticator');

let mainWindow = null;
let vaultData = null; // unlock thakle memory-te
let vaultKey = null;
let protectionMode = 'device';
let failedAttempts = 0;

function vaultPath() {
  return path.join(app.getPath('userData'), 'vault.json');
}

function status() {
  return {
    exists: fs.existsSync(vaultPath()),
    locked: vaultData === null,
    protectionMode,
    accountCount: vaultData ? vaultData.accounts.length : 0,
  };
}

function deviceProtection(key) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Windows secure storage is not available on this PC.');
  }
  return {
    mode: 'device',
    wrappedKey: safeStorage.encryptString(key.toString('base64')).toString('base64'),
  };
}

function saveVault(protection) {
  writeVaultFile(vaultPath(), encryptVault(vaultData, vaultKey, protection));
  protectionMode = protection.mode;
}

// App shurute: vault na thakle baniye nao, device mode hole direct khulo,
// password mode hole locked thako.
function openVaultOnStart() {
  if (!fs.existsSync(vaultPath())) {
    vaultKey = generateVaultKey();
    vaultData = emptyVaultData();
    saveVault(deviceProtection(vaultKey));
    return;
  }
  const vault = readVaultObject(vaultPath());
  if (vault.version === 1) { protectionMode = 'password'; return; } // purono format
  protectionMode = vault.protection.mode;
  if (protectionMode === 'device') {
    const keyB64 = safeStorage.decryptString(Buffer.from(vault.protection.wrappedKey, 'base64'));
    vaultKey = Buffer.from(keyB64, 'base64');
    vaultData = decryptVault(vault, vaultKey);
  }
}

function checkPasswordInput(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 256) {
    throw new Error('Password must be at least 8 characters.');
  }
}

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
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.on('closed', () => { mainWindow = null; });
}

ipcMain.handle('vault:status', () => status());

ipcMain.handle('vault:unlock', async (_event, password) => {
  checkPasswordInput(password);
  try {
    const vault = readVaultObject(vaultPath());
    if (vault.version === 1) {
      vaultData = decryptLegacyVault(vault, password);
      vaultKey = generateVaultKey();
      saveVault(wrapKeyWithPassword(vaultKey, password)); // notun format-e convert
    } else {
      vaultKey = unwrapKeyWithPassword(vault.protection, password);
      vaultData = decryptVault(vault, vaultKey);
      protectionMode = 'password';
    }
    failedAttempts = 0;
    return status();
  } catch {
    vaultData = null;
    vaultKey = null;
    failedAttempts += 1;
    await new Promise((resolve) => setTimeout(resolve, Math.min(failedAttempts * 1000, 5000)));
    throw new Error('Wrong password.');
  }
});

ipcMain.handle('vault:lock', () => {
  if (protectionMode === 'password') {
    vaultData = null;
    vaultKey = null;
  }
  return status();
});

// Settings: master password lock chalu
ipcMain.handle('vault:enablePassword', (_event, password) => {
  if (!vaultData) throw new Error('Vault is locked.');
  checkPasswordInput(password);
  saveVault(wrapKeyWithPassword(vaultKey, password));
  return status();
});

// Settings: master password lock bondho (age current password jachai)
ipcMain.handle('vault:disablePassword', (_event, password) => {
  if (!vaultData) throw new Error('Vault is locked.');
  checkPasswordInput(password);
  const vault = readVaultObject(vaultPath());
  unwrapKeyWithPassword(vault.protection, password); // bhul hole error
  saveVault(deviceProtection(vaultKey));
  return status();
});

app.whenReady().then(() => {
  openVaultOnStart();
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
