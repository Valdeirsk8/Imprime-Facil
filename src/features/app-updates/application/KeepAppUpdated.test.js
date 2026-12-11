import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BUSY_MESSAGE, KeepAppUpdated } from './KeepAppUpdated.js';

/** Mecanismo de atualização falso: o teste decide o que ele "encontra". */
class FakeUpdater {
  constructor(offReason = null) {
    this.offReason = offReason;
    this.checks = 0;
    this.installs = 0;
    this.failNextCheck = null;
    /** Eventos emitidos a cada verificação (simula o electron-updater). */
    this.onCheck = [{ type: 'checking' }, { type: 'not-available' }];
    this.listener = () => {};
  }
  async check() {
    this.checks += 1;
    if (this.failNextCheck) {
      const error = this.failNextCheck;
      this.failNextCheck = null;
      this.emit({ type: 'error', message: error.message }); // o electron-updater emite e também rejeita
      throw error;
    }
    this.onCheck.forEach((event) => this.emit(event));
  }
  installAndRestart() { this.installs += 1; }
  onEvent(listener) { this.listener = listener; }
  emit(event) { this.listener(event); }
}

class ManualScheduler {
  constructor() { this.once = []; this.repeating = []; }
  after(delayMs, task) { this.once.push({ delayMs, task }); }
  every(intervalMs, task) { this.repeating.push({ intervalMs, task }); }
  runOnce() { this.once.splice(0).forEach((t) => t.task()); }
  tick() { this.repeating.forEach((t) => t.task()); }
}

class MemoryLog {
  constructor() { this.lines = []; }
  info(message) { this.lines.push(`info: ${message}`); }
  warn(message) { this.lines.push(`warn: ${message}`); }
}

const POLICY = { firstCheckDelayMs: 15_000, checkIntervalMs: 4 * 3_600_000 };
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let updater, scheduler, log, published, safe, updates;
function setup(offReason = null) {
  updater = new FakeUpdater(offReason);
  scheduler = new ManualScheduler();
  log = new MemoryLog();
  published = [];
  safe = true;
  updates = new KeepAppUpdated({
    updater, scheduler, log, policy: POLICY,
    publisher: { publish: (status) => published.push(status) },
    isSafeToRestart: () => safe,
  });
}
async function readyWith(version) {
  updater.onCheck = [{ type: 'checking' }, { type: 'available', version }, { type: 'downloaded', version }];
  updates.start();
  await updates.checkNow();
}

beforeEach(() => setup());

test('agenda a 1ª verificação 15 s depois de abrir e depois a cada 4 h', async () => {
  updates.start();
  assert.equal(updater.checks, 0);
  assert.deepEqual(scheduler.once.map((t) => t.delayMs), [15_000]);
  assert.deepEqual(scheduler.repeating.map((t) => t.intervalMs), [4 * 3_600_000]);

  scheduler.runOnce();
  await flush();
  assert.equal(updater.checks, 1);
  assert.deepEqual(updates.status(), { state: 'up-to-date' });

  scheduler.tick();
  await flush();
  assert.equal(updater.checks, 2);
});

test('baixa em segundo plano e avisa a interface só com mudanças reais', async () => {
  updater.onCheck = [
    { type: 'checking' },
    { type: 'available', version: '1.3.1' },
    { type: 'progress', percent: 10.2 },
    { type: 'progress', percent: 10.9 },
    { type: 'progress', percent: 55 },
    { type: 'downloaded', version: '1.3.1' },
  ];
  updates.start();
  await updates.checkNow();
  assert.deepEqual(published, [
    { state: 'checking' },
    { state: 'downloading', version: '1.3.1', percent: 0 },
    { state: 'downloading', version: '1.3.1', percent: 10 },
    { state: 'downloading', version: '1.3.1', percent: 55 },
    { state: 'ready', version: '1.3.1' },
  ]);
  assert.equal(updater.installs, 0, 'nunca instala sozinho com o app aberto');
});

test('com a versão pronta, para de verificar e não a perde por um erro posterior', async () => {
  await readyWith('1.3.1');
  scheduler.tick();
  await flush();
  assert.equal(updater.checks, 1);

  updater.emit({ type: 'error', message: 'net::ERR_INTERNET_DISCONNECTED' });
  assert.deepEqual(updates.status(), { state: 'ready', version: '1.3.1' });
});

