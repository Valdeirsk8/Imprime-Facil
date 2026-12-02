// API pública da feature (somente domínio e aplicação — sem adaptadores de plataforma).
export { ExportPrintDocument } from './application/ExportPrintDocument.js';
export { OpenExportedDocument } from './application/OpenExportedDocument.js';
export { ExportedDocuments } from './application/ExportedDocuments.js';
export { createPrintJob } from './domain/PrintJob.js';
export { suggestFileName, documentTitle } from './domain/DocumentName.js';
