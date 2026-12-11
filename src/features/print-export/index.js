// API pública da feature (somente domínio e aplicação — sem adaptadores de plataforma).
export { ExportPrintDocument } from './application/ExportPrintDocument.js';
export { OpenExportedDocument } from './application/OpenExportedDocument.js';
export { ExportedDocuments } from './application/ExportedDocuments.js';
export { ListPrinters, CheckPrinterPaper, PrintDocument, OpenPrinterPreferences } from './application/DirectPrinting.js';
export { createPrintJob } from './domain/PrintJob.js';
export { suggestFileName, documentTitle } from './domain/DocumentName.js';
export { planPrintMedia, isSmallMargin, SMALL_MARGIN_MM } from './domain/PrintMedia.js';
