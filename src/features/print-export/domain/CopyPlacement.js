// Geometria de desenho de uma cópia, independente da biblioteca de PDF.
// Entrada: slot em mm com origem no topo-esquerdo da folha.
// Saída: instruções em mm num sistema com origem no canto inferior esquerdo (como no PDF).
import { fitImageInBox } from '../../../shared/domain/FitMode.js';
import { CopyShape, outlinePath } from '../../../shared/domain/CopyShape.js';
import { CENTERED } from '../../../shared/domain/ImageFraming.js';

/**
 * @param {{x:number,y:number,width:number,height:number,rotated:boolean}} slot
 * @param {number} pageHeightMm
 * @param {{widthPx:number,heightPx:number}} imagePx
 * @param {string} fitMode
 * @param {{shape?:string, cornerRadiusMm?:number, framing?:object}} [options]
 * @returns {{
 *   transform:[number,number,number,number,number,number],
 *   clip:{width:number,height:number},
 *   outline:object[],
 *   image:{x:number,y:number,width:number,height:number}
 * }}
 *  - transform: matriz [a b c d e f] que leva o espaço da imagem para a folha
 *    (rotação de 90° anti-horária quando a cópia está girada);
 *  - clip: caixa da cópia (no espaço da imagem, a partir de 0,0);
 *  - outline: contorno que recorta a cópia dentro dessa caixa (retângulo, cantos arredondados ou círculo);
 *  - image: onde desenhar a imagem nesse espaço (pode extrapolar o contorno).
 */
export function placeCopy(slot, pageHeightMm, imagePx, fitMode, options = {}) {
  const { shape = CopyShape.RECTANGLE, cornerRadiusMm = 0, framing = CENTERED } = options;
  const left = slot.x;
  const bottom = pageHeightMm - slot.y - slot.height;
  const box = slot.rotated
    ? { width: slot.height, height: slot.width }
    : { width: slot.width, height: slot.height };

  const transform = slot.rotated
    ? [0, 1, -1, 0, left + slot.width, bottom]
    : [1, 0, 0, 1, left, bottom];

  return {
    transform,
    clip: box,
    outline: outlinePath(shape, box, cornerRadiusMm),
    image: fitImageInBox(imagePx, box, fitMode, framing),
  };
}
