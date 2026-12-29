// Authipocket — main process (app-er bhetorer "server").
// Vault file ar secret shudhu ekhanei thake.
//
// Default: app direct khule (Google Authenticator-er moto). Vault key
// Windows account-er key diye wrap kora (safeStorage/DPAPI), tai vault
// file onno PC ba onno Windows user khulte parbe na.
// Optional: Settings theke master password lock chalu kora jay.
const { app, BrowserWindow, ipcMain, safeStorage, clipboard, dialog, powerMonitor, Tray, Menu, nativeImage } = require('electron');
let autoUpdater = null;
try { ({ autoUpdater } = require('electron-updater')); } catch { autoUpdater = null; }
const fs = require('node:fs');
const path = require('node:path');
const {
  generateVaultKey, encryptVault, decryptVault,
  wrapKeyWithPassword, unwrapKeyWithPassword, decryptLegacyVault,
  unwrapKeyWithRecovery, hasRecoveryKey, addRecoveryWrap,
  emptyVaultData, writeVaultFile, readVaultObject, readBackup,
} = require('./core/vault');
const { totp, validateAccountInput } = require('./core/totp');
const { parseOtpauthLink } = require('./core/otpauth');
const { parseMigrationLink } = require('./core/migration');
const { decodeQrImage } = require('./core/qr-image');
const { parseImportFile } = require('./core/importers');
const { createExportLink, parseExportLink, isExportLink } = require('./core/export');
const {
  ensureTrash, purgeExpiredTrash, moveToTrash,
  restoreFromTrash, deleteFromTrash, listTrash,
} = require('./core/trash');
const {
  createGuestStore, isGuestActive, enterGuest, exitGuest,
  addGuestAccounts, findGuestAccount, listGuestAccounts,
} = require('./core/guest');
const crypto = require('node:crypto');

// Internal name + data folder puronotai thakbe: Windows safeStorage
// (DPAPI) key app name ar userData folder-er "Local State" file-er sathe
// bandha, jekono ekta bodlale purono vault khulbe na. Display name sob
// jaygay Authipocket (window/tray/productName/shortcut).
app.setName('NGuard Authenticator');

let mainWindow = null;
let vaultData = null; // unlock thakle memory-te
let vaultKey = null;
let protectionMode = 'device';
let currentProtection = null;
let failedAttempts = 0;
let mustResetPassword = false; // recovery key diye khulle notun password ditei hobe
let lastActivity = Date.now();
let tray = null;
let isQuitting = false;
// Guest mode: account shudhu memory-te, vault/disk-e kokhono jay na.
const guestStore = createGuestStore();
let guestCopiedCode = null;
let appSettings = { closeToTray: true, startWithWindows: false, screenshotProtection: true };

// Rename migration: purono "NGuard Authenticator" folder theke data copy.
// Copy, delete na — purono folder backup hishebe theke jay.
function migrateOldUserData() {
  try {
    const newDir = app.getPath('userData');
    const oldDir = path.join(app.getPath('appData'), 'NGuard Authenticator');
    if (path.resolve(newDir) === path.resolve(oldDir)) return;
    if (fs.existsSync(path.join(newDir, 'vault.json'))) return;
    if (!fs.existsSync(path.join(oldDir, 'vault.json'))) return;
    fs.mkdirSync(newDir, { recursive: true });
    for (const file of ['vault.json', 'app-settings.json', 'quick-unlock.json']) {
      const from = path.join(oldDir, file);
      const to = path.join(newDir, file);
      if (fs.existsSync(from) && !fs.existsSync(to)) fs.copyFileSync(from, to);
    }
  } catch {
    // migration fail hole notun vault banabe; purono folder thakbei
  }
}

function vaultPath() {
  return path.join(app.getPath('userData'), 'vault.json');
}

// Guest mode-e thakle vault-e lekha ba vault bodlano jay emon kaj bondho.
function assertNotGuest() {
  if (isGuestActive(guestStore)) {
    throw new Error('Not available in Guest mode. Exit Guest mode first.');
  }
}

