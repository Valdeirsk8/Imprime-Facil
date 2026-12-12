// Transições do estado da interface ligadas às imagens do trabalho (funções puras).
import { CopySize } from '../../../features/sheet-layout/index.js';
import { ImageList } from '../../../features/source-image/index.js';
import { maxCopiesEach } from './viewModel.js';

const idsOf = (list) => list.entries.map((e) => e.id).join(',');

/**
 * Troca a lista de imagens e ajusta o que depende dela:
 *  - com a trava de proporção, o tamanho acompanha a (nova) primeira imagem;
 *  - ao passar de uma para várias imagens, "cópias de cada" começa em 1
 *    (a quantidade salva continua valendo para quando houver uma imagem só);
 *  - "cópias de cada" nunca passa do total permitido;
 *  - o erro some quando as imagens mudam (não quando só a seleção muda).
 * @param {import('./viewModel.js').UiState} state
 * @param {import('./viewModel.js').UiState['images']} images
 * @returns {{state: import('./viewModel.js').UiState, removed: import('./viewModel.js').ImageEntry[]}}
 *   removed: as entradas que saíram (para liberar a prévia de cada uma)
 */
export function withImages(state, images) {
  if (images === state.images) return { state, removed: [] };
  const kept = new Set(images.entries.map((e) => e.id));
  const removed = state.images.entries.filter((e) => !kept.has(e.id));

  const before = state.images.entries;
  const first = images.entries[0];
  let { settings } = state;
  if (first && first.id !== before[0]?.id && settings.lockAspect) {
    settings = { ...settings, ...CopySize.withWidth(settings, settings.widthCm, CopySize.aspectOf(first.image)) };
  }
  const count = images.entries.length;
  const copiesPerImage = before.length < 2 && count >= 2
    ? 1
    : Math.min(state.copiesPerImage, maxCopiesEach(count));
  const error = idsOf(images) !== idsOf(state.images) ? '' : state.error;
  return { state: { ...state, settings, images, copiesPerImage, error }, removed };
}

/** O ajuste no círculo é de cada imagem: muda o da selecionada. */
export function withFraming(state, framing) {
  const id = ImageList.selectedEntry(state.images)?.id;
  return id ? { ...state, images: ImageList.updateEntry(state.images, id, () => ({ framing })) } : state;
}

/** "Cópias de cada imagem", entre 1 e o máximo para a quantidade de imagens. */
export function withCopiesEach(state, copies) {
  const copiesPerImage = Math.min(maxCopiesEach(state.images.entries.length), Math.max(1, Math.round(copies)));
  return { ...state, copiesPerImage, error: '' };
}
