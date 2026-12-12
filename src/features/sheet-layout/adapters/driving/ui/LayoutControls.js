// Adaptador de entrada (UI): tamanho da cópia, quantidade e papel.
// Com várias imagens, a quantidade é "cópias de cada imagem" (o total aparece embaixo).
import { round2 } from '../../../../../shared/domain/units.js';
import {
  COPY_SIZE_PRESETS, clampCm, matchesAspect, swapped, withHeight, withWidth,
} from '../../../domain/CopySize.js';
import { PAPERS } from '../../../domain/Paper.js';
import { CopyShape } from '../../../../../shared/domain/CopyShape.js';

const MAX_QUANTITY = 9999;

/**
 * @param {{
 *   doc: Document,
 *   getAspect: () => number|null,
 *   updateSettings: (change: (settings:object) => object) => void,
 *   setCopiesEach: (copies: number) => void,
 * }} deps  getAspect: proporção da primeira imagem (a que a trava acompanha)
 */
export function mountLayoutControls({ doc, getAspect, updateSettings, setCopiesEach }) {
  const $ = (id) => doc.getElementById(id);
  let lastView = null;
  let lastMulti = false;

  $('paper').replaceChildren(...PAPERS.map((p) => new Option(p.name, p.id)));
  $('presets').replaceChildren(...COPY_SIZE_PRESETS.map(([w, h]) => {
    const chip = doc.createElement('button');
    chip.className = 'chip';
    chip.dataset.w = w;
    chip.dataset.h = h;
    chip.textContent = `${w}×${h}`;
    return chip;
  }));

  const imageAspect = getAspect;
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
    if (lastView?.settings.shape === CopyShape.CIRCLE) {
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
  // com uma imagem é a quantidade salva nas preferências; com várias, as cópias de cada uma
  const setQuantity = (next) => {
    if (lastView?.multi) setCopiesEach(Math.min(lastView.maxCopiesEach, Math.max(1, next)));
    else updateSettings((s) => ({ ...s, quantity: Math.min(MAX_QUANTITY, Math.max(1, next)) }));
  };
  const quantity = () => (lastView?.multi ? lastView.copiesEach : lastView?.settings.quantity ?? 1);
  $('qty').addEventListener('input', () => {
    const value = readNumber($('qty'), 1, lastView?.multi ? lastView.maxCopiesEach : MAX_QUANTITY);
    if (value != null) setQuantity(Math.round(value));
  });
  $('qMinus').addEventListener('click', () => setQuantity(quantity() - 1));
  $('qPlus').addEventListener('click', () => setQuantity(quantity() + 1));
  $('fill').addEventListener('click', () => {
    const more = lastView?.fillAmount ?? 0;
    if (more) setQuantity(quantity() + more);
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
    const { settings } = view;
    setValue('w', round2(settings.widthCm));
    setValue('h', round2(settings.heightCm));
    // ao entrar ou sair do modo de várias imagens o campo passa a ser outro número: atualiza mesmo focado
    if (view.multi !== lastMulti) $('qty').value = view.multi ? view.copiesEach : settings.quantity;
    else setValue('qty', view.multi ? view.copiesEach : settings.quantity);
    lastMulti = view.multi;
    $('qty').max = view.multi ? view.maxCopiesEach : MAX_QUANTITY;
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

    // completar a folha: com várias imagens, só se couber mais uma de cada (o arranjo continua agrupado)
    const more = view.fillAmount;
    $('fill').hidden = !more;
    $('fill').textContent = view.multi ? `Completar a folha (+${more} de cada)` : `Completar a última folha (+${more})`;

    $('qtyTitle').textContent = view.multi ? 'Cópias de cada imagem' : 'Quantidade';
    $('qty').setAttribute('aria-label', view.multi ? 'Cópias de cada imagem' : 'Quantidade');
    $('qtyTotal').hidden = !view.multi;
    $('qtyTotal').textContent = view.multi
      ? `${view.totalCopies} ${view.totalCopies === 1 ? 'cópia' : 'cópias'} no total (${view.items.length} imagens × ${view.copiesEach})`
      : '';
  }

  return { render };
}
