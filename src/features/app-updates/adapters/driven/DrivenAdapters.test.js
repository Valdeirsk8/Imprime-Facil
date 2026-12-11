import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ElectronUpdateStatusPublisher } from './ElectronUpdateStatusPublisher.js';
import { FileUpdateLog } from './FileUpdateLog.js';
import { AppUpdatesChannels } from '../ipcChannels.js';

function fakeWindow({ destroyed = false, contentsDestroyed = false } = {}) {
  const sent = [];
  return {
    sent,
    isDestroyed: () => destroyed,
    webContents: { isDestroyed: () => contentsDestroyed, send: (channel, payload) => sent.push([channel, payload]) },
  };
}

test('publicador: envia a situação só para a janela principal', () => {
  const win = fakeWindow();
  new ElectronUpdateStatusPublisher({ getWindow: () => win }).publish({ state: 'ready', version: '1.3.1' });
  assert.deepEqual(win.sent, [[AppUpdatesChannels.STATUS_CHANGED, { state: 'ready', version: '1.3.1' }]]);
});

test('publicador: ignora janela fechada ou destruída', () => {
  assert.doesNotThrow(() => new ElectronUpdateStatusPublisher({ getWindow: () => null }).publish({ state: 'idle' }));
  for (const win of [fakeWindow({ destroyed: true }), fakeWindow({ contentsDestroyed: true })]) {
    new ElectronUpdateStatusPublisher({ getWindow: () => win }).publish({ state: 'idle' });
    assert.deepEqual(win.sent, []);
  }
});

test('registro em arquivo: grava com data e nível, cria a pasta e espelha no console', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'imprime-facil-log-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'logs', 'updates.log');
  const printed = [];
  const log = new FileUpdateLog({
    file, now: () => new Date('2026-12-11T10:00:00Z'),
    console: { log: (m) => printed.push(m), warn: (m) => printed.push(`! ${m}`) },
  });
  log.info('procurando');
  log.warn('sem internet');
  assert.equal(readFileSync(file, 'utf8'),
    '2026-12-11T10:00:00.000Z info procurando\n2026-12-11T10:00:00.000Z warn sem internet\n');
  assert.deepEqual(printed, ['[atualização] procurando', '! [atualização] sem internet']);
});

test('registro em arquivo: passa do limite e começa outro, guardando o anterior', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'imprime-facil-log-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'updates.log');
  const log = new FileUpdateLog({ file, maxBytes: 60, console: { log() {}, warn() {} } });
  log.info('a'.repeat(50));
  log.info('b'.repeat(50)); // o arquivo já passou de 60 bytes: vira updates.old.log
  assert.ok(existsSync(join(dir, 'updates.old.log')));
  assert.match(readFileSync(join(dir, 'updates.old.log'), 'utf8'), /a{50}/);
  assert.match(readFileSync(file, 'utf8'), /^\S+ info b{50}\n$/);
});

test('registro em arquivo: a segunda rotação substitui o arquivo antigo', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'imprime-facil-log-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'updates.log');
  const log = new FileUpdateLog({ file, maxBytes: 60, console: { log() {}, warn() {} } });
  log.info('a'.repeat(50));
  log.info('b'.repeat(50));
  log.info('c'.repeat(50));
  assert.match(readFileSync(join(dir, 'updates.old.log'), 'utf8'), /b{50}/);
  assert.match(readFileSync(file, 'utf8'), /c{50}/);
});

test('registro em arquivo: falha de disco não atrapalha o app', () => {
  const log = new FileUpdateLog({ file: '\0inválido/updates.log', console: { log() {}, warn() {} } });
  assert.doesNotThrow(() => log.info('x'));
});
