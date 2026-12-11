/**
 * Onde o app está rodando, lido do ambiente pelo adaptador.
 * @typedef {object} UpdaterEnvironment
 * @property {boolean} isPackaged   Rodando pelo instalador (false em `npm start` e nos testes).
 * @property {string} platform      `process.platform`.
 * @property {boolean} switchedOff  `IMPRIME_FACIL_DISABLE_UPDATES=1`.
 */

/**
 * Decide se o atualizador liga. A ordem importa: em desenvolvimento ele nunca liga.
 * @param {UpdaterEnvironment} env
 * @returns {{enabled:true} | {enabled:false, reason: import('./UpdateStatus.js').UpdatesOffReason}}
 */
export function resolveUpdaterAvailability({ isPackaged, platform, switchedOff }) {
  if (!isPackaged) return { enabled: false, reason: 'dev' };
  if (switchedOff) return { enabled: false, reason: 'switched-off' };
  if (platform !== 'win32') return { enabled: false, reason: 'unsupported' };
  return { enabled: true };
}
