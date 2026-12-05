import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assessPrintQuality, effectiveDpi, QualityLevel } from './PrintQuality.js';
import { FitMode } from '../../../shared/domain/FitMode.js';

const square = { widthPx: 1280, heightPx: 1280 };

test('1280 px em 10 cm ≈ 325 DPI (excelente)', () => {
  const q = assessPrintQuality(square, { widthMm: 100, heightMm: 100 }, FitMode.COVER);
  assert.equal(q.dpi, 325);
  assert.equal(q.level, QualityLevel.GREAT);
});

test('faixas de qualidade', () => {
  const at = (mm) => assessPrintQuality(square, { widthMm: mm, heightMm: mm }, FitMode.COVER).level;
  assert.equal(at(150), QualityLevel.GOOD); // ~217 DPI
  assert.equal(at(200), QualityLevel.OK); // ~163 DPI
  assert.equal(at(300), QualityLevel.LOW); // ~108 DPI
});

test('COVER usa o eixo mais ampliado; CONTAIN o eixo limitante', () => {
  const wide = { widthPx: 2000, heightPx: 1000 };
  const box = { widthMm: 100, heightMm: 100 };
  assert.ok(Math.abs(effectiveDpi(wide, box, FitMode.COVER) - 254) < 1e-9);
  assert.ok(Math.abs(effectiveDpi(wide, box, FitMode.CONTAIN) - 508) < 1e-9);
});

test('o zoom do enquadramento reduz o DPI na mesma proporção (só em COVER)', () => {
  const box = { widthMm: 100, heightMm: 100 };
  assert.equal(assessPrintQuality(square, box, FitMode.COVER, 2).dpi, 163);
  assert.equal(assessPrintQuality(square, box, FitMode.CONTAIN, 2).dpi, 325);
});
