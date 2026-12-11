import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveUpdaterAvailability } from './UpdaterAvailability.js';

const installed = { isPackaged: true, platform: 'win32', switchedOff: false };

test('liga no app instalado no Windows', () => {
  assert.deepEqual(resolveUpdaterAvailability(installed), { enabled: true });
});

test('desliga em desenvolvimento, de propósito ou fora do Windows', () => {
  assert.deepEqual(resolveUpdaterAvailability({ ...installed, isPackaged: false }), { enabled: false, reason: 'dev' });
  assert.deepEqual(resolveUpdaterAvailability({ ...installed, switchedOff: true }), { enabled: false, reason: 'switched-off' });
  assert.deepEqual(resolveUpdaterAvailability({ ...installed, platform: 'linux' }), { enabled: false, reason: 'unsupported' });
});

test('desenvolvimento vence os outros motivos', () => {
  assert.deepEqual(resolveUpdaterAvailability({ isPackaged: false, platform: 'linux', switchedOff: true }),
    { enabled: false, reason: 'dev' });
});
