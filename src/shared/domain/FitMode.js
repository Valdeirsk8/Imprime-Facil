// Como a imagem ocupa o espaço de uma cópia quando as proporções diferem.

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
 * Origem no canto da caixa; pode extrapolar (COVER), cabendo ao chamador recortar.
 * @param {{widthPx:number,heightPx:number}} image
 * @param {{width:number,height:number}} box
 */
export function fitImageInBox(image, box, mode) {
  if (mode === FitMode.STRETCH) return { x: 0, y: 0, width: box.width, height: box.height };
  const sx = box.width / image.widthPx;
  const sy = box.height / image.heightPx;
  const s = mode === FitMode.CONTAIN ? Math.min(sx, sy) : Math.max(sx, sy);
  const width = image.widthPx * s;
  const height = image.heightPx * s;
  return { x: (box.width - width) / 2, y: (box.height - height) / 2, width, height };
}
