// Adaptador de entrada (processo principal): expõe a escolha de arquivos e a leitura
// de cada arquivo escolhido via IPC.
import { SourceImageChannels } from '../../ipcChannels.js';

/**
 * @param {Electron.IpcMain} ipcMain
 * @param {{picker: import('../../../application/ports.js').ImageFilePicker}} deps
 */
export function registerSourceImageIpc(ipcMain, { picker }) {
  ipcMain.handle(SourceImageChannels.PICK, () => picker.pick());
  ipcMain.handle(SourceImageChannels.READ, (_event, token) => picker.read(token));
}