// Guest account memory theke muche dao; copy kora code clipboard-e
// thakle setao muche dao. Pending import-o batil.
function wipeGuestMode() {
  exitGuest(guestStore);
  pendingImport = null;
  if (guestCopiedCode && clipboard.readText() === guestCopiedCode) clipboard.clear();
  guestCopiedCode = null;
}

function status() {
  const guest = isGuestActive(guestStore);
  return {
    exists: fs.existsSync(vaultPath()),
    // Guest mode-e vault locked thakleo guest screen khola thake;
    // vault account guest-er sathe kokhono mishe na.
    locked: vaultData === null && !guest,
    vaultLocked: vaultData === null,
    guestMode: guest,
    guestAccountCount: guest ? guestStore.accounts.length : 0,
    protectionMode,
    hasRecoveryKey: hasRecoveryKey(currentProtection),
    mustResetPassword,
    accountCount: vaultData ? vaultData.accounts.length : 0,
    trashCount: vaultData && Array.isArray(vaultData.trash) ? vaultData.trash.length : 0,
    hideCodes: Boolean(vaultData?.settings?.hideCodes),
    backupFolder: vaultData?.settings?.backupFolder || '',
    theme: vaultData?.settings?.theme || 'dark',
    autoLockMinutes: vaultData?.settings?.autoLockMinutes ?? 5,
    sortAccounts: vaultData?.settings?.sortAccounts || 'added',
    closeToTray: Boolean(appSettings.closeToTray),
    startWithWindows: Boolean(appSettings.startWithWindows),
    screenshotProtection: appSettings.screenshotProtection !== false,
    quickUnlock: fs.existsSync(path.join(app.getPath('userData'), 'quick-unlock.json')),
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
  currentProtection = protection;
}

function saveAccounts() {
  saveVault(currentProtection);
  const folder = vaultData?.settings?.backupFolder;
  if (folder) {
    try {
      fs.mkdirSync(folder, { recursive: true });
      fs.copyFileSync(vaultPath(), path.join(folder, 'authipocket-vault-auto-backup.json'));
    } catch {
      // auto backup fail hole app-er kaj atkabe na
    }
  }
}

// Vault kholar por: purono vault-e trash array na thakle baniye nao,
// 30 din par howa trash account permanent delete kore dao.
// Kichu bodlale true (caller save kore).
function prepareVaultData() {
  let changed = ensureTrash(vaultData);
  if (purgeExpiredTrash(vaultData) > 0) changed = true;
  return changed;
}

function mergeAccounts(incoming) {
  let added = 0;
  let skipped = 0;
  for (const clean of incoming) {
    const duplicate = vaultData.accounts.some(
      (a) => a.issuer === clean.issuer && a.account === clean.account && a.secret === clean.secret,
    );
    if (duplicate) { skipped += 1; continue; }
    vaultData.accounts.push({
      id: crypto.randomUUID(), ...clean,
      group: String(clean.group || '').trim().slice(0, 40),
      favorite: Boolean(clean.favorite),
      createdAt: new Date().toISOString(),
    });
    added += 1;
  }
  if (added > 0) saveAccounts();
  return { added, skipped };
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
  currentProtection = vault.protection;
  if (protectionMode === 'device') {
    const keyB64 = safeStorage.decryptString(Buffer.from(vault.protection.wrappedKey, 'base64'));
    vaultKey = Buffer.from(keyB64, 'base64');
    vaultData = decryptVault(vault, vaultKey);
    let changed = prepareVaultData();
    if (!vaultData.settings?.uiV2) {
      vaultData.settings = { ...vaultData.settings, hideCodes: false, uiV2: true };
      changed = true;
    }
    if (changed) saveAccounts();
  }
}

function checkPasswordInput(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 256) {
    throw new Error('Password must be at least 8 characters.');
  }
}


function appSettingsPath() {
  return path.join(app.getPath('userData'), 'app-settings.json');
}

function loadAppSettings() {
  try {
    appSettings = { ...appSettings, ...JSON.parse(fs.readFileSync(appSettingsPath(), 'utf8')) };
  } catch { /* prothombar file nai */ }
}

function saveAppSettings() {
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  fs.writeFileSync(appSettingsPath(), JSON.stringify(appSettings, null, 2));
}

