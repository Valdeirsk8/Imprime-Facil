// Como a imagem ocupa o espaço de uma cópia quando as proporções diferem.
import { CENTERED } from './ImageFraming.js';

export const FitMode = Object.freeze({
  COVER: 'cover', // preenche e corta as sobras
  CONTAIN: 'contain', // encaixa inteira, sobra borda
  STRETCH: 'stretch', // estica (deforma)
});

export const isFitMode = (value) => Object.values(FitMode).includes(value);

/**
 * Com a proporção travada a imagem e a cópia têm a mesma proporção;
 * COVER apenas absorve arredondamentos sem deixar borda.
 */
export function resolveFitMode(lockAspect, fitMode) {
  return lockAspect ? FitMode.COVER : fitMode;
}

/**
 * Retângulo onde a imagem deve ser desenhada dentro de uma caixa.
 * Origem no canto inferior esquerdo da caixa; pode extrapolar (COVER), cabendo ao chamador recortar.
 * O enquadramento (zoom e deslocamento) só se aplica a COVER, o único modo que corta.
 * @param {{widthPx:number,heightPx:number}} image
 * @param {{width:number,height:number}} box
 * @param {{zoom:number,offsetX:number,offsetY:number}} [framing]
 */
export function fitImageInBox(image, box, mode, framing = CENTERED) {
  if (mode === FitMode.STRETCH) return { x: 0, y: 0, width: box.width, height: box.height };
  const sx = box.width / image.widthPx;
  const sy = box.height / image.heightPx;
  if (mode === FitMode.CONTAIN) {
    const s = Math.min(sx, sy);
    const width = image.widthPx * s;
    const height = image.heightPx * s;
    return { x: (box.width - width) / 2, y: (box.height - height) / 2, width, height };
  }
  const s = Math.max(sx, sy) * framing.zoom;
  const width = image.widthPx * s;
  const height = image.heightPx * s;
  return {
    // "+ 0" normaliza -0 (sobra negativa × deslocamento zero) para 0
    x: ((box.width - width) * (framing.offsetX + 1)) / 2 + 0,
    // offsetY segue a tela (-1 = topo da imagem); a caixa tem y para cima
    y: ((box.height - height) * (1 - framing.offsetY)) / 2 + 0,
    width,
    height,
  };
}
