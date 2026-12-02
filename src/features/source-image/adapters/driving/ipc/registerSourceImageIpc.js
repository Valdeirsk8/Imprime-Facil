// Adaptador de entrada (processo principal): expõe a escolha de arquivo via IPC.
import { SourceImageChannels } from '../../ipcChannels.js';

/**
 * @param {Electron.IpcMain} ipcMain
 * @param {{picker: import('../../../application/ports.js').ImageFilePicker}} deps
 */
export function registerSourceImageIpc(ipcMain, { picker }) {
  ipcMain.handle(SourceImageChannels.PICK, () => picker.pick());
}
