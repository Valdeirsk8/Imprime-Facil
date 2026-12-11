// Adaptador de entrada (processo principal): expõe a atualização automática via IPC.
// Converte exceções em resultados serializáveis para a interface.
import { AppUpdatesChannels } from '../../ipcChannels.js';

/**
 * @param {Electron.IpcMain} ipcMain
 * @param {{
 *   keepAppUpdated: import('../../../application/KeepAppUpdated.js').KeepAppUpdated,
 *   currentVersion: string,
 *   log?: (error:unknown) => void,
 * }} deps
 */
export function registerAppUpdatesIpc(ipcMain, { keepAppUpdated, currentVersion, log = console.error }) {
  const safely = (fn) => async () => {
    try {
      return await fn();
    } catch (error) {
      log(error);
      return { status: 'error', message: `Erro inesperado: ${error?.message ?? error}` };
    }
  };

  // a situação vai junto com a versão atual (mostrada no cabeçalho)
  ipcMain.handle(AppUpdatesChannels.STATUS, safely(() => ({ currentVersion, ...keepAppUpdated.status() })));
  ipcMain.handle(AppUpdatesChannels.INSTALL, safely(() => keepAppUpdated.installNow()));
}
