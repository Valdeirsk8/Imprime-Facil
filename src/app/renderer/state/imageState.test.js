import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS } from './settings.js';
import { withCopiesEach, withFraming, withImages } from './imageState.js';

const CENTERED = { zoom: 1, offsetX: 0, offsetY: 0 };
const entry = (id, widthPx = 1000, heightPx = 1000) => ({
  id, url: `blob:${id}`, framing: CENTERED,
  image: { name: `${id}.jpg`, path: '', bytes: new Uint8Array([1]), format: 'jpeg', widthPx, heightPx },
});
const list = (entries, selectedId = entries[0]?.id ?? null) => ({ entries, selectedId });
const state = (entries, extra = {}) => ({
  settings: { ...DEFAULT_SETTINGS, widthCm: 10, heightCm: 10, lockAspect: true, quantity: 10 },
  images: list(entries), copiesPerImage: 1, loading: null, error: '', ...extra,
});

test('a mesma lista não muda nada', () => {
  const s = state([entry('a')]);
  assert.deepEqual(withImages(s, s.images), { state: s, removed: [] });
});

test('devolve as entradas que saíram, para liberar a prévia', () => {
  const [a, b, c] = [entry('a'), entry('b'), entry('c')];
  const { removed } = withImages(state([a, b, c]), list([a, c]));
  assert.deepEqual(removed.map((e) => e.id), ['b']);
});

test('com a trava, o tamanho acompanha a nova primeira imagem', () => {
  const s = state([entry('a'), entry('b', 2000, 1000)]);
  const next = withImages(s, list([s.images.entries[1]])).state;
  assert.equal(next.settings.widthCm, 10);
  assert.equal(next.settings.heightCm, 5);
  // sem a trava, o tamanho fica
  const free = withImages({ ...s, settings: { ...s.settings, lockAspect: false } }, list([s.images.entries[1]])).state;
  assert.equal(free.settings.heightCm, 10);
});

test('trocar só a seleção não mexe no tamanho nem limpa o erro', () => {
  const [a, b] = [entry('a'), entry('b', 2000, 1000)];
  const s = state([a, b], { error: 'algo' });
  const next = withImages(s, list([a, b], 'b')).state;
  assert.equal(next.settings, s.settings);
  assert.equal(next.error, 'algo');
  assert.equal(withImages(s, list([a])).state.error, '');
});

test('de uma para várias imagens, "cópias de cada" começa em 1; a quantidade salva fica', () => {
  const s = state([entry('a')], { copiesPerImage: 7 });
  const next = withImages(s, list([entry('a'), entry('b')])).state;
  assert.equal(next.copiesPerImage, 1);
  assert.equal(next.settings.quantity, 10);
  // já com várias, acrescentar mantém o valor
  const more = withImages({ ...next, copiesPerImage: 3 }, list([entry('a'), entry('b'), entry('c')])).state;
  assert.equal(more.copiesPerImage, 3);
});

test('acrescentar imagens limita "cópias de cada" ao total permitido', () => {
  const two = [entry('a'), entry('b')];
  const s = state(two, { copiesPerImage: 4000 });
  const hundred = Array.from({ length: 100 }, (_, i) => entry(`i${i}`));
  assert.equal(withImages(s, list(hundred)).state.copiesPerImage, 99);
});

test('o ajuste no círculo vai para a imagem selecionada', () => {
  const s = { ...state([entry('a'), entry('b')]), images: list([entry('a'), entry('b')], 'b') };
  const zoomed = { zoom: 2, offsetX: 0.1, offsetY: 0 };
  const next = withFraming(s, zoomed);
  assert.deepEqual(next.images.entries.map((e) => e.framing), [CENTERED, zoomed]);
  const empty = state([]);
  assert.equal(withFraming(empty, zoomed), empty);
});

test('"cópias de cada" fica entre 1 e o máximo para a quantidade de imagens', () => {
  const s = state(Array.from({ length: 10 }, (_, i) => entry(`i${i}`)));
  assert.equal(withCopiesEach(s, 0).copiesPerImage, 1);
  assert.equal(withCopiesEach(s, 2.6).copiesPerImage, 3);
  assert.equal(withCopiesEach(s, 5000).copiesPerImage, 999);
});
