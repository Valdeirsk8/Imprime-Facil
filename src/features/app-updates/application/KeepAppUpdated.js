// Caso de uso: manter o app atualizado sem interromper o trabalho.
// Verifica pouco depois de abrir e depois periodicamente, baixa em segundo plano e
// só então avisa a interface. Sem internet, a falha fica no log e é tentada de novo
// no próximo ciclo. Nunca instala sozinho com o app aberto: só a pedido ou ao fechar.
import { DEFAULT_UPDATE_POLICY } from '../domain/UpdatePolicy.js';
import {
  INITIAL_UPDATE_STATUS, canCheckForUpdates, disabledUpdateStatus, nextUpdateStatus, sameUpdateStatus,
} from '../domain/UpdateStatus.js';

/** Mensagem exibível quando "Atualizar agora" chega no meio de um trabalho. */
export const BUSY_MESSAGE = 'Aguarde terminar o PDF ou a impressão e tente de novo.';

export class KeepAppUpdated {
  /**
   * @param {{
   *   updater: import('./ports.js').Updater,
   *   publisher: import('./ports.js').UpdateStatusPublisher,
   *   scheduler: import('./ports.js').Scheduler,
   *   log: import('./ports.js').UpdateLog,
   *   isSafeToRestart?: () => boolean,
   *   policy?: import('../domain/UpdatePolicy.js').UpdatePolicy,
   * }} deps
   */
  constructor({ updater, publisher, scheduler, log, isSafeToRestart = () => true, policy = DEFAULT_UPDATE_POLICY }) {
    this.updater = updater;
    this.publisher = publisher;
    this.scheduler = scheduler;
    this.log = log;
    this.isSafeToRestart = isSafeToRestart;
    this.policy = policy;
    this.current = updater.offReason ? disabledUpdateStatus(updater.offReason) : INITIAL_UPDATE_STATUS;
    this.inFlight = false;
    this.started = false;
  }

  /** Chamado uma vez pela raiz de composição, quando o app abre. */
  start() {
    if (this.started) return;
    this.started = true;
    if (this.current.state === 'disabled') {
      this.log.info(`Atualização automática desligada (${this.current.reason}).`);
      return;
    }
    this.updater.onEvent((event) => this.apply(event));
    this.scheduler.after(this.policy.firstCheckDelayMs, () => void this.checkNow());
    this.scheduler.every(this.policy.checkIntervalMs, () => void this.checkNow());
  }

  async checkNow() {
    if (this.inFlight || !canCheckForUpdates(this.current)) return;
    this.inFlight = true;
    try {
      await this.updater.check();
    } catch (error) {
      const message = firstLine(error?.message ?? String(error));
      this.log.warn(`Não foi possível verificar atualizações: ${message}`);
      this.apply({ type: 'error', message });
    } finally {
      this.inFlight = false;
    }
  }

  /** @returns {import('../domain/UpdateStatus.js').UpdateStatus} */
  status() {
    return this.current;
  }

  /**
   * "Atualizar agora": fecha, instala e reabre.
   * @returns {{status:'installing', version:string} | {status:'not-ready', message:string} | {status:'busy', message:string}}
   */
  installNow() {
    if (this.current.state !== 'ready') {
      return { status: 'not-ready', message: 'Nenhuma atualização pronta para instalar.' };
    }
    if (!this.isSafeToRestart()) {
      this.log.info(`Atualizar agora recusado: há um trabalho em andamento (versão ${this.current.version}).`);
      return { status: 'busy', message: BUSY_MESSAGE };
    }
    // Sem trava própria: o electron-updater ignora uma instalação repetida e, se a anterior falhou
    // (ex.: o antivírus removeu o arquivo baixado), libera uma nova tentativa.
    this.log.info(`Instalando a versão ${this.current.version} a pedido do usuário.`);
    this.updater.installAndRestart();
    return { status: 'installing', version: this.current.version };
  }

  apply(raw) {
    // o electron-updater às vezes manda a pilha inteira: a situação guarda só a 1ª linha
    const event = raw.type === 'error' ? { type: 'error', message: firstLine(raw.message) } : raw;
    const next = nextUpdateStatus(this.current, event);
    if (sameUpdateStatus(next, this.current)) return;
    if (next.state !== this.current.state) {
      const write = next.state === 'error' ? this.log.warn : this.log.info;
      write.call(this.log, `Atualização: ${this.current.state} → ${describe(next)}`);
    }
    this.current = next;
    this.publisher.publish(next);
  }
}

function describe(status) {
  if (status.state === 'downloading' || status.state === 'ready') return `${status.state} (${status.version})`;
  if (status.state === 'error') return `error (${status.message})`;
  return status.state;
}

function firstLine(text) {
  return String(text).split('\n')[0].slice(0, 300);
}
