import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPrintJob } from './PrintJob.js';
import { DomainError } from '../../../shared/domain/DomainError.js';
import { validJobInput } from '../__fixtures__/printJobInput.js';


test('cria um trabalho imutável a partir de dados válidos', () => {
  const job = createPrintJob(validJobInput());
  assert.ok(Object.isFrozen(job) && Object.isFrozen(job.sheets[0][0]));
  assert.deepEqual(job.page, { widthMm: 210, heightMm: 297 });
});

test('rejeita trabalhos inválidos', () => {
  const broken = [
    (j) => { j.images = []; },
    (j) => { delete j.images; },
    (j) => { j.images[0].bytes = new Uint8Array(); },
    (j) => { j.images[0].format = 'gif'; },
    (j) => { j.images[0].framing = { zoom: 0, offsetX: 0, offsetY: 0 }; },
    (j) => { j.layout.sheets[0][0].imageIndex = 1; }, // só existe a imagem 0
    (j) => { j.layout.sheets[0][0].imageIndex = -1; },
    (j) => { delete j.layout.sheets[0][0].imageIndex; },
    (j) => { j.layout.sheets = []; },
    (j) => { j.layout.sheets = [[]]; },
    (j) => { j.fitMode = 'zoom'; },
    (j) => { j.layout.sheets[0][0].x = 200; }, // sai da folha
    (j) => { j.layout.sheets[0][0].width = -1; },
    (j) => { j.shape = 'star'; },
    (j) => { j.cornerRadiusMm = -2; },
    (j) => { j.shape = 'circle'; }, // slot 100×50 não é quadrado
  ];
  for (const breakIt of broken) {
    const input = validJobInput();
    breakIt(input);
    assert.throws(() => createPrintJob(input), DomainError);
  }
});

test('sem formato informado, a cópia é um retângulo centralizado', () => {
  const job = createPrintJob(validJobInput());
  assert.equal(job.shape, 'rectangle');
  assert.equal(job.cornerRadiusMm, 0);
  assert.deepEqual(job.images[0].framing, { zoom: 1, offsetX: 0, offsetY: 0 });
});

test('aceita cópias redondas em slots quadrados e ignora o raio de canto', () => {
  const input = { ...validJobInput(), shape: 'circle', cornerRadiusMm: 4 };
  input.images[0].framing = { zoom: 2, offsetX: 0.5, offsetY: -1 };
  input.layout.sheets = [[{ x: 5, y: 5, width: 50, height: 50, rotated: false, imageIndex: 0 }]];
  const job = createPrintJob(input);
  assert.equal(job.shape, 'circle');
  assert.equal(job.cornerRadiusMm, 0);
  assert.ok(Object.isFrozen(job.images[0].framing));
  assert.equal(job.images[0].framing.zoom, 2);
});

test('várias imagens: cada uma com o seu enquadramento, cada cópia com a sua imagem', () => {
  const input = validJobInput();
  input.images = [
    { bytes: new Uint8Array([1]), format: 'jpeg', widthPx: 40, heightPx: 20, framing: { zoom: 1.5, offsetX: -1, offsetY: 0 } },
    { bytes: new Uint8Array([2]), format: 'png', widthPx: 20, heightPx: 40 },
  ];
  input.layout.sheets = [[
    { x: 5, y: 5, width: 50, height: 50, rotated: false, imageIndex: 0 },
    { x: 55, y: 5, width: 50, height: 50, rotated: false, imageIndex: 1 },
  ]];
  const job = createPrintJob({ ...input, shape: 'circle' });
  assert.deepEqual(job.sheets[0].map((s) => s.imageIndex), [0, 1]);
  assert.deepEqual(job.images.map((i) => i.framing.zoom), [1.5, 1]);
  assert.equal(job.images[1].format, 'png');
  assert.ok(Object.isFrozen(job.images) && Object.isFrozen(job.images[1]));
  assert.equal(job.framing, undefined, 'o enquadramento não fica mais no trabalho inteiro');
});
