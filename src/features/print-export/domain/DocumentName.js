// Nome de arquivo e título sugeridos para o documento gerado.
import { round2 } from '../../../shared/domain/units.js';

const formatCm = (value) => String(round2(value)).replace('.', ',');

const baseName = (imageName) => String(imageName || 'imagem').replace(/\.[^.]+$/, '') || 'imagem';

// caracteres proibidos em nomes de arquivo no Windows
const sanitize = (name) => name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_');

/** ex.: "cartao_10x10cm_12un.pdf"; redondo: "adesivo_redondo_5cm_12un.pdf" */
export function suggestFileName(imageName, widthCm, heightCm, quantity, circle = false) {
  const size = circle ? `redondo_${formatCm(widthCm)}cm` : `${formatCm(widthCm)}x${formatCm(heightCm)}cm`;
  return sanitize(`${baseName(imageName)}_${size}_${quantity}un.pdf`);
}

/** ex.: "cartao – 10×10 cm – 12 cópias"; redondo: "adesivo – Ø 5 cm – 12 cópias" */
export function documentTitle(imageName, widthCm, heightCm, quantity, circle = false) {
  const copies = quantity === 1 ? 'cópia' : 'cópias';
  const size = circle ? `Ø ${formatCm(widthCm)} cm` : `${formatCm(widthCm)}×${formatCm(heightCm)} cm`;
  return `${baseName(imageName)} – ${size} – ${quantity} ${copies}`;
}
