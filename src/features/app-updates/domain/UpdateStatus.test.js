import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_UPDATE_STATUS, canCheckForUpdates, disabledUpdateStatus, nextUpdateStatus, sameUpdateStatus,
} from './UpdateStatus.js';

const idle = INITIAL_UPDATE_STATUS;

test('caminho normal: verificando → baixando → pronta', () => {
  let status = nextUpdateStatus(idle, { type: 'checking' });
  assert.deepEqual(status, { state: 'checking' });
  status = nextUpdateStatus(status, { type: 'available', version: '1.3.1' });
  assert.deepEqual(status, { state: 'downloading', version: '1.3.1', percent: 0 });
  status = nextUpdateStatus(status, { type: 'progress', percent: 42.7 });
  assert.deepEqual(status, { state: 'downloading', version: '1.3.1', percent: 42 });
  status = nextUpdateStatus(status, { type: 'downloaded', version: '1.3.1' });
  assert.deepEqual(status, { state: 'ready', version: '1.3.1' });
});

test('sem versão nova, fica em dia; uma falha vira erro', () => {
  assert.deepEqual(nextUpdateStatus({ state: 'checking' }, { type: 'not-available' }), { state: 'up-to-date' });
  assert.deepEqual(nextUpdateStatus({ state: 'checking' }, { type: 'error', message: 'sem internet' }),
    { state: 'error', message: 'sem internet' });
});

test('uma versão pronta não se perde por falha ou verificação posterior', () => {
  const ready = { state: 'ready', version: '1.3.1' };
  assert.equal(nextUpdateStatus(ready, { type: 'error', message: 'sem internet' }), ready);
  assert.equal(nextUpdateStatus(ready, { type: 'checking' }), ready);
  assert.equal(nextUpdateStatus(ready, { type: 'not-available' }), ready);
  assert.equal(nextUpdateStatus(ready, { type: 'available', version: '1.3.2' }), ready);
  assert.deepEqual(nextUpdateStatus(ready, { type: 'downloaded', version: '1.3.2' }), { state: 'ready', version: '1.3.2' });
});

test('progresso só vale durante o download e fica entre 0 e 100', () => {
  assert.equal(nextUpdateStatus(idle, { type: 'progress', percent: 50 }), idle);
  const downloading = { state: 'downloading', version: '1.3.1', percent: 10 };
  assert.equal(nextUpdateStatus(downloading, { type: 'progress', percent: 140 }).percent, 100);
  assert.equal(nextUpdateStatus(downloading, { type: 'progress', percent: -5 }).percent, 0);
  assert.equal(nextUpdateStatus(downloading, { type: 'progress', percent: Number.NaN }).percent, 0);
});

test('desligada continua desligada, com o motivo', () => {
  const off = disabledUpdateStatus('dev');
  assert.deepEqual(off, { state: 'disabled', reason: 'dev' });
  assert.equal(nextUpdateStatus(off, { type: 'downloaded', version: '9.9.9' }), off);
});

test('evento desconhecido não muda a situação', () => {
  assert.equal(nextUpdateStatus(idle, { type: 'outro' }), idle);
});

test('só verifica quando nada está em andamento nem pronto', () => {
  assert.equal(canCheckForUpdates(idle), true);
  assert.equal(canCheckForUpdates({ state: 'up-to-date' }), true);
  assert.equal(canCheckForUpdates({ state: 'error', message: 'x' }), true);
  assert.equal(canCheckForUpdates({ state: 'checking' }), false);
  assert.equal(canCheckForUpdates({ state: 'downloading', version: '1', percent: 1 }), false);
  assert.equal(canCheckForUpdates({ state: 'ready', version: '1' }), false);
  assert.equal(canCheckForUpdates(disabledUpdateStatus('dev')), false);
});

test('compara situações pelo conteúdo', () => {
  assert.equal(sameUpdateStatus({ state: 'downloading', version: '1', percent: 5 }, { state: 'downloading', version: '1', percent: 5 }), true);
  assert.equal(sameUpdateStatus({ state: 'downloading', version: '1', percent: 5 }, { state: 'downloading', version: '1', percent: 6 }), false);
});
