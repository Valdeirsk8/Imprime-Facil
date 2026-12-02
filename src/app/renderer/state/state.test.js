import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from './createStore.js';
import { DEFAULT_SETTINGS, SettingsRepository, sanitizeSettings } from './settings.js';
import { DOES_NOT_FIT_MESSAGE, deriveView } from './viewModel.js';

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
