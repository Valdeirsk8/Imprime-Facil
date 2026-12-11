import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { DISABLE_UPDATES_ENV, ElectronAutoUpdater } from './ElectronAutoUpdater.js';

/** autoUpdater falso: guarda a configuração e deixa o teste emitir os eventos. */
class FakeAutoUpdater extends EventEmitter {
  constructor() {
    super();
    this.checks = 0;
    this.installs = [];
  }
  async checkForUpdates() {
    this.checks += 1;
    return this.nextResult;
  }
  quitAndInstall(...args) { this.installs.push(args); }
}

const silentLog = { info() {}, warn() {} };

function create(overrides = {}) {
  const fake = new FakeAutoUpdater();
  let loads = 0;
  const deferred = [];
  const updater = new ElectronAutoUpdater({
    isPackaged: true, platform: 'win32', env: {}, log: silentLog,
    loadAutoUpdater: async () => { loads += 1; return fake; },
    defer: (task) => deferred.push(task),
    ...overrides,
  });
  return { updater, fake, loads: () => loads, deferred };
}

test('instalado no Windows: liga, configura o electron-updater e procura nas releases', async () => {
  const { updater, fake } = create();
  assert.equal(updater.offReason, null);
  await updater.check();
  assert.equal(fake.checks, 1);
  assert.equal(fake.autoDownload, true);
  assert.equal(fake.autoInstallOnAppQuit, true);
  assert.equal(fake.autoRunAppAfterInstall, true);
  assert.equal(fake.allowPrerelease, false);
  assert.equal(fake.allowDowngrade, false);
  assert.equal(fake.disableWebInstaller, true);
});

test('carrega o electron-updater uma única vez', async () => {
  const { updater, loads } = create();
  await Promise.all([updater.check(), updater.check()]);
  await updater.check();
  assert.equal(loads(), 1);
});

test('desligado: nunca carrega o electron-updater', async () => {
  const cases = [
    [{ isPackaged: false }, 'dev'],
    [{ env: { [DISABLE_UPDATES_ENV]: '1' } }, 'switched-off'],
    [{ platform: 'darwin' }, 'unsupported'],
  ];
  for (const [overrides, reason] of cases) {
    const { updater, loads } = create(overrides);
    assert.equal(updater.offReason, reason);
    await assert.rejects(updater.check());
    updater.installAndRestart();
    assert.equal(loads(), 0);
  }
});

test('traduz os eventos do electron-updater', async () => {
  const { updater, fake } = create();
  const events = [];
  updater.onEvent((event) => events.push(event));
  await updater.check();
  fake.emit('checking-for-update');
  fake.emit('update-available', { version: '1.3.1' });
  fake.emit('download-progress', { percent: 12.5 });
  fake.emit('update-downloaded', { version: '1.3.1' });
  fake.emit('update-not-available', {});
  fake.emit('error', new Error('net::ERR_INTERNET_DISCONNECTED'));
  assert.deepEqual(events, [
    { type: 'checking' },
    { type: 'available', version: '1.3.1' },
    { type: 'progress', percent: 12.5 },
    { type: 'downloaded', version: '1.3.1' },
    { type: 'not-available' },
    { type: 'error', message: 'net::ERR_INTERNET_DISCONNECTED' },
  ]);
});

test('falha no meio do download (em segundo plano) não vira rejeição sem tratamento', async () => {
  const { updater, fake } = create();
  const events = [];
  updater.onEvent((event) => events.push(event));
  const unhandled = [];
  const onUnhandled = (reason) => unhandled.push(reason);
  process.on('unhandledRejection', onUnhandled);
  try {
    // como o electron-updater real: check resolve logo; o download falha depois, emite 'error' e rejeita
    const downloadPromise = new Promise((_resolve, reject) => setTimeout(() => {
      fake.emit('error', new Error('net::ERR_NETWORK_CHANGED'));
      reject(new Error('net::ERR_NETWORK_CHANGED'));
    }, 5));
    fake.nextResult = { isUpdateAvailable: true, downloadPromise };
    await updater.check();
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.deepEqual(unhandled, []);
    assert.deepEqual(events, [{ type: 'error', message: 'net::ERR_NETWORK_CHANGED' }]);
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
});

test('se o electron-updater não carregar, a próxima verificação tenta de novo', async () => {
  let attempts = 0;
  const fake = new FakeAutoUpdater();
  const updater = new ElectronAutoUpdater({
    isPackaged: true, platform: 'win32', env: {}, log: silentLog,
    loadAutoUpdater: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('falha ao carregar');
      return fake;
    },
  });
  await assert.rejects(updater.check(), /falha ao carregar/);
  await updater.check();
  assert.equal(attempts, 2);
  assert.equal(fake.checks, 1);
});

test('"Atualizar agora": responde primeiro e depois fecha, instala com a barra do instalador e reabre', async () => {
  const { updater, fake, deferred } = create();
  await updater.check();
  updater.installAndRestart();
  assert.deepEqual(fake.installs, [], 'ainda não: espera o IPC responder');
  deferred.forEach((task) => task());
  assert.deepEqual(fake.installs, [[false, true]]);
});

test('o log interno do electron-updater vai para o registro, sem o nível debug', async () => {
  const lines = [];
  const { updater, fake } = create({ log: { info: (m) => lines.push(`info: ${m}`), warn: (m) => lines.push(`warn: ${m}`) } });
  await updater.check();
  fake.logger.info('Checking for update');
  fake.logger.error(new Error('falhou'));
  // como o electron-updater registra um 404 do GitHub: cabeçalhos e pilha ficam de fora
  fake.logger.error('Error: Cannot find latest.yml (…/v1.2.0/latest.yml): HttpError: 404 \n"method: GET"\nHeaders: {\n "server": "github.com"\n}\n    at createHttpError (x.js:1:1)');
  assert.equal(fake.logger.debug, undefined);
  assert.deepEqual(lines, [
    'info: updater: Checking for update',
    'warn: updater: falhou',
    'warn: updater: Error: Cannot find latest.yml (…/v1.2.0/latest.yml): HttpError: 404 ',
  ]);
});
