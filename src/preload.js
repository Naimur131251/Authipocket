// Preload holo screen (renderer) ar main process-er majher setu.
// Web project-e eta API route-er moto: screen shudhu ekhane deya
// function-guloi call korte parbe, er baire kichu na.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nguard', {
  ping: () => ipcRenderer.invoke('app:ping'),
});
