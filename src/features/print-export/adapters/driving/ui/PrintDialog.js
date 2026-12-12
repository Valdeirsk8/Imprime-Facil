// Adaptador de entrada (UI): botão "Imprimir…", atalho Ctrl+P, o diálogo de impressão
// direta (escolha da impressora, resumo, avisos) e o aviso de "enviado".
import { buildPrintRequest } from './printRequest.js';

const TOAST_MS = 8000;

/**
 * @param {{
 *   doc: Document,
 *   printer: import('../../driven/IpcPrintExporter.js').IpcPrintExporter,
 *   updateSettings: (change: (settings:object) => object) => void,
 * }} deps
 */
export function mountPrintDialog({ doc, printer, updateSettings }) {
  const $ = (id) => doc.getElementById(id);
  const dialog = $('printDialog');
  const win = doc.defaultView;

  let view = null;
  let printers = null; // null = carregando
  let selected = '';
  let busy = false;
  let error = '';
  let paper = { key: '', supported: null, checking: false };
  let listRequest = 0;
  let toastTimer = 0;

  $('print').addEventListener('click', open);
  doc.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'p') {
      event.preventDefault();
      open();
    }
  });
  $('pdClose').addEventListener('click', close);
  $('pdCancel').addEventListener('click', close);
  dialog.addEventListener('cancel', (event) => { if (busy) event.preventDefault(); }); // Esc durante o envio
  $('pdRefresh').addEventListener('click', loadPrinters);
  $('pdRefreshEmpty').addEventListener('click', loadPrinters);
  $('pdPrinter').addEventListener('change', () => {
    selected = $('pdPrinter').value;
    error = '';
    paint();
    checkPaper();
  });
  $('pdSubmit').addEventListener('click', submit);
  $('pdPrefs').addEventListener('click', openPreferences);
  $('ptClose').addEventListener('click', hideToast);

  function open() {
    if (!view?.canExport || dialog.open) return;
    error = '';
    dialog.showModal();
    loadPrinters();
  }

  function close() {
    if (!busy && dialog.open) dialog.close();
  }

  // a lista é consultada a cada abertura: a impressora pode ter sido ligada depois que o app abriu
  async function loadPrinters() {
    const request = ++listRequest;
    printers = null;
    error = '';
    paint();
    const result = await safely(() => printer.listPrinters());
    if (request !== listRequest || !dialog.open) return; // outra listagem começou, ou o diálogo fechou
    if (result.status !== 'ok') {
      printers = [];
      selected = '';
      error = result.message;
    } else {
      printers = result.printers;
      selected = pickPrinter(printers, [selected, view?.settings.lastPrinterName]);
    }
    paper = { key: '', supported: null, checking: false };
    paint();
    // ao abrir, o foco cai no "×"; com a lista pronta, leva para a escolha da impressora
    if (dialog.open && !$('pdPrinterRow').hidden && doc.activeElement === $('pdClose')) $('pdPrinter').focus();
    checkPaper();
  }

  async function checkPaper() {
    const summary = view?.printSummary;
    if (!dialog.open || printers === null || !selected || !summary) return;
    const key = `${selected}|${summary.page.widthMm}x${summary.page.heightMm}`;
    if (paper.key === key) return;
    paper = { key, supported: null, checking: true };
    paint();
    const result = await safely(() => printer.checkPaper({ printerName: selected, page: summary.page }));
    if (paper.key !== key) return; // a escolha mudou enquanto consultava
    paper = { key, supported: result.status === 'ok' ? result.supported : null, checking: false };
    paint();
  }

  async function submit() {
    if (busy || !selected || !view?.canExport) return;
    const printerLabel = labelOf(selected);
    busy = true;
    error = '';
    paint();
    const result = await safely(() => printer.print({ job: buildPrintRequest(view).job, printerName: selected }));
    busy = false;
    if (result.status === 'printed') {
      const printerName = selected;
      dialog.close();
      showToast(printerLabel, result.sheets);
      updateSettings((s) => ({ ...s, lastPrinterName: printerName }));
    } else {
      error = `Não foi possível imprimir: ${result.message}`;
    }
    paint();
  }

  async function openPreferences() {
    if (!selected || busy) return;
    const target = selected;
    const result = await safely(() => printer.openPrinterPreferences(target));
    if (result.status === 'error' && dialog.open && selected === target) {
      error = result.message;
      paint();
    }
  }

  function showToast(printerLabel, sheets) {
    $('ptTitle').textContent = `Enviado para ${printerLabel} (${sheetsText(sheets)})`;
    $('printToast').hidden = false;
    win.clearTimeout(toastTimer);
    toastTimer = win.setTimeout(hideToast, TOAST_MS);
  }

  function hideToast() {
    win.clearTimeout(toastTimer);
    $('printToast').hidden = true;
  }

  function labelOf(name) {
    return printers?.find((p) => p.name === name)?.displayName ?? name;
  }

  function paint() {
    const loading = printers === null;
    const empty = !loading && printers.length === 0;
    const summary = view?.printSummary;

    $('pdLoading').hidden = !loading;
    $('pdEmpty').hidden = !empty || Boolean(error); // falha ao listar: mostra o erro, não "nenhuma impressora"
    $('pdPrinterRow').hidden = loading || empty;
    $('pdPrefsRow').hidden = loading || empty;

    const select = $('pdPrinter');
    if (!loading && !empty) {
      const signature = printers.map((p) => `${p.name}\n${p.displayName}\n${p.isDefault}`).join('\n');
      if (select.dataset.signature !== signature) {
        select.replaceChildren(...printers.map((p) => {
          const option = doc.createElement('option');
          option.value = p.name;
          option.textContent = p.isDefault ? `${p.displayName} (padrão)` : p.displayName;
          return option;
        }));
        select.dataset.signature = signature;
      }
      select.value = selected;
    }

    $('pdSummary').textContent = summary ? summaryText(summary) : '';
    $('pdPaperHint').textContent = summary ? `Coloque papel ${summary.paperLabel} na impressora.` : '';

    $('pdMarginWarn').hidden = !summary?.smallMargin;
    if (summary?.smallMargin) {
      $('pdMarginWarn').textContent =
        `Margem pequena (${formatMm(summary.marginMm)} mm): a impressora pode cortar a borda.`;
    }

    dialog.dataset.paperCheck = paper.checking ? 'checking'
      : { true: 'supported', false: 'unsupported' }[paper.supported] ?? 'unknown';
    const unsupported = Boolean(summary) && !loading && !empty && paper.supported === false;
    $('pdPaperWarn').hidden = !unsupported;
    if (unsupported) {
      $('pdPaperWarn').textContent = `Esta impressora não oferece papel ${summary.paperLabel}. `
        + 'Escolha a versão da impressora com o driver do fabricante ou gere o PDF.';
    }

    $('pdError').hidden = !error;
    $('pdError').textContent = error;

    $('pdSubmit').hidden = empty;
    $('pdRefreshEmpty').hidden = !empty;
    $('pdSubmit').disabled = busy || loading || empty || !selected || !view?.canExport;
    $('pdSubmit').classList.toggle('busy', busy);
    $('pdSubmit').textContent = busy ? 'Enviando…' : 'Imprimir';
    for (const id of ['pdPrinter', 'pdRefresh', 'pdPrefs', 'pdCancel', 'pdClose', 'pdRefreshEmpty']) $(id).disabled = busy;
  }

  function render(nextView) {
    view = nextView;
    $('print').disabled = !view.canExport;
    if (!dialog.open) return;
    if (!view.canExport && !busy) {
      dialog.close();
      return;
    }
    paint();
    checkPaper();
  }

  return { render };
}

/** Impressora pré-selecionada: a preferida que ainda existir, senão a padrão, senão a primeira. */
export function pickPrinter(printers, preferred = []) {
  for (const name of preferred) if (name && printers.some((p) => p.name === name)) return name;
  return (printers.find((p) => p.isDefault) ?? printers[0])?.name ?? '';
}

async function safely(call) {
  try {
    return await call();
  } catch (error) {
    return { status: 'error', message: error?.message ?? String(error) };
  }
}

const sheetsText = (n) => `${n} ${n === 1 ? 'folha' : 'folhas'}`;

/** Resumo do que vai para a impressora; com várias imagens, diz quantas e o total de cópias. */
export function summaryText({ sheets, imageCount = 1, totalCopies, paperLabel, orientationLabel }) {
  const images = imageCount > 1 ? `${imageCount} imagens · ${totalCopies} cópias · ` : '';
  return `${images}${sheetsText(sheets)} · ${paperLabel} · ${orientationLabel}`;
}
const formatMm = (mm) => String(mm).replace('.', ',');
