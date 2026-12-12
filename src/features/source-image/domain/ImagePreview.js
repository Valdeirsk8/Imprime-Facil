// Regras das versões da imagem que não vão para a impressão:
//  - a prévia reduzida, usada na tela (pré-visualização das folhas, miniaturas e editor do círculo);
//  - a qualidade do JPEG regravado quando a foto tem rotação EXIF.
// A impressão (PDF e impressão direta) usa sempre a imagem em resolução total.
import { ImageFormat } from './ImageFormat.js';

/**
 * Lado maior da prévia. Com o zoom máximo da pré-visualização (400%), uma cópia 10×15 cm
 * ocupa uns 1440 px na tela: 1600 px continua nítido e é bem mais leve que uma foto de 12 MP.
 */
export const PREVIEW_MAX_PX = 1600;
export const PREVIEW_QUALITY = 0.9;

/**
 * Foto JPEG com rotação EXIF: é girada e gravada de novo em JPEG nesta qualidade
 * (a diferença não se vê; em PNG ela ficaria de 5 a 8 vezes maior).
 */
export const ORIENTED_JPEG_QUALITY = 0.95;

/**
 * Tamanho da prévia, mantendo a proporção; null quando a imagem já é pequena o
 * bastante para ser mostrada como está.
 * @returns {{widthPx:number, heightPx:number} | null}
 */
export function previewSizeFor(widthPx, heightPx) {
  const longest = Math.max(widthPx, heightPx);
  if (longest <= PREVIEW_MAX_PX) return null;
  const scale = PREVIEW_MAX_PX / longest;
  return {
    widthPx: Math.max(1, Math.round(widthPx * scale)),
    heightPx: Math.max(1, Math.round(heightPx * scale)),
  };
}

/** JPEG é opaco: prévia em JPEG. PNG pode ter transparência: prévia em WebP, que a preserva. */
export function previewMimeFor(format) {
  return format === ImageFormat.JPEG ? 'image/jpeg' : 'image/webp';
}
