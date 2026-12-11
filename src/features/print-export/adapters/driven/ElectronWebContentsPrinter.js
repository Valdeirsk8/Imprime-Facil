// Adaptador (processo principal): imprime as folhas pelo Chromium, sem diálogo.
// As folhas viram SVG (SvgSheetMarkup) numa janela oculta e isolada, carregada de
// arquivos temporários (HTML + imagem original), que são apagados no fim.
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DomainError } from '../../../../shared/domain/DomainError.js';
import { svgSheetMarkup } from './SvgSheetMarkup.js';

const microns = (mm) => Math.round(mm * 1000);

/**
 * Opções de webContents.print para imprimir em escala 100%, sem margens adicionais.
 * O tamanho vai em retrato com a orientação à parte (validado no spike da issue #1).
 * @param {string} printerName
 * @param {{widthMm:number, heightMm:number, landscape:boolean}} media
 */
export function webContentsPrintOptions(printerName, media) {
  return {
    silent: true,
    deviceName: printerName,
    printBackground: true,
    color: true,
    copies: 1,
    margins: { marginType: 'none' },
    scaleFactor: 100,
    pageSize: { width: microns(media.widthMm), height: microns(media.heightMm) },
    landscape: media.landscape,
  };
}

/** @implements {import('../../application/ports.js').DocumentPrinter} */
export class ElectronWebContentsPrinter {
  /**
   * @param {{
   *   BrowserWindow: typeof Electron.BrowserWindow,
   *   timeoutMs?: number,
   *   tempRoot?: string,
   * }} deps
   */
  constructor({ BrowserWindow, timeoutMs = 120_000, tempRoot = tmpdir() }) {
    this.BrowserWindow = BrowserWindow;
    this.timeoutMs = timeoutMs;
    this.tempRoot = tempRoot;
  }

  async print(job, { printerName, media }) {
    const dir = await mkdtemp(join(this.tempRoot, 'imprime-facil-'));
    let win = null;
    try {
      const imageFile = job.image.format === 'png' ? 'imagem.png' : 'imagem.jpg';
      const htmlPath = join(dir, 'folhas.html');
      await writeFile(join(dir, imageFile), job.image.bytes);
      await writeFile(htmlPath, svgSheetMarkup(job, imageFile));

      win = new this.BrowserWindow({
        show: false,
        webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
      });
      win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      win.webContents.on('will-navigate', (event) => event.preventDefault());

      await this.#withTimeout(win.loadFile(htmlPath));
      // garante a imagem decodificada antes de imprimir (senão a folha pode sair em branco)
      await this.#withTimeout(win.webContents.executeJavaScript(
        `(() => { const i = new Image(); i.src = ${JSON.stringify(imageFile)}; return i.decode().then(() => true); })()`,
      ));

      const { success, reason } = await this.#withTimeout(new Promise((resolve, reject) => {
        // se a janela oculta cair, o callback de print() nunca chega: não espera o tempo limite
        win.webContents.once('render-process-gone', () => reject(new DomainError('A janela de impressão foi fechada inesperadamente. Tente de novo.')));
        win.webContents.print(webContentsPrintOptions(printerName, media),
          (ok, failureReason) => resolve({ success: ok, reason: failureReason }));
      }));
      if (!success) throw new DomainError(failureMessage(reason));
    } finally {
      if (win && !win.isDestroyed()) win.destroy();
      // no Windows o processo da janela pode demorar a soltar os arquivos
      await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch(() => {});
    }
  }

  #withTimeout(promise) {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new DomainError('A impressora não respondeu a tempo. Tente de novo.')), this.timeoutMs);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
  }
}

function failureMessage(reason) {
  if (reason === 'cancelled') return 'A impressão foi cancelada.';
  return `A impressora não aceitou o trabalho${reason ? ` (${reason})` : ''}.`;
}
