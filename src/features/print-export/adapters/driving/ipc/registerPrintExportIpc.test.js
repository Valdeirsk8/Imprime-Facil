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
