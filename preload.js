const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  chooseFolder: () => ipcRenderer.invoke('choose-folder'),
  previewRenames: (payload) => ipcRenderer.invoke('preview-renames', payload),
  renameFiles: (payload) => ipcRenderer.invoke('rename-files', payload)
});
