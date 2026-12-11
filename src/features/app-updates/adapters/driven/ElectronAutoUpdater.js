// Adaptador (processo principal): electron-updater lendo as GitHub Releases públicas
// deste repositório (configuradas em build.publish no package.json → app-update.yml).
//
//  - baixa sozinho em segundo plano (autoDownload), com download diferencial (blockmap);
//  - confere o SHA-512 do instalador baixado (latest.yml) antes de usar;
//  - instala em silêncio ao fechar o app (autoInstallOnAppQuit) ou, a pedido, na hora;
//  - nunca instala versão de pré-lançamento nem mais antiga.
//
// O electron-updater só é carregado (import dinâmico) quando o atualizador está ligado:
// `npm start`, os testes e o E2E nunca o carregam.
import { resolveUpdaterAvailability } from '../../domain/UpdaterAvailability.js';

/** Variável de ambiente que desliga a atualização automática (ex.: computadores gerenciados). */
export const DISABLE_UPDATES_ENV = 'IMPRIME_FACIL_DISABLE_UPDATES';

/** @implements {import('../../application/ports.js').Updater} */
export class ElectronAutoUpdater {
  /**
   * @param {{
   *   isPackaged: boolean,
   *   platform?: string,
   *   env?: Record<string, string|undefined>,
   *   log: import('../../application/ports.js').UpdateLog,
   *   loadAutoUpdater?: () => Promise<object>,
   *   defer?: (task: () => void) => void,
   * }} deps
   */
  constructor({ isPackaged, platform = process.platform, env = process.env, log, loadAutoUpdater = loadElectronUpdater, defer = setImmediate }) {
    const availability = resolveUpdaterAvailability({ isPackaged, platform, switchedOff: env[DISABLE_UPDATES_ENV] === '1' });
    this.offReason = availability.enabled ? null : availability.reason;
    this.log = log;
    this.loadAutoUpdater = loadAutoUpdater;
    this.defer = defer;
    this.listener = null;
    this.autoUpdater = null;
    this.loading = null;
  }

  async check() {
    const autoUpdater = await this.load();
    const result = await autoUpdater.checkForUpdates();
    // Com autoDownload, o download segue em segundo plano nesta promessa. Se ele falhar (sem internet,
    // download corrompido), o electron-updater emite 'error' (que já chega pelo onEvent) e também a
    // rejeita: sem este catch, a rejeição ficaria sem tratamento e derrubaria o processo principal.
    result?.downloadPromise?.catch(() => {});
  }

  installAndRestart() {
    if (!this.autoUpdater) return;
    // Responde ao IPC antes de fechar as janelas. Fora do modo silencioso, o instalador mostra a
    // barra "Instalando…" (oneClick, sem perguntas) e quem decide reabrir é autoRunAppAfterInstall.
    this.defer(() => this.autoUpdater.quitAndInstall(false, true));
  }

  onEvent(listener) {
    this.listener = listener;
  }

  /** Carrega e configura o electron-updater uma única vez. */
  load() {
    if (this.offReason) return Promise.reject(new Error(`atualizador desligado (${this.offReason})`));
    this.loading ??= this.loadAutoUpdater().catch((error) => {
      this.loading = null; // uma falha ao carregar não fica guardada: a próxima verificação tenta de novo
      throw error;
    }).then((autoUpdater) => {
      autoUpdater.logger = updaterLogger(this.log);
      autoUpdater.autoDownload = true;
      autoUpdater.autoInstallOnAppQuit = true;
      autoUpdater.autoRunAppAfterInstall = true; // só vale em "Atualizar agora" (ao fechar, instala sem reabrir)
      autoUpdater.allowPrerelease = false;
      autoUpdater.allowDowngrade = false;
      autoUpdater.disableWebInstaller = true;
      const emit = (event) => this.listener?.(event);
      autoUpdater.on('checking-for-update', () => emit({ type: 'checking' }));
      autoUpdater.on('update-available', (info) => emit({ type: 'available', version: info.version }));
      autoUpdater.on('update-not-available', () => emit({ type: 'not-available' }));
      autoUpdater.on('download-progress', (progress) => emit({ type: 'progress', percent: progress.percent }));
      autoUpdater.on('update-downloaded', (info) => emit({ type: 'downloaded', version: info.version }));
      autoUpdater.on('error', (error) => emit({ type: 'error', message: error?.message ?? String(error) }));
      this.autoUpdater = autoUpdater;
      return autoUpdater;
    });
    return this.loading;
  }
}

/** electron-updater é CommonJS: em ES Modules, o autoUpdater vem no export padrão. */
async function loadElectronUpdater() {
  const module = await import('electron-updater');
  return (module.default ?? module).autoUpdater;
}

/**
 * O log interno do electron-updater vai para o mesmo registro. Debug fica de fora (verboso demais),
 * e de cada mensagem só a 1ª linha: os erros trazem os cabeçalhos HTTP inteiros e a pilha.
 */
function updaterLogger(log) {
  const text = (message) => String(message instanceof Error ? message.message : message).split('\n')[0].slice(0, 500);
  return {
    info: (message) => log.info(`updater: ${text(message)}`),
    warn: (message) => log.warn(`updater: ${text(message)}`),
    error: (message) => log.warn(`updater: ${text(message)}`),
  };
}
