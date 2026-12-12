import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerSourceImageIpc } from './registerSourceImageIpc.js';
import { SourceImageChannels } from '../../ipcChannels.js';

test('escolher e ler arquivos vão para o seletor do processo principal', async () => {
  const handlers = new Map();
  const calls = [];
  registerSourceImageIpc({ handle: (channel, fn) => handlers.set(channel, fn) }, {
    picker: {
      pick: async () => { calls.push(['pick']); return [{ token: 't1', name: 'a.jpg', path: 'C:/a.jpg' }]; },
      read: async (token) => { calls.push(['read', token]); return new Uint8Array([1]); },
    },
  });
  assert.deepEqual([...handlers.keys()].sort(), [SourceImageChannels.PICK, SourceImageChannels.READ].sort());
  assert.equal((await handlers.get(SourceImageChannels.PICK)({ sender: {} }))[0].token, 't1');
  assert.deepEqual([...await handlers.get(SourceImageChannels.READ)({ sender: {} }, 't1')], [1]);
  assert.deepEqual(calls, [['pick'], ['read', 't1']]);
});
