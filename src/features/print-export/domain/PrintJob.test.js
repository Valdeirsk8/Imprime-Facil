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
    (j) => { j.image.bytes = new Uint8Array(); },
    (j) => { j.image.format = 'gif'; },
    (j) => { j.layout.sheets = []; },
    (j) => { j.layout.sheets = [[]]; },
    (j) => { j.fitMode = 'zoom'; },
    (j) => { j.layout.sheets[0][0].x = 200; }, // sai da folha
    (j) => { j.layout.sheets[0][0].width = -1; },
  ];
  for (const breakIt of broken) {
    const input = validJobInput();
    breakIt(input);
    assert.throws(() => createPrintJob(input), DomainError);
  }
});
