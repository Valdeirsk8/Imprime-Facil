// Teste de integração do adaptador com a biblioteca pdf-lib real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { PdfLibDocumentRenderer } from './PdfLibDocumentRenderer.js';
import { createPrintJob } from '../../domain/PrintJob.js';
import { planLayout } from '../../../sheet-layout/domain/LayoutPlanner.js';
import { assignImages } from '../../../sheet-layout/domain/ImageAssignment.js';
import { findPaper } from '../../../sheet-layout/domain/Paper.js';
import { JPEG_40x20, PNG_40x20 } from '../../../../shared/__fixtures__/images.js';

const MM_TO_PT = 72 / 25.4;

/** images: [{bytes, format, framing?}] (40×20 px); copiesEach cópias de cada imagem. */
function multiJob(images, copiesEach, copy = {}) {
  const { widthMm = 100, heightMm = 50, ...shape } = copy;
  const layout = planLayout({
    paper: findPaper('A4'), orientation: 'auto', copyWidthMm: widthMm, copyHeightMm: heightMm,
    marginMm: 5, gapMm: 0, allowRotation: true, quantity: images.length * copiesEach,
  });
  return createPrintJob({
    title: 'teste',
    images: images.map((image) => ({ widthPx: 40, heightPx: 20, ...image })),
    layout: { ...layout, sheets: assignImages(layout.sheets, images.length, copiesEach) },
    fitMode: 'cover',
    cutMarks: true,
    ...shape,
  });
}

function jobFor(bytes, format, quantity, copy = {}) {
  const { framing, ...rest } = copy;
  return multiJob([{ bytes, format, framing }], quantity, rest);
}

/** Operadores de desenho da primeira página (texto do content stream). */
async function firstPageOperators(job) {
  return pageOperators(await PDFDocument.load(await new PdfLibDocumentRenderer().render(job)), 0);
}

function pageOperators(pdf, index) {
  const contents = pdf.getPage(index).node.Contents();
  const streams = contents instanceof PDFRawStream ? [contents]
    : contents.asArray().map((ref) => pdf.context.lookup(ref));
  return streams.map((s) => {
    const raw = Buffer.from(s.contents);
    return (s.dict.get(PDFName.of('Filter')) === PDFName.of('FlateDecode') ? inflateSync(raw) : raw).toString('latin1');
  }).join('\n');
}

const count = (text, re) => (text.match(re) || []).length;
const CURVE = /\sc\n/g; // curva de Bézier ("x1 y1 x2 y2 x y c")
const CLIP = /\sW\n/g; // recorte pelo contorno atual

