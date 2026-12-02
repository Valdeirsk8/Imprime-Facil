// Teste de integração do adaptador com a biblioteca pdf-lib real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { PdfLibDocumentRenderer } from './PdfLibDocumentRenderer.js';
import { createPrintJob } from '../../domain/PrintJob.js';
import { planLayout } from '../../../sheet-layout/domain/LayoutPlanner.js';
import { findPaper } from '../../../sheet-layout/domain/Paper.js';
import { JPEG_40x20, PNG_40x20 } from '../../../../shared/__fixtures__/images.js';

const MM_TO_PT = 72 / 25.4;

function jobFor(bytes, format, quantity) {
  const layout = planLayout({
    paper: findPaper('A4'), orientation: 'auto', copyWidthMm: 100, copyHeightMm: 50,
    marginMm: 5, gapMm: 0, allowRotation: true, quantity,
  });
  return createPrintJob({
    title: 'teste', image: { bytes, format, widthPx: 40, heightPx: 20 }, layout, fitMode: 'cover', cutMarks: true,
  });
}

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
