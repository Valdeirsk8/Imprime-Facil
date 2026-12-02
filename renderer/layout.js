// Cálculo de distribuição das cópias na folha (todas as medidas em mm).
// Exposto como window.Layout para o app.js.
(function () {
  const EPS = 1e-6;

  const PAPERS = [
    { id: 'A4', name: 'A4 · 21×29,7', w: 210, h: 297 },
    { id: 'A3', name: 'A3 · 29,7×42', w: 297, h: 420 },
    { id: 'A5', name: 'A5 · 14,8×21', w: 148, h: 210 },
    { id: 'Letter', name: 'Carta · 21,6×27,9', w: 215.9, h: 279.4 },
    { id: 'Legal', name: 'Ofício · 21,6×35,6', w: 215.9, h: 355.6 },
    { id: 'P10x15', name: 'Foto 10×15', w: 100, h: 150 },
    { id: 'P13x18', name: 'Foto 13×18', w: 127, h: 178 },
  ];

  function fitCount(W, H, w, h, gap) {
    if (w > W + EPS || h > H + EPS || W <= 0 || H <= 0) return { c: 0, r: 0 };
    return {
      c: Math.floor((W + gap + EPS) / (w + gap)),
      r: Math.floor((H + gap + EPS) / (h + gap)),
    };
  }

  function grid(x0, y0, c, r, w, h, gap, rot, out) {
    for (let j = 0; j < r; j++)
      for (let i = 0; i < c; i++)
        out.push({ x: x0 + i * (w + gap), y: y0 + j * (h + gap), w, h, rot });
  }

  // Todos os arranjos possíveis dentro da área útil UW × UH.
  // Testa um bloco principal numa orientação e preenche as sobras
  // (à direita e abaixo) com cópias giradas.
  function arrangements(UW, UH, w, h, gap, allowRotate) {
    const A = { w, h, rot: false };
    const B = { w: h, h: w, rot: true };
    const combos = allowRotate && Math.abs(w - h) > EPS ? [[A, B], [B, A]] : [[A, null]];
    const out = [];

    for (const [m, o] of combos) {
      const g = fitCount(UW, UH, m.w, m.h, gap);
      const cs = o ? range(1, g.c) : [g.c];
      const rs = o ? range(1, g.r) : [g.r];
      for (const c of cs) for (const r of rs) {
        const slots = [];
        grid(0, 0, c, r, m.w, m.h, gap, m.rot, slots);
        if (o && c > 0 && r > 0) {
          const bw = c * m.w + (c - 1) * gap;
          const bh = r * m.h + (r - 1) * gap;
          // faixa da direita (altura toda)
          const rx = bw + gap;
          const gr = fitCount(UW - rx, UH, o.w, o.h, gap);
          grid(rx, 0, gr.c, gr.r, o.w, o.h, gap, o.rot, slots);
          // faixa de baixo (largura do bloco)
          const by = bh + gap;
          const gb = fitCount(bw, UH - by, o.w, o.h, gap);
          grid(0, by, gb.c, gb.r, o.w, o.h, gap, o.rot, slots);
        }
        if (slots.length) out.push({ slots, rotated: slots.filter((s) => s.rot).length });
      }
    }
    return out;
  }

  function range(a, b) {
    const out = [];
    for (let i = a; i <= b; i++) out.push(i);
    return out.length ? out : [0];
  }

  /**
   * opts: { paper, orient, w, h, margin, gap, rotate, qty }  (w, h, margin, gap em mm)
   * retorna { pageW, pageH, perPage, pages: [[slot...]], free, usage }
   */
  function compute(opts) {
    const paper = PAPERS.find((p) => p.id === opts.paper) || PAPERS[0];
    const orients = opts.orient === 'auto' ? ['portrait', 'landscape']
      : [opts.orient];

    const qty = Math.max(1, opts.qty | 0);

    // Critério: menos folhas > menos cópias giradas > mais cópias por folha > retrato.
    let best = null;
    for (const o of orients) {
      const pageW = o === 'portrait' ? paper.w : paper.h;
      const pageH = o === 'portrait' ? paper.h : paper.w;
      const UW = pageW - 2 * opts.margin;
      const UH = pageH - 2 * opts.margin;
      for (const a of arrangements(UW, UH, opts.w, opts.h, opts.gap, opts.rotate)) {
        const c = { pageW, pageH, UW, UH, slots: a.slots, rotated: a.rotated,
          nPages: Math.ceil(qty / a.slots.length) };
        if (!best || better(c, best)) best = c;
      }
    }
    if (!best) {
      const p = opts.orient === 'landscape' ? { w: paper.h, h: paper.w } : paper;
      return { pageW: p.w, pageH: p.h, perPage: 0, pages: [], free: 0, usage: 0 };
    }

    const { pageW, pageH, UW, UH } = best;
    let slots = best.slots;
    const perPage = slots.length;

    // centraliza o conjunto na folha
    const bw = Math.max(...slots.map((s) => s.x + s.w));
    const bh = Math.max(...slots.map((s) => s.y + s.h));
    const ox = opts.margin + (UW - bw) / 2;
    const oy = opts.margin + (UH - bh) / 2;
    slots = slots
      .map((s) => ({ ...s, x: s.x + ox, y: s.y + oy }))
      .sort((a, b) => a.y - b.y || a.x - b.x);

    const nPages = Math.ceil(qty / perPage);
    const pages = [];
    for (let p = 0; p < nPages; p++) {
      const n = Math.min(perPage, qty - p * perPage);
      pages.push(slots.slice(0, n));
    }
    const usage = (qty * opts.w * opts.h) / (nPages * pageW * pageH);
    return { pageW, pageH, perPage, pages, free: nPages * perPage - qty, usage };
  }

  function better(a, b) {
    if (a.nPages !== b.nPages) return a.nPages < b.nPages;
    if (a.rotated !== b.rotated) return a.rotated < b.rotated;
    if (a.slots.length !== b.slots.length) return a.slots.length > b.slots.length;
    return a.pageH > a.pageW && !(b.pageH > b.pageW);
  }

  window.Layout = { PAPERS, compute };
})();
