// Raiz de composição da interface: cria os casos de uso com seus adaptadores,
// monta os controles de cada feature e renderiza a cada mudança de estado.
import { CopySize } from '../../features/sheet-layout/index.js';
import { ImageList, LoadSourceImage, LoadSourceImages, PickSourceImages, MIME_TYPES } from '../../features/source-image/index.js';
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
import { withCopiesEach, withFraming, withImages } from './state/imageState.js';
import { CENTERED } from '../../shared/domain/ImageFraming.js';

const doc = document;
const bridge = window.api;

// ---- estado ----
const settingsRepository = new SettingsRepository(window.localStorage);
const store = createStore({
  settings: settingsRepository.load(),
  images: ImageList.EMPTY_IMAGE_LIST,
  copiesPerImage: 1,
  loading: null,
  error: '',
});

const updateSettings = (change) => store.update((s) => ({ ...s, settings: change(s.settings), error: '' }));
const showError = (message) => store.update({ error: message });

let lastId = 0;
const newId = () => `img-${++lastId}`;

/** a tela mostra a prévia reduzida (quando a imagem é grande); a impressão usa image.bytes */
function urlOf({ image, preview }) {
  return URL.createObjectURL(preview
    ? new Blob([preview.bytes], { type: preview.mime })
    : new Blob([image.bytes], { type: MIME_TYPES[image.format] }));
}

/** Aplica uma mudança na lista de imagens (e o que vem junto, ver withImages) e libera as prévias que saíram. */
function changeImages(change) {
  let removed = [];
  store.update((state) => {
    const result = withImages(state, change(state.images));
    removed = result.removed;
    return result.state;
  });
  removed.forEach((e) => URL.revokeObjectURL(e.url));
}

const imageActions = {
  /**
   * @param {import('../../features/source-image/application/LoadSourceImage.js').LoadedImage[]} loaded
   * @param {'add'|'replace'} mode
   * @returns {number} quantas ficaram de fora por passar do limite
   */
  add(loaded, mode) {
    // cada imagem começa centralizada no círculo
    const entries = loaded.map((l) => ({ id: newId(), image: l.image, url: urlOf(l), framing: CENTERED }));
    let skipped = 0;
    changeImages((list) => {
      const result = mode === 'replace' ? ImageList.replaceEntries(list, entries) : ImageList.addEntries(list, entries);
      skipped = result.skipped;
      return result.list;
    });
    const kept = new Set(store.getState().images.entries.map((e) => e.id));
    entries.filter((e) => !kept.has(e.id)).forEach((e) => URL.revokeObjectURL(e.url));
    return skipped;
  },
  select: (id) => changeImages((list) => ImageList.selectEntry(list, id)),
  step: (delta) => changeImages((list) => ImageList.stepSelection(list, delta)),
  remove: (id) => changeImages((list) => ImageList.removeEntry(list, id)),
  removeAll: () => changeImages(() => ImageList.EMPTY_IMAGE_LIST),
  setLoading: (loading) => store.update({ loading }),
};

const updateFraming = (framing) => store.update((s) => withFraming(s, framing));
const setCopiesEach = (copies) => store.update((s) => withCopiesEach(s, copies));

const getAspect = () => CopySize.aspectOf(store.getState().images.entries[0]?.image ?? null);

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
    actions: imageActions,
    onError: showError,
  }),
  mountFramingEditor({ doc, onFraming: updateFraming, onStep: imageActions.step }),
  mountShapeControls({ doc, updateSettings }),
  mountLayoutControls({ doc, getAspect, updateSettings, setCopiesEach }),
  mountSheetPreview({ doc, onSelect: imageActions.select }),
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
