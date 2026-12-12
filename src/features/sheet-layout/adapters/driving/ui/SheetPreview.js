// Adaptador de entrada (UI): resumo e pré-visualização das folhas.
// Usa a mesma geometria do PDF (encaixe, enquadramento e contorno), então o que
// aparece aqui é o que será impresso.
import { fitImageInBox } from '../../../../../shared/domain/FitMode.js';
import { cornerRadiusFor } from '../../../../../shared/domain/CopyShape.js';
import { Orientation } from '../../../domain/Paper.js';
import {
  MAX_PREVIEW_ZOOM, MIN_PREVIEW_ZOOM, clampPreviewZoom, scalePreviewZoom, scrollToKeepAnchor, stepPreviewZoom, zoomAnchor,
} from './PreviewZoom.js';

const SHEET_GAP_PX = 30;
const FIT_VERTICAL_CHROME_PX = 90;
const WHEEL_ZOOM_FACTOR = 1.1;

const CLICK_SLOP_PX = 5;

/** @param {{doc: Document, onSelect: (imageId: string) => void}} deps  onSelect: clique numa cópia seleciona a imagem dela */
export function mountSheetPreview({ doc, onSelect }) {
  const $ = (id) => doc.getElementById(id);
  const box = $('pages');
  const stage = $('sheetsScroll'); // área rolável (o resumo e o zoom ficam fora dela)
  let lastView = null;
  let zoom = 1; // 1 = ajustado à tela

  let resizeTimer;
  doc.defaultView.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => lastView && render(lastView), 120);
  });

  // ---- zoom: botões, Ctrl + roda do mouse (ou pinça no touchpad) e Ctrl +/−/0 ----
  const isVisible = () => !$('summary').hidden;
  $('pzIn').addEventListener('click', () => setZoom(stepPreviewZoom(zoom, +1)));
  $('pzOut').addEventListener('click', () => setZoom(stepPreviewZoom(zoom, -1)));
  $('pzFit').addEventListener('click', () => setZoom(1));

  stage.addEventListener('wheel', (e) => {
    if (!e.ctrlKey || !isVisible() || e.deltaY === 0) return; // rolagem só horizontal não é zoom
    e.preventDefault();
    setZoom(scalePreviewZoom(zoom, e.deltaY < 0 ? WHEEL_ZOOM_FACTOR : 1 / WHEEL_ZOOM_FACTOR), { x: e.clientX, y: e.clientY });
  }, { passive: false });

  doc.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || !isVisible()) return;
    if (e.key === '+' || e.key === '=') setZoom(stepPreviewZoom(zoom, +1));
    else if (e.key === '-') setZoom(stepPreviewZoom(zoom, -1));
    else if (e.key === '0') setZoom(1);
    else return;
    e.preventDefault();
  });

  // com várias imagens, clicar numa cópia seleciona a imagem dela (um arrasto não conta)
  let pressedAt = null;
  box.addEventListener('pointerdown', (e) => { pressedAt = { x: e.clientX, y: e.clientY }; });
  box.addEventListener('click', (e) => {
    if (!lastView?.multi || !pressedAt) return;
    if (Math.hypot(e.clientX - pressedAt.x, e.clientY - pressedAt.y) > CLICK_SLOP_PX) return;
    // durante o pan o ponteiro fica capturado pela área: procura a cópia sob o cursor
    const cell = doc.elementFromPoint(e.clientX, e.clientY)?.closest('.cell');
    const item = cell && lastView.items[Number(cell.dataset.image)];
    if (item) onSelect(item.id);
  });

  // com zoom, arrastar a folha rola a área de pré-visualização
  let pan = null;
  box.addEventListener('pointerdown', (e) => {
    if (zoom <= 1 || e.button !== 0) return;
    e.preventDefault();
    pan = { x: e.clientX, y: e.clientY };
    box.setPointerCapture(e.pointerId);
    box.classList.add('panning');
  });
  box.addEventListener('pointermove', (e) => {
    if (!pan) return;
    stage.scrollLeft -= e.clientX - pan.x;
    stage.scrollTop -= e.clientY - pan.y;
    pan = { x: e.clientX, y: e.clientY };
  });
  const endPan = () => {
    pan = null;
    box.classList.remove('panning');
  };
  box.addEventListener('pointerup', endPan);
  box.addEventListener('pointercancel', endPan);

  /**
   * Muda o zoom mantendo parado o ponto da folha sob `point`
   * (cursor do mouse; nos botões e atalhos, o centro da área visível).
   */
  function setZoom(next, point) {
    const target = clampPreviewZoom(next);
    if (Math.abs(target - zoom) < 1e-6 || !lastView) {
      zoom = target;
      renderZoomControls();
      return;
    }
    const s = stage.getBoundingClientRect();
    const at = point ?? { x: s.left + s.width / 2, y: s.top + s.height / 2 };
    const anchor = zoomAnchor(sheetRects(), at);
    zoom = target;
    render(lastView);
    const sheets = box.querySelectorAll('.sheet');
    if (anchor && sheets[anchor.index]) {
      const { dx, dy } = scrollToKeepAnchor(anchor, sheets[anchor.index].getBoundingClientRect(), at);
      stage.scrollLeft += dx;
      stage.scrollTop += dy;
    }
  }

  const sheetRects = () => [...box.querySelectorAll('.sheet')].map((el) => el.getBoundingClientRect());

  function renderZoomControls() {
    $('pzFit').textContent = `${Math.round(zoom * 100)}%`;
    $('pzOut').disabled = zoom <= MIN_PREVIEW_ZOOM + 1e-6;
    $('pzIn').disabled = zoom >= MAX_PREVIEW_ZOOM - 1e-6;
    box.classList.toggle('pannable', zoom > 1);
  }

  function render(view) {
    lastView = view;
    const { layout } = view;
    const visible = Boolean(view.hasImages && layout && layout.copiesPerSheet > 0);
    $('summary').hidden = !visible;
    if (!visible) {
      box.replaceChildren();
      structureKey = '';
      cells = [];
      return;
    }
    renderSummary(view);
    renderSheets(view);
    renderZoomControls();
  }

  function renderSummary({ layout, multi, items }) {
    const sheets = layout.sheets.length;
    $('sPer').textContent = layout.copiesPerSheet;
    $('sPages').textContent = sheets;
    $('sPagesLbl').textContent = sheets === 1 ? 'folha' : 'folhas';
    $('sUse').textContent = `${Math.round(layout.paperUsage * 100)}%`;
    const orientation = layout.orientation === Orientation.LANDSCAPE ? 'paisagem' : 'retrato';
    const free = layout.freeSlots;
    const images = multi ? `${items.length} imagens · ` : '';
    $('sHint').textContent = free
      ? `${images}Folha em ${orientation}. Sobram ${free} ${free === 1 ? 'espaço' : 'espaços'} na última folha.`
      : `${images}Folha em ${orientation}. Todas as folhas cheias.`;
  }

  // px por mm: cabe na altura e, havendo mais de uma folha, mostra ao menos duas lado a lado.
  // Mede o espaço sem descontar as barras de rolagem, que dependem do zoom atual:
  // assim "ajustar à tela" dá sempre o mesmo tamanho, venha de qual zoom vier.
  function previewScale(layout) {
    const scrollbarHeight = stage.offsetHeight - stage.clientHeight;
    const scrollbarWidth = stage.offsetWidth - stage.clientWidth;
    // espaço vertical que não é folha: respiro do topo, legenda e respiro do fim da área rolável
    const byHeight = (stage.clientHeight + scrollbarHeight - FIT_VERTICAL_CHROME_PX) / layout.pageHeightMm;
    const columns = Math.min(layout.sheets.length, 2);
    const byWidth = (box.clientWidth + scrollbarWidth - 24 - SHEET_GAP_PX * (columns - 1)) / (columns * layout.pageWidthMm);
    return Math.max(0.9, Math.min(2.4, byHeight, byWidth));
  }

  // As folhas só são reconstruídas quando muda o arranjo; ajustar uma imagem no círculo ou
  // trocar a selecionada só repinta (arrastar no editor atualiza a cada movimento).
  let structureKey = '';
  let cells = []; // {cell, img, box, imageIndex, framing}

  function renderSheets(view) {
    const { layout, fitMode, copy, settings } = view;
    const scale = previewScale(layout) * zoom;
    const key = JSON.stringify([scale, settings, copy, fitMode, view.imageIds, view.copiesEach, view.totalCopies]);
    if (key !== structureKey) {
      structureKey = key;
      buildSheets(view, scale);
    }
    paintCells(view, scale);
    box.classList.toggle('multi', view.multi);
  }

  function buildSheets({ layout, sheets, items, copy, settings, multi }, scale) {
    const px = (mm) => `${mm * scale}px`;
    const total = sheets.length;
    cells = [];

    box.replaceChildren(...sheets.map((slots, index) => {
      const sheet = el('div', 'sheet', { width: px(layout.pageWidthMm), height: px(layout.pageHeightMm) });
      const m = px(settings.marginMm);
      sheet.append(el('div', 'safe', { left: m, top: m, right: m, bottom: m }));

      for (const slot of slots) {
        const radius = cornerRadiusFor(copy.shape, slot, copy.cornerRadiusMm);
        const cell = el('div', 'cell', {
          left: px(slot.x), top: px(slot.y), width: px(slot.width), height: px(slot.height),
          borderRadius: radius > 0 ? px(radius) : '',
        });
        cell.dataset.image = slot.imageIndex;
        if (multi) cell.title = items[slot.imageIndex].name;
        const { content, img, box: imageBox } = copyContent(slot, items[slot.imageIndex].url, px);
        cell.append(content);
        sheet.append(cell);
        cells.push({ cell, img, box: imageBox, imageIndex: slot.imageIndex, framing: null });
      }

      const figure = el('figure', 'sheet-wrap');
      const caption = doc.createElement('figcaption');
      caption.textContent = `Folha ${index + 1} de ${total} · ${slots.length} ${slots.length === 1 ? 'cópia' : 'cópias'}`;
      figure.append(sheet, caption);
      return figure;
    }));
  }

  /** Posiciona cada imagem na sua cópia (encaixe e ajuste da imagem) e marca as da selecionada. */
  function paintCells({ items, fitMode, multi }, scale) {
    const px = (mm) => `${mm * scale}px`;
    for (const entry of cells) {
      const item = items[entry.imageIndex];
      entry.cell.classList.toggle('selected', multi && item.selected);
      if (entry.framing === item.framing) continue;
      entry.framing = item.framing;
      const r = fitImageInBox(item.image, entry.box, fitMode, item.framing); // origem embaixo, como no PDF
      Object.assign(entry.img.style, {
        left: px(r.x), top: px(entry.box.height - r.y - r.height), width: px(r.width), height: px(r.height),
      });
    }
  }

  // caixa no espaço da imagem (dimensões trocadas quando a cópia está girada) com a imagem dentro
  function copyContent(slot, url, px) {
    const imageBox = slot.rotated ? { width: slot.height, height: slot.width } : { width: slot.width, height: slot.height };
    const content = el('div', 'copy', { width: px(imageBox.width), height: px(imageBox.height), left: '0', top: '0' });
    if (slot.rotated) {
      // mesma rotação do PDF: 90° anti-horário em torno do centro da cópia
      const offset = (slot.width - slot.height) / 2;
      Object.assign(content.style, { left: px(offset), top: px(-offset), transform: 'rotate(-90deg)' });
    }
    const img = el('img', '', {});
    img.src = url;
    img.alt = '';
    img.draggable = false; // senão o arrasto nativo da imagem cancela o pan e dispara o "solte as imagens aqui"
    content.append(img);
    return { content, img, box: imageBox };
  }

  function el(tag, className, style) {
    const node = doc.createElement(tag);
    node.className = className;
    Object.assign(node.style, style);
    return node;
  }

  return { render };
}
