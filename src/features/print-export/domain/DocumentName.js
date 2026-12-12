// Nome de arquivo e título sugeridos para o documento gerado.
import { round2 } from '../../../shared/domain/units.js';

const formatCm = (value) => String(round2(value)).replace('.', ',');

const baseName = (imageName) => String(imageName || 'imagem').replace(/\.[^.]+$/, '') || 'imagem';

// caracteres proibidos em nomes de arquivo no Windows
const sanitize = (name) => name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_');

/**
 * @typedef {{
 *   imageName:string, imageCount?:number, widthCm:number, heightCm:number,
 *   quantity:number, circle?:boolean
 * }} DocumentNaming  quantity: total de cópias do documento
 */

/**
 * ex.: "cartao_10x10cm_12un.pdf"; redondo: "adesivo_redondo_5cm_12un.pdf";
 * várias imagens: "30-imagens_redondo_5cm_60un.pdf".
 * @param {DocumentNaming} naming
 */
export function suggestFileName({ imageName, imageCount = 1, widthCm, heightCm, quantity, circle = false }) {
  const name = imageCount > 1 ? `${imageCount}-imagens` : baseName(imageName);
  const size = circle ? `redondo_${formatCm(widthCm)}cm` : `${formatCm(widthCm)}x${formatCm(heightCm)}cm`;
  return sanitize(`${name}_${size}_${quantity}un.pdf`);
}

/**
 * ex.: "cartao – 10×10 cm – 12 cópias"; redondo: "adesivo – Ø 5 cm – 12 cópias";
 * várias imagens: "30 imagens – Ø 5 cm – 60 cópias".
 * @param {DocumentNaming} naming
 */
export function documentTitle({ imageName, imageCount = 1, widthCm, heightCm, quantity, circle = false }) {
  const name = imageCount > 1 ? `${imageCount} imagens` : baseName(imageName);
  const copies = quantity === 1 ? 'cópia' : 'cópias';
  const size = circle ? `Ø ${formatCm(widthCm)} cm` : `${formatCm(widthCm)}×${formatCm(heightCm)} cm`;
  return `${name} – ${size} – ${quantity} ${copies}`;
}
