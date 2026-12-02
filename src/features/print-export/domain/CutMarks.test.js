import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCutMarks } from './CutMarks.js';

const page = { widthMm: 210, heightMm: 297 };
const grid2x2 = [
  { x: 5, y: 48.5, width: 100, height: 100 }, { x: 105, y: 48.5, width: 100, height: 100 },
  { x: 5, y: 148.5, width: 100, height: 100 }, { x: 105, y: 148.5, width: 100, height: 100 },
];

// inclui a borda: um traço sobre a borda de uma cópia apareceria na impressão
const insideAnySlot = (x, y, slots) => slots.some((s) => x >= s.x && x <= s.x + s.width && y >= s.y && y <= s.y + s.height);

test('grade 2×2: uma marca por linha de corte em cada margem, sem duplicatas', () => {
  const marks = computeCutMarks(grid2x2, page);
  // 3 linhas verticais × (topo + base) + 3 linhas horizontais × (esquerda + direita)
  assert.equal(marks.length, 12);
});

test('nenhuma marca invade uma cópia ou sai da folha', () => {
  for (const m of computeCutMarks(grid2x2, page)) {
    for (const [x, y] of [[m.x1, m.y1], [m.x2, m.y2], [(m.x1 + m.x2) / 2, (m.y1 + m.y2) / 2]]) {
      assert.ok(!insideAnySlot(x, y, grid2x2));
      assert.ok(x >= 0 && x <= page.widthMm && y >= 0 && y <= page.heightMm);
    }
  }
});

test('não marca uma borda cuja linha atravessaria outra cópia', () => {
  // cópia pequena abaixo de uma larga: a borda direita da pequena (x=55) não pode ser marcada no topo
  const slots = [{ x: 5, y: 5, width: 200, height: 50 }, { x: 5, y: 55, width: 50, height: 50 }];
  const marks = computeCutMarks(slots, page);
  assert.ok(!marks.some((m) => m.x1 === 55 && m.y2 < 5));
  assert.ok(marks.some((m) => m.x1 === 55 && m.y1 > 105)); // mas é marcada embaixo
});

test('sem margem não há espaço para marcas', () => {
  assert.equal(computeCutMarks([{ x: 0, y: 0, width: 210, height: 297 }], page).length, 0);
});
