/**
 * Quando procurar uma versão nova enquanto o app está aberto.
 * @typedef {object} UpdatePolicy
 * @property {number} firstCheckDelayMs  Espera depois de abrir, para não disputar a inicialização.
 * @property {number} checkIntervalMs    O app pode ficar aberto o dia todo: verifica de novo de tempos em tempos.
 */

/** @type {UpdatePolicy} */
export const DEFAULT_UPDATE_POLICY = Object.freeze({
  firstCheckDelayMs: 15_000,
  checkIntervalMs: 4 * 60 * 60 * 1000,
});
