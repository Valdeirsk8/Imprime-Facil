// Canais IPC desta feature. Mantenha em sincronia com src/app/preload/preload.cjs
// (verificado por src/app/preload/preload.test.js).
export const PrintExportChannels = Object.freeze({
  EXPORT: 'print-export:export',
  OPEN: 'print-export:open',
  REVEAL: 'print-export:reveal',
});
