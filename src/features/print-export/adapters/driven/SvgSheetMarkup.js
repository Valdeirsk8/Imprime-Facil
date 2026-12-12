// Adaptador puro: PrintJob → documento HTML com uma <svg> por folha, em milímetros,
// para ser impresso pelo Chromium (impressão direta).
//
// Usa a mesma geometria do PDF (CopyPlacement e CutMarks): as medidas são idênticas
// por construção, só muda o "pincel". CopyPlacement trabalha com origem no canto
// inferior esquerdo (como o PDF); em vez de converter cada coordenada, as cópias ficam
// num grupo que inverte o eixo Y, e a imagem é "desinvertida" localmente.
import { placeCopy } from '../../domain/CopyPlacement.js';
import { computeCutMarks } from '../../domain/CutMarks.js';

const CUT_MARK_COLOR = 'rgb(140,140,140)'; // mesmo cinza do PDF (0,55)
const CUT_MARK_THICKNESS_MM = (0.35 * 25.4) / 72; // 0,35 pt, como no PDF

const n = (v) => Number(v.toFixed(4)).toString();

/**
 * @param {import('../../domain/PrintJob.js').PrintJob} job
 * @param {string[]} imageHrefs  endereço de cada imagem do trabalho, na mesma ordem
 *   (ex.: arquivos ao lado do HTML). Este adaptador não faz I/O.
 * @returns {string} documento HTML completo
 */
export function svgSheetMarkup(job, imageHrefs) {
  const { widthMm: W, heightMm: H } = job.page;
  if (imageHrefs.length !== job.images.length) throw new Error('Cada imagem do trabalho precisa de um endereço.');
  const hrefs = imageHrefs.map(escapeAttr);
  let nextId = 0;

  const sheets = job.sheets.map((slots) => {
    const clips = [];
    const copies = slots.map((slot) => {
      const source = job.images[slot.imageIndex];
      const p = placeCopy(slot, H, source, job.fitMode, {
        shape: job.shape, cornerRadiusMm: job.cornerRadiusMm, framing: source.framing,
      });
      const href = hrefs[slot.imageIndex];
      const id = `c${nextId++}`;
      clips.push(`<clipPath id="${id}"><path d="${pathData(p.outline)}"/></clipPath>`);
      const { x, y, width, height } = p.image;
      return `<g transform="matrix(${p.transform.map(n).join(' ')})" clip-path="url(#${id})">`
        + `<image href="${href}" transform="translate(${n(x)} ${n(y + height)}) scale(1 -1)" `
        + `width="${n(width)}" height="${n(height)}" preserveAspectRatio="none"/></g>`;
    });
    const marks = job.cutMarks
      ? computeCutMarks(slots, job.page).map((m) => `M${n(m.x1)} ${n(m.y1)}L${n(m.x2)} ${n(m.y2)}`).join('')
      : '';
    return `<svg class="sheet" xmlns="http://www.w3.org/2000/svg" width="${n(W)}mm" height="${n(H)}mm" viewBox="0 0 ${n(W)} ${n(H)}">`
      + `<defs>${clips.join('')}</defs>`
      + `<g transform="matrix(1 0 0 -1 0 ${n(H)})">${copies.join('')}</g>`
      + (marks ? `<path d="${marks}" fill="none" stroke="${CUT_MARK_COLOR}" stroke-width="${n(CUT_MARK_THICKNESS_MM)}"/>` : '')
      + '</svg>';
  });

  return '<!doctype html><html><head><meta charset="utf-8">'
    + '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src file: \'self\'; style-src \'unsafe-inline\'">'
    + `<title>${escapeText(job.title)}</title><style>`
    + `@page{size:${n(W)}mm ${n(H)}mm;margin:0}`
    + 'html,body{margin:0;padding:0;background:#fff}'
    + `.sheet{display:block;width:${n(W)}mm;height:${n(H)}mm;overflow:hidden;break-after:page}`
    + '.sheet:last-child{break-after:auto}'
    + `</style></head><body>${sheets.join('')}</body></html>`;
}

function pathData(outline) {
  return outline.map((c) => {
    switch (c.op) {
      case 'M': case 'L': return `${c.op}${n(c.x)} ${n(c.y)}`;
      case 'C': return `C${n(c.x1)} ${n(c.y1)} ${n(c.x2)} ${n(c.y2)} ${n(c.x)} ${n(c.y)}`;
      case 'Z': return 'Z';
      default: throw new Error(`Comando de contorno desconhecido: ${c.op}`);
    }
  }).join('');
}

const escapeAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const escapeText = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