function applyStartWithWindows() {
  app.setLoginItemSettings({
    openAtLogin: Boolean(appSettings.startWithWindows),
    args: ['--hidden'],
  });
}

function applyScreenshotProtection() {
  if (!mainWindow) return;
  // Windows: window screenshot/screen-recording-e kalo dekhabe (Proton-er moto)
  mainWindow.setContentProtection(appSettings.screenshotProtection !== false);
}

function showWindow() {
  if (!mainWindow) { createWindow(); return; }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createTray() {
  const iconPath = path.join(__dirname, '..', 'assets', 'logo.png');
  const icon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('Authipocket');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open Authipocket', click: showWindow },
    {
      label: 'Lock now',
      click: () => { lockNow(); showWindow(); },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => { isQuitting = true; app.quit(); },
    },
  ]));
  tray.on('click', showWindow);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1080,
    height: 720,
    minWidth: 520,
    minHeight: 480,
    title: 'Authipocket',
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
  applyScreenshotProtection();
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  if (process.argv.includes('--hidden')) mainWindow.hide();
  mainWindow.on('close', (event) => {
    // Guest mode-e window bondho manei guest account muche jabe,
    // tray-te lukiye thakleo na.
    if (isGuestActive(guestStore)) {
      wipeGuestMode();
      mainWindow.webContents.send('vault:locked');
    }
    if (!isQuitting && appSettings.closeToTray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

ipcMain.handle('vault:status', () => status());

// Guest mode shuru/bondho. Vault locked thakleo guest chalu kora jay —
// onner PC-te vault na khulei nijer code dekhar jonnoi eta.
ipcMain.handle('guest:enter', () => {
  if (mustResetPassword) throw new Error('Set a new master password first.');
  pendingImport = null;
  enterGuest(guestStore);
  guestCopiedCode = null;
  lastActivity = Date.now();
  return status();
});

ipcMain.handle('guest:exit', () => {
  wipeGuestMode();
  return status();
});

ipcMain.handle('vault:unlock', async (_event, password) => {
  assertNotGuest();
  checkPasswordInput(password);
  try {
    const vault = readVaultObject(vaultPath());
    if (vault.version === 1) {
      vaultData = decryptLegacyVault(vault, password);
      prepareVaultData();
      vaultKey = generateVaultKey();
      saveVault(wrapKeyWithPassword(vaultKey, password)); // notun format-e convert
    } else {
      vaultKey = unwrapKeyWithPassword(vault.protection, password);
      vaultData = decryptVault(vault, vaultKey);
      protectionMode = 'password';
      currentProtection = vault.protection;
      if (prepareVaultData()) saveAccounts();
    }
    failedAttempts = 0;
    mustResetPassword = false;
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
  // Lock mane guest account-o muche jabe.
  if (isGuestActive(guestStore)) wipeGuestMode();
  if (protectionMode === 'password') {
    vaultData = null;
    vaultKey = null;
    mustResetPassword = false;
  }
  return status();
});

// "Forgot password?": recovery key diye vault khulo. Khullei notun master
// password dite hobe (mustResetPassword), ar tokhon notun recovery key-o
// banano hobe — purono recovery key batil hoye jabe.
ipcMain.handle('vault:unlockRecovery', async (_event, recoveryKey) => {
  assertNotGuest();
  try {
    const vault = readVaultObject(vaultPath());
    if (!hasRecoveryKey(vault.protection)) {
      throw new Error('No recovery key is set for this vault.');
    }
    vaultKey = unwrapKeyWithRecovery(vault.protection.recovery, recoveryKey);
    vaultData = decryptVault(vault, vaultKey);
    protectionMode = 'password';
    currentProtection = vault.protection;
    if (prepareVaultData()) saveAccounts();
    failedAttempts = 0;
    mustResetPassword = true;
    lastActivity = Date.now();
    return status();
  } catch (err) {
    vaultData = null;
    vaultKey = null;
    if (String(err.message || '').startsWith('No recovery key')) throw err;
    failedAttempts += 1;
    await new Promise((resolve) => setTimeout(resolve, Math.min(failedAttempts * 1000, 5000)));
    throw new Error('Wrong recovery key.');
  }
});

// Recovery diye kholar por notun master password bosao. Sathe notun
// recovery key banano hoy (puronota batil), quick-unlock PIN-o muche jay.
ipcMain.handle('vault:resetPasswordAfterRecovery', (_event, newPassword) => {
  assertNotGuest();
  if (!vaultData || !mustResetPassword) throw new Error('Recovery unlock is not active.');
  checkPasswordInput(newPassword);
  const { protection, recoveryKey } = addRecoveryWrap(
    wrapKeyWithPassword(vaultKey, newPassword), vaultKey,
  );
  saveVault(protection);
  mustResetPassword = false;
  try { fs.unlinkSync(path.join(app.getPath('userData'), 'quick-unlock.json')); } catch { /* nai */ }
  return { ...status(), recoveryKey };
});

// Settings: master password lock chalu. Sathe recovery key baniye ekbar
// dekhano hoy, jate password bhule geleo vault khola jay.
ipcMain.handle('vault:enablePassword', (_event, password) => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  checkPasswordInput(password);
  const { protection, recoveryKey } = addRecoveryWrap(
    wrapKeyWithPassword(vaultKey, password), vaultKey,
  );
  saveVault(protection);
  return { ...status(), recoveryKey };
});

// Settings: recovery key banano / notun kore banano (current password lage).
// Notun banale purono recovery key batil hoye jay.
ipcMain.handle('vault:createRecoveryKey', (_event, password) => {
  assertNotGuest();
  if (!vaultData || protectionMode !== 'password') throw new Error('Turn on App lock first.');
  checkPasswordInput(password);
  const vault = readVaultObject(vaultPath());
  unwrapKeyWithPassword(vault.protection, password); // bhul hole error
  const { protection, recoveryKey } = addRecoveryWrap(vault.protection, vaultKey);
  saveVault(protection);
  return { ...status(), recoveryKey };
});

// Settings: master password lock bondho (age current password jachai).
// Device mode-e gele recovery wrap-o thake na.
ipcMain.handle('vault:disablePassword', (_event, password) => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  checkPasswordInput(password);
  const vault = readVaultObject(vaultPath());
  unwrapKeyWithPassword(vault.protection, password); // bhul hole error
  try { fs.unlinkSync(path.join(app.getPath('userData'), 'quick-unlock.json')); } catch { /* nai */ }
  saveVault(deviceProtection(vaultKey));
  return status();
});


// Account list: screen shudhu code pay, secret kokhono jay na.
// Guest mode-e shudhu guest account, vault account mishe na.
ipcMain.handle('accounts:list', () => {
  if (isGuestActive(guestStore)) {
    return listGuestAccounts(guestStore, (a) => totp(a.secret, {
      period: a.period, digits: a.digits, algorithm: a.algorithm,
    }));
  }
  if (!vaultData) throw new Error('Vault is locked.');
  const items = vaultData.settings?.sortAccounts === 'name'
    ? [...vaultData.accounts].sort((x, y) => x.issuer.localeCompare(y.issuer))
    : vaultData.accounts;
  return items.map((a) => {
    const result = totp(a.secret, {
      period: a.period, digits: a.digits, algorithm: a.algorithm,
    });
    return {
      id: a.id, issuer: a.issuer, account: a.account,
      favorite: Boolean(a.favorite), group: a.group || '',
      lastUsedAt: a.lastUsedAt || null, icon: a.icon || null,
      code: result.code, nextCode: result.nextCode,
      secondsRemaining: result.secondsRemaining, period: a.period,
    };
  });
});

ipcMain.handle('accounts:add', (_event, input) => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  const clean = validateAccountInput(input);
  const duplicate = vaultData.accounts.some(
    (a) => a.issuer === clean.issuer && a.account === clean.account && a.secret === clean.secret,
  );
  if (duplicate) throw new Error('This account is already added.');
  vaultData.accounts.push({
    id: crypto.randomUUID(), ...clean,
    group: String(input?.group || '').trim().slice(0, 40),
    favorite: false, lastUsedAt: null,
    createdAt: new Date().toISOString(),
  });
  saveAccounts();
  return status();
});

// Delete mane trash-e pathano: 30 din thakbe, tarpor permanent delete.
ipcMain.handle('accounts:delete', (_event, id) => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  if (!moveToTrash(vaultData, id)) throw new Error('Account not found.');
  saveAccounts();
  return status();
});

