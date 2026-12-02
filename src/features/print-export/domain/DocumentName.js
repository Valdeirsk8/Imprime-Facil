// Nome de arquivo e título sugeridos para o documento gerado.
import { round2 } from '../../../shared/domain/units.js';

const formatCm = (value) => String(round2(value)).replace('.', ',');

const baseName = (imageName) => String(imageName || 'imagem').replace(/\.[^.]+$/, '') || 'imagem';

// caracteres proibidos em nomes de arquivo no Windows
const sanitize = (name) => name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_');

/** ex.: "cartao_10x10cm_12un.pdf" */
export function suggestFileName(imageName, widthCm, heightCm, quantity) {
  return sanitize(`${baseName(imageName)}_${formatCm(widthCm)}x${formatCm(heightCm)}cm_${quantity}un.pdf`);
}

/** ex.: "cartao – 10×10 cm – 12 cópias" */
export function documentTitle(imageName, widthCm, heightCm, quantity) {
  const copies = quantity === 1 ? 'cópia' : 'cópias';
  return `${baseName(imageName)} – ${formatCm(widthCm)}×${formatCm(heightCm)} cm – ${quantity} ${copies}`;
}
