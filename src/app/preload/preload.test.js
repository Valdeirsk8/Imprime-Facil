// O preload (CommonJS em sandbox) repete os nomes dos canais IPC;
// este teste garante que continuam iguais aos definidos pelas features.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { SourceImageChannels } from '../../features/source-image/adapters/ipcChannels.js';
import { PrintExportChannels } from '../../features/print-export/adapters/ipcChannels.js';
import { AppUpdatesChannels } from '../../features/app-updates/adapters/ipcChannels.js';

const source = await readFile(new URL('./preload.cjs', import.meta.url), 'utf8');
const channelsOf = (call) => [...new Set([...source.matchAll(new RegExp(`ipcRenderer\\.${call}\\('([^']+)'`, 'g'))].map((m) => m[1]))].sort();
const EVENTS = [AppUpdatesChannels.STATUS_CHANGED];

test('preload usa exatamente os canais IPC das features', () => {
  const declared = [...Object.values(SourceImageChannels), ...Object.values(PrintExportChannels), ...Object.values(AppUpdatesChannels)]
    .filter((channel) => !EVENTS.includes(channel))
    .sort();
  assert.deepEqual(channelsOf('invoke'), declared);
});

test('preload escuta exatamente os eventos das features e cancela pelos mesmos canais', () => {
  assert.deepEqual(channelsOf('on'), [...EVENTS].sort());
  assert.deepEqual(channelsOf('removeListener'), [...EVENTS].sort());
});

/** Executa o preload com um Electron falso e devolve a API exposta e o ipcRenderer. */
function loadPreload() {
  const listeners = new Map();
  const ipcRenderer = {
    invoke: async (channel, ...args) => ({ channel, args }),
    on: (channel, handler) => listeners.set(channel, [...(listeners.get(channel) ?? []), handler]),
    removeListener: (channel, handler) => listeners.set(channel, (listeners.get(channel) ?? []).filter((h) => h !== handler)),
  };
  let api = null;
  const electron = { contextBridge: { exposeInMainWorld: (_key, value) => { api = value; } }, ipcRenderer, webUtils: {} };
  runInNewContext(source, { require: (name) => (name === 'electron' ? electron : undefined) });
  const emit = (channel, ...args) => (listeners.get(channel) ?? []).forEach((h) => h(...args));
  return { api, emit, listeners };
}

test('avisos de atualização: só o dado chega à interface, e a inscrição pode ser cancelada', () => {
  const { api, emit, listeners } = loadPreload();
  const received = [];
  const unsubscribe = api.appUpdates.onStatusChanged((...args) => received.push(args));
  const electronEvent = { sender: 'ipcRenderer' };
  emit(AppUpdatesChannels.STATUS_CHANGED, electronEvent, { state: 'ready', version: '1.3.1' });
  assert.deepEqual(received, [[{ state: 'ready', version: '1.3.1' }]]);

  unsubscribe();
  assert.equal(listeners.get(AppUpdatesChannels.STATUS_CHANGED).length, 0);
  emit(AppUpdatesChannels.STATUS_CHANGED, electronEvent, { state: 'ready', version: '1.3.2' });
  assert.equal(received.length, 1);
});

test('ler um arquivo escolhido envia o token pelo canal da feature', async () => {
  const { api } = loadPreload();
  assert.deepEqual(await api.sourceImage.read('tok-1'), { channel: SourceImageChannels.READ, args: ['tok-1'] });
  assert.deepEqual(await api.sourceImage.pick(), { channel: SourceImageChannels.PICK, args: [] });
});

test('"Atualizar agora" e a situação vão pelos canais da feature', async () => {
  const { api } = loadPreload();
  assert.equal((await api.appUpdates.status()).channel, AppUpdatesChannels.STATUS);
  assert.equal((await api.appUpdates.installNow()).channel, AppUpdatesChannels.INSTALL);
});
