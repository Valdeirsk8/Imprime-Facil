import { DomainError } from '../../../shared/domain/DomainError.js';

/** Caso de uso: abrir ou mostrar na pasta um documento exportado nesta sessão. */
export class OpenExportedDocument {
  /**
   * @param {{
   *   viewer: import('./ports.js').DocumentViewer,
   *   exportedDocuments: import('./ExportedDocuments.js').ExportedDocuments
   * }} deps
   */
  constructor({ viewer, exportedDocuments }) {
    this.viewer = viewer;
    this.exportedDocuments = exportedDocuments;
  }

  open(path) {
    this.#ensureExported(path);
    return this.viewer.open(path);
  }

  reveal(path) {
    this.#ensureExported(path);
    return this.viewer.reveal(path);
  }

  #ensureExported(path) {
    if (!this.exportedDocuments.has(path)) throw new DomainError('Documento desconhecido.');
  }
}
