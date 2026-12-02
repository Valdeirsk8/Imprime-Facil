const {
  PDFDocument, rgb,
  pushGraphicsState, popGraphicsState, concatTransformationMatrix,
  rectangle, clip, endPath,
} = require('pdf-lib');

const MM = 72 / 25.4; // mm -> pontos PDF

async function buildPdf(job) {
  const { image, layout, fit, cutMarks, title } = job;
  const doc = await PDFDocument.create();
  doc.setTitle(title || 'Impressão');
  doc.setCreator('Imprime Fácil');

  const data = Buffer.from(image.bytes);
  // JPEG e PNG são embutidos com os bytes originais (sem recompressão).
  const img = image.kind === 'jpg' ? await doc.embedJpg(data) : await doc.embedPng(data);

  const pageW = layout.pageW * MM;
  const pageH = layout.pageH * MM;

  for (const items of layout.pages) {
    const page = doc.addPage([pageW, pageH]);

    for (const it of items) {
      const w = it.w * MM, h = it.h * MM;
      const x = it.x * MM, y = pageH - it.y * MM - h; // origem no canto inferior

      // dimensões do slot no "espaço da imagem" (antes de girar)
      const sw = it.rot ? h : w;
      const sh = it.rot ? w : h;
      const d = fitRect(fit, image.pxW, image.pxH, sw, sh);

      const m = it.rot ? [0, 1, -1, 0, x + w, y] : [1, 0, 0, 1, x, y];
      page.pushOperators(
        pushGraphicsState(),
        concatTransformationMatrix(...m),
        rectangle(0, 0, sw, sh),
        clip(),
        endPath(),
      );
      page.drawImage(img, { x: d.x, y: d.y, width: d.w, height: d.h });
      page.pushOperators(popGraphicsState());
    }

    if (cutMarks) drawCutMarks(page, items, layout, pageH);
  }
  return doc.save();
}

// Posição da imagem dentro do slot conforme o modo de encaixe.
function fitRect(mode, pw, ph, sw, sh) {
  if (mode === 'stretch') return { x: 0, y: 0, w: sw, h: sh };
  const s = mode === 'contain' ? Math.min(sw / pw, sh / ph) : Math.max(sw / pw, sh / ph);
  const w = pw * s, h = ph * s;
  return { x: (sw - w) / 2, y: (sh - h) / 2, w, h };
}

// Marcas de corte nas margens: só desenha a marca se a linha até a borda
// não atravessar outra imagem.
function drawCutMarks(page, items, layout, pageH) {
  const E = 0.01, OFF = 1.2, LEN = 4;
  const color = rgb(0.55, 0.55, 0.55);
  const seen = new Set();
  const line = (x1, y1, x2, y2) => {
    const k = [x1, y1, x2, y2].map((v) => v.toFixed(2)).join(',');
    if (seen.has(k)) return;
    seen.add(k);
    page.drawLine({
      start: { x: x1 * MM, y: pageH - y1 * MM },
      end: { x: x2 * MM, y: pageH - y2 * MM },
      thickness: 0.35,
      color,
    });
  };
  const crossesV = (x, from, to) => items.some((o) =>
    x > o.x + E && x < o.x + o.w - E && o.y < Math.max(from, to) - E && o.y + o.h > Math.min(from, to) + E);
  const crossesH = (y, from, to) => items.some((o) =>
    y > o.y + E && y < o.y + o.h - E && o.x < Math.max(from, to) - E && o.x + o.w > Math.min(from, to) + E);

  const W = layout.pageW, H = layout.pageH;
  for (const it of items) {
    for (const x of [it.x, it.x + it.w]) {
      const top = it.y, bot = it.y + it.h;
      if (top - OFF > 1 && !crossesV(x, 0, top)) line(x, Math.max(top - OFF - LEN, 0.5), x, top - OFF);
      if (H - bot - OFF > 1 && !crossesV(x, bot, H)) line(x, bot + OFF, x, Math.min(bot + OFF + LEN, H - 0.5));
    }
    for (const y of [it.y, it.y + it.h]) {
      const l = it.x, r = it.x + it.w;
      if (l - OFF > 1 && !crossesH(y, 0, l)) line(Math.max(l - OFF - LEN, 0.5), y, l - OFF, y);
      if (W - r - OFF > 1 && !crossesH(y, r, W)) line(r + OFF, y, Math.min(r + OFF + LEN, W - 0.5), y);
    }
  }
}

module.exports = { buildPdf };
