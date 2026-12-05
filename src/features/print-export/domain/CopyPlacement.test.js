import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeCopy } from './CopyPlacement.js';
import { FitMode } from '../../../shared/domain/FitMode.js';

const PAGE_H = 297;
const apply = ([a, b, c, d, e, f], x, y) => [a * x + c * y + e, b * x + d * y + f];

/** Retângulo (origem inferior-esquerda) coberto pelo clip após a transformação. */
function coveredRect(p) {
  const corners = [[0, 0], [p.clip.width, 0], [0, p.clip.height], [p.clip.width, p.clip.height]]
    .map(([x, y]) => apply(p.transform, x, y));
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  return { left: Math.min(...xs), right: Math.max(...xs), bottom: Math.min(...ys), top: Math.max(...ys) };
}

for (const rotated of [false, true]) {
  test(`o recorte cobre exatamente o slot (girada = ${rotated})`, () => {
    const slot = { x: 10, y: 20, width: 90, height: 50, rotated };
    const r = coveredRect(placeCopy(slot, PAGE_H, { widthPx: 900, heightPx: 500 }, FitMode.COVER));
    assert.ok(Math.abs(r.left - 10) < 1e-9 && Math.abs(r.right - 100) < 1e-9);
    assert.ok(Math.abs(r.top - (PAGE_H - 20)) < 1e-9 && Math.abs(r.bottom - (PAGE_H - 70)) < 1e-9);
  });
}

test('cópia girada usa a caixa no espaço da imagem (dimensões trocadas)', () => {
  const p = placeCopy({ x: 0, y: 0, width: 90, height: 50, rotated: true }, PAGE_H, { widthPx: 500, heightPx: 900 }, FitMode.COVER);
  assert.deepEqual(p.clip, { width: 50, height: 90 });
  assert.deepEqual(p.image, { x: 0, y: 0, width: 50, height: 90 });
});

test('o topo da imagem girada aponta para a esquerda (90° anti-horário)', () => {
  const p = placeCopy({ x: 0, y: 0, width: 90, height: 50, rotated: true }, PAGE_H, { widthPx: 500, heightPx: 900 }, FitMode.COVER);
  const [topX] = apply(p.transform, 25, 90); // meio da borda superior da imagem
  const [bottomX] = apply(p.transform, 25, 0);
  assert.ok(topX < bottomX);
});

test('sem opções o contorno é o retângulo da caixa', () => {
  const p = placeCopy({ x: 0, y: 0, width: 90, height: 50, rotated: false }, PAGE_H, { widthPx: 900, heightPx: 500 }, FitMode.COVER);
  assert.deepEqual(p.outline.map((c) => c.op), ['M', 'L', 'L', 'L', 'Z']);
});

test('cópia redonda: contorno em curvas e imagem enquadrada', () => {
  const p = placeCopy(
    { x: 0, y: 0, width: 50, height: 50, rotated: false }, PAGE_H, { widthPx: 1000, heightPx: 500 }, FitMode.COVER,
    { shape: 'circle', framing: { zoom: 1, offsetX: -1, offsetY: 0 } },
  );
  assert.equal(p.outline.filter((c) => c.op === 'C').length, 4);
  assert.deepEqual(p.image, { x: 0, y: 0, width: 100, height: 50 }); // borda esquerda da imagem
});
