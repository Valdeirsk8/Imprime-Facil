import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ElectronImageFileDialog } from './ElectronImageFileDialog.js';
import { DomainError } from '../../../../shared/domain/DomainError.js';

function setup(filePaths = ['C:\\fotos\\b.jpg', 'C:\\fotos\\a.png'], canceled = false) {
  const opened = [];
  let n = 0;
  const picker = new ElectronImageFileDialog({
    dialog: { showOpenDialog: async (win, options) => { opened.push({ win, options }); return { canceled, filePaths }; } },
    getWindow: () => 'janela',
    readFile: async (path) => Buffer.from(`bytes de ${path}`),
    newToken: () => `t${++n}`,
  });
  return { picker, opened };
}

test('o diálogo aceita várias imagens e devolve só nomes e tokens (sem bytes)', async () => {
  const { picker, opened } = setup();
  const picked = await picker.pick();
  assert.deepEqual(opened[0].options.properties, ['openFile', 'multiSelections']);
  assert.equal(opened[0].win, 'janela');
  assert.deepEqual(picked, [
    { token: 't1', name: 'b.jpg', path: 'C:\\fotos\\b.jpg' },
    { token: 't2', name: 'a.png', path: 'C:\\fotos\\a.png' },
  ]);
});

test('cancelar devolve null', async () => {
  assert.equal(await setup([], true).picker.pick(), null);
  assert.equal(await setup([]).picker.pick(), null);
});

test('lê só arquivos escolhidos, e cada token uma única vez', async () => {
  const { picker } = setup();
  const [first] = await picker.pick();
  const bytes = await picker.read(first.token);
  assert.ok(bytes instanceof Uint8Array && !Buffer.isBuffer(bytes));
  assert.equal(Buffer.from(bytes).toString(), 'bytes de C:\\fotos\\b.jpg');
  await assert.rejects(picker.read(first.token), DomainError);
  await assert.rejects(picker.read('C:\\Windows\\win.ini'), DomainError);
});

test('uma escolha nova invalida os tokens da anterior', async () => {
  const { picker } = setup();
  const [, second] = await picker.pick();
  await picker.pick();
  await assert.rejects(picker.read(second.token), DomainError);
});
