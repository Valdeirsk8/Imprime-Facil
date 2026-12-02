// Teste ponta a ponta: abre o app de verdade, arrasta imagens para a janela,
// confere a pré-visualização e gera o PDF pelo fluxo real (renderer → IPC →
// casos de uso → pdf-lib). Só o diálogo "Salvar como" é substituído.
//
// Uso: npm run test:e2e
//   SMOKE_SCREENSHOT=caminho.png  salva uma captura da janela
//   E2E_APP_ROOT=dist/win-unpacked/resources/app.asar  testa o app empacotado
import { app, dialog } from 'electron';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';

const workDir = mkdtempSync(join(tmpdir(), 'imprime-facil-e2e-'));
const pdfPath = join(workDir, 'saida.pdf');
app.setPath('userData', join(workDir, 'userData')); // preferências limpas
dialog.showSaveDialog = async () => ({ canceled: false, filePath: pdfPath });

const failures = [];
const check = (condition, message) => {
  console.log(`${condition ? '  ✔' : '  ✖'} ${message}`);
  if (!condition) failures.push(message);
};

app.on('browser-window-created', (_event, win) => {
  const consoleErrors = [];
  win.webContents.on('console-message', (e) => { if (e.level === 'error') consoleErrors.push(e.message); });
  win.webContents.once('did-finish-load', () => {
    run(win, consoleErrors)
      .catch((error) => failures.push(`exceção: ${error.stack || error}`))
      .finally(() => finish());
  });
});

setTimeout(() => { failures.push('tempo esgotado (60 s)'); finish(); }, 60_000).unref();

// E2E_APP_ROOT permite testar o código já empacotado (ex.: dist/win-unpacked/resources/app.asar)
const appRoot = process.env.E2E_APP_ROOT;
await import(appRoot
  ? pathToFileURL(join(appRoot, 'src', 'app', 'main', 'main.js')).href
  : new URL('../src/app/main/main.js', import.meta.url).href);

async function run(win, consoleErrors) {
  const js = (code) => win.webContents.executeJavaScript(code);
  await js(RENDERER_HELPERS);

  console.log('Imagem JPEG 1200×800 arrastada para a janela');
  await js(`dropGeneratedImage('image/jpeg', 'teste.jpg', 1200, 800)`);
  await js(`waitFor(() => !document.getElementById('summary').hidden)`);
  check(await js(`document.getElementById('imgPx').textContent`) === '1200 × 800 px', 'mostra as dimensões da imagem');
  check(await js(`document.getElementById('h').value`) === '6.67', 'proporção travada ajusta a altura (10 × 6,67 cm)');
  check((await js(`document.getElementById('dpiBadge').className`)).includes('great'), 'indica qualidade excelente');

  console.log('Atalho 10×10 (proporção diferente da imagem)');
  await js(`document.querySelector('#presets .chip[data-w="10"][data-h="10"]').click()`);
  check(await js(`document.getElementById('lock').getAttribute('aria-pressed')`) === 'false', 'destrava a proporção');
  check(await js(`!document.getElementById('fitField').hidden`), 'mostra a escolha de encaixe');
  const perSheet = Number(await js(`document.getElementById('sPer').textContent`));
  const sheets = Number(await js(`document.getElementById('sPages').textContent`));
  check(perSheet === 4 && sheets === 3, `10 cópias de 10×10 em A4 → 4 por folha, 3 folhas (obtido ${perSheet}/${sheets})`);
  check(await js(`document.querySelectorAll('.sheet').length`) === 3, 'pré-visualiza 3 folhas');
  check(await js(`document.querySelectorAll('.cell').length`) === 10, 'pré-visualiza 10 cópias');

  console.log('Gerar PDF');
  await js(`document.getElementById('save').click()`);
  await js(`waitFor(() => !document.getElementById('toast').hidden)`);
  const pdf = await PDFDocument.load(readFileSync(pdfPath));
  check(pdf.getPageCount() === 3, 'PDF com 3 páginas');
  const { width, height } = pdf.getPage(0).getSize();
  check(Math.abs(width - 595.28) < 0.1 && Math.abs(height - 841.89) < 0.1, 'páginas em A4');
  const images = pdf.context.enumerateIndirectObjects().map(([, o]) => o)
    .filter((o) => o instanceof PDFRawStream && o.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'));
  check(images.length === 1 && images[0].dict.get(PDFName.of('Filter')) === PDFName.of('DCTDecode'),
    'JPEG embutido uma única vez, sem recompressão');

  console.log('Tamanho que não cabe na folha');
  await js(`setInput('w', '90'); setInput('h', '90')`);
  check(!(await js(`document.getElementById('error').hidden`)), 'mostra aviso de que não cabe');
  check(await js(`document.getElementById('save').disabled`), 'desabilita "Gerar PDF"');

  console.log('Imagem WEBP 300×600 (convertida para PNG sem perda)');
  await js(`document.querySelector('#presets .chip[data-w="5"][data-h="5"]').click()`);
  await js(`dropGeneratedImage('image/webp', 'arte.webp', 300, 600)`);
  await js(`waitFor(() => document.getElementById('imgPx').textContent === '300 × 600 px')`);
  check(await js(`document.getElementById('error').hidden`), 'carrega sem erro');
  check(!(await js(`document.getElementById('save').disabled`)), 'permite gerar PDF');

  if (process.env.SMOKE_SCREENSHOT) {
    writeFileSync(process.env.SMOKE_SCREENSHOT, (await win.webContents.capturePage()).toPNG());
  }
  check(consoleErrors.length === 0, `sem erros no console${consoleErrors.length ? `: ${consoleErrors.join(' | ')}` : ''}`);
}

let finished = false;
function finish() {
  if (finished) return;
  finished = true;
  try {
    rmSync(pdfPath, { force: true });
  } catch {
    // limpeza é opcional; a pasta temporária fica para o sistema remover
  }
  console.log(failures.length ? `\nFALHOU (${failures.length}):\n - ${failures.join('\n - ')}` : '\nTeste ponta a ponta OK');
  app.exit(failures.length ? 1 : 0);
}

const RENDERER_HELPERS = `
  window.waitFor = (cond, ms = 10000) => new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => cond() ? resolve(true) : Date.now() - start > ms ? reject(new Error('waitFor: ' + cond)) : setTimeout(tick, 50);
    tick();
  });
  window.setInput = (id, value) => {
    const el = document.getElementById(id);
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  window.dropGeneratedImage = async (type, name, w, h) => {
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#c9783c'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2a2019'; ctx.fillRect(0, 0, w / 2, h / 2);
    const blob = await canvas.convertToBlob({ type, quality: 0.92 });
    const file = new File([blob], name, { type });
    const dt = new DataTransfer();
    dt.items.add(file);
    window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  };
  true;
`;
