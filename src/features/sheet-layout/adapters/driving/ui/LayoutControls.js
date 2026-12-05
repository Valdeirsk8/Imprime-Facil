// Adaptador de entrada (UI): tamanho da cópia, quantidade e papel.
import { round2 } from '../../../../../shared/domain/units.js';
import {
  COPY_SIZE_PRESETS, aspectOf, clampCm, matchesAspect, swapped, withHeight, withWidth,
} from '../../../domain/CopySize.js';
import { PAPERS } from '../../../domain/Paper.js';
import { CopyShape } from '../../../../../shared/domain/CopyShape.js';

const MAX_QUANTITY = 9999;

/**
 * @param {{
 *   doc: Document,
 *   getState: () => {settings:object, image:object|null},
 *   updateSettings: (change: (settings:object) => object) => void,
 * }} deps
 */
export function mountLayoutControls({ doc, getState, updateSettings }) {
  const $ = (id) => doc.getElementById(id);
  let lastView = null;

  $('paper').replaceChildren(...PAPERS.map((p) => new Option(p.name, p.id)));
  $('presets').replaceChildren(...COPY_SIZE_PRESETS.map(([w, h]) => {
    const chip = doc.createElement('button');
    chip.className = 'chip';
    chip.dataset.w = w;
    chip.dataset.h = h;
    chip.textContent = `${w}×${h}`;
    return chip;
  }));

  const imageAspect = () => aspectOf(getState().image);
  const lockedAspect = (settings) => (settings.lockAspect ? imageAspect() : null);
  const readNumber = (el, min, max) => {
    const value = parseFloat(String(el.value).replace(',', '.'));
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : null;
  };
  const onNumber = (id, min, max, apply) => $(id).addEventListener('input', () => {
    const value = readNumber($(id), min, max);
    if (value != null) updateSettings((s) => ({ ...s, ...apply(s, value) }));
  });

  // ---- tamanho ----
  onNumber('w', 0.5, 100, (s, v) => withWidth(s, v, lockedAspect(s)));
  onNumber('h', 0.5, 100, (s, v) => withHeight(s, v, lockedAspect(s)));

  $('lock').addEventListener('click', () => updateSettings((s) => {
    const lockAspect = !s.lockAspect;
    const aspect = imageAspect();
    return lockAspect && aspect ? { ...s, lockAspect, ...withWidth(s, s.widthCm, aspect) } : { ...s, lockAspect };
  }));

  $('swap').addEventListener('click', () => updateSettings((s) => {
    const size = swapped(s);
    const aspect = imageAspect();
    return { ...s, ...size, lockAspect: s.lockAspect && (!aspect || matchesAspect(size, aspect)) };
  }));

  $('presets').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const size = { widthCm: clampCm(+chip.dataset.w), heightCm: clampCm(+chip.dataset.h) };
    if (getState().settings.shape === CopyShape.CIRCLE) {
      // no círculo o atalho define só o diâmetro (a altura do retângulo acompanha a trava, como ao digitar)
      updateSettings((s) => ({ ...s, ...withWidth(s, size.widthCm, lockedAspect(s)) }));
      return;
    }
    const aspect = imageAspect();
    // trava a proporção só quando o atalho tem a mesma proporção da imagem
    updateSettings((s) => ({ ...s, ...size, lockAspect: aspect ? matchesAspect(size, aspect) : s.lockAspect }));
  });

  $('fit').addEventListener('change', () => updateSettings((s) => ({ ...s, fitMode: $('fit').value })));

  // ---- quantidade ----
  onNumber('qty', 1, MAX_QUANTITY, (_s, v) => ({ quantity: Math.round(v) }));
  $('qMinus').addEventListener('click', () => updateSettings((s) => ({ ...s, quantity: Math.max(1, s.quantity - 1) })));
  $('qPlus').addEventListener('click', () => updateSettings((s) => ({ ...s, quantity: Math.min(MAX_QUANTITY, s.quantity + 1) })));
  $('fill').addEventListener('click', () => {
    const free = lastView?.layout?.freeSlots ?? 0;
    if (free) updateSettings((s) => ({ ...s, quantity: Math.min(MAX_QUANTITY, s.quantity + free) }));
  });

  // ---- papel ----
  $('paper').addEventListener('change', () => updateSettings((s) => ({ ...s, paperId: $('paper').value })));
  $('orient').addEventListener('change', () => updateSettings((s) => ({ ...s, orientation: $('orient').value })));
  onNumber('margin', 0, 40, (_s, v) => ({ marginMm: v }));
  onNumber('gap', 0, 40, (_s, v) => ({ gapMm: v }));
  $('rotate').addEventListener('change', () => updateSettings((s) => ({ ...s, allowRotation: $('rotate').checked })));

  // ao sair de um campo, mostra o valor normalizado
  ['w', 'h', 'qty', 'margin', 'gap'].forEach((id) => $(id).addEventListener('blur', () => lastView && render(lastView)));

  function setValue(id, value) {
    const el = $(id);
    if (doc.activeElement !== el) el.value = value; // não atrapalha quem está digitando
  }

  function render(view) {
    lastView = view;
    const { settings, layout } = view;
    setValue('w', round2(settings.widthCm));
    setValue('h', round2(settings.heightCm));
    setValue('qty', settings.quantity);
    setValue('margin', settings.marginMm);
    setValue('gap', settings.gapMm);
    $('paper').value = settings.paperId;
    $('orient').value = settings.orientation;
    $('rotate').checked = settings.allowRotation;
    $('fit').value = settings.fitMode;
    $('lock').setAttribute('aria-pressed', String(settings.lockAspect));
    $('fitField').hidden = !view.showFitChoice;

    // círculo: um único campo (diâmetro) e só os atalhos quadrados
    const circle = settings.shape === CopyShape.CIRCLE;
    $('wLabel').textContent = circle ? 'Diâmetro' : 'Largura';
    $('hField').hidden = circle;
    $('lock').hidden = circle;
    $('swap').hidden = circle;

    doc.querySelectorAll('#presets .chip').forEach((chip) => {
      const w = +chip.dataset.w;
      const h = +chip.dataset.h;
      chip.hidden = circle && w !== h;
      chip.textContent = circle ? `Ø ${w}` : `${w}×${h}`;
      chip.classList.toggle('on', w === round2(settings.widthCm) && (circle || h === round2(settings.heightCm)));
    });

    const free = view.image && layout ? layout.freeSlots : 0;
    $('fill').hidden = !free;
    $('fill').textContent = `Completar a última folha (+${free})`;
  }

  return { render };
}
