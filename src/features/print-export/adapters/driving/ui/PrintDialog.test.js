import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickPrinter, summaryText } from './PrintDialog.js';

const printers = [
  { name: 'Fax', isDefault: false },
  { name: 'HP', isDefault: true },
  { name: 'Epson', isDefault: false },
];

test('pré-seleção: a preferida que ainda existe, senão a padrão, senão a primeira', () => {
  assert.equal(pickPrinter(printers, ['', 'Epson']), 'Epson');
  assert.equal(pickPrinter(printers, ['Removida', 'Epson']), 'Epson');
  assert.equal(pickPrinter(printers, ['Removida']), 'HP');
  assert.equal(pickPrinter(printers.map((p) => ({ ...p, isDefault: false }))), 'Fax');
  assert.equal(pickPrinter([], ['HP']), '');
});

test('o resumo da impressão conta as imagens e o total de cópias quando há várias', () => {
  const base = { sheets: 1, paperLabel: 'A4', orientationLabel: 'Retrato' };
  assert.equal(summaryText({ ...base, imageCount: 1, totalCopies: 10 }), '1 folha · A4 · Retrato');
  assert.equal(
    summaryText({ ...base, sheets: 3, imageCount: 30, totalCopies: 60 }),
    '30 imagens · 60 cópias · 3 folhas · A4 · Retrato',
  );
});
