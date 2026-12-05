import { test } from 'node:test';
import assert from 'node:assert/strict';
import { documentTitle, suggestFileName } from './DocumentName.js';

test('nome sugerido traz medidas e quantidade', () => {
  assert.equal(suggestFileName('Cartão.jpeg', 10, 10, 12), 'Cartão_10x10cm_12un.pdf');
  assert.equal(suggestFileName('foto.png', 9.5, 5, 1), 'foto_9,5x5cm_1un.pdf');
});

test('remove caracteres inválidos no Windows', () => {
  assert.equal(suggestFileName('a:b?.png', 5, 5, 2), 'a_b__5x5cm_2un.pdf');
});

test('título no singular e plural', () => {
  assert.equal(documentTitle('a.png', 5, 5, 1), 'a – 5×5 cm – 1 cópia');
  assert.equal(documentTitle('a.png', 5, 5, 3), 'a – 5×5 cm – 3 cópias');
});

test('cópias redondas usam o diâmetro no nome e no título', () => {
  assert.equal(suggestFileName('adesivo.png', 5, 5, 12, true), 'adesivo_redondo_5cm_12un.pdf');
  assert.equal(documentTitle('adesivo.png', 4.5, 4.5, 12, true), 'adesivo – Ø 4,5 cm – 12 cópias');
});
