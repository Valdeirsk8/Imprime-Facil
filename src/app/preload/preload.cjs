// Ponte segura entre a interface (renderer) e o processo principal.
// Preloads em sandbox precisam ser CommonJS e não podem importar outros módulos
// do projeto, por isso os nomes dos canais estão repetidos aqui
// (a sincronia é verificada por preload.test.js).
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('api', {
  sourceImage: {
    pick: () => ipcRenderer.invoke('source-image:pick'),
    read: (token) => ipcRenderer.invoke('source-image:read', token),
    /** Caminho no disco de um File arrastado para a janela ('' se indisponível). */
    pathForFile: (file) => {
      try { return webUtils.getPathForFile(file); } catch { return ''; }
    },
  },
  printExport: {
    export: (request) => ipcRenderer.invoke('print-export:export', request),
    open: (path) => ipcRenderer.invoke('print-export:open', path),
    reveal: (path) => ipcRenderer.invoke('print-export:reveal', path),
    listPrinters: () => ipcRenderer.invoke('print-export:list-printers'),
    checkPaper: (request) => ipcRenderer.invoke('print-export:check-paper', request),
    print: (request) => ipcRenderer.invoke('print-export:print', request),
    openPrinterPreferences: (printerName) => ipcRenderer.invoke('print-export:printer-preferences', printerName),
  },
  appUpdates: {
    status: () => ipcRenderer.invoke('app-updates:status'),
    installNow: () => ipcRenderer.invoke('app-updates:install'),
    /** Avisa quando a situação muda. Só o dado chega à interface (nunca o `event` do Electron). */
    onStatusChanged: (listener) => {
      const handler = (_event, status) => listener(status);
      ipcRenderer.on('app-updates:status-changed', handler);
      return () => { ipcRenderer.removeListener('app-updates:status-changed', handler); };
    },
  },
});
