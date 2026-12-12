import { ensure } from '../../../shared/domain/DomainError.js';
import { isFitMode } from '../../../shared/domain/FitMode.js';
import { CopyShape, isCopyShape, isCornerRadius } from '../../../shared/domain/CopyShape.js';
import { CENTERED, isImageFraming } from '../../../shared/domain/ImageFraming.js';

/**
 * Tudo o que é necessário para gerar o documento de impressão.
 * Chega pela fronteira IPC, portanto é validado aqui.
 *
 * Cada imagem traz o seu enquadramento (no círculo, cada rosto está num lugar da foto),
 * e cada espaço diz qual imagem leva (imageIndex).
 *
 * @typedef {{x:number,y:number,width:number,height:number,rotated:boolean,imageIndex:number}} Slot
 * @typedef {{
 *   bytes:Uint8Array, format:'jpeg'|'png', widthPx:number, heightPx:number,
 *   framing:{zoom:number, offsetX:number, offsetY:number}
 * }} PrintImage
 * @typedef {{
 *   title:string,
 *   images:PrintImage[],
 *   page:{widthMm:number, heightMm:number},
 *   sheets:Slot[][],
 *   fitMode:string,
 *   shape:string,
 *   cornerRadiusMm:number,
 *   cutMarks:boolean
 * }} PrintJob
 */

/** @returns {PrintJob} */
export function createPrintJob({
  title, images, layout, fitMode, cutMarks,
  shape = CopyShape.RECTANGLE, cornerRadiusMm = 0,
}) {
  ensure(Array.isArray(images) && images.length > 0, 'Nenhuma imagem para imprimir.');
  const validImages = Object.freeze(images.map(validImage));
  ensure(layout && isPositive(layout.pageWidthMm) && isPositive(layout.pageHeightMm), 'Tamanho de folha inválido.');
  ensure(Array.isArray(layout.sheets) && layout.sheets.length > 0 && layout.sheets.every((s) => Array.isArray(s) && s.length > 0),
    'Não há cópias para imprimir.');
  ensure(isFitMode(fitMode), 'Modo de encaixe inválido.');
  ensure(isCopyShape(shape), 'Formato da cópia inválido.');
  ensure(isCornerRadius(cornerRadiusMm), 'Raio dos cantos inválido.');

  const page = Object.freeze({ widthMm: layout.pageWidthMm, heightMm: layout.pageHeightMm });
  const sheets = layout.sheets.map((slots) => Object.freeze(slots.map((slot) => validSlot(slot, page, validImages.length))));
  if (shape === CopyShape.CIRCLE) {
    ensure(sheets.every((slots) => slots.every((s) => Math.abs(s.width - s.height) <= TOLERANCE_MM)),
      'Cópias redondas precisam ter largura e altura iguais.');
  }

  return Object.freeze({
    title: String(title || 'Impressão'),
    images: validImages,
    page,
    sheets: Object.freeze(sheets),
    fitMode,
    shape,
    cornerRadiusMm: shape === CopyShape.CIRCLE ? 0 : cornerRadiusMm,
    cutMarks: Boolean(cutMarks),
  });
}

function validImage(image) {
  ensure(image && image.bytes && image.bytes.length > 0, 'Nenhuma imagem para imprimir.');
  ensure(image.format === 'jpeg' || image.format === 'png', 'Formato de imagem não suportado.');
  ensure(isPositive(image.widthPx) && isPositive(image.heightPx), 'Dimensões da imagem inválidas.');
  const framing = image.framing ?? CENTERED;
  ensure(isImageFraming(framing), 'Ajuste da imagem inválido.');
  return Object.freeze({
    bytes: image.bytes,
    format: image.format,
    widthPx: image.widthPx,
    heightPx: image.heightPx,
    framing: Object.freeze({ zoom: framing.zoom, offsetX: framing.offsetX, offsetY: framing.offsetY }),
  });
}

const TOLERANCE_MM = 0.01;

function validSlot(slot, page, imageCount) {
  const { x, y, width, height, imageIndex } = slot;
  ensure([x, y].every(Number.isFinite) && isPositive(width) && isPositive(height), 'Posição de cópia inválida.');
  ensure(x >= -TOLERANCE_MM && y >= -TOLERANCE_MM
    && x + width <= page.widthMm + TOLERANCE_MM && y + height <= page.heightMm + TOLERANCE_MM,
  'Uma cópia ficou fora da folha.');
  ensure(Number.isInteger(imageIndex) && imageIndex >= 0 && imageIndex < imageCount, 'Uma cópia aponta para uma imagem que não existe.');
  return Object.freeze({ x, y, width, height, rotated: Boolean(slot.rotated), imageIndex });
}

function isPositive(n) {
  return Number.isFinite(n) && n > 0;
}
