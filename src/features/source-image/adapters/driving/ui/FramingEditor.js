// Adaptador de entrada (UI): centralizar e ajustar a imagem dentro do círculo.
// Mostra a imagem inteira esmaecida com o círculo por cima; arrastar move a imagem,
// o controle deslizante (ou a roda do mouse) aproxima. Cada imagem tem o seu ajuste:
// com várias, ◀ ▶ passam de uma para outra.
import { FitMode, fitImageInBox } from '../../../../../shared/domain/FitMode.js';
import { CENTERED, panFraming, zoomFraming } from '../../../../../shared/domain/ImageFraming.js';

const RING_PX = 120; // diâmetro do círculo no editor (igual ao CSS de .frame-ring)
const RING_INSET_PX = 15;
const KEY_STEP_PX = 4;
const WHEEL_ZOOM_STEP = 1.1;

/**
 * @param {{
 *   doc: Document,
 *   onFraming: (framing: {zoom:number, offsetX:number, offsetY:number}) => void,
 *   onStep: (delta: number) => void,
 * }} deps  onFraming: ajuste da imagem selecionada; onStep: seleciona a anterior (-1) ou a próxima (+1)
 */
export function mountFramingEditor({ doc, onFraming, onStep }) {
  const $ = (id) => doc.getElementById(id);
  const stage = $('frameStage');
  const img = $('frameImg');
  let lastView = null;
  let shownUrl = null;

  const ring = { width: RING_PX, height: RING_PX };
  const current = () => lastView?.framing ?? CENTERED;
  const placement = (framing) => fitImageInBox(lastView.image, ring, FitMode.COVER, framing);
  const slackOf = (framing) => {
    const r = placement(framing);
    return { x: r.width - ring.width, y: r.height - ring.height };
  };
  const pan = (dx, dy) => lastView?.image && onFraming(panFraming(current(), dx, dy, slackOf(current())));
  const zoomTo = (zoom) => lastView?.image && onFraming(zoomFraming(current(), zoom));

  // ---- arrastar ----
  let drag = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY };
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('dragging');
    stage.focus();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag = { x: e.clientX, y: e.clientY };
    pan(dx, dy);
  });
  const endDrag = () => {
    drag = null;
    stage.classList.remove('dragging');
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  // ---- zoom ----
  $('zoom').addEventListener('input', () => zoomTo(Number($('zoom').value)));
  stage.addEventListener('wheel', (e) => {
    if (e.deltaY === 0) return; // rolagem só horizontal não é zoom
    e.preventDefault();
    const z = current().zoom;
    zoomTo(e.deltaY < 0 ? z * WHEEL_ZOOM_STEP : z / WHEEL_ZOOM_STEP);
  }, { passive: false });

  $('recenter').addEventListener('click', () => onFraming(CENTERED));
  $('framePrev').addEventListener('click', () => onStep(-1));
  $('frameNext').addEventListener('click', () => onStep(+1));

  // ---- teclado ----
  stage.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // Ctrl +/−/0 é o zoom da pré-visualização das folhas
    // as setas movem a imagem como se ela fosse arrastada naquela direção
    const moves = { ArrowLeft: [-KEY_STEP_PX, 0], ArrowRight: [KEY_STEP_PX, 0], ArrowUp: [0, -KEY_STEP_PX], ArrowDown: [0, KEY_STEP_PX] };
    if (moves[e.key]) {
      pan(...moves[e.key]);
    } else if (e.key === '+' || e.key === '=') {
      zoomTo(current().zoom * WHEEL_ZOOM_STEP);
    } else if (e.key === '-') {
      zoomTo(current().zoom / WHEEL_ZOOM_STEP);
    } else if (e.key === '0' || e.key === 'Home') {
      onFraming(CENTERED);
    } else if ((e.key === 'PageUp' || e.key === 'PageDown') && lastView?.multi) {
      onStep(e.key === 'PageUp' ? -1 : +1);
    } else {
      return;
    }
    e.preventDefault();
  });

  function render(view) {
    lastView = view;
    $('framingCard').hidden = !view.showFraming;
    if (!view.showFraming) return;

    const { index, count, item } = view.selection;
    $('frameNav').hidden = !view.multi;
    $('frameCount').hidden = !view.multi;
    if (view.multi) {
      $('frameCount').textContent = `${index + 1} de ${count}`;
      $('frameName').textContent = item?.name ?? '';
      $('frameName').title = item?.name ?? '';
      // um botão focado que fica desabilitado (na ponta) derrubaria o foco para o <body>
      const focused = doc.activeElement;
      $('framePrev').disabled = index <= 0;
      $('frameNext').disabled = index >= count - 1;
      if (focused?.disabled && (focused === $('framePrev') || focused === $('frameNext'))) {
        const other = focused === $('framePrev') ? $('frameNext') : $('framePrev');
        (other.disabled ? stage : other).focus();
      }
    }

    if (shownUrl !== view.imageUrl) {
      shownUrl = view.imageUrl;
      img.src = view.imageUrl;
    }
    // retângulo com origem embaixo (como no domínio) → posição na tela, com o círculo deslocado na moldura
    const r = placement(view.framing);
    Object.assign(img.style, {
      left: `${RING_INSET_PX + r.x}px`,
      top: `${RING_INSET_PX + ring.height - r.y - r.height}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
    });

    // sempre sincroniza, mesmo com foco: o zoom também muda pela roda, pelo teclado e ao trocar de imagem
    if (Number($('zoom').value) !== view.framing.zoom) $('zoom').value = view.framing.zoom;
    $('zoomValue').textContent = `${Math.round(view.framing.zoom * 100)}%`;
  }

  return { render };
}
