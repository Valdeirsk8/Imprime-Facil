import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignImages } from './ImageAssignment.js';
import { planLayout } from './LayoutPlanner.js';
import { findPaper } from './Paper.js';
import { DomainError } from '../../../shared/domain/DomainError.js';

const circles = (quantity) => planLayout({
  paper: findPaper('A4'), orientation: 'auto', copyWidthMm: 50, copyHeightMm: 50,
  marginMm: 5, gapMm: 0, allowRotation: true, quantity,
}).sheets;

const indexes = (sheets) => sheets.map((slots) => slots.map((s) => s.imageIndex));

test('uma cópia de cada: cada espaço recebe uma imagem, na ordem', () => {
  const sheets = assignImages(circles(3), 3, 1);
  assert.deepEqual(indexes(sheets), [[0, 1, 2]]);
});

test('cópias da mesma imagem ficam juntas (A, A, B, B…)', () => {
  assert.deepEqual(indexes(assignImages(circles(6), 3, 2)), [[0, 0, 1, 1, 2, 2]]);
});

test('continua na folha seguinte sem embaralhar', () => {
  // 20 círculos de 5 cm por A4: 15 imagens × 2 = 30 cópias em 2 folhas
  const sheets = assignImages(circles(30), 15, 2);
  assert.equal(sheets.length, 2);
  assert.deepEqual(sheets.flat().map((s) => s.imageIndex), Array.from({ length: 30 }, (_, i) => Math.floor(i / 2)));
  assert.deepEqual(sheets[1].map((s) => s.imageIndex), [10, 10, 11, 11, 12, 12, 13, 13, 14, 14]);
});

test('mantém a geometria dos espaços e devolve tudo imutável', () => {
  const planned = circles(2);
  const [[a, b]] = assignImages(planned, 1, 2);
  assert.deepEqual({ ...a, imageIndex: undefined }, { ...planned[0][0], imageIndex: undefined });
  assert.equal(b.imageIndex, 0);
  assert.ok(Object.isFrozen(a));
  const sheets = assignImages(planned, 1, 2);
  assert.ok(Object.isFrozen(sheets) && Object.isFrozen(sheets[0]));
});

test('recusa quantidades que não batem com os espaços', () => {
  assert.throws(() => assignImages(circles(5), 3, 2), DomainError);
  assert.throws(() => assignImages(circles(2), 0, 2), DomainError);
  assert.throws(() => assignImages(circles(2), 2, 0), DomainError);
});
