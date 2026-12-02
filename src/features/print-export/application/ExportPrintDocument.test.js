import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExportPrintDocument } from './ExportPrintDocument.js';
import { OpenExportedDocument } from './OpenExportedDocument.js';
import { ExportedDocuments } from './ExportedDocuments.js';
import { DomainError } from '../../../shared/domain/DomainError.js';
import { validJobInput } from '../__fixtures__/printJobInput.js';

function setup({ chosenPath = 'C:/out/doc.pdf' } = {}) {
  const log = [];
  const exportedDocuments = new ExportedDocuments();
  const useCase = new ExportPrintDocument({
    renderer: { render: async (job) => { log.push(['render', job.title]); return new Uint8Array([9]); } },
    destinationPicker: { choose: async (hint) => { log.push(['choose', hint]); return chosenPath; } },
    writer: { write: async (path, bytes) => { log.push(['write', path, bytes.length]); } },
    exportedDocuments,
  });
  return { useCase, log, exportedDocuments };
}

const request = () => ({ job: validJobInput(), fileName: 'doc.pdf', nearPath: 'C:/img/a.jpg' });

test('escolhe o destino, gera, grava e registra o documento', async () => {
  const { useCase, log, exportedDocuments } = setup();
  const result = await useCase.execute(request());
  assert.deepEqual(result, { status: 'saved', path: 'C:/out/doc.pdf' });
  assert.deepEqual(log.map((l) => l[0]), ['choose', 'render', 'write']);
  assert.deepEqual(log[0][1], { fileName: 'doc.pdf', nearPath: 'C:/img/a.jpg' });
  assert.ok(exportedDocuments.has('C:/out/doc.pdf'));
});

test('cancelar o diálogo não gera nem grava nada', async () => {
  const { useCase, log } = setup({ chosenPath: null });
  assert.deepEqual(await useCase.execute(request()), { status: 'cancelled' });
  assert.deepEqual(log.map((l) => l[0]), ['choose']);
});

test('trabalho inválido falha antes de abrir o diálogo', async () => {
  const { useCase, log } = setup();
  const bad = request();
  bad.job.layout.sheets = [];
  await assert.rejects(useCase.execute(bad), DomainError);
  assert.equal(log.length, 0);
});

test('só documentos exportados nesta sessão podem ser abertos', async () => {
  const exportedDocuments = new ExportedDocuments();
  const opened = [];
  const open = new OpenExportedDocument({
    viewer: { open: async (p) => opened.push(['open', p]), reveal: async (p) => opened.push(['reveal', p]) },
    exportedDocuments,
  });
  assert.throws(() => open.open('C:/Windows/system32/calc.exe'), DomainError);
  exportedDocuments.add('C:/out/doc.pdf');
  await open.open('C:/out/doc.pdf');
  await open.reveal('C:/out/doc.pdf');
  assert.deepEqual(opened, [['open', 'C:/out/doc.pdf'], ['reveal', 'C:/out/doc.pdf']]);
});
