// Lista de imagens de um trabalho, com a imagem selecionada (a que o editor do círculo ajusta).
// Funções puras: cada operação devolve uma lista nova. Cada entrada tem um id próprio, então a
// mesma foto pode entrar duas vezes (ex.: duas cópias da professora e uma de cada aluno).

/** Limite de imagens por trabalho (cobre algumas turmas inteiras sem pesar demais na memória). */
export const MAX_IMAGES = 100;

/**
 * @template {{id:string}} T
 * @typedef {{entries: readonly T[], selectedId: string | null}} ImageList
 */

export const EMPTY_IMAGE_LIST = Object.freeze({ entries: Object.freeze([]), selectedId: null });

const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

/**
 * Ordem natural pelo nome ("2-Bruno" antes de "10-Ana"), estável. O Windows entrega a seleção
 * de vários arquivos começando pelo que foi clicado: a ordem natural desfaz isso.
 * @template T
 * @param {T[]} items
 * @param {(item:T) => string} nameOf
 */
export function naturalOrder(items, nameOf) {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => collator.compare(nameOf(a.item), nameOf(b.item)) || a.index - b.index)
    .map(({ item }) => item);
}

/** Quantas imagens ainda cabem na lista. */
export function roomLeft(list) {
  return Math.max(0, MAX_IMAGES - list.entries.length);
}

/**
 * Acrescenta entradas no fim (na ordem recebida), até o limite. Numa lista vazia, a
 * primeira nova fica selecionada; senão a seleção não muda.
 * @returns {{list: ImageList<any>, skipped: number}}  skipped: quantas não couberam
 */
export function addEntries(list, entries) {
  const accepted = entries.slice(0, roomLeft(list));
  const all = [...list.entries, ...accepted];
  const selectedId = list.selectedId ?? accepted[0]?.id ?? null;
  return { list: freeze(all, selectedId), skipped: entries.length - accepted.length };
}

/** Troca a lista inteira (até o limite) e seleciona a primeira. */
export function replaceEntries(_list, entries) {
  return addEntries(EMPTY_IMAGE_LIST, entries);
}

/** Remove uma entrada. Se era a selecionada, a seleção passa para a seguinte (ou a anterior, se era a última). */
export function removeEntry(list, id) {
  const index = list.entries.findIndex((e) => e.id === id);
  if (index < 0) return list;
  const entries = list.entries.filter((e) => e.id !== id);
  const selectedId = list.selectedId !== id
    ? list.selectedId
    : (entries[Math.min(index, entries.length - 1)]?.id ?? null);
  return freeze(entries, selectedId);
}

export function selectEntry(list, id) {
  return list.entries.some((e) => e.id === id) && list.selectedId !== id ? freeze(list.entries, id) : list;
}

/** Seleciona a anterior (-1) ou a próxima (+1), parando nas pontas. */
export function stepSelection(list, delta) {
  if (!list.entries.length) return list;
  const index = Math.min(list.entries.length - 1, Math.max(0, selectedIndex(list) + delta));
  return selectEntry(list, list.entries[index].id);
}

/** Altera uma entrada (ex.: o enquadramento no círculo). */
export function updateEntry(list, id, change) {
  let changed = false;
  const entries = list.entries.map((e) => {
    if (e.id !== id) return e;
    changed = true;
    return Object.freeze({ ...e, ...change(e) });
  });
  return changed ? freeze(entries, list.selectedId) : list;
}

/** Posição da selecionada (0 quando não há seleção). */
export function selectedIndex(list) {
  return Math.max(0, list.entries.findIndex((e) => e.id === list.selectedId));
}

export function selectedEntry(list) {
  return list.entries.find((e) => e.id === list.selectedId) ?? list.entries[0] ?? null;
}

function freeze(entries, selectedId) {
  return Object.freeze({ entries: Object.freeze(entries.map((e) => (Object.isFrozen(e) ? e : Object.freeze(e)))), selectedId });
}
