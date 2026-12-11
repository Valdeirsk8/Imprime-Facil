// Casos de uso da impressão direta (sem passar pelo PDF).
// O nome da impressora vem da interface: antes de qualquer ação ele é conferido
// contra a lista real de impressoras, no processo principal.
import { DomainError, ensure } from '../../../shared/domain/DomainError.js';
import { createPrintJob } from '../domain/PrintJob.js';
import { createPrintOptions } from '../domain/PrintOptions.js';
import { planPrintMedia } from '../domain/PrintMedia.js';

async function requireKnownPrinter(catalog, printerName) {
  if (!(await catalog.exists(printerName))) {
    throw new DomainError('Impressora não encontrada. Atualize a lista e escolha outra.');
  }
}

/** Caso de uso: listar as impressoras instaladas. */
export class ListPrinters {
  /** @param {{catalog: import('./ports.js').PrinterCatalog}} deps */
  constructor({ catalog }) {
    this.catalog = catalog;
  }

  /** @returns {Promise<{status:'ok', printers: import('./ports.js').Printer[]}>} */
  async execute() {
    const printers = (await this.catalog.list()).map((p) => Object.freeze({
      name: p.name,
      displayName: p.displayName || p.name,
      isDefault: Boolean(p.isDefault),
    }));
    return { status: 'ok', printers };
  }
}

/** Caso de uso: a impressora escolhida oferece o papel das folhas? */
export class CheckPrinterPaper {
  /** @param {{catalog: import('./ports.js').PrinterCatalog}} deps */
  constructor({ catalog }) {
    this.catalog = catalog;
  }

  /**
   * @param {{printerName:string, page:{widthMm:number, heightMm:number}}} request
   * @returns {Promise<{status:'ok', supported:boolean|null, paperName:string|null}>}
   */
  async execute({ printerName, page } = {}) {
    const options = createPrintOptions({ printerName });
    ensure(page && typeof page === 'object', 'Tamanho de folha inválido.');
    planPrintMedia(page, null); // valida a folha antes de consultar o driver
    await requireKnownPrinter(this.catalog, options.printerName);
    const media = planPrintMedia(page, await this.catalog.papers(options.printerName));
    return { status: 'ok', supported: media.supported, paperName: media.paperName };
  }
}

/** Caso de uso: imprimir as folhas diretamente na impressora escolhida. */
export class PrintDocument {
  /**
   * @param {{
   *   catalog: import('./ports.js').PrinterCatalog,
   *   printer: import('./ports.js').DocumentPrinter
   * }} deps
   */
  constructor({ catalog, printer }) {
    this.catalog = catalog;
    this.printer = printer;
  }

  /**
   * @param {{job:object, printerName:string}} request
   * @returns {Promise<{status:'printed', printerName:string, sheets:number}>}
   *   'printed' = entregue ao spooler do sistema (não significa que já saiu no papel).
   */
  async execute({ job, printerName } = {}) {
    const printJob = createPrintJob(job ?? {}); // valida antes de falar com a impressora
    const options = createPrintOptions({ printerName });
    await requireKnownPrinter(this.catalog, options.printerName);
    const media = planPrintMedia(printJob.page, await this.catalog.papers(options.printerName));
    await this.printer.print(printJob, { printerName: options.printerName, media });
    return { status: 'printed', printerName: options.printerName, sheets: printJob.sheets.length };
  }
}

/** Caso de uso: abrir as preferências do driver da impressora escolhida. */
export class OpenPrinterPreferences {
  /**
   * @param {{
   *   catalog: import('./ports.js').PrinterCatalog,
   *   preferences: import('./ports.js').PrinterPreferences
   * }} deps
   */
  constructor({ catalog, preferences }) {
    this.catalog = catalog;
    this.preferences = preferences;
  }

  /** @returns {Promise<{status:'ok'}>} */
  async execute(printerName) {
    const options = createPrintOptions({ printerName });
    await requireKnownPrinter(this.catalog, options.printerName);
    await this.preferences.open(options.printerName);
    return { status: 'ok' };
  }
}
