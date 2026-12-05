import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CENTERED, MAX_ZOOM, createFraming, isImageFraming, panFraming, zoomFraming } from './ImageFraming.js';
import { FitMode, fitImageInBox } from './FitMode.js';

const wide = { widthPx: 200, heightPx: 100 }; // 2:1
const tall = { widthPx: 100, heightPx: 200 }; // 1:2
const box = { width: 50, height: 50 };

test('valida e limita o enquadramento', () => {
  assert.ok(isImageFraming(CENTERED));
  assert.ok(!isImageFraming({ zoom: 0.5, offsetX: 0, offsetY: 0 }));
  assert.ok(!isImageFraming({ zoom: 1, offsetX: 2, offsetY: 0 }));
  assert.ok(!isImageFraming(null));
  assert.deepEqual(createFraming({ zoom: 9, offsetX: -3, offsetY: Number.NaN }), { zoom: MAX_ZOOM, offsetX: -1, offsetY: 0 });
});

test('centralizado é o mesmo que o COVER de sempre', () => {
  assert.deepEqual(fitImageInBox(wide, box, FitMode.COVER, CENTERED), fitImageInBox(wide, box, FitMode.COVER));
  assert.deepEqual(fitImageInBox(wide, box, FitMode.COVER), { x: -25, y: 0, width: 100, height: 50 });
});

test('deslocamento horizontal mostra a borda esquerda ou direita da imagem', () => {
  assert.equal(fitImageInBox(wide, box, FitMode.COVER, createFraming({ offsetX: -1 })).x, 0);
  assert.equal(fitImageInBox(wide, box, FitMode.COVER, createFraming({ offsetX: 1 })).x, -50);
});

test('deslocamento vertical segue a tela: -1 mostra o topo da imagem', () => {
  // caixa com y para cima: mostrar o topo = topo da imagem alinhado ao topo da caixa
  const top = fitImageInBox(tall, box, FitMode.COVER, createFraming({ offsetY: -1 }));
  assert.equal(top.y + top.height, box.height);
  const bottom = fitImageInBox(tall, box, FitMode.COVER, createFraming({ offsetY: 1 }));
  assert.equal(bottom.y, 0);
});

test('zoom amplia a imagem sem nunca deixar espaço vazio na cópia', () => {
  for (const offsetX of [-1, 0, 1]) {
    for (const offsetY of [-1, 0, 1]) {
      const r = fitImageInBox(wide, box, FitMode.COVER, createFraming({ zoom: 2, offsetX, offsetY }));
      assert.deepEqual([r.width, r.height], [200, 100]);
      assert.ok(r.x <= 0 && r.y <= 0 && r.x + r.width >= box.width && r.y + r.height >= box.height);
    }
  }
});

test('o enquadramento não altera CONTAIN nem STRETCH', () => {
  const framing = createFraming({ zoom: 3, offsetX: 1, offsetY: 1 });
  assert.deepEqual(fitImageInBox(wide, box, FitMode.CONTAIN, framing), fitImageInBox(wide, box, FitMode.CONTAIN));
  assert.deepEqual(fitImageInBox(wide, box, FitMode.STRETCH, framing), fitImageInBox(wide, box, FitMode.STRETCH));
});

test('arrastar para a direita revela a esquerda; eixo sem sobra não se move', () => {
  const moved = panFraming(CENTERED, 10, 10, { x: 40, y: 0 });
  assert.equal(moved.offsetX, -0.5);
  assert.equal(moved.offsetY, 0);
  assert.equal(panFraming(CENTERED, -1000, 0, { x: 40, y: 0 }).offsetX, 1); // limitado
});

test('mudar o zoom mantém o deslocamento', () => {
  assert.deepEqual(zoomFraming(createFraming({ offsetX: 0.5 }), 2), { zoom: 2, offsetX: 0.5, offsetY: 0 });
});

test('resíduo de ponto flutuante na sobra não move a imagem (ex.: 1600 × 1125 px)', () => {
  const ring = { width: 120, height: 120 };
  const r = fitImageInBox({ widthPx: 1600, heightPx: 1125 }, ring, FitMode.COVER, CENTERED);
  const slack = { x: r.width - ring.width, y: r.height - ring.height }; // y ≈ 1,4e-14, não 0
  const moved = panFraming(CENTERED, 10, 1, slack);
  assert.equal(moved.offsetY, 0);
  assert.ok(moved.offsetX < 0);
});
