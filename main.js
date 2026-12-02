const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs/promises');
const { buildPdf } = require('./pdf');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 880,
    minWidth: 980,
    minHeight: 640,
    backgroundColor: '#f6f1ea',
    title: 'Imprime Fácil',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

Menu.setApplicationMenu(null);
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

const IMG_EXT = ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif', 'avif', 'jfif'];

ipcMain.handle('open-image', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(win, {
    title: 'Escolha a imagem',
    properties: ['openFile'],
    filters: [{ name: 'Imagens', extensions: IMG_EXT }],
  });
  if (r.canceled || !r.filePaths.length) return null;
  const p = r.filePaths[0];
  const bytes = await fs.readFile(p);
  return { path: p, name: path.basename(p), bytes: new Uint8Array(bytes) };
});

ipcMain.handle('save-pdf', async (e, job) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showSaveDialog(win, {
    title: 'Salvar PDF para impressão',
    defaultPath: job.defaultPath,
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (r.canceled || !r.filePath) return null;
  const bytes = await buildPdf(job);
  await fs.writeFile(r.filePath, bytes);
  return r.filePath;
});

ipcMain.handle('open-path', (_e, p) => shell.openPath(p));
ipcMain.handle('show-in-folder', (_e, p) => shell.showItemInFolder(p));

