import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PREVIEW_MAX_PX, previewMimeFor, previewSizeFor } from './ImagePreview.js';

test('imagem pequena não precisa de prévia', () => {
  assert.equal(previewSizeFor(1200, 800), null);
  assert.equal(previewSizeFor(PREVIEW_MAX_PX, PREVIEW_MAX_PX), null);
});

test('prévia reduz o lado maior para 1600 px, mantendo a proporção', () => {
  assert.deepEqual(previewSizeFor(4000, 3000), { widthPx: 1600, heightPx: 1200 });
  assert.deepEqual(previewSizeFor(3024, 4032), { widthPx: 1200, heightPx: 1600 });
  assert.deepEqual(previewSizeFor(20000, 10), { widthPx: 1600, heightPx: 1 }, 'nunca menos de 1 px');
});

test('prévia em JPEG para JPEG e em WebP para PNG (preserva a transparência)', () => {
  assert.equal(previewMimeFor('jpeg'), 'image/jpeg');
  assert.equal(previewMimeFor('png'), 'image/webp');
});
