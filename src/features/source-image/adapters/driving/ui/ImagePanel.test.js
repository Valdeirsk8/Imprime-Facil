import { test } from 'node:test';
import assert from 'node:assert/strict';
import { batchMessage } from './ImagePanel.js';

const ok = { image: {} };

test('lote sem problemas não tem mensagem', () => {
  assert.equal(batchMessage({ loaded: [ok, ok], failed: [], skipped: 0 }), '');
});

test('um único arquivo que falhou sozinho mantém a mensagem dele', () => {
  const failed = [{ name: 'a.txt', message: 'Esse arquivo não parece ser uma imagem.' }];
  assert.equal(batchMessage({ loaded: [], failed, skipped: 0 }), 'Esse arquivo não parece ser uma imagem.');
});

test('no meio de um lote, diz qual arquivo não abriu', () => {
  const failed = [{ name: '3-Davi.jpg', message: 'x' }];
  assert.equal(batchMessage({ loaded: [ok], failed, skipped: 0 }), 'Não consegui abrir 3-Davi.jpg.');
});

test('vários arquivos com problema: conta e mostra os primeiros nomes', () => {
  const failed = ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg'].map((name) => ({ name, message: 'x' }));
  assert.equal(
    batchMessage({ loaded: [ok], failed, skipped: 0 }),
    '5 arquivos não puderam ser abertos: a.jpg, b.jpg, c.jpg e mais 2.',
  );
  assert.equal(
    batchMessage({ loaded: [], failed: failed.slice(0, 2), skipped: 0 }),
    '2 arquivos não puderam ser abertos: a.jpg, b.jpg.',
  );
});

test('avisa o que ficou de fora pelo limite de imagens', () => {
  assert.equal(batchMessage({ loaded: [ok], failed: [], skipped: 1 }), 'Limite de 100 imagens: 1 ficou de fora.');
  assert.equal(
    batchMessage({ loaded: [ok], failed: [{ name: 'a.jpg', message: 'x' }], skipped: 7 }),
    'Não consegui abrir a.jpg. Limite de 100 imagens: 7 ficaram de fora.',
  );
});
