// Teste ponta a ponta: abre o app de verdade, arrasta imagens para a janela,
// confere a pré-visualização e gera o PDF pelo fluxo real (renderer → IPC →
// casos de uso → pdf-lib). Só o diálogo "Salvar como" é substituído.
//
// Uso: npm run test:e2e
//   SMOKE_SCREENSHOT=caminho.png  salva uma captura da janela
//   E2E_APP_ROOT=release/<versão>/win-unpacked/resources/app.asar  testa o app empacotado
import { app, dialog } from 'electron';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';
import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { JPEG_40x20_EXIF_ROTATED } from '../src/shared/__fixtures__/images.js';

// No Windows, o Chromium para de desenhar uma janela encoberta por outras, e a roda do mouse
// injetada (sendInputEvent) é descartada: os testes de zoom falhavam sempre que a janela do
// teste abria atrás de outra ou alguém usava o computador durante o teste (#4).
// Mantém outras features desligadas pela linha de comando (appendSwitch substitui o valor).
const disabledFeatures = app.commandLine.getSwitchValue('disable-features');
app.commandLine.appendSwitch('disable-features', [disabledFeatures, 'CalculateNativeWinOcclusion'].filter(Boolean).join(','));

const workDir = mkdtempSync(join(tmpdir(), 'imprime-facil-e2e-'));
const pdfPath = join(workDir, 'saida.pdf');
app.setPath('userData', join(workDir, 'userData')); // preferências limpas
let suggestedName = '';
dialog.showSaveDialog = async (...args) => {
  suggestedName = basename(args.at(-1)?.defaultPath ?? '');
  return { canceled: false, filePath: pdfPath };
};

const failures = [];
const check = (condition, message) => {
  console.log(`${condition ? '  ✔' : '  ✖'} ${message}`);
  if (!condition) failures.push(message);
};

// Impressão direta: o Chromium vê impressoras falsas e nada é impresso de verdade.
// A consulta de papéis (PowerShell) é real: "Microsoft Print to PDF" existe em todo Windows 10/11.
const FAKE_PRINTERS = [
  { name: 'Impressora de Teste', displayName: 'Impressora de Teste', description: '', options: {} },
  { name: 'Microsoft Print to PDF', displayName: 'Microsoft Print to PDF', description: '', options: {} },
];
const fakePrinting = { printers: FAKE_PRINTERS, fail: '', calls: [] };
app.on('web-contents-created', (_event, contents) => {
  contents.getPrintersAsync = async () => fakePrinting.printers;
  contents.print = (options, callback) => {
    contents.executeJavaScript(`(async () => {
      const i = new Image(); i.src = document.querySelector('svg.sheet image').getAttribute('href'); await i.decode();
      const hrefs = [...document.querySelectorAll('svg.sheet image')].map((img) => img.getAttribute('href'));
      return { sheets: document.querySelectorAll('svg.sheet').length, copies: hrefs.length,
               images: new Set(hrefs).size, imageWidth: i.naturalWidth, url: location.protocol };
    })()`).then((page) => {
      fakePrinting.calls.push({ options, page });
      callback(!fakePrinting.fail, fakePrinting.fail);
    }, (error) => callback(false, String(error)));
  };
});

let mainWin = null;
app.on('browser-window-created', (_event, win) => {
  if (mainWin) return; // janelas ocultas de impressão não são a janela do app
  mainWin = win;
  const consoleErrors = [];
  win.webContents.on('console-message', (e) => { if (e.level === 'error') consoleErrors.push(e.message); });
  win.webContents.once('did-finish-load', () => {
    run(win, consoleErrors)
      .catch((error) => failures.push(`exceção: ${error.stack || error}`))
      .finally(() => finish());
  });
});

setTimeout(() => { failures.push('tempo esgotado (120 s)'); finish(); }, 120_000).unref();

// E2E_APP_ROOT permite testar o código já empacotado (ex.: release/<versão>/win-unpacked/resources/app.asar)
const appRoot = process.env.E2E_APP_ROOT;
await import(appRoot
  ? pathToFileURL(join(appRoot, 'src', 'app', 'main', 'main.js')).href
  : new URL('../src/app/main/main.js', import.meta.url).href);

