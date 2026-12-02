// Adaptador de entrada (UI): resumo e pré-visualização das folhas.
import { FitMode } from '../../../../../shared/domain/FitMode.js';
import { Orientation } from '../../../domain/Paper.js';

const CSS_OBJECT_FIT = { [FitMode.COVER]: 'cover', [FitMode.CONTAIN]: 'contain', [FitMode.STRETCH]: 'fill' };
const SHEET_GAP_PX = 30;

/** @param {{doc: Document}} deps */
export function mountSheetPreview({ doc }) {
  const $ = (id) => doc.getElementById(id);
  const box = $('pages');
  let lastView = null;

  let resizeTimer;
  doc.defaultView.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => lastView && render(lastView), 120);
  });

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

  // px por mm: cabe na altura e, havendo mais de uma folha, mostra ao menos duas lado a lado
  function previewScale(layout) {
    const stage = box.parentElement;
    const byHeight = (stage.clientHeight - 190) / layout.pageHeightMm;
    const columns = Math.min(layout.sheets.length, 2);
    const byWidth = (box.clientWidth - 24 - SHEET_GAP_PX * (columns - 1)) / (columns * layout.pageWidthMm);
    return Math.max(0.9, Math.min(2.4, byHeight, byWidth));
  }

  function renderSheets({ layout, imageUrl, fitMode, settings }) {
    const scale = previewScale(layout);
    const px = (mm) => `${mm * scale}px`;
    const total = layout.sheets.length;

    box.replaceChildren(...layout.sheets.map((slots, index) => {
      const sheet = el('div', 'sheet', { width: px(layout.pageWidthMm), height: px(layout.pageHeightMm) });
      const m = px(settings.marginMm);
      sheet.append(el('div', 'safe', { left: m, top: m, right: m, bottom: m }));

      for (const slot of slots) {
        const cell = el('div', 'cell', {
          left: px(slot.x), top: px(slot.y), width: px(slot.width), height: px(slot.height),
        });
        const img = doc.createElement('img');
        img.src = imageUrl;
        img.alt = '';
        img.style.objectFit = CSS_OBJECT_FIT[fitMode];
        if (slot.rotated) {
          // mesma rotação do PDF: 90° anti-horário
          const w = slot.width * scale;
          const h = slot.height * scale;
          Object.assign(img.style, {
            position: 'absolute', width: `${h}px`, height: `${w}px`,
            left: `${(w - h) / 2}px`, top: `${(h - w) / 2}px`, transform: 'rotate(-90deg)',
          });
        }
        cell.append(img);
        sheet.append(cell);
      }

      const figure = el('figure', 'sheet-wrap');
      const caption = doc.createElement('figcaption');
      caption.textContent = `Folha ${index + 1} de ${total} · ${slots.length} ${slots.length === 1 ? 'cópia' : 'cópias'}`;
      figure.append(sheet, caption);
      return figure;
    }));
  }

  function el(tag, className, style) {
    const node = doc.createElement(tag);
    node.className = className;
    Object.assign(node.style, style);
    return node;
  }

  return { render };
}
