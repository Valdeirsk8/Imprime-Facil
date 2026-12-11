// Adaptador (processo principal): catálogo de impressoras.
// A lista vem do Chromium (os mesmos nomes que webContents.print aceita); a impressora
// padrão e os papéis de cada driver vêm do sistema (WindowsPrinterQuery).

/** @implements {import('../../application/ports.js').PrinterCatalog} */
export class ElectronPrinterCatalog {
  #papers = new Map(); // nome → Promise<papéis|null>, renovado a cada list()

  /**
   * @param {{
   *   getWebContents: () => Electron.WebContents | null | undefined,
   *   query: import('./WindowsPrinterQuery.js').WindowsPrinterQuery,
   * }} deps
   */
  constructor({ getWebContents, query }) {
    this.getWebContents = getWebContents;
    this.query = query;
  }

  async list() {
    const webContents = this.getWebContents();
    if (!webContents) return [];
    this.#papers.clear(); // a lista foi atualizada: drivers podem ter mudado
    const [printers, defaultPrinter] = await Promise.all([
      webContents.getPrintersAsync(),
      this.query.defaultPrinter().catch(() => null),
    ]);
    return printers.map((p) => ({
      name: p.name,
      displayName: p.displayName || p.name,
      isDefault: p.name === defaultPrinter,
    }));
  }

  async exists(printerName) {
    const webContents = this.getWebContents();
    if (!webContents) return false;
    return (await webContents.getPrintersAsync()).some((p) => p.name === printerName);
  }

  papers(printerName) {
    if (!this.#papers.has(printerName)) {
      this.#papers.set(printerName, this.query.papers(printerName).catch(() => null));
    }
    return this.#papers.get(printerName);
  }
}
