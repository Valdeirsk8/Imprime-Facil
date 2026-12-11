import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerAppUpdatesIpc } from './registerAppUpdatesIpc.js';
import { AppUpdatesChannels } from '../../ipcChannels.js';

function fakeIpcMain() {
  const handlers = new Map();
  return { handlers, handle: (channel, fn) => handlers.set(channel, fn) };
}

test('devolve a situação com a versão atual', async () => {
  const ipc = fakeIpcMain();
  registerAppUpdatesIpc(ipc, {
    currentVersion: '1.3.0',
    keepAppUpdated: { status: () => ({ state: 'ready', version: '1.3.1' }), installNow: () => ({ status: 'installing', version: '1.3.1' }) },
  });
  assert.deepEqual(await ipc.handlers.get(AppUpdatesChannels.STATUS)({}),
    { currentVersion: '1.3.0', state: 'ready', version: '1.3.1' });
  assert.deepEqual(await ipc.handlers.get(AppUpdatesChannels.INSTALL)({}), { status: 'installing', version: '1.3.1' });
});

test('não registra canais além dos invokes (o evento é enviado pelo publicador)', () => {
  const ipc = fakeIpcMain();
  registerAppUpdatesIpc(ipc, { currentVersion: '1.3.0', keepAppUpdated: { status: () => ({}), installNow: () => ({}) } });
  assert.deepEqual([...ipc.handlers.keys()].sort(), [AppUpdatesChannels.INSTALL, AppUpdatesChannels.STATUS]);
});

test('converte erros inesperados em resultados serializáveis e registra', async () => {
  const ipc = fakeIpcMain();
  const logged = [];
  registerAppUpdatesIpc(ipc, {
    currentVersion: '1.3.0',
    keepAppUpdated: { status: () => ({}), installNow: () => { throw new Error('quebrou'); } },
    log: (e) => logged.push(e),
  });
  assert.deepEqual(await ipc.handlers.get(AppUpdatesChannels.INSTALL)({}), { status: 'error', message: 'Erro inesperado: quebrou' });
  assert.equal(logged.length, 1);
});
