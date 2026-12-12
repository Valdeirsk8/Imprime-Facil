// Adaptador (processo principal): diálogo nativo de abrir arquivos (um ou vários) e
// leitura do disco, um arquivo por vez, a pedido da interface.
//
// O diálogo devolve só nomes e tokens: os bytes atravessam o IPC um arquivo de cada vez
// (30 fotos de celular de uma vez seriam centenas de MB numa única mensagem). Só arquivos
// escolhidos pelo usuário podem ser lidos, e cada token vale uma única leitura.
import { randomUUID } from 'node:crypto';
import { readFile as readFromDisk } from 'node:fs/promises';
import { basename } from 'node:path';
import { DomainError } from '../../../../shared/domain/DomainError.js';
import { SUPPORTED_EXTENSIONS } from '../../domain/ImageFormat.js';

/** @implements {import('../../application/ports.js').ImageFilePicker} */
export class ElectronImageFileDialog {
  #picked = new Map();

  /**
   * @param {{
   *   dialog: Electron.Dialog,
   *   getWindow: () => Electron.BrowserWindow | null,
   *   readFile?: (path:string) => Promise<Uint8Array>,
   *   newToken?: () => string,
   * }} deps
   */
  constructor({ dialog, getWindow, readFile = readFromDisk, newToken = randomUUID }) {
    this.dialog = dialog;
    this.getWindow = getWindow;
    this.readFile = readFile;
    this.newToken = newToken;
  }

  async pick() {
    const result = await this.dialog.showOpenDialog(this.getWindow(), {
      title: 'Escolha as imagens',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Imagens', extensions: [...SUPPORTED_EXTENSIONS] }],
    });
    if (result.canceled || !result.filePaths.length) return null;
    // uma escolha nova invalida os arquivos da anterior que não chegaram a ser lidos
    this.#picked.clear();
    return result.filePaths.map((path) => {
      const token = this.newToken();
      this.#picked.set(token, path);
      return { token, name: basename(path), path };
    });
  }

  async read(token) {
    const path = this.#picked.get(token);
    if (!path) throw new DomainError('Esse arquivo não foi escolhido no diálogo.');
    this.#picked.delete(token);
    return new Uint8Array(await this.readFile(path));
  }
}