// Trash list: dekhte gelei 30 din par howa-gulo age permanent delete hoy.
ipcMain.handle('trash:list', () => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  if (prepareVaultData()) saveAccounts();
  return listTrash(vaultData);
});

ipcMain.handle('trash:restore', (_event, ids) => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  const result = restoreFromTrash(vaultData, ids);
  if (result.restored > 0) saveAccounts();
  return { ...result, status: status() };
});

ipcMain.handle('trash:delete', (_event, ids) => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  const deleted = deleteFromTrash(vaultData, ids);
  if (deleted > 0) saveAccounts();
  return { deleted, status: status() };
});


ipcMain.handle('accounts:addLink', (_event, link) => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  const clean = parseOtpauthLink(link);
  const duplicate = vaultData.accounts.some(
    (a) => a.issuer === clean.issuer && a.account === clean.account && a.secret === clean.secret,
  );
  if (duplicate) throw new Error('This account is already added.');
  vaultData.accounts.push({
    id: crypto.randomUUID(), ...clean, createdAt: new Date().toISOString(),
  });
  saveAccounts();
  return status();
});

ipcMain.handle('accounts:update', (_event, id, issuer, account, group) => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  const item = vaultData.accounts.find((a) => a.id === id);
  if (!item) throw new Error('Account not found.');
  const cleanIssuer = String(issuer || '').trim().slice(0, 80);
  const cleanAccount = String(account || '').trim().slice(0, 120);
  if (!cleanIssuer || !cleanAccount) throw new Error('Issuer and account are required.');
  item.issuer = cleanIssuer;
  item.account = cleanAccount;
  item.group = String(group || '').trim().slice(0, 40);
  saveAccounts();
  return status();
});


