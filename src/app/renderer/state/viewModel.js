// Deriva tudo o que a interface exibe a partir do estado (função pura).
import { FitMode, resolveFitMode } from '../../../shared/domain/FitMode.js';
import { CopyShape } from '../../../shared/domain/CopyShape.js';
import { CENTERED } from '../../../shared/domain/ImageFraming.js';
import { cmToMm } from '../../../shared/domain/units.js';
import { CopySize, Orientation, findPaper, planSheetLayout } from '../../../features/sheet-layout/index.js';
import { isSmallMargin } from '../../../features/print-export/index.js';
import { assessPrintQuality } from '../../../features/source-image/index.js';

export const DOES_NOT_FIT_MESSAGE =
  'Esse tamanho não cabe na folha com essa margem. Diminua o tamanho ou a margem, ou escolha um papel maior.';

/**
 * Cópia efetivamente impressa: no círculo a largura é o diâmetro (altura igual);
 * o raio dos cantos só vale para retângulos com cantos arredondados.
 */
export function copyOf(settings) {
  const circle = settings.shape === CopyShape.CIRCLE;
  return Object.freeze({
    shape: settings.shape,
    widthCm: settings.widthCm,
    heightCm: circle ? settings.widthCm : settings.heightCm,
    cornerRadiusMm: !circle && settings.roundedCorners ? settings.cornerRadiusMm : 0,
  });
}

/**
 * @param {{settings:object, image:object|null, imageUrl:string|null, error:string, framing?:object}} state
 */
export function deriveView(state) {
  const { settings, image } = state;
  const copy = copyOf(settings);
  const circle = copy.shape === CopyShape.CIRCLE;
  // o círculo sempre é preenchido pela imagem; o ajuste escolhe qual parte aparece
  const fitMode = circle ? FitMode.COVER : resolveFitMode(settings.lockAspect, settings.fitMode);
  const framing = circle && state.framing ? state.framing : CENTERED;
  const aspect = CopySize.aspectOf(image);

  let layout = null;
  let layoutError = '';
  try {
    layout = planSheetLayout({ ...settings, widthCm: copy.widthCm, heightCm: copy.heightCm });
    if (image && layout.copiesPerSheet === 0) layoutError = DOES_NOT_FIT_MESSAGE;
  } catch (error) {
    layoutError = error.message;
  }

  const quality = image
    ? assessPrintQuality(image, { widthMm: cmToMm(copy.widthCm), heightMm: cmToMm(copy.heightCm) }, fitMode, framing.zoom)
    : null;

  return {
    settings,
    image,
    imageUrl: state.imageUrl,
    copy,
    fitMode,
    framing,
    aspect,
    // o seletor de encaixe só faz sentido quando a proporção da cópia difere da imagem
    showFitChoice: Boolean(image) && !circle && !settings.lockAspect && !CopySize.matchesAspect(settings, aspect),
    showFraming: Boolean(image) && circle,
    layout,
    // o que vai para a impressão: as imagens (cada uma com o seu enquadramento) e as cópias de cada
    printImages: image ? [{ image, framing }] : [],
    copiesEach: settings.quantity,
    canExport: Boolean(image && layout && layout.copiesPerSheet > 0),
    printSummary: layout ? printSummaryOf(settings, layout) : null,
    quality,
    error: state.error || (image ? layoutError : ''),
  };
}

/**
 * O que a impressão direta mostra antes de enviar: folhas, papel e orientação,
 * e se a margem é pequena demais para a impressora.
 */
export function printSummaryOf(settings, layout) {
  const paperLabel = findPaper(settings.paperId).name.split(' · ')[0];
  return Object.freeze({
    sheets: layout.sheets.length,
    paperLabel,
    orientationLabel: layout.orientation === Orientation.LANDSCAPE ? 'Paisagem' : 'Retrato',
    page: Object.freeze({ widthMm: layout.pageWidthMm, heightMm: layout.pageHeightMm }),
    marginMm: settings.marginMm,
    smallMargin: isSmallMargin(settings.marginMm),
  });
}
