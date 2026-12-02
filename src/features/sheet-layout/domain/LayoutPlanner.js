// Distribuição das cópias nas folhas (todas as medidas em mm, origem no topo-esquerdo).
import { ensure } from '../../../shared/domain/DomainError.js';
import { candidateOrientations, orientPaper } from './Paper.js';

const EPS = 1e-6;

/**
 * @typedef {{x:number, y:number, width:number, height:number, rotated:boolean}} Slot
 * @typedef {{
 *   pageWidthMm:number, pageHeightMm:number, orientation:string,
 *   copiesPerSheet:number, sheets:Slot[][], freeSlots:number, paperUsage:number
 * }} SheetLayout
 */

/**
 * Planeja a impressão de `quantity` cópias.
 * Critério de escolha: menos folhas > menos cópias giradas > mais cópias por folha > retrato.
 *
 * @param {{
 *   paper:{widthMm:number,heightMm:number}, orientation:string,
 *   copyWidthMm:number, copyHeightMm:number, marginMm:number, gapMm:number,
 *   allowRotation:boolean, quantity:number
 * }} spec
 * @returns {SheetLayout}
 */
export function planLayout(spec) {
  const { paper, copyWidthMm: w, copyHeightMm: h, marginMm, gapMm } = spec;
  ensure(w > 0 && h > 0, 'O tamanho da cópia precisa ser maior que zero.');
  ensure(marginMm >= 0 && gapMm >= 0, 'Margem e espaçamento não podem ser negativos.');
  ensure(Number.isInteger(spec.quantity) && spec.quantity >= 1, 'A quantidade precisa ser um número inteiro maior que zero.');
  const quantity = spec.quantity;

  let best = null;
  for (const orientation of candidateOrientations(spec.orientation)) {
    const page = orientPaper(paper, orientation);
    const usable = { width: page.widthMm - 2 * marginMm, height: page.heightMm - 2 * marginMm };
    for (const arrangement of arrangements(usable, w, h, gapMm, spec.allowRotation)) {
      const candidate = {
        page, usable, ...arrangement, sheetCount: Math.ceil(quantity / arrangement.slots.length),
      };
      if (!best || isBetter(candidate, best)) best = candidate;
    }
  }

  if (!best) {
    const page = orientPaper(paper, candidateOrientations(spec.orientation)[0]);
    return Object.freeze({
      pageWidthMm: page.widthMm, pageHeightMm: page.heightMm, orientation: page.orientation,
      copiesPerSheet: 0, sheets: [], freeSlots: 0, paperUsage: 0,
    });
  }

  const slots = centerOnPage(best.slots, best.usable, marginMm);
  const perSheet = slots.length;
  const sheets = [];
  for (let s = 0; s < best.sheetCount; s++) {
    sheets.push(slots.slice(0, Math.min(perSheet, quantity - s * perSheet)));
  }

  return Object.freeze({
    pageWidthMm: best.page.widthMm,
    pageHeightMm: best.page.heightMm,
    orientation: best.page.orientation,
    copiesPerSheet: perSheet,
    sheets,
    freeSlots: best.sheetCount * perSheet - quantity,
    paperUsage: (quantity * w * h) / (best.sheetCount * best.page.widthMm * best.page.heightMm),
  });
}

function isBetter(a, b) {
  if (a.sheetCount !== b.sheetCount) return a.sheetCount < b.sheetCount;
  if (a.rotatedCount !== b.rotatedCount) return a.rotatedCount < b.rotatedCount;
  if (a.slots.length !== b.slots.length) return a.slots.length > b.slots.length;
  return a.page.heightMm > a.page.widthMm && !(b.page.heightMm > b.page.widthMm);
}

function fitCount(width, height, w, h, gap) {
  if (w > width + EPS || h > height + EPS || width <= 0 || height <= 0) return { cols: 0, rows: 0 };
  return {
    cols: Math.floor((width + gap + EPS) / (w + gap)),
    rows: Math.floor((height + gap + EPS) / (h + gap)),
  };
}

function pushGrid(out, x0, y0, cols, rows, w, h, gap, rotated) {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out.push({ x: x0 + c * (w + gap), y: y0 + r * (h + gap), width: w, height: h, rotated });
    }
  }
}

const range1 = (n) => (n > 0 ? Array.from({ length: n }, (_, i) => i + 1) : [0]);

/**
 * Todos os arranjos candidatos na área útil: um bloco principal numa orientação
 * e as sobras (à direita e abaixo) preenchidas com cópias giradas.
 */
function arrangements(usable, w, h, gap, allowRotation) {
  const upright = { w, h, rotated: false };
  const turned = { w: h, h: w, rotated: true };
  const combos = allowRotation && Math.abs(w - h) > EPS
    ? [[upright, turned], [turned, upright]]
    : [[upright, null]];

  const out = [];
  for (const [main, filler] of combos) {
    const max = fitCount(usable.width, usable.height, main.w, main.h, gap);
    const colsOptions = filler ? range1(max.cols) : [max.cols];
    const rowsOptions = filler ? range1(max.rows) : [max.rows];
    for (const cols of colsOptions) {
      for (const rows of rowsOptions) {
        const slots = [];
        pushGrid(slots, 0, 0, cols, rows, main.w, main.h, gap, main.rotated);
        if (filler && cols > 0 && rows > 0) {
          const blockW = cols * main.w + (cols - 1) * gap;
          const blockH = rows * main.h + (rows - 1) * gap;
          const right = fitCount(usable.width - blockW - gap, usable.height, filler.w, filler.h, gap);
          pushGrid(slots, blockW + gap, 0, right.cols, right.rows, filler.w, filler.h, gap, filler.rotated);
          const below = fitCount(blockW, usable.height - blockH - gap, filler.w, filler.h, gap);
          pushGrid(slots, 0, blockH + gap, below.cols, below.rows, filler.w, filler.h, gap, filler.rotated);
        }
        if (slots.length) out.push({ slots, rotatedCount: slots.filter((s) => s.rotated).length });
      }
    }
  }
  return out;
}

function centerOnPage(slots, usable, margin) {
  const blockW = Math.max(...slots.map((s) => s.x + s.width));
  const blockH = Math.max(...slots.map((s) => s.y + s.height));
  const ox = margin + (usable.width - blockW) / 2;
  const oy = margin + (usable.height - blockH) / 2;
  return slots
    .map((s) => Object.freeze({ ...s, x: s.x + ox, y: s.y + oy }))
    .sort((a, b) => a.y - b.y || a.x - b.x);
}