ipcMain.handle('accounts:meta', (_event, id, patch) => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  const item = vaultData.accounts.find((a) => a.id === id);
  if (!item) throw new Error('Account not found.');
  if (typeof patch?.favorite === 'boolean') item.favorite = patch.favorite;
  saveAccounts();
  return status();
});


ipcMain.handle('accounts:setIcon', async (_event, id) => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  const item = vaultData.accounts.find((a) => a.id === id);
  if (!item) throw new Error('Account not found.');
  const picked = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose account icon image',
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
    properties: ['openFile'],
  });
  if (picked.canceled || !picked.filePaths[0]) return { canceled: true, status: status() };
  const file = picked.filePaths[0];
  const data = fs.readFileSync(file);
  if (data.length > 256 * 1024) throw new Error('Icon image must be under 256 KB.');
  const ext = path.extname(file).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  item.icon = `data:${mime};base64,${data.toString('base64')}`;
  saveAccounts();
  return { canceled: false, status: status() };
});

ipcMain.handle('accounts:clearIcon', (_event, id) => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  const item = vaultData.accounts.find((a) => a.id === id);
  if (!item) throw new Error('Account not found.');
  delete item.icon;
  saveAccounts();
  return status();
});


ipcMain.handle('accounts:reorder', (_event, ids) => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  const byId = new Map(vaultData.accounts.map((a) => [a.id, a]));
  const ordered = (Array.isArray(ids) ? ids : []).map((id) => byId.get(id)).filter(Boolean);
  const rest = vaultData.accounts.filter((a) => !ordered.includes(a));
  vaultData.accounts = [...ordered, ...rest];
  vaultData.settings = { ...vaultData.settings, sortAccounts: 'added' };
  saveAccounts();
  return status();
});



