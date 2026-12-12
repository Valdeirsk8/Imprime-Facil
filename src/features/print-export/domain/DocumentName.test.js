import { test } from 'node:test';
import assert from 'node:assert/strict';
import { documentTitle, suggestFileName } from './DocumentName.js';

const naming = (imageName, widthCm, heightCm, quantity, extra = {}) => ({ imageName, widthCm, heightCm, quantity, ...extra });

test('nome sugerido traz medidas e quantidade', () => {
  assert.equal(suggestFileName(naming('Cartão.jpeg', 10, 10, 12)), 'Cartão_10x10cm_12un.pdf');
  assert.equal(suggestFileName(naming('foto.png', 9.5, 5, 1)), 'foto_9,5x5cm_1un.pdf');
});

test('remove caracteres inválidos no Windows', () => {
  assert.equal(suggestFileName(naming('a:b?.png', 5, 5, 2)), 'a_b__5x5cm_2un.pdf');
});

test('título no singular e plural', () => {
  assert.equal(documentTitle(naming('a.png', 5, 5, 1)), 'a – 5×5 cm – 1 cópia');
  assert.equal(documentTitle(naming('a.png', 5, 5, 3)), 'a – 5×5 cm – 3 cópias');
});

test('cópias redondas usam o diâmetro no nome e no título', () => {
  assert.equal(suggestFileName(naming('adesivo.png', 5, 5, 12, { circle: true })), 'adesivo_redondo_5cm_12un.pdf');
  assert.equal(documentTitle(naming('adesivo.png', 4.5, 4.5, 12, { circle: true })), 'adesivo – Ø 4,5 cm – 12 cópias');
});

test('várias imagens: o nome diz quantas, no lugar do nome da primeira', () => {
  const many = naming('01-Ana.jpg', 5, 5, 60, { imageCount: 30, circle: true });
  assert.equal(suggestFileName(many), '30-imagens_redondo_5cm_60un.pdf');
  assert.equal(documentTitle(many), '30 imagens – Ø 5 cm – 60 cópias');
  assert.equal(suggestFileName({ ...many, circle: false, heightCm: 7 }), '30-imagens_5x7cm_60un.pdf');
  assert.equal(suggestFileName({ ...many, imageCount: 1 }), '01-Ana_redondo_5cm_60un.pdf', 'uma imagem: como antes');
});
