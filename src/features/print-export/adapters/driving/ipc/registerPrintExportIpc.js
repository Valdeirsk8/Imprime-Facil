// Adaptador de entrada (processo principal): expõe os casos de uso via IPC.
// Converte exceções em resultados serializáveis para a interface.
import { DomainError } from '../../../../../shared/domain/DomainError.js';
import { PrintExportChannels } from '../../ipcChannels.js';

/**
 * @param {Electron.IpcMain} ipcMain
 * @param {{
 *   exportPrintDocument: import('../../../application/ExportPrintDocument.js').ExportPrintDocument,
 *   openExportedDocument: import('../../../application/OpenExportedDocument.js').OpenExportedDocument,
 *   listPrinters: import('../../../application/DirectPrinting.js').ListPrinters,
 *   checkPrinterPaper: import('../../../application/DirectPrinting.js').CheckPrinterPaper,
 *   printDocument: import('../../../application/DirectPrinting.js').PrintDocument,
 *   openPrinterPreferences: import('../../../application/DirectPrinting.js').OpenPrinterPreferences,
 *   log?: (error:unknown) => void
 * }} deps
 */
export function registerPrintExportIpc(ipcMain, {
  exportPrintDocument, openExportedDocument,
  listPrinters, checkPrinterPaper, printDocument, openPrinterPreferences,
  log = console.error,
}) {
  const safely = (fn) => async (_event, ...args) => {
    try {
      return await fn(...args);
    } catch (error) {
      if (!(error instanceof DomainError)) log(error);
      const message = error instanceof DomainError ? error.message : `Erro inesperado: ${error?.message ?? error}`;
      return { status: 'error', message };
    }
  };

  ipcMain.handle(PrintExportChannels.EXPORT, safely((request) => exportPrintDocument.execute(request)));
  ipcMain.handle(PrintExportChannels.OPEN, safely(async (path) => {
    await openExportedDocument.open(path);
    return { status: 'ok' };
  }));
  ipcMain.handle(PrintExportChannels.REVEAL, safely(async (path) => {
    await openExportedDocument.reveal(path);
    return { status: 'ok' };
  }));

  ipcMain.handle(PrintExportChannels.LIST_PRINTERS, safely(() => listPrinters.execute()));
  ipcMain.handle(PrintExportChannels.CHECK_PAPER, safely((request) => checkPrinterPaper.execute(request)));
  ipcMain.handle(PrintExportChannels.PRINT, safely((request) => printDocument.execute(request)));
  ipcMain.handle(PrintExportChannels.PRINTER_PREFERENCES, safely((printerName) => openPrinterPreferences.execute(printerName)));
}