let clipboardTimer = null;
ipcMain.handle('accounts:copy', (_event, id) => {
  const guest = isGuestActive(guestStore);
  if (!guest && !vaultData) throw new Error('Vault is locked.');
  const item = guest
    ? findGuestAccount(guestStore, id)
    : vaultData.accounts.find((a) => a.id === id);
  if (!item) throw new Error('Account not found.');
  const { code } = totp(item.secret, {
    period: item.period, digits: item.digits, algorithm: item.algorithm,
  });
  clipboard.writeText(code);
  item.lastUsedAt = new Date().toISOString();
  // Guest copy-te kichu save hoy na; shudhu clipboard auto-clear thake.
  if (guest) guestCopiedCode = code;
  else saveAccounts();
  clearTimeout(clipboardTimer);
  clipboardTimer = setTimeout(() => {
    if (clipboard.readText() === code) clipboard.clear();
  }, 30000);
  return { copied: true };
});

ipcMain.handle('settings:setHideCodes', (_event, hide) => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  vaultData.settings = { ...vaultData.settings, hideCodes: Boolean(hide), uiV2: true };
  saveAccounts();
  return status();
});


// Import: Authipocket export link/QR, Google migration QR, single otpauth.
// Password-protected export/backup hole pendingImport-e rekhe password chai.
let pendingImport = null; // { kind: 'export', text } | { kind: 'backup', backup }

// Import kothay jabe: guest mode-e memory-te, nahole vault-e.
function mergeImported(incoming) {
  if (isGuestActive(guestStore)) {
    return addGuestAccounts(guestStore, incoming, () => crypto.randomUUID());
  }
  return mergeAccounts(incoming);
}

function importFromText(text, password) {
  const trimmed = String(text || '').trim();
  if (isExportLink(trimmed)) {
    const parsed = parseExportLink(trimmed, password);
    if (parsed.needsPassword) {
      pendingImport = { kind: 'export', text: trimmed };
      return { needsPassword: true };
    }
    pendingImport = null;
    const result = mergeImported(parsed.accounts);
    result.skipped += parsed.skipped;
    return { ...result, status: status() };
  }
  if (trimmed.startsWith('otpauth-migration://')) {
    const parsed = parseMigrationLink(trimmed);
    const result = mergeImported(parsed.accounts);
    result.skipped += parsed.skipped;
    return { ...result, status: status() };
  }
  if (trimmed.startsWith('otpauth://')) {
    const result = mergeImported([parseOtpauthLink(trimmed)]);
    return { ...result, status: status() };
  }
  throw new Error('Paste an Authipocket export link or an otpauth link.');
}

ipcMain.handle('import:qrImage', async () => {
  if (!isGuestActive(guestStore) && !vaultData) throw new Error('Vault is locked.');
  const picked = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose QR image',
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg'] }],
    properties: ['openFile'],
  });
  if (picked.canceled || !picked.filePaths[0]) return { canceled: true };
  const link = decodeQrImage(picked.filePaths[0]);
  if (!isExportLink(link) && !link.startsWith('otpauth')) {
    throw new Error('This QR is not an authenticator QR.');
  }
  return importFromText(link);
});

ipcMain.handle('import:link', (_event, text) => {
  if (!isGuestActive(guestStore) && !vaultData) throw new Error('Vault is locked.');
  return importFromText(text);
});

// Password-protected import-er password ashle ekhane complete hoy.
ipcMain.handle('import:pendingPassword', (_event, password) => {
  if (!isGuestActive(guestStore) && !vaultData) throw new Error('Vault is locked.');
  if (!pendingImport) throw new Error('Nothing is waiting for a password. Import again.');
  if (pendingImport.kind === 'export') {
    return importFromText(pendingImport.text, String(password || ''));
  }
  assertNotGuest(); // purono backup file guest mode-e khola jay na
  let data;
  try {
    data = readBackup(pendingImport.backup, String(password || ''));
  } catch {
    throw new Error('Wrong backup password or damaged backup file.');
  }
  pendingImport = null;
  const incoming = (data.accounts || []).map((a) => ({
    ...validateAccountInput(a), group: a.group || '', favorite: Boolean(a.favorite),
  }));
  const result = mergeAccounts(incoming);
  return { ...result, status: status() };
});

ipcMain.handle('import:cancelPending', () => {
  pendingImport = null;
  return { ok: true };
});

