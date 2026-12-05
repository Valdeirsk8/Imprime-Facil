// Zoom da pré-visualização das folhas (só de tela; não afeta o PDF).
// zoom = 1 é o tamanho "ajustado à tela"; 2 = o dobro disso; etc.

export const MIN_PREVIEW_ZOOM = 0.5;
export const MAX_PREVIEW_ZOOM = 4;

/** Paradas dos botões − / +. */
export const PREVIEW_ZOOM_STEPS = Object.freeze([0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4]);

const EPS = 1e-6;

export function clampPreviewZoom(zoom) {
  return Math.min(MAX_PREVIEW_ZOOM, Math.max(MIN_PREVIEW_ZOOM, Number.isFinite(zoom) ? zoom : 1));
}

/** Próxima parada acima (direction > 0) ou abaixo (direction < 0) do zoom atual. */
export function stepPreviewZoom(zoom, direction) {
  if (direction > 0) return PREVIEW_ZOOM_STEPS.find((s) => s > zoom + EPS) ?? MAX_PREVIEW_ZOOM;
  return [...PREVIEW_ZOOM_STEPS].reverse().find((s) => s < zoom - EPS) ?? MIN_PREVIEW_ZOOM;
}

/** Zoom contínuo (roda do mouse): multiplica e limita. */
export function scalePreviewZoom(zoom, factor) {
  return clampPreviewZoom(zoom * factor);
}

/**
 * Ponto de referência de um zoom: em qual folha ele está e em que fração dela
 * (0..1 em cada eixo; fora da folha é trazido para a borda mais próxima).
 * @param {{left:number,top:number,width:number,height:number}[]} sheetRects  retângulos na tela
 * @param {{x:number,y:number}} point  ponto na tela (cursor ou centro da área visível)
 * @returns {{index:number, fx:number, fy:number} | null}
 */
export function zoomAnchor(sheetRects, point) {
  let best = null;
  sheetRects.forEach((r, index) => {
    const dx = Math.max(r.left - point.x, 0, point.x - (r.left + r.width));
    const dy = Math.max(r.top - point.y, 0, point.y - (r.top + r.height));
    const distance = Math.hypot(dx, dy);
    if (!best || distance < best.distance) best = { index, distance, r };
  });
  if (!best) return null;
  const { r, index } = best;
  const frac = (v, start, size) => (size > 0 ? Math.min(1, Math.max(0, (v - start) / size)) : 0);
  return { index, fx: frac(point.x, r.left, r.width), fy: frac(point.y, r.top, r.height) };
}

/**
 * Quanto rolar para que o ponto de referência volte a ficar sob `point`
 * depois que a folha mudou de tamanho/posição (newRect).
 */
export function scrollToKeepAnchor(anchor, newRect, point) {
  return {
    dx: newRect.left + anchor.fx * newRect.width - point.x,
    dy: newRect.top + anchor.fy * newRect.height - point.y,
  };
}
