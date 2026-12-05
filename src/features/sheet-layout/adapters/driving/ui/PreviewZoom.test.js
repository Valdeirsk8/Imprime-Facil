import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PREVIEW_ZOOM, MIN_PREVIEW_ZOOM, clampPreviewZoom, scalePreviewZoom, scrollToKeepAnchor, stepPreviewZoom, zoomAnchor,
} from './PreviewZoom.js';

test('botões avançam e voltam pelas paradas, sem passar dos limites', () => {
  assert.equal(stepPreviewZoom(1, +1), 1.25);
  assert.equal(stepPreviewZoom(1, -1), 0.75);
  assert.equal(stepPreviewZoom(1.1, +1), 1.25); // zoom livre (roda) vai para a próxima parada
  assert.equal(stepPreviewZoom(1.1, -1), 1);
  assert.equal(stepPreviewZoom(MAX_PREVIEW_ZOOM, +1), MAX_PREVIEW_ZOOM);
  assert.equal(stepPreviewZoom(MIN_PREVIEW_ZOOM, -1), MIN_PREVIEW_ZOOM);
});

test('zoom contínuo é limitado', () => {
  assert.equal(scalePreviewZoom(1, 1.1), 1.1);
  assert.equal(scalePreviewZoom(3.9, 2), MAX_PREVIEW_ZOOM);
  assert.equal(scalePreviewZoom(0.6, 0.5), MIN_PREVIEW_ZOOM);
  assert.equal(clampPreviewZoom(Number.NaN), 1);
});

test('referência do zoom: folha sob o ponto e fração dentro dela', () => {
  const sheets = [{ left: 0, top: 0, width: 200, height: 300 }, { left: 230, top: 0, width: 200, height: 300 }];
  assert.deepEqual(zoomAnchor(sheets, { x: 280, y: 75 }), { index: 1, fx: 0.25, fy: 0.25 });
  // fora das folhas: a mais próxima, com a fração limitada à borda
  assert.deepEqual(zoomAnchor(sheets, { x: 210, y: 450 }), { index: 0, fx: 1, fy: 1 });
  assert.equal(zoomAnchor([], { x: 0, y: 0 }), null);
});

test('rolagem mantém o mesmo ponto da folha sob o cursor depois do zoom', () => {
  const point = { x: 100, y: 100 };
  const before = { left: 0, top: 0, width: 200, height: 300 };
  const anchor = zoomAnchor([before], point); // fx = 0,5; fy = 1/3
  const after = { left: 0, top: 0, width: 400, height: 600 }; // dobrou
  assert.deepEqual(scrollToKeepAnchor(anchor, after, point), { dx: 100, dy: 100 });
});