ipcMain.handle('import:otherApp', async () => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose export file (2FAS / Aegis / Bitwarden / Ente / LastPass / Authipocket backup)',
    properties: ['openFile'],
    filters: [{ name: 'Export file', extensions: ['json', 'txt', 'authipocketbackup', 'nguardbackup'] }],
  });
  if (result.canceled || result.filePaths.length === 0) return { canceled: true };
  const text = fs.readFileSync(result.filePaths[0], 'utf8');
  // Purono .authipocketbackup / .nguardbackup file-o ekhan thekei import hoy
  try {
    const maybeBackup = JSON.parse(text);
    if (maybeBackup?.type === 'authipocket-backup' || maybeBackup?.type === 'nguard-backup') {
      pendingImport = { kind: 'backup', backup: maybeBackup };
      return { needsPassword: true };
    }
  } catch { /* JSON na hole niche importers dekhbe */ }
  const { format, accounts } = parseImportFile(text);
  return { canceled: false, format, ...mergeAccounts(accounts), status: status() };
});

// Export: select kora account diye ekta QR + link. Password optional.
ipcMain.handle('export:create', (_event, ids, password) => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  const wanted = new Set(Array.isArray(ids) ? ids : []);
  const selected = vaultData.accounts.filter((a) => wanted.has(a.id));
  return createExportLink(selected, password ? String(password) : null);
});

ipcMain.handle('app:copyText', (_event, text) => {
  assertNotGuest();
  clipboard.writeText(String(text || ''));
  return { copied: true };
});

ipcMain.handle('backup:chooseFolder', async () => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  const picked = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose auto backup folder',
    properties: ['openDirectory', 'createDirectory'],
  });
  if (picked.canceled || !picked.filePaths[0]) return { canceled: true, status: status() };
  vaultData.settings = { ...vaultData.settings, backupFolder: picked.filePaths[0] };
  saveAccounts();
  return { status: status() };
});


ipcMain.handle('settings:update', (_event, patch) => {
  assertNotGuest();
  if (!vaultData) throw new Error('Vault is locked.');
  const settings = { ...vaultData.settings };
  if (['dark', 'light'].includes(patch?.theme)) settings.theme = patch.theme;
  if ([0, 1, 5, 15, 30].includes(Number(patch?.autoLockMinutes))) {
    settings.autoLockMinutes = Number(patch.autoLockMinutes);
  }
  if (['added', 'name'].includes(patch?.sortAccounts)) settings.sortAccounts = patch.sortAccounts;
  vaultData.settings = settings;
  saveAccounts();
  return status();
});

ipcMain.handle('app:activity', () => {
  lastActivity = Date.now();
  return { ok: true };
});

ipcMain.handle('vault:changePassword', (_event, currentPassword, newPassword) => {
  assertNotGuest();
  if (!vaultData || protectionMode !== 'password') throw new Error('App lock is not on.');
  checkPasswordInput(currentPassword);
  checkPasswordInput(newPassword);
  const vault = readVaultObject(vaultPath());
  unwrapKeyWithPassword(vault.protection, currentPassword); // bhul hole error
  // Vault key ek-i thake, tai recovery wrap-ta rekhe dile recovery key
  // password bodlanor poro kaj korbe.
  const protection = wrapKeyWithPassword(vaultKey, newPassword);
  if (hasRecoveryKey(vault.protection)) protection.recovery = vault.protection.recovery;
  saveVault(protection);
  return status();
});


ipcMain.handle('settings:app', (_event, patch) => {
  assertNotGuest();
  if (typeof patch?.closeToTray === 'boolean') appSettings.closeToTray = patch.closeToTray;
  if (typeof patch?.screenshotProtection === 'boolean') {
    appSettings.screenshotProtection = patch.screenshotProtection;
    applyScreenshotProtection();
  }
  if (typeof patch?.startWithWindows === 'boolean') {
    appSettings.startWithWindows = patch.startWithWindows;
    applyStartWithWindows();
  }
  saveAppSettings();
  return status();
});


function quickUnlockPath() {
  return path.join(app.getPath('userData'), 'quick-unlock.json');
}

let pinFailures = 0;

