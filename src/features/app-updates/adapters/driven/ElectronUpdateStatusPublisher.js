// Adaptador (processo principal): envia a nova situação da atualização para a interface.
// Só para a janela principal: a janela oculta de impressão não tem preload e não deve receber nada.
import { AppUpdatesChannels } from '../ipcChannels.js';

/** @implements {import('../../application/ports.js').UpdateStatusPublisher} */
export class ElectronUpdateStatusPublisher {
  /** @param {{getWindow: () => Electron.BrowserWindow | null}} deps */
  constructor({ getWindow }) {
    this.getWindow = getWindow;
  }

  publish(status) {
    const win = this.getWindow();
    if (!win || win.isDestroyed() || win.webContents.isDestroyed()) return;
    win.webContents.send(AppUpdatesChannels.STATUS_CHANGED, status);
  }
}
