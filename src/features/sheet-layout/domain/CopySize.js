// Tamanho de cada cópia (em cm, como o usuário pensa) e as regras de proporção.
import { round2 } from '../../../shared/domain/units.js';

export const MIN_COPY_CM = 0.5;
export const MAX_COPY_CM = 100;
export const ASPECT_TOLERANCE = 0.005;

/** Atalhos de tamanho: [largura, altura] em cm. */
export const COPY_SIZE_PRESETS = Object.freeze([
  [5, 5], [7, 7], [10, 10], [15, 15], [10, 15], [9, 5], [13, 18], [15, 21],
]);

/** aspect = altura / largura da imagem (null quando não há imagem). */
export function aspectOf(image) {
  return image ? image.heightPx / image.widthPx : null;
}

export function matchesAspect(size, aspect) {
  return aspect != null && Math.abs(aspect - size.heightCm / size.widthCm) <= ASPECT_TOLERANCE;
}

/** Nova largura; com proporção travada a altura acompanha. */
export function withWidth(size, widthCm, lockedAspect) {
  return lockedAspect
    ? { widthCm, heightCm: round2(widthCm * lockedAspect) }
    : { ...size, widthCm };
}

/** Nova altura; com proporção travada a largura acompanha. */
export function withHeight(size, heightCm, lockedAspect) {
  return lockedAspect
    ? { widthCm: round2(heightCm / lockedAspect), heightCm }
    : { ...size, heightCm };
}

export function swapped(size) {
  return { widthCm: size.heightCm, heightCm: size.widthCm };
}

export function clampCm(value) {
  return Math.min(MAX_COPY_CM, Math.max(MIN_COPY_CM, value));
}