ipcMain.handle('vault:setPin', (_event, masterPassword, pin) => {
  assertNotGuest();
  if (!vaultData || protectionMode !== 'password') throw new Error('Turn on App lock first.');
  if (!/^\d{6,8}$/.test(String(pin || ''))) throw new Error('PIN must be 6 to 8 digits.');
  const vault = readVaultObject(vaultPath());
  unwrapKeyWithPassword(vault.protection, masterPassword);
  fs.writeFileSync(quickUnlockPath(), JSON.stringify(wrapKeyWithPassword(vaultKey, String(pin))));
  pinFailures = 0;
  return status();
});

ipcMain.handle('vault:removePin', () => {
  assertNotGuest();
  try { fs.unlinkSync(quickUnlockPath()); } catch { /* nai */ }
  return status();
});

ipcMain.handle('vault:unlockPin', async (_event, pin) => {
  assertNotGuest();
  if (!fs.existsSync(quickUnlockPath())) throw new Error('Quick unlock PIN is not set.');
  const protection = JSON.parse(fs.readFileSync(quickUnlockPath(), 'utf8'));
  try {
    vaultKey = unwrapKeyWithPassword(protection, String(pin || ''));
  } catch {
    pinFailures += 1;
    if (pinFailures >= 5) {
      try { fs.unlinkSync(quickUnlockPath()); } catch { /* nai */ }
      pinFailures = 0;
      throw new Error('Too many wrong PIN attempts. Quick unlock is disabled — use your master password.');
    }
    await new Promise((r) => setTimeout(r, pinFailures * 1000));
    throw new Error('Wrong PIN.');
  }
  pinFailures = 0;
  mustResetPassword = false;
  const vault = readVaultObject(vaultPath());
  vaultData = decryptVault(vault, vaultKey);
  protectionMode = vault.protection.mode;
  currentProtection = vault.protection;
  if (prepareVaultData()) saveAccounts();
  lastActivity = Date.now();
  return status();
});

function lockNow() {
  // Auto-lock / Windows lock / sleep: guest account-o muche jabe.
  const hadGuest = isGuestActive(guestStore);
  if (hadGuest) wipeGuestMode();
  const hadVault = protectionMode === 'password' && Boolean(vaultData);
  if (hadVault) {
    vaultData = null;
    vaultKey = null;
    mustResetPassword = false;
  }
  if (hadGuest || hadVault) mainWindow?.webContents.send('vault:locked');
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', showWindow);
}

app.whenReady().then(() => {
  migrateOldUserData();
  setupAutoUpdate();
  loadAppSettings();
  applyStartWithWindows();
  powerMonitor.on('lock-screen', lockNow);
  powerMonitor.on('suspend', lockNow);
  setInterval(() => {
    // Guest mode-e vault locked thakle default 5 minute idle-e wipe.
    const minutes = vaultData?.settings?.autoLockMinutes ?? 5;
    if (minutes > 0 && Date.now() - lastActivity > minutes * 60 * 1000) lockNow();
  }, 15000);
  openVaultOnStart();
  createWindow();
  createTray();
});

app.on('before-quit', () => {
  isQuitting = true;
  wipeGuestMode();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});


// --- Auto update (installed app-e, GitHub Release theke) ---
function setupAutoUpdate() {
  if (!app.isPackaged || !autoUpdater) return;
  autoUpdater.autoDownload = false;
  autoUpdater.on('update-available', async (info) => {
    const result = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Update available',
      message: `Authipocket ${info.version} available.`,
      detail: 'Download and install it now?',
      buttons: ['Download', 'Later'],
      defaultId: 0,
      cancelId: 1,
    });
    if (result.response === 0) autoUpdater.downloadUpdate().catch(() => {});
  });
  autoUpdater.on('update-downloaded', async () => {
    const result = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Update ready',
      message: 'Update downloaded. Restart now to install it?',
      buttons: ['Restart now', 'Later'],
      defaultId: 0,
      cancelId: 1,
    });
    if (result.response === 0) {
      isQuitting = true;
      autoUpdater.quitAndInstall();
    }
  });
  autoUpdater.on('error', () => {});
  setTimeout(() => autoUpdater.checkForUpdates().catch(() => {}), 8000);
}
