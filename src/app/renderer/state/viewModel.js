// Deriva tudo o que a interface exibe a partir do estado (função pura).
import { resolveFitMode } from '../../../shared/domain/FitMode.js';
import { cmToMm } from '../../../shared/domain/units.js';
import { CopySize, planSheetLayout } from '../../../features/sheet-layout/index.js';
import { assessPrintQuality } from '../../../features/source-image/index.js';

export const DOES_NOT_FIT_MESSAGE =
  'Esse tamanho não cabe na folha com essa margem. Diminua o tamanho ou a margem, ou escolha um papel maior.';

/**
 * @param {{settings:object, image:object|null, imageUrl:string|null, error:string}} state
 */
export function deriveView(state) {
  const { settings, image } = state;
  const fitMode = resolveFitMode(settings.lockAspect, settings.fitMode);
  const aspect = CopySize.aspectOf(image);

  let layout = null;
  let layoutError = '';
  try {
    layout = planSheetLayout(settings);
    if (image && layout.copiesPerSheet === 0) layoutError = DOES_NOT_FIT_MESSAGE;
  } catch (error) {
    layoutError = error.message;
  }

  const quality = image
    ? assessPrintQuality(image, { widthMm: cmToMm(settings.widthCm), heightMm: cmToMm(settings.heightCm) }, fitMode)
    : null;

  return {
    settings,
    image,
    imageUrl: state.imageUrl,
    fitMode,
    aspect,
    // o seletor de encaixe só faz sentido quando a proporção da cópia difere da imagem
    showFitChoice: Boolean(image) && !settings.lockAspect && !CopySize.matchesAspect(settings, aspect),
    layout,
    canExport: Boolean(image && layout && layout.copiesPerSheet > 0),
    quality,
    error: state.error || (image ? layoutError : ''),
  };
}
