// Preload = screen ar main process-er majher setu (API route-er moto).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nguard', {
  vaultStatus: () => ipcRenderer.invoke('vault:status'),
  unlockVault: (password) => ipcRenderer.invoke('vault:unlock', password),
  lockVault: () => ipcRenderer.invoke('vault:lock'),
  enablePassword: (password) => ipcRenderer.invoke('vault:enablePassword', password),
  disablePassword: (password) => ipcRenderer.invoke('vault:disablePassword', password),
  listAccounts: () => ipcRenderer.invoke('accounts:list'),
  addAccount: (input) => ipcRenderer.invoke('accounts:add', input),
  deleteAccount: (id) => ipcRenderer.invoke('accounts:delete', id),
  addAccountLink: (link) => ipcRenderer.invoke('accounts:addLink', link),
  updateAccount: (id, issuer, account) => ipcRenderer.invoke('accounts:update', id, issuer, account),
  copyCode: (id) => ipcRenderer.invoke('accounts:copy', id),
  setHideCodes: (hide) => ipcRenderer.invoke('settings:setHideCodes', hide),
  importQrImage: () => ipcRenderer.invoke('import:qrImage'),
  importOtherApp: () => ipcRenderer.invoke('import:otherApp'),
  exportBackup: (password) => ipcRenderer.invoke('backup:export', password),
  importBackup: (password) => ipcRenderer.invoke('backup:import', password),
  chooseBackupFolder: () => ipcRenderer.invoke('backup:chooseFolder'),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),
  updateAppSettings: (patch) => ipcRenderer.invoke('settings:app', patch),
  activity: () => ipcRenderer.invoke('app:activity'),
  changePassword: (current, next) => ipcRenderer.invoke('vault:changePassword', current, next),
  onLocked: (callback) => ipcRenderer.on('vault:locked', callback),
});
