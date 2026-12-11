// Portas (interfaces) que a feature precisa do mundo externo.
// Implementações ficam em ../adapters/driven.

/**
 * Mecanismo que procura, baixa e instala versões (electron-updater + GitHub Releases).
 * @typedef {object} Updater
 * @property {import('../domain/UpdateStatus.js').UpdatesOffReason | null} offReason
 *   null = ligado; senão, por que está desligado.
 * @property {() => Promise<void>} check
 *   Procura uma versão nova; se houver, o download começa sozinho.
 * @property {() => void} installAndRestart
 *   Fecha o app, instala a versão baixada e abre de novo.
 * @property {(listener: (event: import('../domain/UpdateStatus.js').UpdaterEvent) => void) => void} onEvent
 */

/**
 * Tarefas agendadas (permite testar sem esperar o relógio).
 * @typedef {object} Scheduler
 * @property {(delayMs:number, task:() => void) => void} after  Executa uma vez, depois de `delayMs`.
 * @property {(intervalMs:number, task:() => void) => void} every  Executa a cada `intervalMs`.
 */

/**
 * Avisa a interface que a situação mudou.
 * @typedef {object} UpdateStatusPublisher
 * @property {(status: import('../domain/UpdateStatus.js').UpdateStatus) => void} publish
 */

/**
 * Registro técnico da atualização (para suporte); nunca aparece na tela.
 * @typedef {object} UpdateLog
 * @property {(message:string) => void} info
 * @property {(message:string) => void} warn
 */

export {};
