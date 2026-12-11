/**
 * Situação da atualização automática, do ponto de vista de quem usa o app.
 * A verificação e o download acontecem em segundo plano; a interface só aparece em `ready`.
 *
 * @typedef {'dev'|'switched-off'|'unsupported'} UpdatesOffReason
 *   Por que está desligada: rodando fora do instalador, desligada de propósito
 *   (IMPRIME_FACIL_DISABLE_UPDATES=1) ou sistema sem suporte (só o instalador do Windows se atualiza).
 *
 * @typedef {{state:'disabled', reason:UpdatesOffReason}
 *   | {state:'idle'}
 *   | {state:'checking'}
 *   | {state:'up-to-date'}
 *   | {state:'downloading', version:string, percent:number}
 *   | {state:'ready', version:string}
 *   | {state:'error', message:string}} UpdateStatus
 *   `ready` = baixada e conferida (SHA-512): instala em "Atualizar agora" ou ao fechar o app.
 *
 * O que o mecanismo de atualização relata:
 * @typedef {{type:'checking'}
 *   | {type:'available', version:string}
 *   | {type:'not-available'}
 *   | {type:'progress', percent:number}
 *   | {type:'downloaded', version:string}
 *   | {type:'error', message:string}} UpdaterEvent
 */

/** @type {UpdateStatus} */
export const INITIAL_UPDATE_STATUS = Object.freeze({ state: 'idle' });

/** @param {UpdatesOffReason} reason @returns {UpdateStatus} */
export function disabledUpdateStatus(reason) {
  return Object.freeze({ state: 'disabled', reason });
}

/**
 * Regras de transição. Uma versão já baixada (`ready`) não se perde por causa de uma
 * verificação posterior que falhou (ex.: o computador ficou sem internet): ela continua
 * sendo instalada ao fechar o app.
 * @param {UpdateStatus} current
 * @param {UpdaterEvent} event
 * @returns {UpdateStatus}
 */
export function nextUpdateStatus(current, event) {
  if (current.state === 'disabled') return current;
  if (current.state === 'ready' && event.type !== 'downloaded') return current;

  switch (event.type) {
    case 'checking':
      return Object.freeze({ state: 'checking' });
    case 'available':
      return Object.freeze({ state: 'downloading', version: event.version, percent: 0 });
    case 'not-available':
      return Object.freeze({ state: 'up-to-date' });
    case 'progress':
      if (current.state !== 'downloading') return current;
      return Object.freeze({ ...current, percent: clampPercent(event.percent) });
    case 'downloaded':
      return Object.freeze({ state: 'ready', version: event.version });
    case 'error':
      return Object.freeze({ state: 'error', message: event.message });
    default:
      return current;
  }
}

/** Só verifica de novo quando não há nada em andamento nem pronto para instalar. */
export function canCheckForUpdates(status) {
  return status.state === 'idle' || status.state === 'up-to-date' || status.state === 'error';
}

export function sameUpdateStatus(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function clampPercent(percent) {
  const value = Number.isFinite(percent) ? percent : 0;
  return Math.min(100, Math.max(0, Math.floor(value)));
}
