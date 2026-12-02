import { createPrintJob } from '../domain/PrintJob.js';

/**
 * Caso de uso: gerar o PDF de impressão e salvá-lo onde o usuário escolher.
 *
 * Resultado:
 *  - { status: 'saved', path }
 *  - { status: 'cancelled' }   o usuário fechou o diálogo de salvar
 * Erros de regra de negócio são lançados como DomainError.
 */
export class ExportPrintDocument {
  /**
   * @param {{
   *   renderer: import('./ports.js').PrintDocumentRenderer,
   *   destinationPicker: import('./ports.js').SaveDestinationPicker,
   *   writer: import('./ports.js').DocumentWriter,
   *   exportedDocuments: import('./ExportedDocuments.js').ExportedDocuments
   * }} deps
   */
  constructor({ renderer, destinationPicker, writer, exportedDocuments }) {
    this.renderer = renderer;
    this.destinationPicker = destinationPicker;
    this.writer = writer;
    this.exportedDocuments = exportedDocuments;
  }

  /** @param {{job:object, fileName:string, nearPath?:string}} request */
  async execute({ job, fileName, nearPath }) {
    const printJob = createPrintJob(job); // valida antes de abrir qualquer diálogo

    const path = await this.destinationPicker.choose({ fileName, nearPath });
    if (!path) return { status: 'cancelled' };

    const bytes = await this.renderer.render(printJob);
    await this.writer.write(path, bytes);
    this.exportedDocuments.add(path);
    return { status: 'saved', path };
  }
}
