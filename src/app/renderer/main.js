// Raiz de composição da interface: cria os casos de uso com seus adaptadores,
// monta os controles de cada feature e renderiza a cada mudança de estado.
import { CopySize } from '../../features/sheet-layout/index.js';
import { LoadSourceImage, PickSourceImage, MIME_TYPES } from '../../features/source-image/index.js';
import { BrowserImageDecoder } from '../../features/source-image/adapters/driven/BrowserImageDecoder.js';
import { IpcImageFilePicker } from '../../features/source-image/adapters/driven/IpcImageFilePicker.js';
import { mountImagePanel } from '../../features/source-image/adapters/driving/ui/ImagePanel.js';
import { mountLayoutControls } from '../../features/sheet-layout/adapters/driving/ui/LayoutControls.js';
import { mountSheetPreview } from '../../features/sheet-layout/adapters/driving/ui/SheetPreview.js';
import { IpcPrintExporter } from '../../features/print-export/adapters/driven/IpcPrintExporter.js';
import { mountExportPanel } from '../../features/print-export/adapters/driving/ui/ExportPanel.js';
import { createStore } from './state/createStore.js';
import { SettingsRepository } from './state/settings.js';
import { deriveView } from './state/viewModel.js';

const doc = document;
const bridge = window.api;

// ---- estado ----
const settingsRepository = new SettingsRepository(window.localStorage);
const store = createStore({ settings: settingsRepository.load(), image: null, imageUrl: null, error: '' });

const updateSettings = (change) => store.update((s) => ({ ...s, settings: change(s.settings), error: '' }));
const showError = (message) => store.update({ error: message });

function setImage(image) {
  store.update((state) => {
    if (state.imageUrl) URL.revokeObjectURL(state.imageUrl);
    const aspect = CopySize.aspectOf(image);
    const settings = state.settings.lockAspect
      ? { ...state.settings, ...CopySize.withWidth(state.settings, state.settings.widthCm, aspect) }
      : state.settings;
    const imageUrl = URL.createObjectURL(new Blob([image.bytes], { type: MIME_TYPES[image.format] }));
    return { ...state, settings, image, imageUrl, error: '' };
  });
}

// ---- casos de uso ----
const loadSourceImage = new LoadSourceImage({ decoder: new BrowserImageDecoder() });
const pickSourceImage = new PickSourceImage({ picker: new IpcImageFilePicker(bridge.sourceImage), loadSourceImage });
const exporter = new IpcPrintExporter(bridge.printExport);

// ---- controles por feature ----
const views = [
  mountImagePanel({
    doc, pickSourceImage, loadSourceImage,
    pathForFile: bridge.sourceImage.pathForFile,
    onImage: setImage,
    onError: showError,
  }),
  mountLayoutControls({ doc, getState: store.getState, updateSettings }),
  mountSheetPreview({ doc }),
  mountExportPanel({ doc, exporter, updateSettings, onError: showError }),
];

function render(state) {
  const view = deriveView(state);
  const error = doc.getElementById('error');
  error.hidden = !view.error;
  error.textContent = view.error;
  views.forEach((v) => v.render(view));
}

store.subscribe((state) => {
  settingsRepository.save(state.settings);
  render(state);
});
render(store.getState());
