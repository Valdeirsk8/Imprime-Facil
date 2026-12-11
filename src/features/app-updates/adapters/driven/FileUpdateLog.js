// Adaptador (processo principal): registro da atualização em arquivo, para suporte
// (%APPDATA%\Imprime Facil\logs\updates.log). Também vai para o console.
// Quando passa do limite, o arquivo atual vira updates.old.log e começa outro.
import { appendFileSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';

export const MAX_LOG_BYTES = 512 * 1024;

/** @implements {import('../../application/ports.js').UpdateLog} */
export class FileUpdateLog {
  /**
   * @param {{
   *   file: string,
   *   now?: () => Date,
   *   console?: {log:Function, warn:Function},
   *   maxBytes?: number,
   * }} deps
   */
  constructor({ file, now = () => new Date(), console: out = globalThis.console, maxBytes = MAX_LOG_BYTES }) {
    this.file = file;
    this.now = now;
    this.out = out;
    this.maxBytes = maxBytes;
  }

  info(message) {
    this.write('info', message);
  }

  warn(message) {
    this.write('warn', message);
  }

  write(level, message) {
    const line = `${this.now().toISOString()} ${level} ${message}`;
    (level === 'warn' ? this.out.warn : this.out.log).call(this.out, `[atualização] ${message}`);
    // o registro é só para suporte: uma falha de disco nunca atrapalha o app
    try {
      mkdirSync(dirname(this.file), { recursive: true });
    } catch {
      return;
    }
    try {
      this.rotateIfFull();
    } catch {
      // arquivo antigo travado (ex.: aberto num editor): continua gravando no atual
    }
    try {
      appendFileSync(this.file, `${line}\n`, 'utf8');
    } catch {
      // idem
    }
  }

  rotateIfFull() {
    let size = 0;
    try {
      size = statSync(this.file).size;
    } catch {
      return; // ainda não existe
    }
    const ext = extname(this.file);
    if (size >= this.maxBytes) renameSync(this.file, join(dirname(this.file), `${basename(this.file, ext)}.old${ext}`));
  }
}
