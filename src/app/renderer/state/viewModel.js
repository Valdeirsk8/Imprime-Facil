// Deriva tudo o que a interface exibe a partir do estado (função pura).
import { FitMode } from '../../../shared/domain/FitMode.js';
import { CopyShape } from '../../../shared/domain/CopyShape.js';
import { CENTERED } from '../../../shared/domain/ImageFraming.js';
import { cmToMm } from '../../../shared/domain/units.js';
import { CopySize, Orientation, assignImages, findPaper, planSheetLayout } from '../../../features/sheet-layout/index.js';
import { isSmallMargin } from '../../../features/print-export/index.js';
import { ImageList, assessPrintQuality } from '../../../features/source-image/index.js';

export const DOES_NOT_FIT_MESSAGE =
  'Esse tamanho não cabe na folha com essa margem. Diminua o tamanho ou a margem, ou escolha um papel maior.';

/** Total de cópias de um trabalho (como a quantidade com uma imagem). */
export const MAX_TOTAL_COPIES = 9999;

/**
 * Estado da interface.
 * @typedef {{id:string, image:object, url:string, framing:{zoom:number, offsetX:number, offsetY:number}}} ImageEntry
 * @typedef {{
 *   settings:object,
 *   images:{entries:ImageEntry[], selectedId:string|null},
 *   copiesPerImage:number,
 *   loading:{done:number, total:number}|null,
 *   error:string
 * }} UiState
 *  - copiesPerImage: "cópias de cada imagem" com 2 ou mais imagens. Fica só na sessão: com uma
 *    imagem vale settings.quantity, que é a preferência salva.
 */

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

/** Maior "cópias de cada" para N imagens sem passar do total permitido. */
export function maxCopiesEach(imageCount) {
  return Math.max(1, Math.floor(MAX_TOTAL_COPIES / Math.max(1, imageCount)));
}

/** @param {UiState} state */
export function deriveView(state) {
  const { settings } = state;
  const entries = state.images.entries;
  const count = entries.length;
  const hasImages = count > 0;
  const multi = count > 1;
  const copy = copyOf(settings);
  const circle = copy.shape === CopyShape.CIRCLE;
  const selected = ImageList.selectedEntry(state.images);

  // a trava de proporção segue a primeira imagem; as outras podem ter outra proporção
  const mismatched = circle ? [] : entries.filter((e, i) => !(settings.lockAspect && i === 0)
    && !CopySize.matchesAspect(settings, CopySize.aspectOf(e.image)));
  // o círculo sempre é preenchido pela imagem; o ajuste escolhe qual parte aparece
  const fitMode = circle ? FitMode.COVER
    : (!settings.lockAspect || mismatched.length ? settings.fitMode : FitMode.COVER);
  const framingOf = (entry) => (circle ? entry.framing : CENTERED);

  const copiesEach = multi ? state.copiesPerImage : settings.quantity;
  const totalCopies = hasImages ? count * copiesEach : settings.quantity;

  let layout = null;
  let layoutError = '';
  try {
    layout = planSheetLayout({ ...settings, widthCm: copy.widthCm, heightCm: copy.heightCm, quantity: totalCopies });
    if (hasImages && layout.copiesPerSheet === 0) layoutError = DOES_NOT_FIT_MESSAGE;
  } catch (error) {
    layoutError = error.message;
  }
  const fits = Boolean(layout && layout.copiesPerSheet > 0);

  const copyMm = { widthMm: cmToMm(copy.widthCm), heightMm: cmToMm(copy.heightCm) };
  const items = entries.map((entry) => {
    const framing = framingOf(entry);
    return Object.freeze({
      id: entry.id,
      name: entry.image.name,
      image: entry.image,
      url: entry.url,
      framing,
      quality: assessPrintQuality(entry.image, copyMm, fitMode, framing.zoom),
      selected: entry.id === selected?.id,
    });
  });
  const worst = items.reduce((low, item) => (!low || item.quality.dpi < low.quality.dpi ? item : low), null);
  const selectedItem = items.find((i) => i.selected) ?? null;
  const free = hasImages && layout ? layout.freeSlots : 0;
  const maxEach = multi ? maxCopiesEach(count) : MAX_TOTAL_COPIES;

  return {
    settings,
    hasImages,
    multi,
    items,
    imageIds: entries.map((e) => e.id).join(','),
    selection: { index: ImageList.selectedIndex(state.images), count, item: selectedItem },
    // a imagem selecionada (a que o editor do círculo ajusta)
    image: selectedItem?.image ?? null,
    imageUrl: selectedItem?.url ?? null,
    framing: selectedItem?.framing ?? CENTERED,
    copy,
    fitMode,
    aspect: CopySize.aspectOf(entries[0]?.image ?? null),
    // o seletor de encaixe só faz sentido quando alguma imagem tem proporção diferente da cópia
    // (com a trava, a primeira imagem sempre acompanha a cópia)
    showFitChoice: mismatched.length > 0,
    showFraming: hasImages && circle,
    layout,
    // espaços já com a imagem de cada um (cópias agrupadas: A, A, B, B…)
    sheets: hasImages && fits ? assignImages(layout.sheets, count, copiesEach) : [],
    copiesEach,
    maxCopiesEach: maxEach,
    totalCopies,
    // "Completar a última folha": com várias imagens, só se couber ao menos mais uma de cada;
    // nunca passa do total permitido (o botão não aparece se não fizer nada)
    fillAmount: Math.max(0, Math.min(multi ? Math.floor(free / count) : free, maxEach - copiesEach)),
    // o que vai para a impressão: as imagens (cada uma com o seu enquadramento) e as cópias de cada
    printImages: items.map((i) => ({ image: i.image, framing: i.framing })),
    loading: state.loading,
    room: ImageList.roomLeft(state.images),
    canExport: hasImages && fits && !state.loading,
    printSummary: layout ? printSummaryOf(settings, layout, count, totalCopies) : null,
    quality: multi ? worst.quality : (items[0]?.quality ?? null),
    worst,
    error: state.error || (hasImages ? layoutError : ''),
  };
}

/**
 * O que a impressão direta mostra antes de enviar: folhas, papel e orientação,
 * e se a margem é pequena demais para a impressora.
 */
export function printSummaryOf(settings, layout, imageCount = 1, totalCopies = settings.quantity) {
  const paperLabel = findPaper(settings.paperId).name.split(' · ')[0];
  return Object.freeze({
    sheets: layout.sheets.length,
    imageCount,
    totalCopies,
    paperLabel,
    orientationLabel: layout.orientation === Orientation.LANDSCAPE ? 'Paisagem' : 'Retrato',
    page: Object.freeze({ widthMm: layout.pageWidthMm, heightMm: layout.pageHeightMm }),
    marginMm: settings.marginMm,
    smallMargin: isSmallMargin(settings.marginMm),
  });
}
