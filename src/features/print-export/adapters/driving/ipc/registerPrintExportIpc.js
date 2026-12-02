// Adaptador de entrada (processo principal): expõe os casos de uso via IPC.
// Converte exceções em resultados serializáveis para a interface.
import { DomainError } from '../../../../../shared/domain/DomainError.js';
import { PrintExportChannels } from '../../ipcChannels.js';

/**
 * @param {Electron.IpcMain} ipcMain
 * @param {{
 *   exportPrintDocument: import('../../../application/ExportPrintDocument.js').ExportPrintDocument,
 *   openExportedDocument: import('../../../application/OpenExportedDocument.js').OpenExportedDocument,
 *   log?: (error:unknown) => void
 * }} deps
 */
export function registerPrintExportIpc(ipcMain, { exportPrintDocument, openExportedDocument, log = console.error }) {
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
}
