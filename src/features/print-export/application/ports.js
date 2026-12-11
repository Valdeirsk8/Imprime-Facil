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

/**
 * Impressoras instaladas no computador.
 * @typedef {{name:string, displayName:string, isDefault:boolean}} Printer
 * @typedef {{name:string, widthMm:number, heightMm:number}} PrinterPaper
 * @typedef {object} PrinterCatalog
 * @property {() => Promise<Printer[]>} list
 *   Lista atual (consultada de novo a cada chamada: a impressora pode ter sido ligada agora).
 * @property {(printerName:string) => Promise<boolean>} exists
 *   A impressora está instalada? (consulta leve, sem atualizar a listagem)
 * @property {(printerName:string) => Promise<PrinterPaper[]|null>} papers
 *   Papéis que o driver oferece; null quando não foi possível consultar.
 */

/**
 * Envia o trabalho para a impressora, em escala 100%, sem margens adicionais.
 * Rejeita com DomainError (mensagem exibível) quando a impressora recusa o trabalho.
 * @typedef {object} DocumentPrinter
 * @property {(
 *   job: import('../domain/PrintJob.js').PrintJob,
 *   options: {printerName:string, media: ReturnType<typeof import('../domain/PrintMedia.js').planPrintMedia>}
 * ) => Promise<void>} print
 */

/**
 * Abre as preferências do driver (tipo de papel, qualidade…).
 * @typedef {object} PrinterPreferences
 * @property {(printerName:string) => Promise<void>} open
 */

export {};
