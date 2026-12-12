import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LoadSourceImages } from './LoadSourceImages.js';
import { PickSourceImages } from './PickSourceImages.js';
import { DomainError } from '../../../shared/domain/DomainError.js';

/** LoadSourceImage falso: "abre" bytes cujo texto não seja "ruim", contando quantos abrem ao mesmo tempo. */
function fakeLoader() {
  const stats = { active: 0, peak: 0 };
  return {
    stats,
    async execute({ name, path, bytes }) {
      stats.active++;
      stats.peak = Math.max(stats.peak, stats.active);
      await new Promise((r) => setTimeout(r, 5));
      stats.active--;
      if (new TextDecoder().decode(bytes) === 'ruim') throw new DomainError('Não consegui abrir essa imagem. Tente um arquivo JPG ou PNG.');
      return { image: { name, path }, preview: null };
    },
  };
}
const file = (name, content = 'ok') => ({ name, path: `C:/fotos/${name}`, read: async () => new TextEncoder().encode(content) });
const names = (batch) => batch.loaded.map((l) => l.image.name);

test('carrega todas, na ordem natural dos nomes', async () => {
  const batch = await new LoadSourceImages({ loadSourceImage: fakeLoader() })
    .execute([file('10-Ana.jpg'), file('2-Bruno.jpg'), file('1-Carla.jpg')]);
  assert.deepEqual(names(batch), ['1-Carla.jpg', '2-Bruno.jpg', '10-Ana.jpg']);
  assert.deepEqual(batch.loaded[0].image.path, 'C:/fotos/1-Carla.jpg');
  assert.deepEqual([batch.failed, batch.skipped], [[], 0]);
});

test('poucas ao mesmo tempo, com progresso', async () => {
  const loader = fakeLoader();
  const progress = [];
  const files = Array.from({ length: 10 }, (_, i) => file(`${i}.jpg`));
  await new LoadSourceImages({ loadSourceImage: loader }).execute(files, { concurrency: 3, onProgress: (d, t) => progress.push([d, t]) });
  assert.equal(loader.stats.peak, 3);
  assert.deepEqual(progress[0], [0, 10]);
  assert.deepEqual(progress.at(-1), [10, 10]);
  assert.equal(progress.length, 11);
});

test('resultados na ordem natural, mesmo quando as primeiras demoram mais', async () => {
  const delays = { '1.jpg': 40, '2.jpg': 30, '3.jpg': 1, '4.jpg': 20, '5.jpg': 1 };
  const loader = {
    async execute({ name }) {
      await new Promise((r) => setTimeout(r, delays[name]));
      if (name === '2.jpg') throw new DomainError('quebrada');
      return { image: { name }, preview: null };
    },
  };
  const finished = [];
  const batch = await new LoadSourceImages({ loadSourceImage: { execute: (f) => loader.execute(f).finally(() => finished.push(f.name)) } })
    .execute(['5.jpg', '4.jpg', '3.jpg', '2.jpg', '1.jpg'].map((n) => file(n)), { concurrency: 3 });
  assert.notDeepEqual(finished, ['1.jpg', '2.jpg', '3.jpg', '4.jpg', '5.jpg'], 'o cenário termina fora de ordem');
  assert.deepEqual(names(batch), ['1.jpg', '3.jpg', '4.jpg', '5.jpg']);
  assert.deepEqual(batch.failed, [{ name: '2.jpg', message: 'quebrada' }]);
});

test('concorrência inválida ainda carrega (uma de cada vez); lote vazio não anuncia progresso', async () => {
  const batch = await new LoadSourceImages({ loadSourceImage: fakeLoader() }).execute([file('a.jpg'), file('b.jpg')], { concurrency: 0 });
  assert.deepEqual(names(batch), ['a.jpg', 'b.jpg']);
  const progress = [];
  await new LoadSourceImages({ loadSourceImage: fakeLoader() }).execute([], { onProgress: (...p) => progress.push(p) });
  assert.deepEqual(progress, []);
});

test('um arquivo que falha não impede os outros, e a causa vai para o console', async () => {
  const unreadable = { name: 'sumiu.jpg', read: async () => { throw new Error('ENOENT'); } };
  const warnings = [];
  const batch = await new LoadSourceImages({ loadSourceImage: fakeLoader(), warn: (...w) => warnings.push(w) })
    .execute([file('a.jpg'), file('notas.txt', 'ruim'), unreadable, file('b.jpg')]);
  assert.deepEqual(warnings.map(([message, error]) => [message, error.message]).sort(), [
    ['Não abriu notas.txt.', 'Não consegui abrir essa imagem. Tente um arquivo JPG ou PNG.'],
    ['Não abriu sumiu.jpg.', 'ENOENT'],
  ]);
  assert.deepEqual(names(batch), ['a.jpg', 'b.jpg']);
  assert.deepEqual(batch.failed, [
    { name: 'notas.txt', message: 'Não consegui abrir essa imagem. Tente um arquivo JPG ou PNG.' },
    { name: 'sumiu.jpg', message: 'Não consegui abrir essa imagem.' },
  ]);
});

test('respeita o espaço que sobra na lista: o excesso nem é lido', async () => {
  let reads = 0;
  const counted = (name) => ({ name, read: async () => { reads++; return new TextEncoder().encode('ok'); } });
  const batch = await new LoadSourceImages({ loadSourceImage: fakeLoader() })
    .execute([counted('c.jpg'), counted('a.jpg'), counted('b.jpg')], { room: 2 });
  assert.deepEqual(names(batch), ['a.jpg', 'b.jpg'], 'ficam as primeiras na ordem natural');
  assert.equal(batch.skipped, 1);
  assert.equal(reads, 2);
  const none = await new LoadSourceImages({ loadSourceImage: fakeLoader() }).execute([file('a.jpg')], { room: 0 });
  assert.deepEqual([none.loaded, none.skipped], [[], 1]);
});

test('PickSourceImages: cancelar retorna null; escolher lê cada arquivo pelo seu token', async () => {
  const loadSourceImages = new LoadSourceImages({ loadSourceImage: fakeLoader() });
  const cancelled = new PickSourceImages({ picker: { pick: async () => null, read: async () => { throw new Error('não'); } }, loadSourceImages });
  assert.equal(await cancelled.execute(), null);

  const reads = [];
  const picker = {
    pick: async () => [{ token: 't2', name: 'b.png', path: 'C:/b.png' }, { token: 't1', name: 'a.png', path: 'C:/a.png' }],
    read: async (token) => { reads.push(token); return new TextEncoder().encode('ok'); },
  };
  const batch = await new PickSourceImages({ picker, loadSourceImages }).execute({ room: 5 });
  assert.deepEqual(names(batch), ['a.png', 'b.png']);
  assert.deepEqual(reads.sort(), ['t1', 't2']);
  assert.equal(batch.loaded[0].image.path, 'C:/a.png');
});
