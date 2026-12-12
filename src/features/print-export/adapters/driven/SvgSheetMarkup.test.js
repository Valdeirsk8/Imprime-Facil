import { test } from 'node:test';
import assert from 'node:assert/strict';
import { svgSheetMarkup } from './SvgSheetMarkup.js';
import { createPrintJob } from '../../domain/PrintJob.js';
import { placeCopy } from '../../domain/CopyPlacement.js';
import { computeCutMarks } from '../../domain/CutMarks.js';
import { planLayout } from '../../../sheet-layout/domain/LayoutPlanner.js';
import { assignImages } from '../../../sheet-layout/domain/ImageAssignment.js';
import { findPaper } from '../../../sheet-layout/domain/Paper.js';

const IMAGE = { bytes: new Uint8Array([1]), format: 'jpeg', widthPx: 800, heightPx: 600 };

function jobFor({
  paperId = 'A4', orientation = 'auto', widthMm = 70, heightMm = 50, quantity = 14, gapMm = 2, images = [IMAGE], ...rest
} = {}) {
  const layout = planLayout({
    paper: findPaper(paperId), orientation, copyWidthMm: widthMm, copyHeightMm: heightMm,
    marginMm: 5, gapMm, allowRotation: true, quantity: quantity * images.length,
  });
  return createPrintJob({
    title: 'cartões <teste>', images, layout: { ...layout, sheets: assignImages(layout.sheets, images.length, quantity) },
    fitMode: 'cover', cutMarks: true, ...rest,
  });
}

const count = (text, re) => (text.match(re) || []).length;

test('uma <svg> por folha, no tamanho exato da página em mm, com @page sem margem', () => {
  const job = jobFor({ orientation: 'portrait', quantity: 20 });
  const html = svgSheetMarkup(job, ['imagem.jpg']);
  assert.equal(count(html, /<svg class="sheet"/g), job.sheets.length);
  assert.ok(job.sheets.length > 1);
  assert.ok(html.includes('width="210mm" height="297mm" viewBox="0 0 210 297"'));
  assert.ok(html.includes('@page{size:210mm 297mm;margin:0}'));
  assert.ok(html.includes('.sheet:last-child{break-after:auto}'));
});

test('folha em paisagem usa as dimensões já orientadas', () => {
  const job = jobFor({ orientation: 'landscape', widthMm: 100, heightMm: 100, quantity: 2 });
  const html = svgSheetMarkup(job, ['imagem.jpg']);
  assert.ok(html.includes('width="297mm" height="210mm"'));
  assert.ok(html.includes('@page{size:297mm 210mm;margin:0}'));
});

test('cada cópia referencia a mesma imagem e usa a geometria do PDF (inclusive giradas)', () => {
  const job = jobFor();
  const slots = job.sheets[0];
  assert.ok(slots.some((s) => s.rotated), 'o cenário precisa ter cópias giradas');
  const html = svgSheetMarkup(job, ['imagem.jpg']);
  const copies = slots.length + job.sheets.slice(1).flat().length;
  assert.equal(count(html, /<image href="imagem\.jpg"/g), copies);
  assert.equal(count(html, /clip-path="url\(#c\d+\)"/g), copies);
  assert.ok(!html.includes('base64'), 'a imagem não vai embutida em data: URL');

  const placement = placeCopy(slots[0], job.page.heightMm, { widthPx: 800, heightPx: 600 }, job.fitMode, {});
  const matrix = placement.transform.map((v) => Number(v.toFixed(4))).join(' ');
  assert.ok(html.includes(`<g transform="matrix(${matrix})"`));
  const rotated = slots.find((s) => s.rotated);
  const rotatedMatrix = placeCopy(rotated, job.page.heightMm, { widthPx: 800, heightPx: 600 }, job.fitMode, {})
    .transform.map((v) => Number(v.toFixed(4))).join(' ');
  assert.ok(html.includes(`<g transform="matrix(${rotatedMatrix})"`));
  // eixo Y invertido para usar as coordenadas do PDF (origem embaixo à esquerda)
  assert.ok(html.includes('<g transform="matrix(1 0 0 -1 0 297)">'));
});

test('várias imagens: cada cópia aponta para o arquivo da sua imagem, com o enquadramento dela', () => {
  const images = [
    { ...IMAGE, framing: { zoom: 2, offsetX: -1, offsetY: 0 } },
    { ...IMAGE, format: 'png', widthPx: 600, heightPx: 800 },
  ];
  const job = jobFor({ widthMm: 50, heightMm: 50, quantity: 2, images, shape: 'circle' });
  const html = svgSheetMarkup(job, ['img-0.jpg', 'img-1.png']);
  assert.deepEqual([...html.matchAll(/<image href="([^"]+)"/g)].map((m) => m[1]), ['img-0.jpg', 'img-0.jpg', 'img-1.png', 'img-1.png']);
  const [slot] = job.sheets[0];
  const framed = placeCopy(slot, job.page.heightMm, images[0], job.fitMode, { shape: 'circle', framing: images[0].framing }).image;
  assert.ok(html.includes(`width="${Number(framed.width.toFixed(4))}"`), 'usa o zoom da própria imagem');
  assert.throws(() => svgSheetMarkup(job, ['img-0.jpg']), /endereço/);
});

test('marcas de corte: mesmos segmentos do PDF, só quando pedidas', () => {
  const job = jobFor({ quantity: 4, widthMm: 90, heightMm: 50, gapMm: 0 });
  const marks = computeCutMarks(job.sheets[0], job.page);
  const html = svgSheetMarkup(job, ['imagem.jpg']);
  const firstSheet = html.split('<svg class="sheet"')[1];
  const markPath = firstSheet.match(/<path d="([^"]*)" fill="none" stroke=/)[1];
  assert.equal(count(markPath, /M/g), marks.length);
  const [m] = marks;
  assert.ok(markPath.startsWith(`M${Number(m.x1.toFixed(4))} ${Number(m.y1.toFixed(4))}L${Number(m.x2.toFixed(4))} ${Number(m.y2.toFixed(4))}`),
    'marcas na mesma posição do PDF (origem no topo, sem inverter)');
  assert.ok(html.includes('stroke="rgb(140,140,140)"'));
  const without = svgSheetMarkup({ ...job, cutMarks: false }, ['imagem.jpg']);
  assert.ok(!without.includes('stroke="rgb(140,140,140)"'));
});

test('círculo e cantos arredondados recortam com curvas de Bézier', () => {
  const circle = svgSheetMarkup(jobFor({ widthMm: 50, heightMm: 50, quantity: 1, shape: 'circle' }), ['i.png']);
  assert.equal(count(circle, /C[\d.]+ /g), 4);
  const rounded = svgSheetMarkup(jobFor({ quantity: 1, cornerRadiusMm: 4 }), ['i.png']);
  assert.equal(count(rounded, /C[\d.]+ /g), 4);
  const square = svgSheetMarkup(jobFor({ quantity: 1 }), ['i.png']);
  assert.equal(count(square, /C[\d.]+ /g), 0);
});

test('escapa o título e o endereço da imagem; política de conteúdo restritiva', () => {
  const html = svgSheetMarkup(jobFor({ quantity: 1 }), ['a"b<c&.jpg']);
  assert.ok(html.includes('<title>cartões &lt;teste></title>'));
  assert.ok(html.includes('href="a&quot;b&lt;c&amp;.jpg"'));
  assert.ok(html.includes("default-src 'none'"));
  assert.ok(!/<script/i.test(html));
});
