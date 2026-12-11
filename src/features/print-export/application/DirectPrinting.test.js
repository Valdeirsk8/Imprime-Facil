import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckPrinterPaper, ListPrinters, OpenPrinterPreferences, PrintDocument } from './DirectPrinting.js';
import { DomainError } from '../../../shared/domain/DomainError.js';
import { validJobInput } from '../__fixtures__/printJobInput.js';

const A4 = { name: 'A4', widthMm: 210, heightMm: 297 };

function fakeCatalog({ printers = [{ name: 'HP', displayName: 'HP Smart', isDefault: true }], papers = [A4] } = {}) {
  const calls = [];
  return {
    calls,
    list: async () => { calls.push(['list']); return printers; },
    exists: async (name) => { calls.push(['exists', name]); return printers.some((p) => p.name === name); },
    papers: async (name) => { calls.push(['papers', name]); return papers; },
  };
}

test('lista as impressoras com nome de exibição e padrão', async () => {
  const catalog = fakeCatalog({ printers: [{ name: 'A', displayName: '', isDefault: undefined }, { name: 'B', displayName: 'Bê', isDefault: true }] });
  const result = await new ListPrinters({ catalog }).execute();
  assert.deepEqual(result, {
    status: 'ok',
    printers: [{ name: 'A', displayName: 'A', isDefault: false }, { name: 'B', displayName: 'Bê', isDefault: true }],
  });
});

test('imprime na impressora escolhida com o papel resolvido pelo domínio', async () => {
  const catalog = fakeCatalog();
  const printed = [];
  const useCase = new PrintDocument({ catalog, printer: { print: async (job, options) => printed.push({ job, options }) } });
  const result = await useCase.execute({ job: validJobInput(), printerName: 'HP' });
  assert.deepEqual(result, { status: 'printed', printerName: 'HP', sheets: 1 });
  assert.equal(printed.length, 1);
  assert.equal(printed[0].job.title, 'teste');
  assert.equal(printed[0].options.printerName, 'HP');
  assert.deepEqual({ ...printed[0].options.media },
    { widthMm: 210, heightMm: 297, landscape: false, supported: true, paperName: 'A4' });
});

test('papel não suportado não impede a impressão (as cópias mantêm a medida)', async () => {
  const printed = [];
  const useCase = new PrintDocument({ catalog: fakeCatalog({ papers: [] }), printer: { print: async (_j, o) => printed.push(o) } });
  await useCase.execute({ job: validJobInput(), printerName: 'HP' });
  assert.equal(printed[0].media.supported, false);
});

test('impressora que não está na lista é recusada antes de imprimir', async () => {
  const printed = [];
  const useCase = new PrintDocument({ catalog: fakeCatalog(), printer: { print: async () => printed.push(1) } });
  await assert.rejects(useCase.execute({ job: validJobInput(), printerName: 'Outra' }), DomainError);
  assert.equal(printed.length, 0);
});

test('trabalho inválido falha antes de consultar impressoras', async () => {
  const catalog = fakeCatalog();
  const useCase = new PrintDocument({ catalog, printer: { print: async () => {} } });
  const job = validJobInput();
  job.layout.sheets = [];
  await assert.rejects(useCase.execute({ job, printerName: 'HP' }), DomainError);
  await assert.rejects(useCase.execute({ job: validJobInput(), printerName: '' }), DomainError);
  await assert.rejects(useCase.execute(), DomainError);
  assert.equal(catalog.calls.length, 0);
});

test('a recusa da impressora chega como erro', async () => {
  const useCase = new PrintDocument({
    catalog: fakeCatalog(),
    printer: { print: async () => { throw new DomainError('A impressão foi cancelada.'); } },
  });
  await assert.rejects(useCase.execute({ job: validJobInput(), printerName: 'HP' }), /cancelada/);
});

test('confere se a impressora oferece o papel da folha', async () => {
  const useCase = new CheckPrinterPaper({ catalog: fakeCatalog() });
  assert.deepEqual(await useCase.execute({ printerName: 'HP', page: { widthMm: 297, heightMm: 210 } }),
    { status: 'ok', supported: true, paperName: 'A4' });
  const photo = new CheckPrinterPaper({ catalog: fakeCatalog({ papers: [A4] }) });
  assert.deepEqual(await photo.execute({ printerName: 'HP', page: { widthMm: 100, heightMm: 150 } }),
    { status: 'ok', supported: false, paperName: null });
  const unknown = new CheckPrinterPaper({ catalog: fakeCatalog({ papers: null }) });
  assert.equal((await unknown.execute({ printerName: 'HP', page: { widthMm: 100, heightMm: 150 } })).supported, null);
});

test('conferir papel valida a folha e a impressora', async () => {
  const catalog = fakeCatalog();
  const useCase = new CheckPrinterPaper({ catalog });
  await assert.rejects(useCase.execute({ printerName: 'HP', page: { widthMm: -1, heightMm: 2 } }), DomainError);
  await assert.rejects(useCase.execute({ printerName: 'HP' }), DomainError);
  assert.equal(catalog.calls.length, 0);
  await assert.rejects(useCase.execute({ printerName: 'Outra', page: { widthMm: 210, heightMm: 297 } }), DomainError);
});

test('preferências só abrem para impressoras da lista', async () => {
  const opened = [];
  const useCase = new OpenPrinterPreferences({ catalog: fakeCatalog(), preferences: { open: async (n) => opened.push(n) } });
  assert.deepEqual(await useCase.execute('HP'), { status: 'ok' });
  await assert.rejects(useCase.execute('"; rm -rf'), DomainError);
  await assert.rejects(useCase.execute(''), DomainError);
  assert.deepEqual(opened, ['HP']);
});