async function run(win, consoleErrors) {
  const js = (code) => win.webContents.executeJavaScript(code);
  // roda do mouse pelo caminho de entrada real do Chromium (não um WheelEvent sintético no DOM)
  const wheel = (event) => win.webContents.sendInputEvent(event);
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

  await lightImages(js);

  console.log('Leitura de arquivos pelo IPC');
  const forged = await js(`window.api.sourceImage.read('C:\\\\Windows\\\\win.ini').then(() => 'leu', (e) => e.message)`);
  check(forged !== 'leu' && forged.includes('não foi escolhido no diálogo'), `só lê arquivos escolhidos no diálogo (${forged})`);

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

  console.log('Formato círculo (adesivo redondo a partir de uma imagem retangular)');
  await js(`document.querySelector('#shape [aria-checked="true"]').focus()`);
  win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Right' });
  win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Right' });
  await js(`waitFor(() => document.querySelector('#shape [data-shape="circle"]').getAttribute('aria-checked') === 'true')`).catch(() => {});
  check(await js(`(() => { const c = document.querySelector('#shape [data-shape="circle"]'); return c.getAttribute('aria-checked') === 'true' && document.activeElement === c && c.tabIndex === 0; })()`),
    'seta para a direita no grupo de formatos escolhe Círculo e leva o foco');
  check(await js(`document.getElementById('wLabel').textContent`) === 'Diâmetro', 'tamanho vira diâmetro');
  check(await js(`document.getElementById('hField').hidden && document.getElementById('lock').hidden`), 'esconde altura e trava');
  check(await js(`[...document.querySelectorAll('#presets .chip')].every((c) => c.hidden || c.dataset.w === c.dataset.h)`),
    'só atalhos quadrados');
  check(await js(`!document.getElementById('framingCard').hidden`), 'mostra o ajuste no círculo');
  check(await js(`document.getElementById('cornerRow').hidden`), 'esconde a opção de cantos arredondados');
  check(Number(await js(`document.getElementById('sPer').textContent`)) === 20, 'círculos de 5 cm em A4 → 20 por folha');
  check(await js(`(() => { const c = document.querySelector('.cell'); return Math.abs(parseFloat(c.style.borderRadius) * 2 - parseFloat(c.style.width)) < 0.01; })()`),
    'pré-visualização recortada em círculo');

  const previewTop = () => js(`parseFloat(document.querySelector('.cell img').style.top)`);
  const centeredTop = await previewTop();
  const stage = await js(`(() => { const r = document.getElementById('frameStage').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
  win.webContents.sendInputEvent({ type: 'mouseDown', x: stage.x, y: stage.y, button: 'left', clickCount: 1 });
  for (let i = 1; i <= 5; i++) win.webContents.sendInputEvent({ type: 'mouseMove', x: stage.x, y: stage.y + i * 6, button: 'left' });
  win.webContents.sendInputEvent({ type: 'mouseUp', x: stage.x, y: stage.y + 30, button: 'left', clickCount: 1 });
  await js(`waitFor(() => parseFloat(document.querySelector('.cell img').style.top) !== ${centeredTop})`).catch(() => {});
  check(await previewTop() > centeredTop, 'arrastar para baixo move a imagem dentro do círculo (pré-visualização acompanha)');

  await js(`document.getElementById('zoom').focus(); setInput('zoom', '2')`);
  check(await js(`document.getElementById('zoomValue').textContent`) === '200%', 'zoom de 200%');
  // com o controle deslizante focado, a roda sobre o círculo muda o zoom e o controle acompanha
  // focar o controle pode rolar o painel: mede a posição do círculo de novo
  const ring = await js(`(() => { const r = document.getElementById('frameStage').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
  wheel({ type: 'mouseWheel', x: ring.x, y: ring.y, deltaX: 0, deltaY: 120, wheelTicksY: 1, canScroll: true });
  await js(`waitFor(() => document.getElementById('zoomValue').textContent !== '200%')`).catch(() => {});
  const wheelZoom = await js(`document.getElementById('zoomValue').textContent`);
  check(wheelZoom !== '200%' && await js(`document.activeElement.id === 'zoom' && Math.round(Number(document.getElementById('zoom').value) * 100) + '%' === document.getElementById('zoomValue').textContent`),
    `controle de zoom acompanha a roda mesmo focado (${wheelZoom})`);
  const zoomBeforeTilt = wheelZoom;
  wheel({ type: 'mouseWheel', x: ring.x, y: ring.y, deltaX: 120, deltaY: 0, wheelTicksX: 1, canScroll: true });
  await new Promise((r) => setTimeout(r, 200));
  check(await js(`document.getElementById('zoomValue').textContent`) === zoomBeforeTilt, 'rolagem só horizontal não muda o zoom do círculo');
  await js(`setInput('zoom', '2')`);
  check(Number(await js(`parseFloat(document.getElementById('dpiBadge').textContent.split('·')[1])`)) < 300,
    'DPI considera o zoom');

  await js(`document.getElementById('save').click()`);
  await js(`waitFor(() => !document.getElementById('toast').hidden)`);
  const circleOps = await pageOperators(readFileSync(pdfPath));
  check(count(circleOps, CLIP) === 10 && count(circleOps, CURVE) === 40, 'PDF: 10 cópias recortadas em círculo (4 curvas cada)');
  check(suggestedName === 'arte_redondo_5cm_10un.pdf', `nome sugerido indica o diâmetro (${suggestedName})`);
  await js(`document.getElementById('tClose').click()`);

  console.log('Retângulo com cantos arredondados');
  await js(`document.querySelector('#shape [data-shape="rectangle"]').click()`);
  check(await js(`document.getElementById('framingCard').hidden`), 'esconde o ajuste no círculo');
  check(await js(`document.getElementById('radiusField').hidden`), 'raio só aparece com cantos arredondados');
  await js(`(() => { const c = document.getElementById('rounded'); c.checked = true; c.dispatchEvent(new Event('change')); })()`);
  await js(`setInput('radius', '4')`);
  check(await js(`!document.getElementById('radiusField').hidden`), 'mostra o campo do raio');
  check(await js(`document.querySelector('.cell').style.borderRadius !== ''`), 'pré-visualização com cantos arredondados');
  await js(`document.getElementById('save').click()`);
  await js(`waitFor(() => !document.getElementById('toast').hidden)`);
  const roundedOps = await pageOperators(readFileSync(pdfPath));
  const copies = count(roundedOps, CLIP);
  check(copies > 0 && count(roundedOps, CURVE) === copies * 4, 'PDF: cantos arredondados (4 curvas por cópia)');
  await js(`document.getElementById('tClose').click()`);

  console.log('Zoom da pré-visualização');
  const sheetWidth = () => js(`document.querySelector('.sheet').getBoundingClientRect().width`);
  const zoomLabel = () => js(`document.getElementById('pzFit').textContent`);
  const perSheetBefore = await js(`document.getElementById('sPer').textContent`);
  const fitWidth = await sheetWidth();
  check(await zoomLabel() === '100%', 'começa ajustado à tela (100%)');
  await js(`document.getElementById('pzIn').click()`);
  check(await zoomLabel() === '125%' && Math.abs((await sheetWidth()) / fitWidth - 1.25) < 0.01, 'botão + amplia a folha para 125%');

  // Ctrl + roda do mouse sobre um ponto da folha ampliada (maior que a tela, com rolagem nos dois eixos):
  // o ponto da folha continua sob o cursor
  await js(`document.getElementById('pzIn').click(); document.getElementById('pzIn').click()`); // 150% → 200%
  check(await zoomLabel() === '200%', 'botão + avança pelas paradas (200%)');
  // o Windows limita a janela à área de trabalho: em telas baixas a folha a 200% ainda cabe na
  // largura e não há como rolar na horizontal. Amplia até a folha passar da área nos dois eixos.
  const overflowsBoth = () => js(`(() => { const s = document.getElementById('sheetsScroll');
    return s.scrollWidth > s.clientWidth * 1.15 && s.scrollHeight > s.clientHeight * 1.15; })()`);
  for (let i = 0; i < 3 && !(await overflowsBoth()); i++) await js(`document.getElementById('pzIn').click()`);
  const startLabel = await zoomLabel();
  const target = await js(`(() => {
    const s = document.querySelector('.stage').getBoundingClientRect();
    return { x: Math.round(s.left + s.width * 0.6), y: Math.round(s.top + s.height * 0.6) };
  })()`);
  const fractionAt = (p) => js(`(() => { const r = document.querySelector('.sheet').getBoundingClientRect(); return [(${p.x} - r.left) / r.width, (${p.y} - r.top) / r.height]; })()`);
  const before = await fractionAt(target);
  wheel({ type: 'mouseWheel', x: target.x, y: target.y, deltaX: 0, deltaY: 120, wheelTicksY: 1, canScroll: true, modifiers: ['control'] });
  await js(`waitFor(() => document.getElementById('pzFit').textContent !== '${startLabel}')`).catch(() => {});
  const wheelLabel = await zoomLabel();
  check(wheelLabel !== startLabel, `Ctrl + roda muda o zoom (${startLabel} → ${wheelLabel})`);
  const after = await fractionAt(target);
  check(Math.abs(after[0] - before[0]) < 0.01 && Math.abs(after[1] - before[1]) < 0.01,
    `zoom mantém o ponto da folha sob o cursor (${before.map((v) => v.toFixed(3))} → ${after.map((v) => v.toFixed(3))})`);

  win.webContents.sendInputEvent({ type: 'keyDown', keyCode: '0', modifiers: ['control'] });
  win.webContents.sendInputEvent({ type: 'keyUp', keyCode: '0', modifiers: ['control'] });
  await js(`waitFor(() => document.getElementById('pzFit').textContent === '100%')`).catch(() => {});
  const resetLabel = await zoomLabel();
  const resetWidth = await sheetWidth();
  check(resetLabel === '100%' && Math.abs(resetWidth - fitWidth) < 1,
    `Ctrl+0 volta a ajustar à tela (${resetLabel}, ${Math.round(resetWidth)} px; antes ${Math.round(fitWidth)} px)`);

  for (let i = 0; i < 4; i++) await js(`document.getElementById('pzOut').click()`);
  check(await zoomLabel() === '50%' && await js(`document.getElementById('pzOut').disabled`), 'zoom mínimo de 50% desabilita o botão −');
  for (let i = 0; i < 9; i++) await js(`document.getElementById('pzIn').click()`);
  check(await zoomLabel() === '400%' && await js(`document.getElementById('pzIn').disabled`), 'zoom máximo de 400% desabilita o botão +');
  check(await js(`document.getElementById('sPer').textContent`) === perSheetBefore, 'zoom não altera a distribuição');

  // Ctrl + rolagem só horizontal não é zoom
  const scrollerCenter = await js(`(() => {
    const s = document.getElementById('sheetsScroll');
    s.scrollLeft = (s.scrollWidth - s.clientWidth) / 2;
    s.scrollTop = (s.scrollHeight - s.clientHeight) / 2;
    const r = s.getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
  })()`);
  wheel({ type: 'mouseWheel', x: scrollerCenter.x, y: scrollerCenter.y, deltaX: 120, deltaY: 0, wheelTicksX: 1, canScroll: true, modifiers: ['control'] });
  await new Promise((r) => setTimeout(r, 200));
  check(await zoomLabel() === '400%', 'Ctrl + rolagem só horizontal não muda o zoom da pré-visualização');

  // com zoom, arrastar sobre as cópias rola a área (sem iniciar o arrasto nativo da imagem)
  await js(`(() => { const s = document.getElementById('sheetsScroll'); s.scrollLeft = (s.scrollWidth - s.clientWidth) / 2; s.scrollTop = (s.scrollHeight - s.clientHeight) / 2; })()`);
  const scrollPos = () => js(`(() => { const s = document.getElementById('sheetsScroll'); return [s.scrollLeft, s.scrollTop]; })()`);
  const startScroll = await scrollPos();
  const onCopy = await js(`(() => { const e = document.elementFromPoint(${scrollerCenter.x}, ${scrollerCenter.y}); return Boolean(e && e.closest('.cell, .sheet')); })()`);
  win.webContents.sendInputEvent({ type: 'mouseDown', x: scrollerCenter.x, y: scrollerCenter.y, button: 'left', clickCount: 1 });
  for (let i = 1; i <= 12; i++) {
    win.webContents.sendInputEvent({ type: 'mouseMove', x: scrollerCenter.x - i * 10, y: scrollerCenter.y - i * 10, button: 'left' });
    await new Promise((r) => setTimeout(r, 16));
  }
  win.webContents.sendInputEvent({ type: 'mouseUp', x: scrollerCenter.x - 120, y: scrollerCenter.y - 120, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 200));
  const endScroll = await scrollPos();
  const moved = [endScroll[0] - startScroll[0], endScroll[1] - startScroll[1]];
  check(onCopy && moved[0] >= 110 && moved[1] >= 110, `arrastar a folha com zoom rola a área inteira (${moved.map(Math.round)} px de 120)`);
  check(await js(`document.getElementById('dropOverlay').hidden && document.getElementById('error').hidden`),
    'arrastar a folha não abre o "Solte a imagem aqui" nem gera erro');
  await js(`document.getElementById('pzFit').click()`);

  console.log('Imprimir direto (impressoras falsas, nada é impresso)');
  await printDirectly(win, js);

  console.log('Atualização automática (fora do instalador: desligada; aviso simulado)');
  await appUpdates(win, js);

  console.log('Várias imagens (#5)');
  await multipleImages(win, js);

  if (process.env.SMOKE_SCREENSHOT) {
    writeFileSync(process.env.SMOKE_SCREENSHOT, (await win.webContents.capturePage()).toPNG());
  }
  check(consoleErrors.length === 0, `sem erros no console${consoleErrors.length ? `: ${consoleErrors.join(' | ')}` : ''}`);
}

// Imagem leve (#5): a tela usa uma prévia reduzida; o PDF, a imagem original.
// Foto de celular com rotação EXIF vira JPEG girado (não um PNG enorme).
async function lightImages(js) {
  const savePdf = async () => {
    await js(`document.getElementById('save').click()`);
    await js(`waitFor(() => !document.getElementById('toast').hidden)`);
    return pdfImages(readFileSync(pdfPath));
  };
  const shownImage = () => js(`(async () => {
    const img = document.querySelector('.cell img'); await img.decode();
    return { width: img.naturalWidth, height: img.naturalHeight, alpha: alphaAt(img, 0.1, 0.1), opaque: alphaAt(img, 0.8, 0.8) };
  })()`);

  console.log('Foto grande (4000×3000): prévia reduzida na tela, original no PDF');
  await js(`dropGeneratedImage('image/jpeg', 'grande.jpg', 4000, 3000)`);
  await js(`waitFor(() => document.getElementById('imgPx').textContent === '4000 × 3000 px')`);
  const big = await shownImage();
  check(big.width === 1600 && big.height === 1200, `a pré-visualização usa uma prévia de 1600 px (${big.width}×${big.height})`);
  const [bigPdf, ...extra] = await savePdf();
  check(!extra.length && bigPdf?.filter === 'DCTDecode' && bigPdf.width === 4000 && bigPdf.height === 3000,
    `o PDF leva a foto original, sem recompressão (${JSON.stringify(bigPdf)})`);

  console.log('PNG grande com transparência (2400×3200)');
  await js(`dropGeneratedImage('image/png', 'logo.png', 2400, 3200, true)`);
  await js(`waitFor(() => document.getElementById('imgPx').textContent === '2400 × 3200 px')`);
  const logo = await shownImage();
  check(logo.width === 1200 && logo.height === 1600, `prévia de 1600 px no lado maior (${logo.width}×${logo.height})`);
  check(logo.alpha === 0 && logo.opaque === 255, `a prévia mantém a transparência (alfa ${logo.alpha} no canto vazio, ${logo.opaque} no resto)`);
  const [logoPdf] = await savePdf();
  check(logoPdf?.filter === 'FlateDecode' && logoPdf.width === 2400 && logoPdf.height === 3200,
    `o PDF leva o PNG original (${JSON.stringify(logoPdf)})`);

  console.log('Foto de celular com rotação EXIF (40×20 gravada, 20×40 na tela)');
  await js(`dropBytes('${Buffer.from(JPEG_40x20_EXIF_ROTATED).toString('base64')}', 'celular.jpg', 'image/jpeg')`);
  await js(`waitFor(() => document.getElementById('imgPx').textContent === '20 × 40 px')`);
  const phone = await shownImage();
  check(phone.width === 20 && phone.height === 40, `a tela mostra a foto em pé, sem girar duas vezes (${phone.width}×${phone.height})`);
  const [rotated] = await savePdf();
  check(rotated?.filter === 'DCTDecode' && rotated.width === 20 && rotated.height === 40,
    `girada e gravada de novo em JPEG, não em PNG (${JSON.stringify(rotated)})`);
  await js(`document.getElementById('tClose').click()`);
}

/** Imagens embutidas no PDF: filtro (DCTDecode = JPEG) e tamanho em pixels. */
async function pdfImages(bytes) {
  const pdf = await PDFDocument.load(bytes);
  return pdf.context.enumerateIndirectObjects().map(([, o]) => o)
    .filter((o) => o instanceof PDFRawStream && o.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'))
    .map((o) => ({
      filter: o.dict.get(PDFName.of('Filter'))?.asString().slice(1),
      width: o.dict.get(PDFName.of('Width'))?.asNumber(),
      height: o.dict.get(PDFName.of('Height'))?.asNumber(),
    }));
}

async function printDirectly(win, js) {
  const key = (keyCode, modifiers = []) => {
    win.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
    win.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
  };
  const until = (condition, ms = 20000) => js(`waitFor(() => ${condition}, ${ms}).then(() => true, () => false)`);
  const selectPrinter = (name) => js(`(() => { const s = document.getElementById('pdPrinter'); s.value = ${JSON.stringify(name)}; s.dispatchEvent(new Event('change')); })()`);
  const selectPaper = (id) => js(`(() => { const p = document.getElementById('paper'); p.value = '${id}'; p.dispatchEvent(new Event('change')); })()`);
  const paperCheck = (expected) => until(`document.getElementById('printDialog').dataset.paperCheck === '${expected}'`);
  const twoPrinters = () => until(`document.getElementById('pdPrinter').options.length === 2`);

  check(!(await js(`document.getElementById('print').disabled`)), 'botão "Imprimir…" habilitado ao lado de "Gerar PDF"');
  await js(`document.activeElement && document.activeElement.blur(); true`);
  key('P', ['control']);
  check(await until(`document.getElementById('printDialog').open`, 5000), 'Ctrl+P abre o diálogo de impressão');
  await twoPrinters();
  check(await js(`[...document.getElementById('pdPrinter').options].map((o) => o.value).join('|')`) === 'Impressora de Teste|Microsoft Print to PDF',
    'lista as impressoras do sistema');
  const sheets = Number(await js(`document.getElementById('sPages').textContent`));
  const summary = await js(`document.getElementById('pdSummary').textContent`);
  const summaryPattern = new RegExp('^' + sheets + ' folhas? · A4 · (Retrato|Paisagem)$');
  check(summaryPattern.test(summary), `resumo do trabalho (${summary})`);
  check(await js(`document.getElementById('pdPaperHint').textContent`) === 'Coloque papel A4 na impressora.', 'lembra o papel a colocar');
  check(await js(`document.getElementById('pdMarginWarn').hidden`), 'sem aviso de margem com 5 mm');

  await selectPrinter('Microsoft Print to PDF');
  check(await paperCheck('supported'), 'confere no driver que a impressora oferece A4');
  check(await js(`document.getElementById('pdPaperWarn').hidden`), 'sem aviso de papel');

  await js(`document.getElementById('pdSubmit').click()`);
  check(await until(`!document.getElementById('printToast').hidden`), 'mostra o aviso de enviado');
  const [call] = fakePrinting.calls;
  const landscape = summary.endsWith('Paisagem');
  const o = call?.options;
  check(Boolean(o && o.silent && o.deviceName === 'Microsoft Print to PDF' && o.margins.marginType === 'none'
    && o.scaleFactor === 100 && o.pageSize.width === 210000 && o.pageSize.height === 297000 && o.landscape === landscape),
  `impressão silenciosa, 100%, sem margens, A4 em retrato + orientação (${JSON.stringify(o)})`);
  const copies = Number(await js(`document.querySelectorAll('.cell').length`));
  check(Boolean(call && call.page.sheets === sheets && call.page.copies === copies && call.page.url === 'file:'),
    `janela oculta com ${sheets} folha(s) e ${copies} cópias em SVG (${JSON.stringify(call?.page)})`);
  check(call?.page.imageWidth === 300, 'a imagem original carrega na janela de impressão (a CSP permite o arquivo local)');
  check(!(await js(`document.getElementById('printDialog').open`)), 'fecha o diálogo depois de enviar');
  check(await js(`document.getElementById('ptTitle').textContent`)
    === `Enviado para Microsoft Print to PDF (${sheets} ${sheets === 1 ? 'folha' : 'folhas'})`, 'aviso diz para qual impressora e quantas folhas');
  check(await js(`JSON.parse(localStorage.getItem('imprime-facil:settings:v2')).lastPrinterName`) === 'Microsoft Print to PDF',
    'lembra a última impressora usada');
  await js(`document.getElementById('ptClose').click()`);

  console.log('Foto 10×15 numa impressora sem esse papel, margem pequena');
  await selectPaper('P10x15');
  await js(`setInput('margin', '3')`);
  await js(`document.getElementById('print').click()`);
  await twoPrinters();
  check(await js(`document.getElementById('pdPrinter').value`) === 'Microsoft Print to PDF', 'pré-seleciona a última impressora usada');
  check(await paperCheck('unsupported'), 'detecta que o driver não oferece 10×15');
  check((await js(`document.getElementById('pdPaperWarn').textContent`)).includes('não oferece papel Foto 10×15'), 'avisa que falta o papel');
  check((await js(`document.getElementById('pdMarginWarn').textContent`)).includes('Margem pequena (3 mm)'), 'avisa da margem pequena');

  console.log('Falha ao imprimir');
  fakePrinting.fail = 'failed';
  await js(`document.getElementById('pdSubmit').click()`);
  check(await until(`!document.getElementById('pdError').hidden`)
    && (await js(`document.getElementById('pdError').textContent`)).includes('não aceitou o trabalho (failed)'), 'mostra o erro no diálogo');
  check(await js(`document.getElementById('printDialog').open`), 'o diálogo continua aberto após o erro');
  fakePrinting.fail = '';
  key('Escape');
  check(await until(`!document.getElementById('printDialog').open`, 5000), 'Esc fecha o diálogo');

  console.log('Sem impressoras instaladas');
  fakePrinting.printers = [];
  await js(`document.getElementById('print').click()`);
  check(await until(`!document.getElementById('pdEmpty').hidden`), 'mostra o estado vazio');
  check(await js(`document.getElementById('pdSubmit').hidden && !document.getElementById('pdRefreshEmpty').hidden`), 'troca "Imprimir" por "Atualizar"');
  fakePrinting.printers = FAKE_PRINTERS;
  await js(`document.getElementById('pdRefreshEmpty').click()`);
  check(await twoPrinters(), 'Atualizar encontra a impressora conectada depois');
  await js(`document.getElementById('pdCancel').click()`);

  console.log('Fechar enquanto a lista carrega');
  const checksBefore = fakePrinting.calls.length;
  await js(`document.getElementById('print').click(); document.getElementById('pdCancel').click(); true`);
  await new Promise((r) => setTimeout(r, 2500)); // a listagem termina com o diálogo fechado
  check(!(await js(`document.getElementById('printDialog').open`)), 'o diálogo continua fechado quando a lista chega');
  check(await js(`document.getElementById('printDialog').dataset.paperCheck !== 'checking'`), 'não confere papel com o diálogo fechado');
  check(fakePrinting.calls.length === checksBefore, 'nada é enviado à impressora');

  // volta ao estado anterior para a captura de tela
  await selectPaper('A4');
  await js(`setInput('margin', '5')`);
}

async function appUpdates(win, js) {
  const until = (condition, ms = 5000) => js(`waitFor(() => ${condition}, ${ms}).then(() => true, () => false)`);
  const announce = (version) => win.webContents.send('app-updates:status-changed', { state: 'ready', version });
  // a versão do app testado (o empacotado, com E2E_APP_ROOT)
  const { version } = JSON.parse(readFileSync(appRoot ? join(appRoot, 'package.json') : new URL('../package.json', import.meta.url), 'utf8'));

  const status = await js(`window.api.appUpdates.status()`);
  check(status.state === 'disabled' && status.reason === 'dev' && status.currentVersion === version,
    `desligada fora do instalador, com a versão atual (${JSON.stringify(status)})`);
  check(await until(`document.getElementById('appVersion').textContent === 'v${version}' && !document.getElementById('appVersion').hidden`),
    `mostra a versão no cabeçalho (v${version})`);
  check(await js(`document.getElementById('updateToast').hidden`), 'sem aviso enquanto não há versão pronta');

  announce('9.9.0');
  check(await until(`!document.getElementById('updateToast').hidden`), 'aviso aparece quando uma versão fica pronta');
  check(await js(`document.getElementById('utTitle').textContent`) === 'Nova versão pronta (v9.9.0)', 'aviso diz qual versão');
  check((await js(`document.getElementById('utText').textContent`)).includes('a imagem aberta precisará ser escolhida de novo'),
    'avisa que a imagem aberta precisará ser escolhida de novo');
  check(await js(`document.getElementById('updateToast').getBoundingClientRect().left >= document.querySelector('.panel').getBoundingClientRect().right`),
    'aviso não invade o painel da esquerda');

  // o processo principal recusa: aqui não há nada baixado de verdade
  await js(`document.getElementById('utInstall').click()`);
  check(await until(`document.getElementById('utText').textContent === 'Nenhuma atualização pronta para instalar.'`),
    '"Atualizar agora" recusado mostra o motivo no próprio aviso');
  check(await js(`!document.getElementById('updateToast').hidden && !document.getElementById('utInstall').disabled`),
    'o aviso continua, com os botões habilitados');

  await js(`document.getElementById('utLater').click()`);
  check(await js(`document.getElementById('updateToast').hidden`), '"Depois" esconde o aviso');
  announce('9.9.0');
  await new Promise((r) => setTimeout(r, 300));
  check(await js(`document.getElementById('updateToast').hidden`), 'a mesma versão não volta nesta sessão');
  announce('9.9.1');
  check(await until(`document.getElementById('utTitle').textContent === 'Nova versão pronta (v9.9.1)'`)
    && !(await js(`document.getElementById('updateToast').hidden`)), 'uma versão mais nova volta a avisar');
  check(!(await js(`document.getElementById('utText').classList.contains('notice')`)), 'a recusa anterior não fica no aviso da versão nova');
  await js(`document.getElementById('utLater').click()`); // limpa a tela para a captura
}

// Várias imagens no mesmo trabalho (#5): escolha pelo diálogo (token → leitura pelo IPC),
// cópias de cada, seleção, ajuste por imagem no círculo, PDF, impressão e remoção.
async function multipleImages(win, js) {
  const until = (condition, ms = 10000) => js(`waitFor(() => ${condition}, ${ms}).then(() => true, () => false)`);
  const rows = () => js(`[...document.querySelectorAll('#imageList .img-row .row-name')].map((n) => n.textContent)`);
  const selectedRow = () => js(`document.querySelector('#imageList [aria-selected=true] .row-name')?.textContent ?? ''`);
  const cellImages = () => js(`[...document.querySelectorAll('.cell')].map((c) => Number(c.dataset.image))`);
  const key = (keyCode) => {
    win.webContents.sendInputEvent({ type: 'keyDown', keyCode });
    win.webContents.sendInputEvent({ type: 'keyUp', keyCode });
  };
  const clickAt = async (selector) => {
    const p = await js(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
    win.webContents.sendInputEvent({ type: 'mouseDown', x: p.x, y: p.y, button: 'left', clickCount: 1 });
    win.webContents.sendInputEvent({ type: 'mouseUp', x: p.x, y: p.y, button: 'left', clickCount: 1 });
  };

  // arquivos de verdade no disco, devolvidos fora da ordem natural
  const files = { '10-Ana.jpg': ['image/jpeg', 600, 600], '2-Bruno.png': ['image/png', 800, 600], '1-Carla.jpg': ['image/jpeg', 640, 640] };
  const picked = [];
  for (const [name, [type, w, h]] of Object.entries(files)) {
    const path = join(workDir, name);
    writeFileSync(path, Buffer.from(await js(`generatedBase64('${type}', ${w}, ${h})`), 'base64'));
    picked.push(path);
  }
  dialog.showOpenDialog = async (_win, options) => (options?.properties?.includes('multiSelections')
    ? { canceled: false, filePaths: picked } : { canceled: true, filePaths: [] });

  console.log('Escolher 3 imagens no diálogo (com uma imagem aberta, troca)');
  await js(`document.getElementById('pick').click()`);
  check(await until(`document.querySelectorAll('#imageList .img-row').length === 3`), 'a lista mostra as 3 imagens escolhidas');
  check((await rows()).join('|') === '1-Carla.jpg|2-Bruno.png|10-Ana.jpg', `em ordem natural dos nomes (${(await rows()).join(', ')})`);
  check(await js(`document.getElementById('imagesTitle').textContent`) === 'Imagens (3)', 'título conta as imagens');
  check(await js(`document.getElementById('qtyTitle').textContent`) === 'Cópias de cada imagem'
    && await js(`document.getElementById('qty').value`) === '1', 'quantidade vira "cópias de cada imagem", começando em 1');
  check(await js(`JSON.parse(localStorage.getItem('imprime-facil:settings:v2')).quantity`) === 10,
    'a quantidade salva (de uma imagem) não muda');
  check((await cellImages()).join(',') === '0,1,2', 'uma cópia de cada na pré-visualização');

  await js(`setInput('qty', '2')`);
  check((await cellImages()).join(',') === '0,0,1,1,2,2', '2 cópias de cada, agrupadas por imagem');
  check((await js(`document.getElementById('qtyTotal').textContent`)).startsWith('6 cópias no total'), 'mostra o total de cópias');

  console.log('Círculo: cada imagem com o seu ajuste');
  await js(`document.querySelector('#shape [data-shape="circle"]').click()`);
  await js(`document.querySelector('#presets .chip[data-w="5"][data-h="5"]').click()`);
  check(await js(`document.getElementById('frameCount').textContent`) === '1 de 3'
    && await js(`document.getElementById('frameName').textContent`) === '1-Carla.jpg'
    && await js(`document.getElementById('framePrev').disabled`), 'o editor mostra a 1ª de 3');
  await js(`document.getElementById('frameNext').click()`);
  check(await selectedRow() === '2-Bruno.png' && await js(`document.getElementById('frameName').textContent`) === '2-Bruno.png',
    '▶ passa para a próxima (a lista acompanha)');
  check(await js(`[...document.querySelectorAll('.cell.selected')].map((c) => c.dataset.image).join(',')`) === '1,1',
    'as cópias da selecionada ficam destacadas');
  await clickAt('.cell[data-image="2"]');
  check(await until(`document.getElementById('frameName').textContent === '10-Ana.jpg'`, 3000)
    && await js(`document.getElementById('frameNext').disabled`), 'clicar numa cópia seleciona a imagem dela');
  // com zoom na pré-visualização o ponteiro fica capturado pelo pan: o clique ainda acha a cópia
  await js(`document.getElementById('pzIn').click(); document.getElementById('pzIn').click();
    document.getElementById('sheetsScroll').scrollTo(0, 0); true`);
  await clickAt('.cell[data-image="1"]');
  check(await until(`document.getElementById('frameName').textContent === '2-Bruno.png'`, 3000), 'com zoom, clicar numa cópia também seleciona');
  await js(`document.getElementById('pzFit').click()`);
  await js(`document.getElementById('imageList').focus()`);
  key('Home');
  check(await until(`document.getElementById('frameName').textContent === '1-Carla.jpg'`, 3000), 'Home na lista vai para a primeira');

  const imgWidth = (index) => js(`parseFloat(document.querySelector('.cell[data-image="${index}"] img').style.width)`);
  const [carla, bruno] = [await imgWidth(0), await imgWidth(1)];
  await js(`document.getElementById('zoom').focus(); setInput('zoom', '2')`);
  check(Math.abs(await imgWidth(0) / carla - 2) < 0.01 && await imgWidth(1) === bruno, 'o zoom muda só a imagem selecionada');

  console.log('Arrastar mais uma imagem para a metade direita (adicionar)');
  await js(`(async () => {
    const dt = new DataTransfer(); dt.items.add(await generatedImage('image/jpeg', '3-Davi.jpg', 500, 500));
    window.dispatchEvent(new DragEvent('dragenter', { dataTransfer: dt, clientX: innerWidth * 0.75, bubbles: true, cancelable: true }));
    window.__overlay = { add: !document.getElementById('dropAdd').hidden && document.getElementById('dropAdd').classList.contains('active'),
                         replace: !document.getElementById('dropReplace').hidden };
    window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: innerWidth * 0.75, bubbles: true, cancelable: true }));
  })()`);
  check(await js(`window.__overlay.add && window.__overlay.replace`), 'ao arrastar, a janela se divide em "Trocar" e "Adicionar"');
  check(await until(`document.querySelectorAll('#imageList .img-row').length === 4`), 'a imagem entra no fim da lista');
  check((await rows()).at(-1) === '3-Davi.jpg' && await selectedRow() === '1-Carla.jpg', 'a seleção não muda');

  await js(`document.getElementById('save').click()`);
  await js(`waitFor(() => !document.getElementById('toast').hidden)`);
  const embedded = await pdfImages(readFileSync(pdfPath));
  check(embedded.length === 4, `PDF com as 4 imagens, uma vez cada (${embedded.length})`);
  check(suggestedName === '4-imagens_redondo_5cm_8un.pdf', `nome sugerido conta as imagens (${suggestedName})`);
  check(count(await pageOperators(readFileSync(pdfPath)), CLIP) === 8, 'PDF: 8 cópias recortadas em círculo');

  console.log('Imprimir direto com várias imagens');
  const callsBefore = fakePrinting.calls.length;
  await js(`document.getElementById('print').click()`);
  // as opções da abertura anterior continuam no <select>: espera a lista nova
  await until(`document.getElementById('pdLoading').hidden && !document.getElementById('pdSubmit').disabled`, 20000);
  const summary = await js(`document.getElementById('pdSummary').textContent`);
  check(summary.startsWith('4 imagens · 8 cópias · 1 folha · A4'), `o resumo conta imagens e cópias (${summary})`);
  await js(`document.getElementById('pdSubmit').click()`);
  check(await until(`!document.getElementById('printToast').hidden`, 20000), 'envia para a impressora');
  const call = fakePrinting.calls[callsBefore];
  check(call?.page.copies === 8 && call.page.images === 4, `cada cópia leva a sua imagem (${JSON.stringify(call?.page)})`);
  await js(`document.getElementById('ptClose').click()`);

  win.webContents.send('app-updates:status-changed', { state: 'ready', version: '9.9.2' });
  check(await until(`(document.getElementById('utText').textContent || '').includes('as imagens abertas precisarão ser escolhidas de novo')`, 5000),
    'o aviso de atualização fala das imagens abertas');
  await js(`document.getElementById('utLater').click()`);

  console.log('Pior qualidade e remover');
  await js(`document.querySelector('#imageList .img-row:nth-child(2)').click()`);
  check(await selectedRow() === '2-Bruno.png', 'clicar numa linha seleciona');
  check((await js(`document.getElementById('dpiBadge').textContent`)).startsWith('Pior:'), 'o indicador geral mostra a pior qualidade');
  await js(`document.getElementById('dpiBadge').click()`);
  check(await selectedRow() === '1-Carla.jpg', 'clicar no indicador seleciona a de pior qualidade (a com zoom)');
  await js(`document.querySelector('#imageList .img-row:last-child .row-x').click()`);
  check((await rows()).join('|') === '1-Carla.jpg|2-Bruno.png|10-Ana.jpg', '× remove aquela imagem');
  check(await js(`document.getElementById('toast').hidden`), 'o aviso "PDF salvo" some quando as imagens mudam');
  await js(`document.getElementById('imageList').focus()`);
  key('End');
  key('Delete');
  key('Delete');
  check(await until(`document.getElementById('imageList').hidden`, 3000), 'Delete na lista remove a selecionada; com uma, volta ao modo simples');
  check(await js(`document.activeElement.id`) === 'pick', 'o foco vai para a imagem que ficou');
  check(await js(`document.getElementById('imgPx').textContent`) === '640 × 640 px'
    && await js(`document.getElementById('zoomValue').textContent`) === '200%', 'a imagem que ficou mantém o seu ajuste');
  check(await js(`document.getElementById('qtyTitle').textContent`) === 'Quantidade'
    && await js(`document.getElementById('qty').value`) === '10', 'com uma imagem, volta a quantidade salva (10)');

  console.log('Soltar na metade esquerda troca todas; "Remover todas" pede confirmação');
  await js(`(async () => {
    const dt = new DataTransfer();
    dt.items.add(await generatedImage('image/jpeg', 'b.jpg', 300, 300));
    dt.items.add(await generatedImage('image/png', 'a.png', 300, 300));
    window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: 20, bubbles: true, cancelable: true }));
  })()`);
  check(await until(`[...document.querySelectorAll('#imageList .row-name')].map((n) => n.textContent).join('|') === 'a.png|b.jpg'`),
    'troca a imagem aberta pelas soltas');
  await js(`document.getElementById('removeAll').click()`);
  check(await js(`document.getElementById('removeAll').textContent`) === 'Confirmar?' && (await rows()).length === 2,
    'o primeiro clique só pede confirmação');
  await js(`document.getElementById('removeAll').click()`);
  check(await js(`!document.getElementById('empty').hidden && document.getElementById('summary').hidden`), 'confirmado, volta ao início');

  console.log('Lote com arquivos que não abrem');
  await js(`(async () => {
    dropFiles([await generatedImage('image/jpeg', 'boa.jpg', 400, 300),
      new File(['oi'], 'notas.txt', { type: 'text/plain' }),
      new File([new Uint8Array([1, 2, 3, 4])], 'quebrada.jpg', { type: 'image/jpeg' })]);
  })()`);
  check(await until(`document.getElementById('imgPx').textContent === '400 × 300 px'`), 'a imagem boa abre');
  const failure = await js(`document.getElementById('error').textContent`);
  check(failure === '2 arquivos não puderam ser abertos: notas.txt, quebrada.jpg.', `diz quais não abriram (${failure})`);
}

// operadores de desenho da primeira página (content stream descompactado)
async function pageOperators(bytes) {
  const pdf = await PDFDocument.load(bytes);
  const contents = pdf.getPage(0).node.Contents();
  const streams = contents instanceof PDFRawStream ? [contents] : contents.asArray().map((ref) => pdf.context.lookup(ref));
  return streams.map((s) => {
    const raw = Buffer.from(s.contents);
    return (s.dict.get(PDFName.of('Filter')) === PDFName.of('FlateDecode') ? inflateSync(raw) : raw).toString('latin1');
  }).join('\n');
}
const count = (text, re) => (text.match(re) || []).length;
const CURVE = /\sc\n/g; // curva de Bézier
const CLIP = /\sW\n/g; // recorte pelo contorno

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
  window.dropFiles = (files) => {
    const dt = new DataTransfer();
    files.forEach((file) => dt.items.add(file));
    window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  };
  window.generatedImage = async (type, name, w, h, transparent = false) => {
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#c9783c'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2a2019'; ctx.fillRect(0, 0, w / 2, h / 2);
    if (transparent) ctx.clearRect(0, 0, w / 2, h / 2); // canto superior esquerdo transparente
    const blob = await canvas.convertToBlob({ type, quality: 0.92 });
    return new File([blob], name, { type });
  };
  window.dropGeneratedImage = async (type, name, w, h, transparent = false) => {
    dropFiles([await generatedImage(type, name, w, h, transparent)]);
  };
  window.generatedBase64 = async (type, w, h) => {
    const bytes = new Uint8Array(await (await generatedImage(type, 'x', w, h)).arrayBuffer());
    let text = '';
    for (const b of bytes) text += String.fromCharCode(b);
    return btoa(text);
  };
  window.dropBytes = (base64, name, type) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    dropFiles([new File([bytes], name, { type })]);
  };
  // alfa (0–255) de um ponto da imagem, em frações da largura e da altura
  window.alphaAt = (img, fx, fy) => {
    const c = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return ctx.getImageData(Math.floor(img.naturalWidth * fx), Math.floor(img.naturalHeight * fy), 1, 1).data[3];
  };
  true;
`;
