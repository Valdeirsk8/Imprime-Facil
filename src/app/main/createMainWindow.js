import { BrowserWindow } from 'electron';
import { join } from 'node:path';

/** @param {string} appRoot  raiz do app (onde está o package.json) */
export function createMainWindow(appRoot) {
  const win = new BrowserWindow({
    width: 1280,
    height: 880,
    minWidth: 980,
    minHeight: 640,
    backgroundColor: '#efe7dc',
    title: 'Imprime Fácil',
    icon: join(appRoot, 'build', 'icon.png'),
    webPreferences: {
      preload: join(appRoot, 'src', 'app', 'preload', 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // links externos nunca abrem dentro do app
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());

  win.loadFile(join(appRoot, 'src', 'app', 'renderer', 'index.html'));
  return win;
}
