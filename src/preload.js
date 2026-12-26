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
});
