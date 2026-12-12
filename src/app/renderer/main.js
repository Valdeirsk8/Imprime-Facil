// Raiz de composição da interface: cria os casos de uso com seus adaptadores,
// monta os controles de cada feature e renderiza a cada mudança de estado.
import { CopySize } from '../../features/sheet-layout/index.js';
import { LoadSourceImage, LoadSourceImages, PickSourceImages, MIME_TYPES } from '../../features/source-image/index.js';
import { BrowserImageDecoder } from '../../features/source-image/adapters/driven/BrowserImageDecoder.js';
import { IpcImageFilePicker } from '../../features/source-image/adapters/driven/IpcImageFilePicker.js';
import { mountImagePanel } from '../../features/source-image/adapters/driving/ui/ImagePanel.js';
import { mountFramingEditor } from '../../features/source-image/adapters/driving/ui/FramingEditor.js';
import { mountShapeControls } from '../../features/sheet-layout/adapters/driving/ui/ShapeControls.js';
import { mountLayoutControls } from '../../features/sheet-layout/adapters/driving/ui/LayoutControls.js';
import { mountSheetPreview } from '../../features/sheet-layout/adapters/driving/ui/SheetPreview.js';
import { IpcPrintExporter } from '../../features/print-export/adapters/driven/IpcPrintExporter.js';
import { mountExportPanel } from '../../features/print-export/adapters/driving/ui/ExportPanel.js';
import { mountPrintDialog } from '../../features/print-export/adapters/driving/ui/PrintDialog.js';
import { IpcAppUpdates } from '../../features/app-updates/adapters/driven/IpcAppUpdates.js';
import { mountUpdateBanner } from '../../features/app-updates/adapters/driving/ui/UpdateBanner.js';
import { createStore } from './state/createStore.js';
import { SettingsRepository } from './state/settings.js';
import { deriveView } from './state/viewModel.js';
import { CENTERED } from '../../shared/domain/ImageFraming.js';

const doc = document;
const bridge = window.api;

// ---- estado ----
const settingsRepository = new SettingsRepository(window.localStorage);
const store = createStore({
  settings: settingsRepository.load(), image: null, imageUrl: null, framing: CENTERED, error: '',
});

const updateSettings = (change) => store.update((s) => ({ ...s, settings: change(s.settings), error: '' }));
const updateFraming = (framing) => store.update({ framing });
const showError = (message) => store.update({ error: message });

/** @param {import('../../features/source-image/application/LoadSourceImage.js').LoadedImage} loaded */
function setImage({ image, preview }) {
  store.update((state) => {
    if (state.imageUrl) URL.revokeObjectURL(state.imageUrl);
    const aspect = CopySize.aspectOf(image);
    const settings = state.settings.lockAspect
      ? { ...state.settings, ...CopySize.withWidth(state.settings, state.settings.widthCm, aspect) }
      : state.settings;
    // a tela mostra a prévia reduzida (quando a imagem é grande); a impressão usa image.bytes
    const imageUrl = URL.createObjectURL(preview
      ? new Blob([preview.bytes], { type: preview.mime })
      : new Blob([image.bytes], { type: MIME_TYPES[image.format] }));
    // o ajuste no círculo é da imagem anterior: a nova começa centralizada
    return { ...state, settings, image, imageUrl, framing: CENTERED, error: '' };
  });
}

// ---- casos de uso ----
const loadSourceImage = new LoadSourceImage({ decoder: new BrowserImageDecoder(), warn: console.warn });
const loadSourceImages = new LoadSourceImages({ loadSourceImage, warn: console.warn });
const pickSourceImages = new PickSourceImages({ picker: new IpcImageFilePicker(bridge.sourceImage), loadSourceImages });
const exporter = new IpcPrintExporter(bridge.printExport);

// ---- controles por feature ----
const views = [
  mountImagePanel({
    doc, pickSourceImages, loadSourceImages,
    pathForFile: bridge.sourceImage.pathForFile,
    onImage: setImage,
    onError: showError,
  }),
  mountFramingEditor({ doc, onFraming: updateFraming }),
  mountShapeControls({ doc, updateSettings }),
  mountLayoutControls({ doc, getState: store.getState, updateSettings }),
  mountSheetPreview({ doc }),
  mountExportPanel({ doc, exporter, updateSettings, onError: showError }),
  mountPrintDialog({ doc, printer: exporter, updateSettings }),
  mountUpdateBanner({ doc, updates: new IpcAppUpdates(bridge.appUpdates) }),
];

function render(state) {
  const view = deriveView(state);
  const error = doc.getElementById('error');
  error.hidden = !view.error;
  error.textContent = view.error;
  views.forEach((v) => v.render(view));
}

let savedSettings = null;
store.subscribe((state) => {
  // arrastar a imagem no círculo atualiza o estado a cada movimento; só grava quando as preferências mudam
  if (state.settings !== savedSettings) {
    savedSettings = state.settings;
    settingsRepository.save(state.settings);
  }
  render(state);
});
render(store.getState());
