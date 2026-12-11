import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from './createStore.js';
import { DEFAULT_SETTINGS, SettingsRepository, sanitizeSettings } from './settings.js';
import { DOES_NOT_FIT_MESSAGE, copyOf, deriveView } from './viewModel.js';

const image = { name: 'a.jpg', path: '', bytes: new Uint8Array([1]), format: 'jpeg', widthPx: 1280, heightPx: 1280 };
const state = (settings = {}, extra = {}) => ({
  settings: { ...DEFAULT_SETTINGS, ...settings }, image, imageUrl: 'blob:x', error: '', ...extra,
});

test('store aplica patches e notifica assinantes', () => {
  const store = createStore({ a: 1, b: 1 });
  const seen = [];
  store.subscribe((s) => seen.push(s));
  store.update({ a: 2 });
  store.update((s) => ({ ...s, b: s.b + 1 }));
  assert.deepEqual(store.getState(), { a: 2, b: 2 });
  assert.equal(seen.length, 2);
});

test('settings inválidos voltam ao padrão, válidos são mantidos', () => {
  const s = sanitizeSettings({ widthCm: 7, quantity: -3, paperId: 'XX', fitMode: 'contain', marginMm: '5' });
  assert.equal(s.widthCm, 7);
  assert.equal(s.fitMode, 'contain');
  assert.equal(s.quantity, DEFAULT_SETTINGS.quantity);
  assert.equal(s.paperId, DEFAULT_SETTINGS.paperId);
  assert.equal(s.marginMm, DEFAULT_SETTINGS.marginMm);
  assert.deepEqual(sanitizeSettings(null), { ...DEFAULT_SETTINGS });
});

test('SettingsRepository persiste e tolera JSON corrompido', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const repo = new SettingsRepository(storage);
  repo.save({ ...DEFAULT_SETTINGS, quantity: 12 });
  assert.equal(repo.load().quantity, 12);
  data.set([...data.keys()][0], '{corrompido');
  assert.deepEqual(repo.load(), { ...DEFAULT_SETTINGS });
});

test('view: layout, qualidade e exportação disponíveis com imagem', () => {
  const view = deriveView(state());
  assert.equal(view.layout.copiesPerSheet, 4);
  assert.equal(view.quality.dpi, 325);
  assert.ok(view.canExport);
  assert.equal(view.error, '');
  assert.equal(view.showFitChoice, false);
});

test('view: sem imagem não exporta nem mostra erro de layout', () => {
  const view = deriveView(state({ widthCm: 90, heightCm: 90 }, { image: null }));
  assert.equal(view.canExport, false);
  assert.equal(view.error, '');
  assert.equal(view.quality, null);
});

test('view: tamanho que não cabe gera mensagem e bloqueia exportação', () => {
  const view = deriveView(state({ widthCm: 90, heightCm: 90 }));
  assert.equal(view.error, DOES_NOT_FIT_MESSAGE);
  assert.equal(view.canExport, false);
});

test('view: seletor de encaixe aparece só sem trava e com proporção diferente', () => {
  assert.equal(deriveView(state({ lockAspect: false, widthCm: 10, heightCm: 15 })).showFitChoice, true);
  assert.equal(deriveView(state({ lockAspect: false, widthCm: 10, heightCm: 10 })).showFitChoice, false);
  assert.equal(deriveView(state({ lockAspect: false, fitMode: 'stretch' })).fitMode, 'stretch');
  assert.equal(deriveView(state({ lockAspect: true, fitMode: 'stretch' })).fitMode, 'cover');
});

test('settings: formato e cantos arredondados são lembrados e validados', () => {
  const s = sanitizeSettings({ shape: 'circle', roundedCorners: true, cornerRadiusMm: 4 });
  assert.deepEqual([s.shape, s.roundedCorners, s.cornerRadiusMm], ['circle', true, 4]);
  const bad = sanitizeSettings({ shape: 'star', roundedCorners: 'sim', cornerRadiusMm: -1 });
  assert.deepEqual([bad.shape, bad.roundedCorners, bad.cornerRadiusMm], ['rectangle', false, DEFAULT_SETTINGS.cornerRadiusMm]);
});

test('cópia: círculo usa a largura como diâmetro; raio só com cantos arredondados', () => {
  assert.deepEqual(copyOf({ ...DEFAULT_SETTINGS, shape: 'circle', widthCm: 5, heightCm: 8, roundedCorners: true }),
    { shape: 'circle', widthCm: 5, heightCm: 5, cornerRadiusMm: 0 });
  assert.equal(copyOf({ ...DEFAULT_SETTINGS, roundedCorners: false }).cornerRadiusMm, 0);
  assert.equal(copyOf({ ...DEFAULT_SETTINGS, roundedCorners: true, cornerRadiusMm: 4 }).cornerRadiusMm, 4);
});

test('view: círculo planeja pelo diâmetro, sempre preenche e mostra o ajuste', () => {
  const view = deriveView(state({ shape: 'circle', widthCm: 5, heightCm: 15, lockAspect: false, fitMode: 'contain' }));
  assert.equal(view.layout.copiesPerSheet, 4 * 5); // A4 com margem 5 mm: 4 × 5 círculos de 5 cm
  assert.equal(view.fitMode, 'cover');
  assert.equal(view.showFitChoice, false);
  assert.equal(view.showFraming, true);
  assert.equal(deriveView(state()).showFraming, false);
});

test('view: o ajuste vale só no círculo e o zoom entra no DPI', () => {
  const framing = { zoom: 2, offsetX: 0.5, offsetY: 0 };
  const circle = deriveView(state({ shape: 'circle' }, { framing }));
  assert.deepEqual(circle.framing, framing);
  assert.equal(circle.quality.dpi, 163); // 325 DPI ÷ 2
  assert.deepEqual(deriveView(state({}, { framing })).framing, { zoom: 1, offsetX: 0, offsetY: 0 });
});

test('settings: lembra a última impressora usada', () => {
  assert.equal(DEFAULT_SETTINGS.lastPrinterName, '');
  assert.equal(sanitizeSettings({ lastPrinterName: 'HP Smart Tank' }).lastPrinterName, 'HP Smart Tank');
  assert.equal(sanitizeSettings({ lastPrinterName: 42 }).lastPrinterName, '');
  assert.equal(sanitizeSettings({ lastPrinterName: 'x'.repeat(300) }).lastPrinterName, '');
});

test('view: resumo da impressão direta (folhas, papel, orientação, margem)', () => {
  const view = deriveView(state({ widthCm: 10, heightCm: 10, lockAspect: false, quantity: 10, orientation: 'landscape' }));
  assert.deepEqual({ ...view.printSummary, page: { ...view.printSummary.page } }, {
    sheets: view.layout.sheets.length,
    paperLabel: 'A4',
    orientationLabel: 'Paisagem',
    page: { widthMm: 297, heightMm: 210 },
    marginMm: 5,
    smallMargin: false,
  });
  const photo = deriveView(state({ paperId: 'P10x15', widthCm: 8, heightCm: 8, lockAspect: false, quantity: 1, marginMm: 3 }));
  assert.equal(photo.printSummary.paperLabel, 'Foto 10×15');
  assert.equal(photo.printSummary.orientationLabel, 'Retrato');
  assert.equal(photo.printSummary.smallMargin, true);
});
