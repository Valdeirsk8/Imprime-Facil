import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  INSTALL_FAILED_MESSAGE, INSTALL_TIMEOUT_MS, bannerVersion, mountUpdateBanner, readyMessage,
} from './UpdateBanner.js';
import { BUSY_MESSAGE } from '../../../application/KeepAppUpdated.js';

test('o aviso só aparece com uma versão pronta', () => {
  const none = new Set();
  assert.equal(bannerVersion({ state: 'ready', version: '1.3.1' }, none), '1.3.1');
  for (const status of [null, { state: 'downloading', version: '1.3.1', percent: 50 }, { state: 'error', message: 'x' },
    { state: 'disabled', reason: 'dev' }, { state: 'up-to-date' }]) {
    assert.equal(bannerVersion(status, none), null);
  }
});

test('"Depois" dispensa aquela versão na sessão; uma versão maior volta a aparecer', () => {
  const dismissed = new Set(['1.3.1']);
  assert.equal(bannerVersion({ state: 'ready', version: '1.3.1' }, dismissed), null);
  assert.equal(bannerVersion({ state: 'ready', version: '1.3.2' }, dismissed), '1.3.2');
});

test('avisa que as imagens abertas precisarão ser escolhidas de novo só quando há alguma', () => {
  assert.doesNotMatch(readyMessage({ imageCount: 0 }), /imagem/);
  assert.match(readyMessage({ imageCount: 1 }), /a imagem aberta precisará ser escolhida de novo/);
  assert.match(readyMessage({ imageCount: 30 }), /as imagens abertas precisarão ser escolhidas de novo/);
  assert.match(readyMessage({ imageCount: 0 }), /preferências ficam salvas/);
});

// ---- comportamento do aviso, com um documento falso (sem DOM) ----

function fakeDoc() {
  const elements = new Map();
  const get = (id) => {
    if (!elements.has(id)) {
      const classes = new Set();
      const listeners = {};
      elements.set(id, {
        hidden: true, disabled: false, textContent: '',
        classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)), contains: (name) => classes.has(name) },
        addEventListener: (type, fn) => { listeners[type] = fn; },
        click: () => listeners.click?.(),
      });
    }
    return elements.get(id);
  };
  return { getElementById: get };
}

/** Bridge falsa: o teste decide quando a situação inicial chega e o que "Atualizar agora" responde. */
function fakeUpdates() {
  let listener = () => {};
  let resolveStatus;
  const bridge = {
    installResults: [],
    installs: 0,
    status: () => new Promise((resolve) => { resolveStatus = resolve; }),
    installNow: async () => { bridge.installs += 1; return bridge.installResults.shift(); },
    onStatusChanged: (fn) => { listener = fn; return () => {}; },
    emit: (status) => listener(status),
    resolveStatus: (status) => resolveStatus(status),
  };
  return bridge;
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function setupBanner() {
  const doc = fakeDoc();
  const updates = fakeUpdates();
  const timers = [];
  const banner = mountUpdateBanner({ doc, updates, setTimer: (task, ms) => timers.push({ task, ms }) });
  const $ = (id) => doc.getElementById(id);
  return { doc, updates, timers, banner, $ };
}

test('um aviso que chega antes da situação inicial não é sobrescrito por ela', async () => {
  const { updates, $ } = setupBanner();
  updates.emit({ state: 'ready', version: '1.3.1' });
  updates.resolveStatus({ currentVersion: '1.3.0', state: 'downloading', version: '1.3.1', percent: 90 });
  await tick();
  assert.equal($('updateToast').hidden, false);
  assert.equal($('utTitle').textContent, 'Nova versão pronta (v1.3.1)');
  assert.equal($('appVersion').textContent, 'v1.3.0');
  assert.equal($('appVersion').hidden, false);
});

test('recusa por trabalho em andamento: mostra o motivo e deixa tentar de novo', async () => {
  const { updates, $ } = setupBanner();
  updates.resolveStatus({ currentVersion: '1.3.0', state: 'ready', version: '1.3.1' });
  await tick();
  updates.installResults.push({ status: 'busy', message: BUSY_MESSAGE }, { status: 'installing', version: '1.3.1' });
  $('utInstall').click();
  await tick();
  assert.equal($('utText').textContent, BUSY_MESSAGE);
  assert.equal($('utText').classList.contains('notice'), true);
  assert.equal($('utInstall').disabled, false);

  $('utInstall').click();
  await tick();
  assert.equal(updates.installs, 2);
  assert.equal($('utText').textContent, 'Atualizando…');
  assert.equal($('utInstall').disabled, true);
  assert.equal($('utLater').disabled, true);
});

test('"Atualizando…": ignora clique repetido e, se o app não fechar, libera o aviso', async () => {
  const { updates, timers, $ } = setupBanner();
  updates.resolveStatus({ currentVersion: '1.3.0', state: 'ready', version: '1.3.1' });
  await tick();
  updates.installResults.push({ status: 'installing', version: '1.3.1' });
  $('utInstall').click();
  $('utInstall').click();
  await tick();
  assert.equal(updates.installs, 1);
  assert.deepEqual(timers.map((t) => t.ms), [INSTALL_TIMEOUT_MS]);

  timers[0].task(); // o app continuou aberto
  assert.equal($('utText').textContent, INSTALL_FAILED_MESSAGE);
  assert.equal($('utInstall').disabled, false);
  assert.equal($('utLater').disabled, false);
});

test('tempo esgotado de uma versão não mexe no aviso de outra que ficou pronta depois', async () => {
  const { updates, timers, $ } = setupBanner();
  updates.resolveStatus({ currentVersion: '1.3.0', state: 'ready', version: '1.3.1' });
  await tick();
  updates.installResults.push({ status: 'installing', version: '1.3.1' });
  $('utInstall').click();
  await tick();
  updates.emit({ state: 'ready', version: '1.3.2' });
  assert.equal($('utInstall').disabled, false);
  timers[0].task();
  assert.equal($('utTitle').textContent, 'Nova versão pronta (v1.3.2)');
  assert.notEqual($('utText').textContent, INSTALL_FAILED_MESSAGE);
});

test('o texto acompanha a imagem aberta com o aviso já na tela; "Depois" esconde', async () => {
  const { updates, banner, $ } = setupBanner();
  updates.resolveStatus({ currentVersion: '1.3.0', state: 'ready', version: '1.3.1' });
  await tick();
  assert.doesNotMatch($('utText').textContent, /imagem/);
  banner.render({ items: [{ id: 'a' }] });
  assert.match($('utText').textContent, /imagem aberta/);
  banner.render({ items: [{ id: 'a' }, { id: 'b' }] });
  assert.match($('utText').textContent, /imagens abertas/);
  $('utLater').click();
  assert.equal($('updateToast').hidden, true);
});
