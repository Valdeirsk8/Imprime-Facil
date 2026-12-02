// Adaptador de entrada (UI): marcas de corte, botão "Gerar PDF" e aviso pós-salvamento.
import { documentTitle, suggestFileName } from '../../../domain/DocumentName.js';

/**
 * @param {{
 *   doc: Document,
 *   exporter: import('../../driven/IpcPrintExporter.js').IpcPrintExporter,
 *   updateSettings: (change: (settings:object) => object) => void,
 *   onError: (message: string) => void,
 * }} deps
 */
export function mountExportPanel({ doc, exporter, updateSettings, onError }) {
  const $ = (id) => doc.getElementById(id);
  let lastView = null;
  let busy = false;
  let savedPath = null;

  $('marks').addEventListener('change', () => updateSettings((s) => ({ ...s, cutMarks: $('marks').checked })));

  $('save').addEventListener('click', async () => {
    if (!lastView?.canExport || busy) return;
    setBusy(true);
    try {
      const result = await exporter.export(buildRequest(lastView));
      if (result.status === 'saved') {
        savedPath = result.path;
        $('toast').hidden = false;
      } else if (result.status === 'error') {
        onError(`Erro ao gerar o PDF: ${result.message}`);
      }
    } catch (error) {
      console.error(error);
      onError(`Erro ao gerar o PDF: ${error?.message ?? error}`);
    } finally {
      setBusy(false);
    }
  });

  const reportFailure = (result) => {
    if (result?.status === 'error') onError(result.message);
  };
  $('tOpen').addEventListener('click', async () => savedPath && reportFailure(await exporter.open(savedPath)));
  $('tFolder').addEventListener('click', async () => savedPath && reportFailure(await exporter.reveal(savedPath)));
  $('tClose').addEventListener('click', () => { $('toast').hidden = true; });

  function setBusy(value) {
    busy = value;
    $('save').classList.toggle('busy', value);
    if (lastView) render(lastView);
  }

  function render(view) {
    // o aviso "PDF salvo" se refere à imagem anterior: some ao trocar de imagem
    if (lastView && lastView.image !== view.image) $('toast').hidden = true;
    lastView = view;
    $('marks').checked = view.settings.cutMarks;
    $('save').disabled = busy || !view.canExport;
  }

  return { render };
}

function buildRequest({ settings, image, layout, fitMode }) {
  const { widthCm, heightCm, quantity } = settings;
  return {
    fileName: suggestFileName(image.name, widthCm, heightCm, quantity),
    nearPath: image.path,
    job: {
      title: documentTitle(image.name, widthCm, heightCm, quantity),
      image: { bytes: image.bytes, format: image.format, widthPx: image.widthPx, heightPx: image.heightPx },
      layout: { pageWidthMm: layout.pageWidthMm, pageHeightMm: layout.pageHeightMm, sheets: layout.sheets },
      fitMode,
      cutMarks: settings.cutMarks,
    },
  };
}
