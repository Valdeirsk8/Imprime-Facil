import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_IMAGE_LIST, MAX_IMAGES, addEntries, naturalOrder, removeEntry, replaceEntries, roomLeft,
  selectEntry, selectedEntry, selectedIndex, stepSelection, updateEntry,
} from './ImageList.js';

const entry = (id, name = `${id}.jpg`) => ({ id, name });
const ids = (list) => list.entries.map((e) => e.id);
const listOf = (...names) => addEntries(EMPTY_IMAGE_LIST, names.map((n) => entry(n))).list;

test('ordem natural pelo nome: números em ordem de grandeza, sem diferenciar maiúsculas', () => {
  const names = ['10-Ana.jpg', '2-bruno.jpg', '1-Carla.jpg', 'foto 2.jpg', 'Foto 10.jpg', 'foto 1.jpg'];
  assert.deepEqual(naturalOrder(names, (n) => n),
    ['1-Carla.jpg', '2-bruno.jpg', '10-Ana.jpg', 'foto 1.jpg', 'foto 2.jpg', 'Foto 10.jpg']);
});

test('ordem natural é estável para nomes iguais (a mesma foto duas vezes)', () => {
  const items = [entry('b', 'x.jpg'), entry('a', 'x.jpg')];
  assert.deepEqual(naturalOrder(items, (e) => e.name).map((e) => e.id), ['b', 'a']);
});

test('adicionar: entra no fim, na ordem recebida; numa lista vazia seleciona a primeira', () => {
  const { list, skipped } = addEntries(EMPTY_IMAGE_LIST, [entry('a'), entry('b')]);
  assert.deepEqual(ids(list), ['a', 'b']);
  assert.equal(list.selectedId, 'a');
  assert.equal(skipped, 0);
  const more = addEntries(selectEntry(list, 'b'), [entry('c')]).list;
  assert.deepEqual(ids(more), ['a', 'b', 'c']);
  assert.equal(more.selectedId, 'b', 'a seleção não muda ao adicionar');
  assert.ok(Object.isFrozen(more) && Object.isFrozen(more.entries) && Object.isFrozen(more.entries[0]));
});

test('a mesma foto pode entrar duas vezes (ids diferentes)', () => {
  const list = addEntries(EMPTY_IMAGE_LIST, [entry('1', 'prof.jpg'), entry('2', 'prof.jpg')]).list;
  assert.equal(list.entries.length, 2);
});

test(`limite de ${MAX_IMAGES} imagens: o excesso fica de fora e é informado`, () => {
  const many = Array.from({ length: MAX_IMAGES - 2 }, (_, i) => entry(`x${i}`));
  const almost = addEntries(EMPTY_IMAGE_LIST, many).list;
  assert.equal(roomLeft(almost), 2);
  const { list, skipped } = addEntries(almost, [entry('a'), entry('b'), entry('c'), entry('d')]);
  assert.equal(list.entries.length, MAX_IMAGES);
  assert.deepEqual(ids(list).slice(-2), ['a', 'b']);
  assert.equal(skipped, 2);
  assert.equal(roomLeft(list), 0);
});

test('trocar: a lista nova substitui tudo e seleciona a primeira', () => {
  const { list } = replaceEntries(selectEntry(listOf('a', 'b'), 'b'), [entry('c'), entry('d')]);
  assert.deepEqual(ids(list), ['c', 'd']);
  assert.equal(list.selectedId, 'c');
});

test('remover a selecionada passa a seleção para a seguinte; a última, para a anterior', () => {
  const list = selectEntry(listOf('a', 'b', 'c'), 'b');
  assert.equal(removeEntry(list, 'b').selectedId, 'c');
  const last = selectEntry(list, 'c');
  assert.equal(removeEntry(last, 'c').selectedId, 'b');
  assert.equal(removeEntry(list, 'a').selectedId, 'b', 'remover outra não muda a seleção');
  assert.deepEqual(removeEntry(listOf('a'), 'a'), EMPTY_IMAGE_LIST);
  assert.equal(removeEntry(list, 'nada'), list);
});

test('anterior e próxima param nas pontas', () => {
  const list = listOf('a', 'b', 'c');
  assert.equal(stepSelection(list, -1).selectedId, 'a');
  assert.equal(stepSelection(list, +1).selectedId, 'b');
  const end = selectEntry(list, 'c');
  assert.equal(stepSelection(end, +1), end);
  assert.equal(selectedIndex(end), 2);
  assert.equal(stepSelection(EMPTY_IMAGE_LIST, 1), EMPTY_IMAGE_LIST);
});

test('selecionar uma entrada que não existe não muda nada', () => {
  const list = listOf('a');
  assert.equal(selectEntry(list, 'x'), list);
  assert.equal(selectedEntry(list).id, 'a');
  assert.equal(selectedEntry(EMPTY_IMAGE_LIST), null);
});

test('alterar uma entrada (ex.: enquadramento) mantém as outras e a seleção', () => {
  const list = selectEntry(listOf('a', 'b'), 'b');
  const changed = updateEntry(list, 'a', () => ({ framing: { zoom: 2 } }));
  assert.deepEqual(changed.entries[0].framing, { zoom: 2 });
  assert.equal(changed.entries[1], list.entries[1]);
  assert.equal(changed.selectedId, 'b');
  assert.equal(updateEntry(list, 'x', () => ({})), list);
});
