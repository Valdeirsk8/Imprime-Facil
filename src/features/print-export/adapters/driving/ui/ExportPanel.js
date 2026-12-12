// Adaptador de entrada (UI): marcas de corte, botão "Gerar PDF" e aviso pós-salvamento.
import { buildPrintRequest } from './printRequest.js';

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
      const result = await exporter.export(buildPrintRequest(lastView));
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
    // o aviso "PDF salvo" se refere às imagens de antes: some quando elas mudam
    if (lastView && lastView.imageIds !== view.imageIds) $('toast').hidden = true;
    lastView = view;
    $('marks').checked = view.settings.cutMarks;
    $('save').disabled = busy || !view.canExport;
  }

  return { render };
}
