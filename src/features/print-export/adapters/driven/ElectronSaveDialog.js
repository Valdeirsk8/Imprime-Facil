// Adaptador (processo principal): diálogo nativo "Salvar como".
import { dirname, join } from 'node:path';

/** @implements {import('../../application/ports.js').SaveDestinationPicker} */
export class ElectronSaveDialog {
  /** @param {{dialog: Electron.Dialog, getWindow: () => Electron.BrowserWindow | null}} deps */
  constructor({ dialog, getWindow }) {
    this.dialog = dialog;
    this.getWindow = getWindow;
  }

  async choose({ fileName, nearPath }) {
    // sugere a mesma pasta da imagem de origem, quando conhecida
    const defaultPath = nearPath ? join(dirname(nearPath), fileName) : fileName;
    const result = await this.dialog.showSaveDialog(this.getWindow(), {
      title: 'Salvar PDF para impressão',
      defaultPath,
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    });
    return result.canceled || !result.filePath ? null : result.filePath;
  }
}
