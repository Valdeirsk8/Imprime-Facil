// Canais IPC desta feature. Mantenha em sincronia com src/app/preload/preload.cjs
// (verificado por src/app/preload/preload.test.js).
export const AppUpdatesChannels = Object.freeze({
  STATUS: 'app-updates:status',
  INSTALL: 'app-updates:install',
  /** Evento do processo principal para a interface (webContents.send), não um invoke. */
  STATUS_CHANGED: 'app-updates:status-changed',
});
