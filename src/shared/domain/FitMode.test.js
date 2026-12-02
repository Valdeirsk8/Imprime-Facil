import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FitMode, fitImageInBox, resolveFitMode, isFitMode } from './FitMode.js';

const image = { widthPx: 200, heightPx: 100 }; // 2:1
const box = { width: 50, height: 50 };

test('COVER preenche a caixa e centraliza o excesso', () => {
  assert.deepEqual(fitImageInBox(image, box, FitMode.COVER), { x: -25, y: 0, width: 100, height: 50 });
});

test('CONTAIN mantém a imagem inteira dentro da caixa', () => {
  assert.deepEqual(fitImageInBox(image, box, FitMode.CONTAIN), { x: 0, y: 12.5, width: 50, height: 25 });
});

test('STRETCH ocupa exatamente a caixa', () => {
  assert.deepEqual(fitImageInBox(image, box, FitMode.STRETCH), { x: 0, y: 0, width: 50, height: 50 });
});

test('proporção travada sempre resulta em COVER', () => {
  assert.equal(resolveFitMode(true, FitMode.STRETCH), FitMode.COVER);
  assert.equal(resolveFitMode(false, FitMode.STRETCH), FitMode.STRETCH);
});

test('isFitMode reconhece apenas os modos válidos', () => {
  assert.ok(isFitMode('contain'));
  assert.ok(!isFitMode('zoom'));
});
