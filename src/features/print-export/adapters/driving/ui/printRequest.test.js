import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPrintRequest } from './printRequest.js';
import { createPrintJob } from '../../../domain/PrintJob.js';
import { planLayout } from '../../../../sheet-layout/domain/LayoutPlanner.js';
import { findPaper } from '../../../../sheet-layout/domain/Paper.js';

const image = (name, path = '') => ({ name, path, bytes: new Uint8Array([1]), format: 'jpeg', widthPx: 100, heightPx: 100 });
const CENTERED = { zoom: 1, offsetX: 0, offsetY: 0 };

function viewOf(printImages, copiesEach, shape = 'circle') {
  const layout = planLayout({
    paper: findPaper('A4'), orientation: 'auto', copyWidthMm: 50, copyHeightMm: 50,
    marginMm: 5, gapMm: 0, allowRotation: true, quantity: printImages.length * copiesEach,
  });
  return {
    settings: { cutMarks: true },
    layout,
    fitMode: 'cover',
    copy: { shape, widthCm: 5, heightCm: 5, cornerRadiusMm: 0 },
    printImages,
    copiesEach,
  };
}

test('uma imagem: o mesmo pedido de antes, com a imagem em todas as cópias', () => {
  const request = buildPrintRequest(viewOf([{ image: image('adesivo.png', 'C:/a/adesivo.png'), framing: { zoom: 2, offsetX: 0.5, offsetY: 0 } }], 3));
  assert.equal(request.fileName, 'adesivo_redondo_5cm_3un.pdf');
  assert.equal(request.nearPath, 'C:/a/adesivo.png');
  assert.equal(request.job.title, 'adesivo – Ø 5 cm – 3 cópias');
  assert.equal(request.job.images.length, 1);
  assert.deepEqual(request.job.images[0].framing, { zoom: 2, offsetX: 0.5, offsetY: 0 });
  assert.deepEqual(request.job.layout.sheets.flat().map((s) => s.imageIndex), [0, 0, 0]);
  assert.ok(createPrintJob(request.job), 'é um trabalho válido');
});

test('várias imagens: cópias agrupadas, enquadramento de cada uma e nome com a contagem', () => {
  const printImages = [
    { image: image('01-Ana.jpg'), framing: { zoom: 1.5, offsetX: 0, offsetY: -1 } },
    { image: image('02-Bruno.jpg', 'C:/turma/02-Bruno.jpg'), framing: CENTERED },
    { image: image('03-Clara.jpg', 'C:/turma/03-Clara.jpg'), framing: CENTERED },
  ];
  const request = buildPrintRequest(viewOf(printImages, 2));
  assert.equal(request.fileName, '3-imagens_redondo_5cm_6un.pdf');
  assert.equal(request.job.title, '3 imagens – Ø 5 cm – 6 cópias');
  assert.equal(request.nearPath, 'C:/turma/02-Bruno.jpg', 'a primeira que veio do disco');
  assert.deepEqual(request.job.layout.sheets.flat().map((s) => s.imageIndex), [0, 0, 1, 1, 2, 2]);
  assert.deepEqual(request.job.images.map((i) => i.framing.zoom), [1.5, 1, 1]);
  assert.equal(createPrintJob(request.job).images.length, 3);
});
