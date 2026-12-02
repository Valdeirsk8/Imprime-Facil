import { ensure } from '../../../shared/domain/DomainError.js';
import { isFitMode } from '../../../shared/domain/FitMode.js';

/**
 * Tudo o que é necessário para gerar o documento de impressão.
 * Chega pela fronteira IPC, portanto é validado aqui.
 *
 * @typedef {{x:number,y:number,width:number,height:number,rotated:boolean}} Slot
 * @typedef {{
 *   title:string,
 *   image:{bytes:Uint8Array, format:'jpeg'|'png', widthPx:number, heightPx:number},
 *   page:{widthMm:number, heightMm:number},
 *   sheets:Slot[][],
 *   fitMode:string,
 *   cutMarks:boolean
 * }} PrintJob
 */

/** @returns {PrintJob} */
export function createPrintJob({ title, image, layout, fitMode, cutMarks }) {
  ensure(image && image.bytes && image.bytes.length > 0, 'Nenhuma imagem para imprimir.');
  ensure(image.format === 'jpeg' || image.format === 'png', 'Formato de imagem não suportado.');
  ensure(isPositive(image.widthPx) && isPositive(image.heightPx), 'Dimensões da imagem inválidas.');
  ensure(layout && isPositive(layout.pageWidthMm) && isPositive(layout.pageHeightMm), 'Tamanho de folha inválido.');
  ensure(Array.isArray(layout.sheets) && layout.sheets.length > 0 && layout.sheets.every((s) => s.length > 0),
    'Não há cópias para imprimir.');
  ensure(isFitMode(fitMode), 'Modo de encaixe inválido.');

  const page = Object.freeze({ widthMm: layout.pageWidthMm, heightMm: layout.pageHeightMm });
  const sheets = layout.sheets.map((slots) => Object.freeze(slots.map((slot) => validSlot(slot, page))));

  return Object.freeze({
    title: String(title || 'Impressão'),
    image: Object.freeze({ ...image }),
    page,
    sheets: Object.freeze(sheets),
    fitMode,
    cutMarks: Boolean(cutMarks),
  });
}

const TOLERANCE_MM = 0.01;

function validSlot(slot, page) {
  const { x, y, width, height } = slot;
  ensure([x, y].every(Number.isFinite) && isPositive(width) && isPositive(height), 'Posição de cópia inválida.');
  ensure(x >= -TOLERANCE_MM && y >= -TOLERANCE_MM
    && x + width <= page.widthMm + TOLERANCE_MM && y + height <= page.heightMm + TOLERANCE_MM,
  'Uma cópia ficou fora da folha.');
  return Object.freeze({ x, y, width, height, rotated: Boolean(slot.rotated) });
}

function isPositive(n) {
  return Number.isFinite(n) && n > 0;
}
