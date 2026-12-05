import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CopyShape, cornerRadiusFor, isCopyShape, isCornerRadius, outlinePath } from './CopyShape.js';

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

/** Ponto de uma curva de Bézier cúbica em t. */
function bezierAt(p0, c, t) {
  const u = 1 - t;
  const at = (a, b, cc, d) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * cc + t * t * t * d;
  return { x: at(p0.x, c.x1, c.x2, c.x), y: at(p0.y, c.y1, c.y2, c.y) };
}

/** Pontos (âncoras e meios das curvas) por onde o contorno passa. */
function samplePoints(path) {
  const points = [];
  let last = null;
  for (const cmd of path) {
    if (cmd.op === 'C') points.push(bezierAt(last, cmd, 0.25), bezierAt(last, cmd, 0.5), bezierAt(last, cmd, 0.75));
    if (cmd.op !== 'Z') {
      last = { x: cmd.x, y: cmd.y };
      points.push(last);
    }
  }
  return points;
}

test('reconhece formatos e raios válidos', () => {
  assert.ok(isCopyShape('circle') && isCopyShape('rectangle'));
  assert.ok(!isCopyShape('star'));
  assert.ok(isCornerRadius(0) && isCornerRadius(3.5));
  assert.ok(!isCornerRadius(-1) && !isCornerRadius(51) && !isCornerRadius('3'));
});

test('retângulo sem raio é um contorno reto que cobre a caixa', () => {
  const path = outlinePath(CopyShape.RECTANGLE, { width: 90, height: 50 }, 0);
  assert.deepEqual(path.map((c) => c.op), ['M', 'L', 'L', 'L', 'Z']);
  assert.deepEqual(path.slice(0, 4).map(({ x, y }) => [x, y]), [[0, 0], [90, 0], [90, 50], [0, 50]]);
});

test('o raio do canto é limitado à metade do menor lado', () => {
  assert.equal(cornerRadiusFor(CopyShape.RECTANGLE, { width: 90, height: 50 }, 3), 3);
  assert.equal(cornerRadiusFor(CopyShape.RECTANGLE, { width: 90, height: 50 }, 40), 25);
  assert.equal(cornerRadiusFor(CopyShape.CIRCLE, { width: 50, height: 50 }, 0), 25);
});

test('cantos arredondados: quatro curvas e o contorno fica dentro da caixa', () => {
  const box = { width: 90, height: 50 };
  const path = outlinePath(CopyShape.RECTANGLE, box, 5);
  assert.equal(path.filter((c) => c.op === 'C').length, 4);
  assert.equal(path.at(-1).op, 'Z');
  for (const p of samplePoints(path)) {
    assert.ok(p.x >= -1e-9 && p.x <= box.width + 1e-9 && p.y >= -1e-9 && p.y <= box.height + 1e-9);
  }
  // os cantos da caixa ficam fora do contorno: o ponto da curva mais próximo do canto
  // está a r·(1 − 1/√2) ≈ 1,46 mm de cada borda
  const corner = path.find((c) => c.op === 'C');
  const mid = bezierAt({ x: 85, y: 0 }, corner, 0.5);
  assert.ok(near(mid.x, 90 - 5 * (1 - Math.SQRT1_2), 0.01) && near(mid.y, 5 * (1 - Math.SQRT1_2), 0.01));
});

test('círculo: todos os pontos do contorno ficam no raio (erro < 0,03%)', () => {
  const box = { width: 40, height: 40 };
  const path = outlinePath(CopyShape.CIRCLE, box);
  assert.equal(path.filter((c) => c.op === 'L').length, 0); // sem trechos retos
  for (const p of samplePoints(path)) {
    const distance = Math.hypot(p.x - 20, p.y - 20);
    assert.ok(near(distance, 20, 20 * 3e-4), `distância ${distance}`);
  }
});
