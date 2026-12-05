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

/** @param {{doc: Document}} deps */
export function mountSheetPreview({ doc }) {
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
    const { layout, image } = view;
    const visible = Boolean(image && layout && layout.copiesPerSheet > 0);
    $('summary').hidden = !visible;
    if (!visible) {
      box.replaceChildren();
      return;
    }
    renderSummary(layout);
    renderSheets(view);
    renderZoomControls();
  }

  function renderSummary(layout) {
    const sheets = layout.sheets.length;
    $('sPer').textContent = layout.copiesPerSheet;
    $('sPages').textContent = sheets;
    $('sPagesLbl').textContent = sheets === 1 ? 'folha' : 'folhas';
    $('sUse').textContent = `${Math.round(layout.paperUsage * 100)}%`;
    const orientation = layout.orientation === Orientation.LANDSCAPE ? 'paisagem' : 'retrato';
    const free = layout.freeSlots;
    $('sHint').textContent = free
      ? `Folha em ${orientation}. Sobram ${free} ${free === 1 ? 'espaço' : 'espaços'} na última folha.`
      : `Folha em ${orientation}. Todas as folhas cheias.`;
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

  function renderSheets({ layout, image, imageUrl, fitMode, framing, copy, settings }) {
    const scale = previewScale(layout) * zoom;
    const px = (mm) => `${mm * scale}px`;
    const total = layout.sheets.length;

    box.replaceChildren(...layout.sheets.map((slots, index) => {
      const sheet = el('div', 'sheet', { width: px(layout.pageWidthMm), height: px(layout.pageHeightMm) });
      const m = px(settings.marginMm);
      sheet.append(el('div', 'safe', { left: m, top: m, right: m, bottom: m }));

      for (const slot of slots) {
        const radius = cornerRadiusFor(copy.shape, slot, copy.cornerRadiusMm);
        const cell = el('div', 'cell', {
          left: px(slot.x), top: px(slot.y), width: px(slot.width), height: px(slot.height),
          borderRadius: radius > 0 ? px(radius) : '',
        });
        cell.append(copyContent(slot, { image, imageUrl, fitMode, framing }, px));
        sheet.append(cell);
      }

      const figure = el('figure', 'sheet-wrap');
      const caption = doc.createElement('figcaption');
      caption.textContent = `Folha ${index + 1} de ${total} · ${slots.length} ${slots.length === 1 ? 'cópia' : 'cópias'}`;
      figure.append(sheet, caption);
      return figure;
    }));
  }

  // caixa no espaço da imagem (dimensões trocadas quando a cópia está girada) com a imagem posicionada
  function copyContent(slot, { image, imageUrl, fitMode, framing }, px) {
    const box = slot.rotated ? { width: slot.height, height: slot.width } : { width: slot.width, height: slot.height };
    const content = el('div', 'copy', { width: px(box.width), height: px(box.height), left: '0', top: '0' });
    if (slot.rotated) {
      // mesma rotação do PDF: 90° anti-horário em torno do centro da cópia
      const offset = (slot.width - slot.height) / 2;
      Object.assign(content.style, { left: px(offset), top: px(-offset), transform: 'rotate(-90deg)' });
    }
    const r = fitImageInBox(image, box, fitMode, framing); // origem embaixo, como no PDF
    const img = el('img', '', {
      left: px(r.x), top: px(box.height - r.y - r.height), width: px(r.width), height: px(r.height),
    });
    img.src = imageUrl;
    img.alt = '';
    img.draggable = false; // senão o arrasto nativo da imagem cancela o pan e dispara o "solte a imagem aqui"
    content.append(img);
    return content;
  }

  function el(tag, className, style) {
    const node = doc.createElement(tag);
    node.className = className;
    Object.assign(node.style, style);
    return node;
  }

  return { render };
}
