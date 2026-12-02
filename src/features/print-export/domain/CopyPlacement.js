// Geometria de desenho de uma cópia, independente da biblioteca de PDF.
// Entrada: slot em mm com origem no topo-esquerdo da folha.
// Saída: instruções em mm num sistema com origem no canto inferior esquerdo (como no PDF).
import { fitImageInBox } from '../../../shared/domain/FitMode.js';

/**
 * @returns {{
 *   transform:[number,number,number,number,number,number],
 *   clip:{width:number,height:number},
 *   image:{x:number,y:number,width:number,height:number}
 * }}
 *  - transform: matriz [a b c d e f] que leva o espaço da imagem para a folha
 *    (rotação de 90° anti-horária quando a cópia está girada);
 *  - clip: retângulo (no espaço da imagem, a partir de 0,0) que delimita a cópia;
 *  - image: onde desenhar a imagem nesse espaço (pode extrapolar o clip).
 */
export function placeCopy(slot, pageHeightMm, imagePx, fitMode) {
  const left = slot.x;
  const bottom = pageHeightMm - slot.y - slot.height;
  const box = slot.rotated
    ? { width: slot.height, height: slot.width }
    : { width: slot.width, height: slot.height };

  const transform = slot.rotated
    ? [0, 1, -1, 0, left + slot.width, bottom]
    : [1, 0, 0, 1, left, bottom];

  return { transform, clip: box, image: fitImageInBox(imagePx, box, fitMode) };
}
