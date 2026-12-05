// Adaptador de entrada (UI): formato de cada cópia (retângulo, cantos arredondados ou círculo).
import { CopyShape, MAX_CORNER_RADIUS_MM } from '../../../../../shared/domain/CopyShape.js';

/**
 * @param {{
 *   doc: Document,
 *   updateSettings: (change: (settings:object) => object) => void,
 * }} deps
 */
export function mountShapeControls({ doc, updateSettings }) {
  const $ = (id) => doc.getElementById(id);
  let lastView = null;

  const radios = () => [...doc.querySelectorAll('#shape [data-shape]')];
  const choose = (shape) => updateSettings((s) => ({ ...s, shape }));

  $('shape').addEventListener('click', (e) => {
    const button = e.target.closest('[data-shape]');
    if (button) choose(button.dataset.shape);
  });

  // grupo de opções acessível: as setas trocam o formato e levam o foco junto
  $('shape').addEventListener('keydown', (e) => {
    const direction = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!direction) return;
    e.preventDefault();
    const all = radios();
    const current = all.findIndex((b) => b.getAttribute('aria-checked') === 'true');
    const next = all[(current + direction + all.length) % all.length];
    choose(next.dataset.shape);
    next.focus();
  });

  $('rounded').addEventListener('change', () => updateSettings((s) => ({ ...s, roundedCorners: $('rounded').checked })));

  $('radius').addEventListener('input', () => {
    const value = parseFloat(String($('radius').value).replace(',', '.'));
    if (!Number.isFinite(value)) return;
    const cornerRadiusMm = Math.min(MAX_CORNER_RADIUS_MM, Math.max(0, value));
    updateSettings((s) => ({ ...s, cornerRadiusMm }));
  });
  $('radius').addEventListener('blur', () => lastView && render(lastView));

  function render(view) {
    lastView = view;
    const { shape, roundedCorners, cornerRadiusMm } = view.settings;
    radios().forEach((button) => {
      const checked = button.dataset.shape === shape;
      button.setAttribute('aria-checked', String(checked));
      button.tabIndex = checked ? 0 : -1; // só a opção marcada entra na ordem do Tab
    });
    $('cornerRow').hidden = shape === CopyShape.CIRCLE;
    $('rounded').checked = roundedCorners;
    $('radiusField').hidden = !roundedCorners;
    if (doc.activeElement !== $('radius')) $('radius').value = cornerRadiusMm;
  }

  return { render };
}
