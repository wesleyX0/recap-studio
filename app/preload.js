const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  isDesktop: true,
  pickImages: () => ipcRenderer.invoke('pick', 'images'),
  pickFolder: () => ipcRenderer.invoke('pick', 'folder'),
  pickAudio: () => ipcRenderer.invoke('pick', 'audio'),
  pickChapters: () => ipcRenderer.invoke('pick', 'chapters'),
  pickVideo: () => ipcRenderer.invoke('pick', 'video'),
  openPath: p => ipcRenderer.invoke('open-path', p),
  showItem: p => ipcRenderer.invoke('show-item', p),
  openExternal: url => ipcRenderer.invoke('open-external', url),
  pathForFile: f => { try { return webUtils.getPathForFile(f); } catch { return ''; } },
  version: () => ipcRenderer.invoke('version'),
  setTheme: t => ipcRenderer.invoke('set-theme', t),
  checkUpdate: () => ipcRenderer.invoke('update-check'),
  applyUpdate: () => ipcRenderer.invoke('update-apply'),
  onUpdateProgress: fn => ipcRenderer.on('update-progress', (_e, p) => fn(p)),
});
