// Adaptador (processo principal): diálogo nativo de abrir arquivo + leitura do disco.
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { SUPPORTED_EXTENSIONS } from '../../domain/ImageFormat.js';

/** @implements {import('../../application/ports.js').ImageFilePicker} */
export class ElectronImageFileDialog {
  /** @param {{dialog: Electron.Dialog, getWindow: () => Electron.BrowserWindow | null}} deps */
  constructor({ dialog, getWindow }) {
    this.dialog = dialog;
    this.getWindow = getWindow;
  }

  async pick() {
    const result = await this.dialog.showOpenDialog(this.getWindow(), {
      title: 'Escolha a imagem',
      properties: ['openFile'],
      filters: [{ name: 'Imagens', extensions: [...SUPPORTED_EXTENSIONS] }],
    });
    if (result.canceled || !result.filePaths.length) return null;
    const path = result.filePaths[0];
    return { name: basename(path), path, bytes: new Uint8Array(await readFile(path)) };
  }
}
