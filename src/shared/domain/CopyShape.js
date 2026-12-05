// Formato final de cada cópia: retângulo (com ou sem cantos arredondados) ou círculo.
// O círculo ocupa uma caixa quadrada (largura = altura = diâmetro) e a distribuição
// na folha continua sendo feita por essa caixa.

export const CopyShape = Object.freeze({
  RECTANGLE: 'rectangle',
  CIRCLE: 'circle',
});

export const isCopyShape = (value) => Object.values(CopyShape).includes(value);

export const MAX_CORNER_RADIUS_MM = 50;

export const isCornerRadius = (value) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_CORNER_RADIUS_MM;

// distância dos pontos de controle que aproxima um quarto de círculo com uma curva de Bézier cúbica
const KAPPA = 0.5522847498307936;

/**
 * Raio de canto efetivo numa caixa: no círculo é metade do lado; no retângulo
 * é o raio pedido, limitado à metade do menor lado.
 */
export function cornerRadiusFor(shape, box, cornerRadiusMm) {
  const half = Math.min(box.width, box.height) / 2;
  if (shape === CopyShape.CIRCLE) return half;
  return Math.min(Math.max(cornerRadiusMm || 0, 0), half);
}

/**
 * Contorno da cópia como caminho fechado, com origem no canto inferior esquerdo
 * da caixa (como no PDF). Comandos:
 *   { op: 'M'|'L', x, y }  e  { op: 'C', x1, y1, x2, y2, x, y }  e  { op: 'Z' }
 * O contorno é simétrico, então vale igual para cópias giradas.
 *
 * @param {{width:number,height:number}} box
 */
export function outlinePath(shape, box, cornerRadiusMm = 0) {
  const { width: w, height: h } = box;
  const r = cornerRadiusFor(shape, box, cornerRadiusMm);
  if (r <= 0) {
    return [
      { op: 'M', x: 0, y: 0 }, { op: 'L', x: w, y: 0 }, { op: 'L', x: w, y: h }, { op: 'L', x: 0, y: h }, { op: 'Z' },
    ];
  }

  const k = r * KAPPA;
  const path = [{ op: 'M', x: r, y: 0 }];
  const line = (x, y) => {
    const last = path[path.length - 1];
    if (Math.abs(last.x - x) > 1e-9 || Math.abs(last.y - y) > 1e-9) path.push({ op: 'L', x, y });
  };
  const curve = (x1, y1, x2, y2, x, y) => path.push({ op: 'C', x1, y1, x2, y2, x, y });

  line(w - r, 0);
  curve(w - r + k, 0, w, r - k, w, r); // canto inferior direito
  line(w, h - r);
  curve(w, h - r + k, w - r + k, h, w - r, h); // superior direito
  line(r, h);
  curve(r - k, h, 0, h - r + k, 0, h - r); // superior esquerdo
  line(0, r);
  curve(0, r - k, r - k, 0, r, 0); // inferior esquerdo
  path.push({ op: 'Z' });
  return path;
}
