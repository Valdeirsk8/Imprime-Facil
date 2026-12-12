// O adaptador com uma BrowserWindow falsa: confere arquivos temporários, opções de
// impressão, isolamento da janela e limpeza. A impressão real é coberta pelo spike/e2e.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ElectronWebContentsPrinter, webContentsPrintOptions } from './ElectronWebContentsPrinter.js';
import { createPrintJob } from '../../domain/PrintJob.js';
import { DomainError } from '../../../../shared/domain/DomainError.js';
import { validJobInput } from '../../__fixtures__/printJobInput.js';

function fakeBrowserWindow({ printResult = [true, ''], hangPrint = false, crash = false } = {}) {
  const windows = [];
  class FakeWindow {
    constructor(options) {
      this.options = options;
      this.destroyed = false;
      this.loaded = null;
      this.listeners = {};
      this.snapshot = null;
      const self = this;
      this.webContents = {
        setWindowOpenHandler: (fn) => { self.openHandler = fn; },
        on: (event, fn) => { self.listeners[event] = fn; },
        once: (event, fn) => { self.listeners[event] = fn; },
        executeJavaScript: async (code) => { self.scripts = [...(self.scripts ?? []), code]; return true; },
        print(options, callback) {
          self.printOptions = options;
          if (crash) { setImmediate(() => self.listeners['render-process-gone']({}, { reason: 'crashed' })); return; }
          // no momento da impressão os arquivos ainda existem
          self.snapshot = readFileSync(self.loaded, 'utf8');
          self.files = readdirSync(join(self.loaded, '..'));
          if (!hangPrint) setImmediate(() => callback(...printResult));
        },
      };
      windows.push(this);
    }

    async loadFile(path) { this.loaded = path; }

    isDestroyed() { return this.destroyed; }

    destroy() { this.destroyed = true; }
  }
  return { FakeWindow, windows };
}

const media = { widthMm: 210, heightMm: 297, landscape: true };

function withTempRoot(fn) {
  const root = mkdtempSync(join(tmpdir(), 'if-test-'));
  return fn(root).finally(() => rmSync(root, { recursive: true, force: true }));
}

test('opções: silenciosa, 100%, sem margens, papel em retrato em mícrons e orientação à parte', () => {
  assert.deepEqual(webContentsPrintOptions('HP', { widthMm: 101.6, heightMm: 152.4, landscape: true }), {
    silent: true, deviceName: 'HP', printBackground: true, color: true, copies: 1,
    margins: { marginType: 'none' }, scaleFactor: 100,
    pageSize: { width: 101600, height: 152400 }, landscape: true,
  });
});

test('imprime numa janela oculta e isolada, a partir de arquivos temporários que são apagados', () => withTempRoot(async (root) => {
  const { FakeWindow, windows } = fakeBrowserWindow();
  const printer = new ElectronWebContentsPrinter({ BrowserWindow: FakeWindow, tempRoot: root });
  const job = createPrintJob(validJobInput());
  await printer.print(job, { printerName: 'HP', media });

  const [win] = windows;
  assert.equal(win.options.show, false);
  assert.deepEqual(win.options.webPreferences, { sandbox: true, contextIsolation: true, nodeIntegration: false });
  assert.equal(win.options.webPreferences.preload, undefined);
  assert.deepEqual(win.openHandler(), { action: 'deny' });
  let prevented = false;
  win.listeners['will-navigate']({ preventDefault: () => { prevented = true; } });
  assert.ok(prevented);

  assert.deepEqual(win.files.sort(), ['folhas.html', 'img-0.jpg']);
  assert.ok(win.snapshot.includes('<image href="img-0.jpg"'));
  assert.equal(win.printOptions.deviceName, 'HP');
  assert.equal(win.printOptions.landscape, true);
  assert.ok(win.destroyed);
  assert.deepEqual(readdirSync(root), [], 'a pasta temporária foi removida');
}));

