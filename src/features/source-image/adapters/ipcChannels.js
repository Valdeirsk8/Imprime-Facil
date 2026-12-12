// Canais IPC desta feature. Mantenha em sincronia com src/app/preload/preload.cjs
// (verificado por src/app/preload/preload.test.js).
export const SourceImageChannels = Object.freeze({
  PICK: 'source-image:pick',
  READ: 'source-image:read',
});
