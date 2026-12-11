import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { execFile } from 'node:child_process';
import { WindowsPrinterQuery } from './WindowsPrinterQuery.js';
import { ElectronPrinterCatalog } from './ElectronPrinterCatalog.js';
import { WindowsPrinterPreferences } from './WindowsPrinterPreferences.js';

function fakeExecFile(output, error = null) {
  const calls = [];
  const fn = (file, args, options, callback) => {
    calls.push({ file, args, options });
    setImmediate(() => callback(error, output));
  };
  return { fn, calls };
}

test('consulta: nome da impressora vai por variável de ambiente, nunca no script', async () => {
  const exec = fakeExecFile(JSON.stringify({ defaultPrinter: 'HP', papers: [{ name: 'A4', width: 827, height: 1169 }] }));
  const query = new WindowsPrinterQuery({ execFile: exec.fn, env: { PATH: 'x', SystemRoot: 'D:\\Win' } });
  const papers = await query.papers('Impressora "estranha"; Remove-Item');
  const [call] = exec.calls;
  assert.equal(call.file, 'D:\\Win\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', 'caminho absoluto, nunca a pasta atual');
  assert.ok(call.args.includes('-EncodedCommand') && call.args.includes('-NoProfile'));
  assert.ok(!call.args.join(' ').includes('estranha'));
  assert.equal(call.options.env.IMPRIME_FACIL_PRINTER, 'Impressora "estranha"; Remove-Item');
  assert.equal(call.options.env.PATH, 'x');
  assert.equal(call.options.windowsHide, true);
  // centésimos de polegada → mm
  assert.equal(papers.length, 1);
  assert.equal(papers[0].name, 'A4');
  assert.ok(Math.abs(papers[0].widthMm - 210.058) < 0.001 && Math.abs(papers[0].heightMm - 296.926) < 0.001);
});

test('consulta: impressora padrão; falhas viram null (sem derrubar a impressão)', async () => {
  const ok = new WindowsPrinterQuery({ execFile: fakeExecFile('{"defaultPrinter":"HP","papers":null}').fn });
  assert.equal(await ok.defaultPrinter(), 'HP');
  assert.equal(await ok.papers('Inexistente'), null);
  const logged = [];
  const broken = new WindowsPrinterQuery({ execFile: fakeExecFile('', new Error('sem PowerShell')).fn, log: (e) => logged.push(e) });
  assert.equal(await broken.papers('HP'), null);
  assert.equal(await broken.defaultPrinter(), null);
  const garbage = new WindowsPrinterQuery({ execFile: fakeExecFile('isto não é JSON').fn, log: (e) => logged.push(e) });
  assert.equal(await garbage.papers('HP'), null);
  assert.equal(logged.length, 3);
});

test('consulta: papéis sem medida são ignorados', async () => {
  const query = new WindowsPrinterQuery({
    execFile: fakeExecFile(JSON.stringify({ papers: [{ name: 'Personalizado', width: 0, height: 0 }, { name: 'A5', width: 583, height: 827 }] })).fn,
  });
  assert.deepEqual((await query.papers('HP')).map((p) => p.name), ['A5']);
});

test('consulta real ao Windows: Microsoft Print to PDF oferece A4', { skip: process.platform !== 'win32' }, async () => {
  const query = new WindowsPrinterQuery({ execFile, log: () => {} });
  const papers = await query.papers('Microsoft Print to PDF');
  if (papers === null) return; // impressora virtual removida nesta máquina
  assert.ok(papers.some((p) => Math.abs(p.widthMm - 210) < 1 && Math.abs(p.heightMm - 297) < 1));
  assert.equal(await query.papers('Impressora que não existe 123'), null);
});

test('catálogo: lista do Chromium + padrão do sistema; papéis em cache até a próxima listagem', async () => {
  let paperQueries = 0;
  const query = {
    defaultPrinter: async () => 'B',
    papers: async (name) => { paperQueries++; return [{ name: `A4 de ${name}`, widthMm: 210, heightMm: 297 }]; },
  };
  const webContents = { getPrintersAsync: async () => [{ name: 'A', displayName: 'Ah', options: {} }, { name: 'B', displayName: '', options: {} }] };
  const catalog = new ElectronPrinterCatalog({ getWebContents: () => webContents, query });
  assert.deepEqual(await catalog.list(), [
    { name: 'A', displayName: 'Ah', isDefault: false },
    { name: 'B', displayName: 'B', isDefault: true },
  ]);
  await catalog.papers('A');
  await catalog.papers('A');
  assert.equal(paperQueries, 1);
  assert.equal(await catalog.exists('B'), true);
  assert.equal(await catalog.exists('Z'), false);
  await catalog.papers('A');
  assert.equal(paperQueries, 1, 'conferir se existe não invalida o cache');
  await catalog.list();
  await catalog.papers('A');
  assert.equal(paperQueries, 2);
});

test('catálogo: sem janela, lista vazia; falha da consulta não impede a lista', async () => {
  assert.deepEqual(await new ElectronPrinterCatalog({ getWebContents: () => null, query: {} }).list(), []);
  assert.equal(await new ElectronPrinterCatalog({ getWebContents: () => null, query: {} }).exists('A'), false);
  const catalog = new ElectronPrinterCatalog({
    getWebContents: () => ({ getPrintersAsync: async () => [{ name: 'A', displayName: 'A' }] }),
    query: { defaultPrinter: async () => { throw new Error('x'); }, papers: async () => { throw new Error('x'); } },
  });
  assert.deepEqual(await catalog.list(), [{ name: 'A', displayName: 'A', isDefault: false }]);
  assert.equal(await catalog.papers('A'), null);
});

test('preferências: rundll32 sem shell, com o nome como argumento', async () => {
  const calls = [];
  const spawn = (file, args, options) => {
    calls.push({ file, args, options });
    const child = new EventEmitter();
    child.unref = () => { child.unrefed = true; };
    setImmediate(() => child.emit('spawn'));
    calls.at(-1).child = child;
    return child;
  };
  await new WindowsPrinterPreferences({ spawn, env: {} }).open('HP Smart Tank 580-590 series');
  assert.equal(calls[0].file, 'C:\\Windows\\System32\\rundll32.exe', 'caminho absoluto, nunca a pasta atual');
  assert.deepEqual(calls[0].args, ['printui.dll,PrintUIEntry', '/e', '/n', 'HP Smart Tank 580-590 series']);
  assert.equal(calls[0].options.shell, undefined);
  assert.ok(calls[0].child.unrefed);

  const failing = () => { const c = new EventEmitter(); setImmediate(() => c.emit('error', new Error('ENOENT'))); return c; };
  await assert.rejects(new WindowsPrinterPreferences({ spawn: failing }).open('HP'), /ENOENT/);
});
