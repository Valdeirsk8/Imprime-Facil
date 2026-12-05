// Enquadramento: qual parte da imagem aparece dentro da cópia quando ela é cortada
// (modo "preencher"). Usado para centralizar e ajustar a imagem dentro do círculo.
//
//  - zoom: 1 = a imagem apenas preenche a cópia; 2 = o dobro do tamanho; ...
//  - offsetX: -1 mostra a borda esquerda da imagem, 0 o centro, +1 a borda direita.
//  - offsetY: -1 mostra a borda de cima, 0 o centro, +1 a borda de baixo.
// Os deslocamentos são relativos à sobra disponível, então a cópia nunca fica
// com espaço vazio, seja qual for o zoom.

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

export const CENTERED = Object.freeze({ zoom: 1, offsetX: 0, offsetY: 0 });

// sobra menor que isso é resíduo de ponto flutuante (ex.: 1125 × (120 / 1125) − 120 ≈ 1,4e-14), não sobra real
const MIN_SLACK = 1e-6;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export function isImageFraming(value) {
  return Boolean(value) && typeof value === 'object'
    && isNum(value.zoom) && value.zoom >= MIN_ZOOM && value.zoom <= MAX_ZOOM
    && isNum(value.offsetX) && Math.abs(value.offsetX) <= 1
    && isNum(value.offsetY) && Math.abs(value.offsetY) <= 1;
}

/** Enquadramento válido a partir de valores quaisquer (limita aos intervalos permitidos). */
export function createFraming({ zoom = 1, offsetX = 0, offsetY = 0 } = {}) {
  return Object.freeze({
    zoom: clamp(isNum(zoom) ? zoom : 1, MIN_ZOOM, MAX_ZOOM),
    offsetX: clamp(isNum(offsetX) ? offsetX : 0, -1, 1),
    offsetY: clamp(isNum(offsetY) ? offsetY : 0, -1, 1),
  });
}

/**
 * Arrasta a imagem: dx/dy em unidades de tela (y para baixo), slack = quanto a
 * imagem excede a cópia em cada eixo, nas mesmas unidades. Arrastar para a
 * direita revela mais da esquerda da imagem.
 */
export function panFraming(framing, dx, dy, slack) {
  return createFraming({
    ...framing,
    offsetX: slack.x > MIN_SLACK ? framing.offsetX - (2 * dx) / slack.x : framing.offsetX,
    offsetY: slack.y > MIN_SLACK ? framing.offsetY - (2 * dy) / slack.y : framing.offsetY,
  });
}

/** Novo zoom mantendo o deslocamento relativo. */
export function zoomFraming(framing, zoom) {
  return createFraming({ ...framing, zoom });
}
