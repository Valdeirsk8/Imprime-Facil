import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickPrinter } from './PrintDialog.js';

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
