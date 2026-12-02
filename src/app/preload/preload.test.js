// O preload (CommonJS em sandbox) repete os nomes dos canais IPC;
// este teste garante que continuam iguais aos definidos pelas features.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SourceImageChannels } from '../../features/source-image/adapters/ipcChannels.js';
import { PrintExportChannels } from '../../features/print-export/adapters/ipcChannels.js';

test('preload usa exatamente os canais IPC das features', async () => {
  const source = await readFile(new URL('./preload.cjs', import.meta.url), 'utf8');
  const used = [...source.matchAll(/ipcRenderer\.invoke\('([^']+)'/g)].map((m) => m[1]).sort();
  const declared = [...Object.values(SourceImageChannels), ...Object.values(PrintExportChannels)].sort();
  assert.deepEqual(used, declared);
});
