// Adaptador (processo principal): abre arquivos com o programa padrão do Windows.

/** @implements {import('../../application/ports.js').DocumentViewer} */
export class ElectronShellDocumentViewer {
  /** @param {{shell: Electron.Shell}} deps */
  constructor({ shell }) {
    this.shell = shell;
  }

  async open(path) {
    const error = await this.shell.openPath(path);
    if (error) throw new Error(error);
  }

  async reveal(path) {
    this.shell.showItemInFolder(path);
  }
}
