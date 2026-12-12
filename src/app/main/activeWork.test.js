import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createActiveWork } from './activeWork.js';

test('conta o trabalho enquanto ele roda, inclusive quando falha', async () => {
  const work = createActiveWork();
  assert.equal(work.isIdle(), true);

  let finish;
  const pending = work.run(() => new Promise((resolve) => { finish = resolve; }));
  assert.equal(work.isIdle(), false);
  finish('ok');
  assert.equal(await pending, 'ok');
  assert.equal(work.isIdle(), true);

  await assert.rejects(work.run(async () => { throw new Error('falhou'); }), /falhou/);
  assert.equal(work.isIdle(), true);
});

test('envolve métodos de um caso de uso sem mudar o resultado nem o `this`', async () => {
  const work = createActiveWork();
  const useCase = {
    prefix: 'impresso',
    async execute(name) {
      assert.equal(work.isIdle(), false, 'conta durante a chamada');
      return `${this.prefix}: ${name}`;
    },
    other() { return 'sem contar'; },
  };
  const tracked = work.track(useCase, ['execute']);
  assert.equal(await tracked.execute('HP'), 'impresso: HP');
  assert.equal(tracked.other(), 'sem contar');
  assert.equal(work.isIdle(), true);
});

test('métodos não contados continuam enxergando os campos privados do objeto', async () => {
  class Picker {
    #files = new Map([['t1', 'C:/a.jpg']]);

    async pick() { return [...this.#files.keys()]; }

    async read(token) { return this.#files.get(token); }
  }
  const tracked = createActiveWork().track(new Picker(), ['pick']);
  assert.deepEqual(await tracked.pick(), ['t1']);
  assert.equal(await tracked.read('t1'), 'C:/a.jpg');
  assert.ok(tracked instanceof Picker);
  assert.equal(tracked.constructor, Picker);
});

test('getters e setters do objeto enxergam os campos privados', () => {
  class Counter {
    #value = 1;

    get value() { return this.#value; }

    set value(v) { this.#value = v; }
  }
  const tracked = createActiveWork().track(new Counter(), []);
  tracked.value = 5;
  assert.equal(tracked.value, 5);
});

test('vários trabalhos ao mesmo tempo: só fica livre quando todos terminam', async () => {
  const work = createActiveWork();
  const releases = [];
  const a = work.run(() => new Promise((r) => releases.push(r)));
  const b = work.run(() => new Promise((r) => releases.push(r)));
  releases[0]();
  await a;
  assert.equal(work.isIdle(), false);
  releases[1]();
  await b;
  assert.equal(work.isIdle(), true);
});
