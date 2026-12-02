import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planSheetLayout } from './PlanSheetLayout.js';

test('converte o pedido (cm, id do papel) para o domínio', () => {
  const layout = planSheetLayout({
    paperId: 'A4', orientation: 'auto', widthCm: 10, heightCm: 10,
    marginMm: 5, gapMm: 0, allowRotation: true, quantity: 10,
  });
  assert.equal(layout.copiesPerSheet, 4);
  assert.equal(layout.sheets[0][0].width, 100); // mm
});