test('várias imagens: um arquivo por imagem, com nome gerado, extensão certa e os bytes originais', () => withTempRoot(async (root) => {
  const { FakeWindow, windows } = fakeBrowserWindow();
  const input = validJobInput();
  input.title = '..\\..\\fora.jpg';
  input.images = [input.images[0], { bytes: new Uint8Array([7, 7, 7]), format: 'png', widthPx: 10, heightPx: 10 }];
  input.layout.sheets[0].push({ x: 110, y: 5, width: 50, height: 50, rotated: false, imageIndex: 1 });
  const win = await (async () => {
    const printer = new ElectronWebContentsPrinter({ BrowserWindow: FakeWindow, tempRoot: root });
    let files = null;
    FakeWindow.prototype.loadFile = async function loadFile(path) {
      this.loaded = path;
      files = Object.fromEntries(readdirSync(join(path, '..')).map((f) => [f, readFileSync(join(path, '..', f))]));
    };
    await printer.print(createPrintJob(input), { printerName: 'HP', media });
    return { ...windows[0], filesAtLoad: files };
  })();
  assert.deepEqual(Object.keys(win.filesAtLoad).sort(), ['folhas.html', 'img-0.jpg', 'img-1.png']);
  assert.deepEqual([...win.filesAtLoad['img-1.png']], [7, 7, 7]);
  assert.ok(win.snapshot.includes('<image href="img-0.jpg"') && win.snapshot.includes('<image href="img-1.png"'));
  assert.ok(windows[0].scripts.some((code) => code.includes('["img-0.jpg","img-1.png"]')), 'espera decodificar todas as imagens');
}));

test('recusa da impressora vira DomainError e ainda limpa tudo', () => withTempRoot(async (root) => {
  const { FakeWindow, windows } = fakeBrowserWindow({ printResult: [false, 'Invalid deviceName provided'] });
  const printer = new ElectronWebContentsPrinter({ BrowserWindow: FakeWindow, tempRoot: root });
  await assert.rejects(printer.print(createPrintJob(validJobInput()), { printerName: 'X', media }),
    (error) => error instanceof DomainError && error.message.includes('Invalid deviceName provided'));
  assert.ok(windows[0].destroyed);
  assert.deepEqual(readdirSync(root), []);
}));

test('cancelamento tem mensagem própria', () => withTempRoot(async (root) => {
  const { FakeWindow } = fakeBrowserWindow({ printResult: [false, 'cancelled'] });
  await assert.rejects(new ElectronWebContentsPrinter({ BrowserWindow: FakeWindow, tempRoot: root })
    .print(createPrintJob(validJobInput()), { printerName: 'X', media }), /cancelada/);
}));

test('impressora que não responde: desiste após o tempo limite e limpa', () => withTempRoot(async (root) => {
  const { FakeWindow, windows } = fakeBrowserWindow({ hangPrint: true });
  const printer = new ElectronWebContentsPrinter({ BrowserWindow: FakeWindow, tempRoot: root, timeoutMs: 30 });
  await assert.rejects(printer.print(createPrintJob(validJobInput()), { printerName: 'X', media }), /não respondeu/);
  assert.ok(windows[0].destroyed);
  assert.ok(!existsSync(join(root, readdirSync(root)[0] ?? 'nada')));
}));

test('janela de impressão que cai: falha na hora, sem esperar o tempo limite', () => withTempRoot(async (root) => {
  const { FakeWindow, windows } = fakeBrowserWindow({ crash: true });
  const started = Date.now();
  await assert.rejects(new ElectronWebContentsPrinter({ BrowserWindow: FakeWindow, tempRoot: root })
    .print(createPrintJob(validJobInput()), { printerName: 'X', media }), /fechada inesperadamente/);
  assert.ok(Date.now() - started < 5000);
  assert.ok(windows[0].destroyed);
  assert.deepEqual(readdirSync(root), []);
}));
