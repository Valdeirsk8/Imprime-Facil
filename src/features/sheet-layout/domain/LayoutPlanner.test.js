import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planLayout } from './LayoutPlanner.js';
import { findPaper, Orientation } from './Paper.js';
import { DomainError } from '../../../shared/domain/DomainError.js';

const A4 = findPaper('A4');
const spec = (overrides) => ({
  paper: A4, orientation: Orientation.AUTO, copyWidthMm: 100, copyHeightMm: 100,
  marginMm: 5, gapMm: 0, allowRotation: true, quantity: 10, ...overrides,
});

function assertValidLayout(layout, s) {
  for (const slots of layout.sheets) {
    for (const [i, a] of slots.entries()) {
      assert.ok(a.x >= s.marginMm - 1e-6 && a.y >= s.marginMm - 1e-6, 'dentro da margem superior/esquerda');
      assert.ok(a.x + a.width <= layout.pageWidthMm - s.marginMm + 1e-6, 'dentro da margem direita');
      assert.ok(a.y + a.height <= layout.pageHeightMm - s.marginMm + 1e-6, 'dentro da margem inferior');
      const [w, h] = a.rotated ? [s.copyHeightMm, s.copyWidthMm] : [s.copyWidthMm, s.copyHeightMm];
      assert.equal(a.width, w);
      assert.equal(a.height, h);
      for (const b of slots.slice(i + 1)) {
        const separated = a.x + a.width + s.gapMm <= b.x + 1e-6 || b.x + b.width + s.gapMm <= a.x + 1e-6
          || a.y + a.height + s.gapMm <= b.y + 1e-6 || b.y + b.height + s.gapMm <= a.y + 1e-6;
        assert.ok(separated, 'cópias não se sobrepõem e respeitam o espaçamento');
      }
    }
  }
  const total = layout.sheets.reduce((n, slots) => n + slots.length, 0);
  assert.equal(total, s.quantity);
}

test('10 cópias de 10×10 cm em A4: 4 por folha, 3 folhas, sobram 2', () => {
  const s = spec();
  const layout = planLayout(s);
  assert.equal(layout.copiesPerSheet, 4);
  assert.equal(layout.sheets.length, 3);
  assert.deepEqual(layout.sheets.map((x) => x.length), [4, 4, 2]);
  assert.equal(layout.freeSlots, 2);
  assert.equal(layout.orientation, Orientation.PORTRAIT);
  assertValidLayout(layout, s);
});

test('o conjunto de cópias fica centralizado na folha', () => {
  const layout = planLayout(spec({ quantity: 4 }));
  const slots = layout.sheets[0];
  const left = Math.min(...slots.map((s) => s.x));
  const right = layout.pageWidthMm - Math.max(...slots.map((s) => s.x + s.width));
  const top = Math.min(...slots.map((s) => s.y));
  const bottom = layout.pageHeightMm - Math.max(...slots.map((s) => s.y + s.height));
  assert.ok(Math.abs(left - right) < 1e-9);
  assert.ok(Math.abs(top - bottom) < 1e-9);
});

test('gira cópias quando isso economiza folha (7×12 cm: 6 por A4)', () => {
  const s = spec({ copyWidthMm: 70, copyHeightMm: 120, quantity: 6 });
  const layout = planLayout(s);
  assert.equal(layout.sheets.length, 1);
  assert.ok(layout.sheets[0].some((slot) => slot.rotated));
  assertValidLayout(layout, s);
});

test('sem permissão para girar, nenhuma cópia é girada', () => {
  const s = spec({ copyWidthMm: 70, copyHeightMm: 120, quantity: 6, allowRotation: false });
  const layout = planLayout(s);
  assert.equal(layout.sheets.length, 2);
  assert.ok(layout.sheets.flat().every((slot) => !slot.rotated));
});

test('com o mesmo número de folhas, prefere não girar cópias', () => {
  // 9×5 cm: 12 por folha em paisagem sem girar
  const layout = planLayout(spec({ copyWidthMm: 90, copyHeightMm: 50, quantity: 10 }));
  assert.equal(layout.sheets.length, 1);
  assert.ok(layout.sheets[0].every((slot) => !slot.rotated));
});

test('orientação forçada em paisagem troca as dimensões da folha', () => {
  const layout = planLayout(spec({ orientation: Orientation.LANDSCAPE }));
  assert.equal(layout.pageWidthMm, 297);
  assert.equal(layout.pageHeightMm, 210);
});

test('espaçamento entre cópias é respeitado', () => {
  const s = spec({ copyWidthMm: 50, copyHeightMm: 50, gapMm: 3, quantity: 30 });
  assertValidLayout(planLayout(s), s);
});

test('cópia maior que a folha resulta em 0 por folha', () => {
  const layout = planLayout(spec({ copyWidthMm: 300, copyHeightMm: 300 }));
  assert.equal(layout.copiesPerSheet, 0);
  assert.deepEqual(layout.sheets, []);
});

test('aproveitamento do papel = área das cópias / área das folhas', () => {
  const layout = planLayout(spec());
  assert.ok(Math.abs(layout.paperUsage - (10 * 100 * 100) / (3 * 210 * 297)) < 1e-12);
});

test('entradas inválidas geram DomainError', () => {
  assert.throws(() => planLayout(spec({ quantity: 0 })), DomainError);
  assert.throws(() => planLayout(spec({ quantity: 1.5 })), DomainError);
  assert.throws(() => planLayout(spec({ copyWidthMm: 0 })), DomainError);
  assert.throws(() => planLayout(spec({ marginMm: -1 })), DomainError);
});

test('invariantes valem para várias combinações de tamanho, papel e espaçamento', () => {
  const papers = ['A4', 'A5', 'Letter', 'P10x15'].map(findPaper);
  for (const paper of papers) {
    for (const [w, h] of [[20, 30], [45, 45], [90, 50], [33, 71], [140, 60]]) {
      for (const gapMm of [0, 2.5]) {
        for (const allowRotation of [true, false]) {
          const s = spec({ paper, copyWidthMm: w, copyHeightMm: h, gapMm, allowRotation, quantity: 17 });
          const layout = planLayout(s);
          if (layout.copiesPerSheet > 0) assertValidLayout(layout, s);
        }
      }
    }
  }
});
