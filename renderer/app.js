(() => {
  const $ = (id) => document.getElementById(id);
  const { PAPERS, compute } = window.Layout;

  const PRESETS = [
    [5, 5], [7, 7], [10, 10], [15, 15], [10, 15], [9, 5], [13, 18], [15, 21],
  ];

  const DEFAULTS = {
    w: 10, h: 10, lock: true, fit: 'cover', qty: 10, paper: 'A4', orient: 'auto',
    margin: 5, gap: 0, rotate: true, marks: true,
  };
  let st = { ...DEFAULTS, ...safeLoad() };
  let image = null; // { name, path, url, bytes, kind, pxW, pxH }
  let layout = null;
  let lastSaved = null;

  function safeLoad() {
    try { return JSON.parse(localStorage.getItem('imprime-facil') || '{}'); } catch { return {}; }
  }
  function persist() {
    localStorage.setItem('imprime-facil', JSON.stringify(st));
  }

  // ---------- montagem dos controles ----------
  $('paper').innerHTML = PAPERS.map((p) => `<option value="${p.id}">${p.name}</option>`).join('');
  $('presets').innerHTML = PRESETS.map(([w, h]) =>
    `<button class="chip" data-w="${w}" data-h="${h}">${w}×${h}</button>`).join('');

  function syncInputs() {
    $('w').value = round2(st.w);
    $('h').value = round2(st.h);
    $('qty').value = st.qty;
    $('paper').value = st.paper;
    $('orient').value = st.orient;
    $('margin').value = st.margin;
    $('gap').value = st.gap;
    $('rotate').checked = st.rotate;
    $('marks').checked = st.marks;
    $('fit').value = st.fit;
    $('lock').setAttribute('aria-pressed', String(st.lock));
    $('fitField').hidden = st.lock || !image || Math.abs(aspect() - st.h / st.w) < 0.005;
    document.querySelectorAll('.chip').forEach((c) => {
      c.classList.toggle('on', +c.dataset.w === +round2(st.w) && +c.dataset.h === +round2(st.h));
    });
  }

  const round2 = (v) => Math.round(v * 100) / 100;
  const aspect = () => (image ? image.pxH / image.pxW : 1);
  const num = (el, min, max) => {
    const v = parseFloat(String(el.value).replace(',', '.'));
    if (!isFinite(v)) return null;
    return Math.min(max, Math.max(min, v));
  };

  $('w').addEventListener('input', () => {
    const v = num($('w'), 0.5, 100); if (v == null) return;
    st.w = v; if (st.lock && image) { st.h = round2(v * aspect()); $('h').value = st.h; }
    update(false);
  });
  $('h').addEventListener('input', () => {
    const v = num($('h'), 0.5, 100); if (v == null) return;
    st.h = v; if (st.lock && image) { st.w = round2(v / aspect()); $('w').value = st.w; }
    update(false);
  });
  ['w', 'h', 'margin', 'gap', 'qty'].forEach((id) => $(id).addEventListener('blur', () => syncInputs()));

  $('lock').addEventListener('click', () => {
    st.lock = !st.lock;
    if (st.lock && image) st.h = round2(st.w * aspect());
    update();
  });
  $('swap').addEventListener('click', () => {
    [st.w, st.h] = [st.h, st.w];
    if (st.lock && image && Math.abs(aspect() - st.h / st.w) > 0.005) st.lock = false;
    update();
  });
  $('presets').addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    st.w = +b.dataset.w; st.h = +b.dataset.h;
    // trava a proporção só quando o tamanho escolhido tem a mesma proporção da imagem
    if (image) st.lock = Math.abs(aspect() - st.h / st.w) <= 0.005;
    update();
  });
  $('fit').addEventListener('change', () => { st.fit = $('fit').value; update(); });

  $('qty').addEventListener('input', () => {
    const v = num($('qty'), 1, 9999); if (v == null) return;
    st.qty = Math.round(v); update(false);
  });
  $('qMinus').addEventListener('click', () => { st.qty = Math.max(1, st.qty - 1); update(); });
  $('qPlus').addEventListener('click', () => { st.qty = Math.min(9999, st.qty + 1); update(); });
  $('fill').addEventListener('click', () => { if (layout) { st.qty += layout.free; update(); } });

  $('paper').addEventListener('change', () => { st.paper = $('paper').value; update(); });
  $('orient').addEventListener('change', () => { st.orient = $('orient').value; update(); });
  $('margin').addEventListener('input', () => { const v = num($('margin'), 0, 40); if (v != null) { st.margin = v; update(false); } });
  $('gap').addEventListener('input', () => { const v = num($('gap'), 0, 40); if (v != null) { st.gap = v; update(false); } });
  $('rotate').addEventListener('change', () => { st.rotate = $('rotate').checked; update(); });
  $('marks').addEventListener('change', () => { st.marks = $('marks').checked; update(); });

  // ---------- carregar imagem ----------
  $('pick').addEventListener('click', pickImage);
  $('empty').addEventListener('click', pickImage);

  async function pickImage() {
    const r = await window.api.openImage();
    if (r) await loadImage(r.bytes, r.name, r.path);
  }

  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => { e.preventDefault(); dragDepth++; $('dropOverlay').hidden = false; });
  window.addEventListener('dragleave', (e) => { e.preventDefault(); if (--dragDepth <= 0) { dragDepth = 0; $('dropOverlay').hidden = true; } });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', async (e) => {
    e.preventDefault(); dragDepth = 0; $('dropOverlay').hidden = true;
    const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/') || /\.(jpe?g|jfif|png|webp|bmp|gif|avif)$/i.test(x.name));
    if (!f) return showError('Esse arquivo não parece ser uma imagem.');
    await loadImage(new Uint8Array(await f.arrayBuffer()), f.name, window.api.pathForFile(f));
  });

  async function loadImage(bytes, name, path) {
    try {
      showError('');
      const isJpg = bytes[0] === 0xff && bytes[1] === 0xd8;
      const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
      const blob = new Blob([bytes]);
      let kind, data = bytes;

      if (isPng) kind = 'png';
      else if (isJpg && jpegOrientation(bytes) === 1) kind = 'jpg';
      else {
        // Outros formatos (ou JPEG com rotação EXIF): converte para PNG, sem perda.
        const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
        const cv = document.createElement('canvas');
        cv.width = bmp.width; cv.height = bmp.height;
        cv.getContext('2d').drawImage(bmp, 0, 0);
        const pngBlob = await new Promise((res) => cv.toBlob(res, 'image/png'));
        data = new Uint8Array(await pngBlob.arrayBuffer());
        kind = 'png';
      }

      if (image) URL.revokeObjectURL(image.url);
      const url = URL.createObjectURL(new Blob([data], { type: kind === 'jpg' ? 'image/jpeg' : 'image/png' }));
      const el = new Image();
      el.src = url;
      await el.decode();

      image = { name, path, url, bytes: data, kind, pxW: el.naturalWidth, pxH: el.naturalHeight };
      if (st.lock) st.h = round2(st.w * aspect());

      $('thumb').src = url; $('thumb').hidden = false;
      $('pickText').innerHTML = `<strong title="${escapeHtml(name)}">${escapeHtml(name)}</strong><small>clique para trocar</small>`;
      $('imgInfo').hidden = false;
      $('imgPx').textContent = `${image.pxW} × ${image.pxH} px`;
      $('save').disabled = false;
      $('empty').hidden = true;
      update();
    } catch (err) {
      console.error(err);
      showError('Não consegui abrir essa imagem. Tente um arquivo JPG ou PNG.');
    }
  }

  function jpegOrientation(u8) {
    let i = 2;
    while (i + 9 < u8.length) {
      if (u8[i] !== 0xff) return 1;
      const marker = u8[i + 1];
      const len = (u8[i + 2] << 8) | u8[i + 3];
      if (marker === 0xe1 && u8[i + 4] === 0x45 && u8[i + 5] === 0x78 && u8[i + 6] === 0x69 && u8[i + 7] === 0x66) {
        const t = i + 10;
        const le = u8[t] === 0x49;
        const r16 = (o) => (le ? u8[o] | (u8[o + 1] << 8) : (u8[o] << 8) | u8[o + 1]);
        const r32 = (o) => (le
          ? (u8[o] | (u8[o + 1] << 8) | (u8[o + 2] << 16) | (u8[o + 3] << 24)) >>> 0
          : ((u8[o] << 24) | (u8[o + 1] << 16) | (u8[o + 2] << 8) | u8[o + 3]) >>> 0);
        const ifd = t + r32(t + 4);
        const n = r16(ifd);
        for (let k = 0; k < n; k++) {
          const e = ifd + 2 + k * 12;
          if (r16(e) === 0x0112) return r16(e + 8);
        }
        return 1;
      }
      if (marker === 0xda) return 1;
      i += 2 + len;
    }
    return 1;
  }

  // ---------- qualidade ----------
  function effectiveDpi() {
    if (!image) return 0;
    const sw = st.w * 10, sh = st.h * 10; // mm
    const sx = sw / image.pxW, sy = sh / image.pxH; // mm por pixel
    let s;
    if (st.lock || st.fit === 'cover') s = Math.max(sx, sy);
    else if (st.fit === 'contain') s = Math.min(sx, sy);
    else s = Math.max(sx, sy);
    return 25.4 / s;
  }

  function renderQuality() {
    if (!image) return;
    const dpi = Math.round(effectiveDpi());
    const b = $('dpiBadge');
    let cls, txt;
    if (dpi >= 300) { cls = 'great'; txt = 'Qualidade excelente'; }
    else if (dpi >= 200) { cls = 'good'; txt = 'Qualidade boa'; }
    else if (dpi >= 150) { cls = 'ok'; txt = 'Qualidade aceitável'; }
    else { cls = 'low'; txt = 'Pode sair borrada'; }
    b.className = `badge ${cls}`;
    b.textContent = `${txt} · ${dpi} DPI`;
    b.title = 'Pontos por polegada no tamanho escolhido. 300 DPI ou mais é o ideal para impressão.';
  }

  // ---------- atualização / pré-visualização ----------
  function update(sync = true) {
    persist();
    if (sync) syncInputs();
    else {
      $('lock').setAttribute('aria-pressed', String(st.lock));
      $('fitField').hidden = st.lock || !image || Math.abs(aspect() - st.h / st.w) < 0.005;
    }
    renderQuality();

    layout = compute({
      paper: st.paper, orient: st.orient, w: st.w * 10, h: st.h * 10,
      margin: st.margin, gap: st.gap, rotate: st.rotate, qty: st.qty,
    });

    if (!image) { $('summary').hidden = true; $('pages').innerHTML = ''; return; }

    if (!layout.perPage) {
      $('summary').hidden = true;
      $('pages').innerHTML = '';
      $('fill').hidden = true;
      $('save').disabled = true;
      showError('Esse tamanho não cabe na folha com essa margem. Diminua o tamanho ou a margem, ou escolha um papel maior.');
      return;
    }
    showError('');
    $('save').disabled = false;

    $('summary').hidden = false;
    $('sPer').textContent = layout.perPage;
    $('sPages').textContent = layout.pages.length;
    $('sPagesLbl').textContent = layout.pages.length === 1 ? 'folha' : 'folhas';
    $('sUse').textContent = `${Math.round(layout.usage * 100)}%`;
    const orientName = layout.pageW > layout.pageH ? 'paisagem' : 'retrato';
    $('sHint').textContent = layout.free
      ? `Folha em ${orientName}. Sobram ${layout.free} ${layout.free === 1 ? 'espaço' : 'espaços'} na última folha.`
      : `Folha em ${orientName}. Todas as folhas cheias.`;

    $('fill').hidden = !layout.free;
    $('fill').textContent = `Completar a última folha (+${layout.free})`;

    renderPages();
  }

  function renderPages() {
    const box = $('pages');
    // px por mm: cabe na altura e, havendo mais de uma folha, mostra ao menos duas lado a lado
    const stage = box.parentElement;
    const byH = (stage.clientHeight - 190) / layout.pageH;
    const cols = Math.min(layout.pages.length, 2);
    const byW = (box.clientWidth - 24 - 30 * (cols - 1)) / (cols * layout.pageW);
    const scale = Math.max(0.9, Math.min(2.4, byH, byW));
    const fitCss = st.lock ? 'cover' : { cover: 'cover', contain: 'contain', stretch: 'fill' }[st.fit];
    const total = layout.pages.length;

    box.innerHTML = '';
    layout.pages.forEach((items, idx) => {
      const wrap = document.createElement('figure');
      wrap.className = 'sheet-wrap';
      const sheet = document.createElement('div');
      sheet.className = 'sheet';
      sheet.style.width = `${layout.pageW * scale}px`;
      sheet.style.height = `${layout.pageH * scale}px`;

      const m = st.margin * scale;
      const safe = document.createElement('div');
      safe.className = 'safe';
      Object.assign(safe.style, { left: `${m}px`, top: `${m}px`, right: `${m}px`, bottom: `${m}px` });
      sheet.appendChild(safe);

      for (const it of items) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        Object.assign(cell.style, {
          left: `${it.x * scale}px`, top: `${it.y * scale}px`,
          width: `${it.w * scale}px`, height: `${it.h * scale}px`,
        });
        const img = document.createElement('img');
        img.src = image.url;
        img.style.objectFit = fitCss;
        if (it.rot) {
          const W = it.w * scale, H = it.h * scale;
          Object.assign(img.style, {
            position: 'absolute', width: `${H}px`, height: `${W}px`,
            left: `${(W - H) / 2}px`, top: `${(H - W) / 2}px`, transform: 'rotate(-90deg)',
          });
        }
        cell.appendChild(img);
        sheet.appendChild(cell);
      }
      wrap.appendChild(sheet);
      const cap = document.createElement('figcaption');
      cap.textContent = `Folha ${idx + 1} de ${total} · ${items.length} ${items.length === 1 ? 'cópia' : 'cópias'}`;
      wrap.appendChild(cap);
      box.appendChild(wrap);
    });
  }

  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => image && layout?.perPage && renderPages(), 120); });

  function showError(msg) {
    $('error').hidden = !msg;
    $('error').textContent = msg;
  }

  // ---------- gerar PDF ----------
  $('save').addEventListener('click', async () => {
    if (!image || !layout?.perPage) return;
    const btn = $('save');
    btn.disabled = true; btn.classList.add('busy');
    try {
      const base = image.name.replace(/\.[^.]+$/, '');
      const fname = `${base}_${fmt(st.w)}x${fmt(st.h)}cm_${st.qty}un.pdf`;
      const dir = image.path ? image.path.replace(/[\\/][^\\/]*$/, '') : '';
      const saved = await window.api.savePdf({
        defaultPath: dir ? `${dir}\\${fname}` : fname,
        title: `${base} – ${fmt(st.w)}×${fmt(st.h)} cm – ${st.qty} cópias`,
        image: { bytes: image.bytes, kind: image.kind, pxW: image.pxW, pxH: image.pxH },
        layout: { pageW: layout.pageW, pageH: layout.pageH, pages: layout.pages },
        fit: st.lock ? 'cover' : st.fit,
        cutMarks: st.marks,
      });
      if (saved) { lastSaved = saved; $('toast').hidden = false; }
    } catch (err) {
      console.error(err);
      showError('Erro ao gerar o PDF: ' + (err?.message || err));
    } finally {
      btn.disabled = false; btn.classList.remove('busy');
    }
  });
  const fmt = (v) => String(round2(v)).replace('.', ',');

  $('tOpen').addEventListener('click', () => lastSaved && window.api.openPath(lastSaved));
  $('tFolder').addEventListener('click', () => lastSaved && window.api.showInFolder(lastSaved));
  $('tClose').addEventListener('click', () => { $('toast').hidden = true; });

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  syncInputs();
  update();
})();
