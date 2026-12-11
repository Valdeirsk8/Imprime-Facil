// Adaptador (processo principal, Windows): abre a janela "Preferências de impressão" do driver.
// Sem shell: o nome da impressora vai como argumento do rundll32.
// Atenção: o que o usuário muda ali vira a preferência padrão daquela impressora no Windows.
import { win32 } from 'node:path';

/** Caminho absoluto: sem ele o Windows procuraria primeiro na pasta atual. */
export const rundll32Path = (env = process.env) => win32.join(env.SystemRoot || 'C:\\Windows', 'System32', 'rundll32.exe');

/** @implements {import('../../application/ports.js').PrinterPreferences} */
export class WindowsPrinterPreferences {
  /** @param {{spawn: typeof import('node:child_process').spawn, env?: NodeJS.ProcessEnv}} deps */
  constructor({ spawn, env = process.env }) {
    this.spawn = spawn;
    this.env = env;
  }

  open(printerName) {
    return new Promise((resolve, reject) => {
      const child = this.spawn(rundll32Path(this.env), ['printui.dll,PrintUIEntry', '/e', '/n', printerName], {
        detached: true,
        stdio: 'ignore',
      });
      child.once('error', reject);
      child.once('spawn', () => {
        child.unref(); // a janela do driver segue aberta independentemente do app
        resolve();
      });
    });
  }
}