test('"Atualizar agora" instala quando há versão pronta e nenhum trabalho em andamento', async () => {
  await readyWith('1.3.1');
  assert.deepEqual(updates.installNow(), { status: 'installing', version: '1.3.1' });
  assert.equal(updater.installs, 1);
  assert.ok(log.lines.includes('info: Instalando a versão 1.3.1 a pedido do usuário.'));
});

test('"Atualizar agora" de novo (o app não fechou da 1ª vez) tenta instalar de novo', async () => {
  await readyWith('1.3.1');
  updates.installNow();
  assert.deepEqual(updates.installNow(), { status: 'installing', version: '1.3.1' });
  assert.equal(updater.installs, 2); // a repetição simultânea é ignorada pelo próprio electron-updater
});

test('falha no meio do download: vira erro e a próxima verificação tenta de novo', async () => {
  updater.onCheck = [{ type: 'checking' }, { type: 'available', version: '1.3.1' }, { type: 'progress', percent: 30 }];
  updates.start();
  await updates.checkNow();
  assert.equal(updates.status().state, 'downloading');
  updater.emit({ type: 'error', message: 'net::ERR_NETWORK_CHANGED\n    at x' }); // download em segundo plano
  assert.deepEqual(updates.status(), { state: 'error', message: 'net::ERR_NETWORK_CHANGED' });

  updater.onCheck = [{ type: 'checking' }, { type: 'available', version: '1.3.1' }, { type: 'downloaded', version: '1.3.1' }];
  scheduler.tick();
  await flush();
  assert.equal(updater.checks, 2);
  assert.deepEqual(updates.status(), { state: 'ready', version: '1.3.1' });
});

test('"Atualizar agora" é recusado durante um PDF ou uma impressão, sem perder a versão', async () => {
  await readyWith('1.3.1');
  safe = false;
  assert.deepEqual(updates.installNow(), { status: 'busy', message: BUSY_MESSAGE });
  assert.equal(updater.installs, 0);
  assert.deepEqual(updates.status(), { state: 'ready', version: '1.3.1' });

  safe = true;
  assert.equal(updates.installNow().status, 'installing');
});

test('não instala quando não há versão pronta', () => {
  updates.start();
  assert.equal(updates.installNow().status, 'not-ready');
  assert.equal(updater.installs, 0);
});

test('sem internet: registra no log, não quebra e tenta de novo no próximo ciclo', async () => {
  updates.start();
  updater.failNextCheck = new Error('net::ERR_INTERNET_DISCONNECTED\n    at stack (x.js:1:1)');
  await updates.checkNow(); // não rejeita
  assert.deepEqual(updates.status(), { state: 'error', message: 'net::ERR_INTERNET_DISCONNECTED' });
  assert.ok(log.lines.some((l) => l === 'warn: Não foi possível verificar atualizações: net::ERR_INTERNET_DISCONNECTED'));

  await updates.checkNow();
  assert.equal(updater.checks, 2);
  assert.deepEqual(updates.status(), { state: 'up-to-date' });
});

test('não dispara duas verificações ao mesmo tempo', async () => {
  updates.start();
  await Promise.all([updates.checkNow(), updates.checkNow()]);
  assert.equal(updater.checks, 1);
});

test('desligada: fica parada, com o motivo, e não agenda nada', async () => {
  for (const reason of ['dev', 'switched-off', 'unsupported']) {
    setup(reason);
    updates.start();
    await updates.checkNow();
    assert.deepEqual(updates.status(), { state: 'disabled', reason });
    assert.deepEqual(scheduler.once, []);
    assert.deepEqual(scheduler.repeating, []);
    assert.equal(updater.checks, 0);
    assert.equal(updates.installNow().status, 'not-ready');
    assert.deepEqual(log.lines, [`info: Atualização automática desligada (${reason}).`]);
  }
});

test('iniciar duas vezes não duplica os agendamentos', () => {
  updates.start();
  updates.start();
  assert.equal(scheduler.once.length, 1);
  assert.equal(scheduler.repeating.length, 1);
});
