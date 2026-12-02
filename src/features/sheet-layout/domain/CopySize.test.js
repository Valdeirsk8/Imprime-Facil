import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aspectOf, clampCm, matchesAspect, swapped, withHeight, withWidth } from './CopySize.js';

const size = { widthCm: 10, heightCm: 10 };

test('aspectOf = altura / largura da imagem', () => {
  assert.equal(aspectOf({ widthPx: 1200, heightPx: 800 }), 800 / 1200);
  assert.equal(aspectOf(null), null);
});

test('com proporção travada, alterar a largura recalcula a altura (e vice-versa)', () => {
  assert.deepEqual(withWidth(size, 12, 0.5), { widthCm: 12, heightCm: 6 });
  assert.deepEqual(withHeight(size, 6, 0.5), { widthCm: 12, heightCm: 6 });
});

test('sem trava, só a medida alterada muda', () => {
  assert.deepEqual(withWidth(size, 12, null), { widthCm: 12, heightCm: 10 });
  assert.deepEqual(withHeight(size, 7, null), { widthCm: 10, heightCm: 7 });
});

test('arredonda para 2 casas', () => {
  assert.deepEqual(withWidth(size, 10, 2 / 3), { widthCm: 10, heightCm: 6.67 });
});

test('matchesAspect tolera arredondamentos', () => {
  assert.ok(matchesAspect({ widthCm: 10, heightCm: 6.67 }, 2 / 3));
  assert.ok(!matchesAspect({ widthCm: 10, heightCm: 10 }, 2 / 3));
  assert.ok(!matchesAspect(size, null));
});

test('swapped e clampCm', () => {
  assert.deepEqual(swapped({ widthCm: 9, heightCm: 5 }), { widthCm: 5, heightCm: 9 });
  assert.equal(clampCm(0.1), 0.5);
  assert.equal(clampCm(500), 100);
});
