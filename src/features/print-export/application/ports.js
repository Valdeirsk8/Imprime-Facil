// Portas (interfaces) que a feature precisa do mundo externo.
// Implementações ficam em ../adapters/driven.

/**
 * Gera o documento de impressão (PDF) a partir de um PrintJob validado.
 * @typedef {object} PrintDocumentRenderer
 * @property {(job: import('../domain/PrintJob.js').PrintJob) => Promise<Uint8Array>} render
 */

/**
 * Pergunta ao usuário onde salvar.
 * @typedef {object} SaveDestinationPicker
 * @property {(hint:{fileName:string, nearPath?:string}) => Promise<string|null>} choose
 *   Caminho escolhido, ou null se cancelado.
 */

/**
 * Persiste o documento.
 * @typedef {object} DocumentWriter
 * @property {(path:string, bytes:Uint8Array) => Promise<void>} write
 */

/**
 * Abre o documento no visualizador do sistema.
 * @typedef {object} DocumentViewer
 * @property {(path:string) => Promise<void>} open
 * @property {(path:string) => Promise<void>} reveal  Mostra o arquivo na pasta.
 */

export {};