function imageStreams(pdf) {
  return pdf.context.enumerateIndirectObjects()
    .map(([, obj]) => obj)
    .filter((obj) => obj instanceof PDFRawStream && obj.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'));
}

test('gera uma página por folha, no tamanho exato do papel', async () => {
  const job = jobFor(JPEG_40x20, 'jpeg', 25);
  const pdf = await PDFDocument.load(await new PdfLibDocumentRenderer().render(job));
  assert.equal(pdf.getPageCount(), job.sheets.length);
  const { width, height } = pdf.getPage(0).getSize();
  assert.ok(Math.abs(width - job.page.widthMm * MM_TO_PT) < 0.01);
  assert.ok(Math.abs(height - job.page.heightMm * MM_TO_PT) < 0.01);
  assert.equal(pdf.getTitle(), 'teste');
});

test('JPEG é embutido uma única vez e com os bytes originais (sem recompressão)', async () => {
  const bytes = await new PdfLibDocumentRenderer().render(jobFor(JPEG_40x20, 'jpeg', 30));
  const pdf = await PDFDocument.load(bytes);
  const images = imageStreams(pdf);
  assert.equal(images.length, 1);
  assert.equal(images[0].dict.get(PDFName.of('Filter')), PDFName.of('DCTDecode'));
  assert.ok(Buffer.from(images[0].contents).equals(Buffer.from(JPEG_40x20)));
});

test('PNG é embutido sem perdas (FlateDecode)', async () => {
  const pdf = await PDFDocument.load(await new PdfLibDocumentRenderer().render(jobFor(PNG_40x20, 'png', 3)));
  const images = imageStreams(pdf);
  assert.equal(images.length, 1);
  assert.equal(images[0].dict.get(PDFName.of('Filter')), PDFName.of('FlateDecode'));
});

test('várias imagens: cada uma embutida uma única vez, com os bytes originais', async () => {
  const pdf = await PDFDocument.load(await new PdfLibDocumentRenderer().render(
    multiJob([{ bytes: JPEG_40x20, format: 'jpeg' }, { bytes: PNG_40x20, format: 'png' }, { bytes: JPEG_40x20, format: 'jpeg' }], 4),
  ));
  const images = imageStreams(pdf);
  assert.equal(images.length, 3, 'uma por entrada da lista (a mesma foto duas vezes conta duas)');
  const filters = images.map((i) => i.dict.get(PDFName.of('Filter')).asString()).sort();
  assert.deepEqual(filters, ['/DCTDecode', '/DCTDecode', '/FlateDecode']);
  assert.ok(images.filter((i) => i.dict.get(PDFName.of('Filter')) === PDFName.of('DCTDecode'))
    .every((i) => Buffer.from(i.contents).equals(Buffer.from(JPEG_40x20))));
});

test('cada cópia desenha a imagem que lhe cabe', async () => {
  const job = multiJob([{ bytes: JPEG_40x20, format: 'jpeg' }, { bytes: PNG_40x20, format: 'png' }], 2);
  const pdf = await PDFDocument.load(await new PdfLibDocumentRenderer().render(job));
  const ops = pageOperators(pdf, 0).match(/\/\S+ Do/g);
  const xObjects = pdf.getPage(0).node.Resources().lookup(PDFName.of('XObject'));
  const filterOf = (name) => pdf.context.lookup(xObjects.get(PDFName.of(name.slice(1, -3)))).dict.get(PDFName.of('Filter')).asString();
  assert.deepEqual(ops.map(filterOf), ['/DCTDecode', '/DCTDecode', '/FlateDecode', '/FlateDecode']);
});

test('cada imagem usa o próprio enquadramento (zoom no círculo)', async () => {
  const job = multiJob([
    { bytes: JPEG_40x20, format: 'jpeg', framing: { zoom: 2, offsetX: 0, offsetY: 0 } },
    { bytes: JPEG_40x20, format: 'jpeg' },
  ], 2, { widthMm: 50, heightMm: 50, shape: 'circle' });
  // largura desenhada de cada cópia: a escala "w 0 0 h 0 0 cm" que o drawImage emite antes do "Do"
  const widths = [...(await firstPageOperators(job)).matchAll(/([\d.]+) 0 0 [\d.]+ 0 0 cm\n1 0 0 1 0 0 cm\n\/\S+ Do/g)]
    .map((m) => Number(m[1]));
  assert.equal(widths.length, 4);
  // 40×20 px num círculo de 50 mm: preenche com 100 mm de largura; com zoom 2, 200 mm
  assert.deepEqual(widths.map((w) => Math.round(w / MM_TO_PT)), [200, 200, 100, 100]);
});

test('cópia retangular é recortada por um contorno reto (sem curvas)', async () => {
  const ops = await firstPageOperators(jobFor(JPEG_40x20, 'jpeg', 2));
  assert.equal(count(ops, CURVE), 0);
  assert.equal(count(ops, CLIP), 2);
});

test('cópia redonda é recortada por um círculo de quatro curvas', async () => {
  const job = jobFor(JPEG_40x20, 'jpeg', 3, { widthMm: 50, heightMm: 50, shape: 'circle', framing: { zoom: 1.5, offsetX: 1, offsetY: 0 } });
  const ops = await firstPageOperators(job);
  assert.equal(count(ops, CLIP), 3);
  assert.equal(count(ops, CURVE), 3 * 4);
});

test('cantos arredondados usam quatro curvas por cópia', async () => {
  const ops = await firstPageOperators(jobFor(PNG_40x20, 'png', 2, { cornerRadiusMm: 4 }));
  assert.equal(count(ops, CURVE), 2 * 4);
});

// O processo principal importa este adaptador antes de abrir a janela: o pdf-lib (~250 ms)
// só pode ser carregado na primeira geração de PDF (#3). Processo novo, porque este
// arquivo de teste já carregou o pdf-lib.
test('importar o adaptador não carrega o pdf-lib (só a primeira geração de PDF carrega)', () => {
  const script = `
    import { createRequire } from 'node:module';
    const { PdfLibDocumentRenderer } = await import(${JSON.stringify(import.meta.resolve('./PdfLibDocumentRenderer.js'))});
    const loaded = () => Object.keys(createRequire(import.meta.url).cache).some((k) => k.includes('pdf-lib'));
    const before = loaded();
    await new PdfLibDocumentRenderer().render(JSON.parse(process.argv[1], (k, v) => (k === 'bytes' ? new Uint8Array(v) : v)));
    console.log(JSON.stringify({ before, after: loaded() }));
  `;
  const job = jobFor(PNG_40x20, 'png', 1);
  const arg = JSON.stringify(job, (k, v) => (k === 'bytes' ? Array.from(v) : v));
  const out = execFileSync(process.execPath, ['--input-type=module', '-e', script, arg], { encoding: 'utf8' });
  assert.deepEqual(JSON.parse(out), { before: false, after: true });
});
