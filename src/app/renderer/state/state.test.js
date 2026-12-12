import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from './createStore.js';
import { DEFAULT_SETTINGS, SettingsRepository, sanitizeSettings } from './settings.js';
import { DOES_NOT_FIT_MESSAGE, copyOf, deriveView, maxCopiesEach } from './viewModel.js';

const image = { name: 'a.jpg', path: '', bytes: new Uint8Array([1]), format: 'jpeg', widthPx: 1280, heightPx: 1280 };
const CENTERED = { zoom: 1, offsetX: 0, offsetY: 0 };
const imageOf = (name, widthPx = 1280, heightPx = 1280) => ({ ...image, name, widthPx, heightPx });
/** Estado da interface com as imagens dadas (a primeira selecionada), todas com o mesmo enquadramento. */
const state = (settings = {}, { images = [image], framing = CENTERED, copiesPerImage = 1, ...extra } = {}) => {
  const entries = images.map((img, i) => ({ id: `id${i}`, image: img, url: `blob:${i}`, framing }));
  return {
    settings: { ...DEFAULT_SETTINGS, ...settings },
    images: { entries, selectedId: entries[0]?.id ?? null },
    copiesPerImage,
    loading: null,
    error: '',
    ...extra,
  };
};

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
  const view = deriveView(state({ widthCm: 90, heightCm: 90 }, { images: [] }));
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
    imageCount: 1,
    totalCopies: 10,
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

test('uma imagem: a quantidade é a preferência salva, mesmo com "cópias de cada" na sessão', () => {
  const view = deriveView(state({ quantity: 7 }, { copiesPerImage: 3 }));
  assert.equal(view.multi, false);
  assert.equal(view.copiesEach, 7);
  assert.equal(view.totalCopies, 7);
  assert.equal(view.sheets.flat().length, 7);
  assert.ok(view.sheets.flat().every((s) => s.imageIndex === 0));
});

test('várias imagens: cópias de cada, cópias agrupadas e as imagens que vão para a impressão', () => {
  const images = [imageOf('01-Ana.jpg'), imageOf('02-Bruno.jpg'), imageOf('03-Clara.jpg')];
  const view = deriveView(state({ quantity: 10, shape: 'circle', widthCm: 5 }, { images, copiesPerImage: 2 }));
  assert.equal(view.multi, true);
  assert.deepEqual([view.copiesEach, view.totalCopies], [2, 6], 'a quantidade salva (10) não entra');
  assert.deepEqual(view.sheets.flat().map((s) => s.imageIndex), [0, 0, 1, 1, 2, 2]);
  assert.deepEqual(view.printImages.map((p) => p.image.name), ['01-Ana.jpg', '02-Bruno.jpg', '03-Clara.jpg']);
  assert.equal(view.imageIds, 'id0,id1,id2');
  assert.deepEqual({ ...view.printSummary, page: undefined }, {
    ...view.printSummary, page: undefined, imageCount: 3, totalCopies: 6,
  });
});

test('várias imagens: cada uma com o seu enquadramento no círculo, e a selecionada vai para o editor', () => {
  const s = state({ shape: 'circle' }, { images: [imageOf('a.jpg'), imageOf('b.jpg')] });
  s.images = {
    entries: [{ ...s.images.entries[0], framing: { zoom: 2, offsetX: 0, offsetY: 0 } }, s.images.entries[1]],
    selectedId: 'id1',
  };
  const view = deriveView(s);
  assert.deepEqual(view.printImages.map((p) => p.framing.zoom), [2, 1]);
  assert.deepEqual(view.items.map((i) => i.quality.dpi), [163, 325], 'o zoom de cada imagem entra no DPI dela');
  assert.equal(view.image.name, 'b.jpg');
  assert.equal(view.imageUrl, 'blob:1');
  assert.deepEqual(view.selection.index, 1);
  assert.equal(view.selection.count, 2);
});

test('várias imagens: a qualidade mostrada é a da pior, que fica indicada', () => {
  const images = [imageOf('boa.jpg', 3000, 3000), imageOf('ruim.jpg', 400, 400), imageOf('media.jpg', 1000, 1000)];
  const view = deriveView(state({}, { images }));
  assert.equal(view.worst.name, 'ruim.jpg');
  assert.equal(view.quality, view.worst.quality);
  assert.equal(view.quality.level, 'low');
});

test('proporções misturadas: com a trava, o seletor de encaixe aparece por causa das outras imagens', () => {
  const square = deriveView(state({ lockAspect: true, fitMode: 'contain' }, { images: [imageOf('a.jpg'), imageOf('b.jpg')] }));
  assert.equal(square.showFitChoice, false);
  assert.equal(square.fitMode, 'cover');
  const mixed = deriveView(state({ lockAspect: true, fitMode: 'contain' }, { images: [imageOf('a.jpg'), imageOf('largo.jpg', 1280, 640)] }));
  assert.equal(mixed.showFitChoice, true);
  assert.equal(mixed.fitMode, 'contain', 'a escolha vale para todas');
  const circle = deriveView(state({ lockAspect: true, shape: 'circle' }, { images: [imageOf('a.jpg'), imageOf('largo.jpg', 1280, 640)] }));
  assert.equal(circle.showFitChoice, false);
});

test('"Completar" com várias imagens: só se couber ao menos mais uma de cada', () => {
  // círculos de 5 cm: 20 por A4
  const three = deriveView(state({ shape: 'circle', widthCm: 5 }, { images: [imageOf('a'), imageOf('b'), imageOf('c')] }));
  assert.equal(three.layout.freeSlots, 17);
  assert.equal(three.fillAmount, 5);
  const many = deriveView(state({ shape: 'circle', widthCm: 5 }, { images: Array.from({ length: 15 }, (_, i) => imageOf(`${i}`)) }));
  assert.equal(many.layout.freeSlots, 5);
  assert.equal(many.fillAmount, 0);
  assert.equal(deriveView(state({ shape: 'circle', widthCm: 5, quantity: 3 })).fillAmount, 17, 'uma imagem: as sobras');
});

test('limite de cópias de cada: o total não passa de 9999', () => {
  assert.equal(maxCopiesEach(30), 333);
  assert.equal(maxCopiesEach(1), 9999);
  assert.equal(deriveView(state({}, { images: [imageOf('a'), imageOf('b')] })).maxCopiesEach, 4999);
  assert.equal(deriveView(state({})).maxCopiesEach, 9999);
});

test('enquanto as imagens carregam, nada é exportado', () => {
  assert.equal(deriveView(state({}, { loading: { done: 2, total: 5 } })).canExport, false);
  assert.deepEqual(deriveView(state({}, { loading: { done: 2, total: 5 } })).loading, { done: 2, total: 5 });
});

test('view: "completar a folha" respeita o total máximo de cópias', () => {
  // 10 imagens × 999 = 9990 (máximo de cada: 999); sobra espaço na folha, mas não dá para pôr mais
  const images = Array.from({ length: 10 }, (_, i) => imageOf(`${i}.jpg`));
  const full = deriveView(state({ widthCm: 5, heightCm: 5 }, { images, copiesPerImage: 999 }));
  assert.equal(full.maxCopiesEach, 999);
  assert.equal(full.fillAmount, 0);
  const single = deriveView(state({ widthCm: 5, heightCm: 5, quantity: 9999 }));
  assert.equal(single.fillAmount, 0);
});
