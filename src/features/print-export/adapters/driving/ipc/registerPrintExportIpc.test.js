import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerPrintExportIpc } from './registerPrintExportIpc.js';
import { PrintExportChannels } from '../../ipcChannels.js';
import { DomainError } from '../../../../../shared/domain/DomainError.js';

function fakeIpcMain() {
  const handlers = new Map();
  return { handlers, handle: (channel, fn) => handlers.set(channel, fn) };
}

test('repassa a requisição ao caso de uso e devolve o resultado', async () => {
  const ipc = fakeIpcMain();
  registerPrintExportIpc(ipc, {
    exportPrintDocument: { execute: async (req) => ({ status: 'saved', path: req.fileName }) },
    openExportedDocument: { open: async () => {}, reveal: async () => {} },
  });
  const result = await ipc.handlers.get(PrintExportChannels.EXPORT)({}, { fileName: 'x.pdf' });
  assert.deepEqual(result, { status: 'saved', path: 'x.pdf' });
  assert.deepEqual(await ipc.handlers.get(PrintExportChannels.OPEN)({}, 'x.pdf'), { status: 'ok' });
});

test('converte erros em resultados serializáveis', async () => {
  const ipc = fakeIpcMain();
  const logged = [];
  registerPrintExportIpc(ipc, {
    exportPrintDocument: { execute: async () => { throw new DomainError('Não há cópias para imprimir.'); } },
    openExportedDocument: { open: async () => { throw new Error('disco cheio'); }, reveal: async () => {} },
    log: (e) => logged.push(e),
  });
  assert.deepEqual(await ipc.handlers.get(PrintExportChannels.EXPORT)({}, {}),
    { status: 'error', message: 'Não há cópias para imprimir.' });
  assert.deepEqual(await ipc.handlers.get(PrintExportChannels.OPEN)({}, 'x'),
    { status: 'error', message: 'Erro inesperado: disco cheio' });
  assert.equal(logged.length, 1); // só erros inesperados são registrados
});

test('expõe a impressão direta: listar, conferir papel, imprimir e preferências', async () => {
  const ipc = fakeIpcMain();
  const seen = [];
  registerPrintExportIpc(ipc, {
    exportPrintDocument: { execute: async () => ({}) },
    openExportedDocument: { open: async () => {}, reveal: async () => {} },
    listPrinters: { execute: async () => ({ status: 'ok', printers: [] }) },
    checkPrinterPaper: { execute: async (req) => { seen.push(['check', req]); return { status: 'ok', supported: true, paperName: 'A4' }; } },
    printDocument: { execute: async (req) => { seen.push(['print', req]); return { status: 'printed', printerName: req.printerName, sheets: 2 }; } },
    openPrinterPreferences: {
      execute: async (name) => {
        if (name !== 'HP') throw new DomainError('Impressora não encontrada. Atualize a lista e escolha outra.');
        return { status: 'ok' };
      },
    },
  });
  assert.deepEqual(await ipc.handlers.get(PrintExportChannels.LIST_PRINTERS)({}), { status: 'ok', printers: [] });
  assert.equal((await ipc.handlers.get(PrintExportChannels.CHECK_PAPER)({}, { printerName: 'HP' })).supported, true);
  assert.deepEqual(await ipc.handlers.get(PrintExportChannels.PRINT)({}, { printerName: 'HP', job: {} }),
    { status: 'printed', printerName: 'HP', sheets: 2 });
  assert.deepEqual(await ipc.handlers.get(PrintExportChannels.PRINTER_PREFERENCES)({}, 'HP'), { status: 'ok' });
  assert.deepEqual(await ipc.handlers.get(PrintExportChannels.PRINTER_PREFERENCES)({}, 'X'),
    { status: 'error', message: 'Impressora não encontrada. Atualize a lista e escolha outra.' });
  assert.deepEqual(seen.map((s) => s[0]), ['check', 'print']);
});
