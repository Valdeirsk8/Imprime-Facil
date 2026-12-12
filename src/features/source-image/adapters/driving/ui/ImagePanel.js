// Adaptador de entrada (UI): escolher/arrastar uma ou várias imagens, a lista das imagens
// do trabalho (selecionar, remover) e os dados de cada uma, com a qualidade de impressão.
import { hasSupportedExtension } from '../../../domain/ImageFormat.js';
import { MAX_IMAGES } from '../../../domain/ImageList.js';
import { FitMode, fitImageInBox } from '../../../../../shared/domain/FitMode.js';

const CONFIRM_MS = 4000;
const THUMB_PX = 36; // miniatura da lista (igual ao CSS de .row-thumb)
const NAMES_SHOWN = 3;
const OPEN_FAILED = 'Não consegui abrir essa imagem. Tente um arquivo JPG ou PNG.';
const NOT_AN_IMAGE = 'Esse arquivo não parece ser uma imagem.';

/**
 * Mensagem de um lote carregado: o que não abriu e o que ficou de fora pelo limite.
 * Um único arquivo que falhou sozinho mantém a mensagem dele (ex.: "não parece ser uma imagem").
 * @param {{loaded:unknown[], failed:{name:string, message:string}[], skipped:number}} batch
 * @returns {string} vazio quando deu tudo certo
 */
export function batchMessage({ loaded, failed, skipped }) {
  if (failed.length === 1 && !loaded.length && !skipped) return failed[0].message;
  const parts = [];
  if (failed.length === 1) {
    parts.push(`Não consegui abrir ${failed[0].name}.`);
  } else if (failed.length > 1) {
    const names = failed.slice(0, NAMES_SHOWN).map((f) => f.name).join(', ');
    const more = failed.length - NAMES_SHOWN;
    parts.push(`${failed.length} arquivos não puderam ser abertos: ${names}${more > 0 ? ` e mais ${more}` : ''}.`);
  }
  if (skipped > 0) {
    parts.push(`Limite de ${MAX_IMAGES} imagens: ${skipped} ${skipped === 1 ? 'ficou' : 'ficaram'} de fora.`);
  }
  return parts.join(' ');
}

const isImageFile = (file) => file.type.startsWith('image/') || hasSupportedExtension(file.name);

/**
 * @typedef {{
 *   add: (loaded: import('../../../application/LoadSourceImage.js').LoadedImage[], mode:'add'|'replace') => number,
 *   select: (id:string) => void,
 *   remove: (id:string) => void,
 *   removeAll: () => void,
 *   setLoading: (loading: {done:number, total:number}|null) => void,
 * }} ImageActions  add devolve quantas ficaram de fora pelo limite
 */

/**
 * @param {{
 *   doc: Document,
 *   pickSourceImages: import('../../../application/PickSourceImages.js').PickSourceImages,
 *   loadSourceImages: import('../../../application/LoadSourceImages.js').LoadSourceImages,
 *   pathForFile: (file: File) => string,
 *   actions: ImageActions,
 *   onError: (message: string) => void,
 * }} deps
 */
export function mountImagePanel({ doc, pickSourceImages, loadSourceImages, pathForFile, actions, onError }) {
  const $ = (id) => doc.getElementById(id);
  const win = doc.defaultView;
  const list = $('imageList');
  let lastView = null;
  let busy = false; // diálogo aberto ou lote carregando

  const room = (mode) => (mode === 'replace' ? MAX_IMAGES : lastView?.room ?? MAX_IMAGES);

  /**
   * @param {(onProgress:(done:number, total:number) => void) => Promise<object|null>} load
   * @param {'add'|'replace'} mode
   * @param {string[]} [ignored] arquivos arrastados que não são imagens
   */
  async function run(load, mode, ignored = []) {
    if (busy) return;
    if (mode === 'add' && room(mode) === 0) {
      onError(`Limite de ${MAX_IMAGES} imagens atingido.`);
      return;
    }
    busy = true;
    try {
      const batch = await load((done, total) => actions.setLoading({ done, total }));
      if (!batch) return; // escolha cancelada
      const overflow = batch.loaded.length ? actions.add(batch.loaded, mode) : 0;
      const failed = [...ignored.map((name) => ({ name, message: NOT_AN_IMAGE })), ...batch.failed];
      const message = batchMessage({ loaded: batch.loaded, failed, skipped: batch.skipped + overflow });
      if (message) onError(message);
    } catch (error) {
      console.error(error);
      onError(OPEN_FAILED);
    } finally {
      busy = false;
      actions.setLoading(null);
    }
  }

  const pick = (mode) => run((onProgress) => pickSourceImages.execute({ room: room(mode), onProgress }), mode);
  // com uma imagem, clicar nela troca; com várias, a lista tem "Adicionar" e "Remover"
  $('pick').addEventListener('click', () => pick('replace'));
  $('empty').addEventListener('click', () => pick('replace'));
  $('addImages').addEventListener('click', () => pick('add'));

  // ---- lista ----
  // remover durante um lote deixaria a contagem de vagas desatualizada: espera o lote terminar
  function remove(id) {
    if (busy) return;
    actions.remove(id);
    // com uma imagem a lista some: o foco vai para a imagem que ficou
    (lastView?.multi ? list : $('pick')).focus();
  }
  list.addEventListener('click', (e) => {
    const row = e.target.closest('.img-row');
    if (!row) return;
    if (e.target.closest('.row-x')) remove(row.dataset.id);
    else actions.select(row.dataset.id);
  });
  list.addEventListener('keydown', (e) => {
    const items = lastView?.items ?? [];
    const selected = lastView?.selection.item;
    if (!items.length || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const index = items.indexOf(selected) + (e.key === 'ArrowUp' ? -1 : 1);
      if (items[index]) actions.select(items[index].id);
    } else if (e.key === 'Home') {
      actions.select(items[0].id);
    } else if (e.key === 'End') {
      actions.select(items[items.length - 1].id);
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
      remove(selected.id);
    } else {
      return;
    }
    e.preventDefault();
  });

  // a de menor qualidade fica a um clique de distância
  const selectWorst = () => lastView?.multi && lastView.worst && actions.select(lastView.worst.id);
  $('dpiBadge').addEventListener('click', selectWorst);
  $('dpiBadge').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    selectWorst();
  });

  // "Remover todas" pede confirmação no próprio botão
  const removeAll = $('removeAll');
  let confirmTimer = 0;
  function resetConfirm() {
    win.clearTimeout(confirmTimer);
    removeAll.classList.remove('confirm');
    removeAll.textContent = 'Remover todas';
  }
  removeAll.addEventListener('click', () => {
    if (busy) return;
    if (removeAll.classList.contains('confirm')) {
      resetConfirm();
      actions.removeAll();
      $('pick').focus();
      return;
    }
    removeAll.classList.add('confirm');
    removeAll.textContent = 'Confirmar?';
    confirmTimer = win.setTimeout(resetConfirm, CONFIRM_MS);
  });
  removeAll.addEventListener('blur', resetConfirm);
  removeAll.addEventListener('keydown', (e) => { if (e.key === 'Escape') resetConfirm(); });

  // ---- arrastar e soltar em qualquer lugar da janela ----
  // Com imagens abertas, a metade esquerda troca todas e a direita acrescenta.
  const overlay = $('dropOverlay');
  let dragDepth = 0;
  const carriesFiles = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files');
  const accepting = (e) => carriesFiles(e) && !busy && !doc.querySelector('dialog[open]');
  const zoneAt = (e) => (!lastView?.hasImages || e.clientX < win.innerWidth / 2 ? 'replace' : 'add');
  const hideOverlay = () => { dragDepth = 0; overlay.hidden = true; };

  function showOverlay() {
    const split = Boolean(lastView?.hasImages);
    $('dropReplaceHint').textContent = lastView?.multi ? 'as imagens abertas por estas' : 'a imagem aberta por estas';
    $('dropSingle').hidden = split;
    $('dropReplace').hidden = !split;
    $('dropAdd').hidden = !split;
    const left = room('add');
    $('dropAddHint').textContent = left ? `ao fim da lista (cabem mais ${left})` : `limite de ${MAX_IMAGES} imagens atingido`;
    overlay.hidden = false;
  }
  function markZone(e) {
    const zone = zoneAt(e);
    $('dropReplace').classList.toggle('active', zone === 'replace');
    $('dropAdd').classList.toggle('active', zone === 'add');
  }

  win.addEventListener('dragenter', (e) => {
    e.preventDefault();
    if (!accepting(e)) return;
    if (dragDepth++ === 0) showOverlay();
    markZone(e);
  });
  win.addEventListener('dragleave', (e) => {
    e.preventDefault();
    if (dragDepth > 0 && --dragDepth === 0) hideOverlay();
  });
  win.addEventListener('dragover', (e) => {
    e.preventDefault(); // sempre: senão o Chromium abre o arquivo na janela
    if (dragDepth > 0) markZone(e);
    else if (e.dataTransfer) e.dataTransfer.dropEffect = 'none'; // o cursor mostra que não vai entrar
  });
  win.addEventListener('drop', (e) => {
    e.preventDefault();
    hideOverlay();
    if (!accepting(e)) return;
    const files = [...e.dataTransfer.files];
    const images = files.filter(isImageFile);
    if (!images.length) {
      onError(files.length > 1 ? 'Esses arquivos não parecem ser imagens.' : NOT_AN_IMAGE);
      return;
    }
    const mode = zoneAt(e);
    const sources = images.map((file) => ({
      name: file.name,
      path: pathForFile(file),
      read: async () => new Uint8Array(await file.arrayBuffer()),
    }));
    const ignored = files.filter((f) => !isImageFile(f)).map((f) => f.name);
    run((onProgress) => loadSourceImages.execute(sources, { room: room(mode), onProgress }), mode, ignored);
  });

  // ---- exibição ----
  let shownUrl = null;
  let shownIds = '';
  let listKey = '';
  let shownSelected = null;

  function renderSingle(item) {
    if (shownUrl === item.url) return;
    shownUrl = item.url;
    $('thumb').src = item.url;
    const strong = doc.createElement('strong');
    strong.textContent = item.name;
    strong.title = item.name;
    const small = doc.createElement('small');
    small.textContent = 'clique para trocar';
    $('pickText').replaceChildren(strong, small);
  }

  function resetPick() {
    if (shownUrl === null) return;
    shownUrl = null;
    $('thumb').removeAttribute('src');
    const strong = doc.createElement('strong');
    strong.textContent = 'Escolher imagens…';
    const small = doc.createElement('small');
    small.textContent = 'ou arraste para a janela';
    $('pickText').replaceChildren(strong, small);
  }

  // As linhas só são recriadas quando as imagens mudam; DPI, recorte e seleção mudam no lugar
  // (o zoom no círculo atualiza a cada movimento).
  let rows = new Map(); // id → {li, img, badge, framing, round}

  function renderList(view) {
    const round = view.copy.shape === 'circle';
    if (view.imageIds !== listKey) {
      listKey = view.imageIds;
      rows = new Map(view.items.map((item) => [item.id, row(item)]));
      list.replaceChildren(...[...rows.values()].map((r) => r.li));
    }
    list.classList.toggle('round', round);
    for (const item of view.items) paintRow(rows.get(item.id), item, round, Boolean(view.loading));

    const selected = view.selection.item;
    if (selected) list.setAttribute('aria-activedescendant', `img-row-${selected.id}`);
    if (selected?.id !== shownSelected) {
      shownSelected = selected?.id ?? null;
      if (selected) scrollRowIntoView(rows.get(selected.id).li);
    }
  }

  // rola só a lista (scrollIntoView rolaria também o painel e tiraria o ◀ ▶ de baixo do cursor)
  function scrollRowIntoView(li) {
    const top = li.offsetTop - list.offsetTop;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (top + li.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + li.offsetHeight - list.clientHeight;
  }

  function row(item) {
    const li = doc.createElement('li');
    li.className = 'img-row';
    li.id = `img-row-${item.id}`;
    li.setAttribute('role', 'option');
    li.dataset.id = item.id;
    const thumb = doc.createElement('span');
    thumb.className = 'row-thumb';
    const img = doc.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.draggable = false;
    img.src = item.url;
    thumb.append(img);
    const name = doc.createElement('span');
    name.className = 'row-name';
    name.textContent = item.name;
    name.title = `${item.name} · ${item.image.widthPx} × ${item.image.heightPx} px`;
    const badge = doc.createElement('span');
    const remove = doc.createElement('button');
    remove.className = 'row-x';
    remove.tabIndex = -1; // pelo teclado: Delete na lista
    remove.setAttribute('aria-label', `Remover ${item.name}`);
    remove.title = 'Remover';
    const x = doc.createElement('span');
    x.setAttribute('aria-hidden', 'true');
    x.textContent = '×';
    remove.append(x);
    li.append(thumb, name, badge, remove);
    return { li, img, badge, remove, framing: null, round: null };
  }

  function paintRow(r, item, round, loading) {
    r.li.setAttribute('aria-selected', String(item.selected));
    r.remove.disabled = loading;
    // só chama atenção para as que podem sair mal impressas
    const warn = item.quality.level === 'ok' || item.quality.level === 'low';
    r.badge.hidden = !warn;
    r.badge.className = warn ? `badge ${item.quality.level}` : '';
    r.badge.textContent = warn ? `${item.quality.dpi} DPI` : '';
    r.badge.title = item.quality.label;
    r.li.setAttribute('aria-label', warn ? `${item.name}, ${item.quality.dpi} DPI` : item.name);

    // no círculo, a miniatura mostra o recorte com o ajuste daquela imagem
    if (r.framing === item.framing && r.round === round) return;
    r.framing = item.framing;
    r.round = round;
    if (!round) {
      r.img.removeAttribute('style');
      return;
    }
    const box = { width: THUMB_PX, height: THUMB_PX };
    const p = fitImageInBox(item.image, box, FitMode.COVER, item.framing); // origem embaixo, como no PDF
    Object.assign(r.img.style, {
      position: 'absolute', objectFit: 'fill', maxWidth: 'none',
      left: `${p.x}px`, top: `${box.height - p.y - p.height}px`, width: `${p.width}px`, height: `${p.height}px`,
    });
  }

  function renderQuality(view) {
    const badge = $('dpiBadge');
    const { quality } = view;
    badge.className = `badge ${quality.level}${view.multi ? ' clickable' : ''}`;
    badge.textContent = `${quality.label} · ${quality.dpi} DPI`;
    if (view.multi) {
      badge.textContent = quality.level === 'great' ? `Todas excelentes · ${quality.dpi} DPI ou mais` : `Pior: ${quality.label} · ${quality.dpi} DPI`;
      badge.title = `A de menor qualidade: ${view.worst.name}. Clique para selecioná-la. 300 DPI ou mais é o ideal.`;
      badge.setAttribute('role', 'button');
      badge.tabIndex = 0;
    } else {
      badge.title = 'Pontos por polegada no tamanho escolhido. 300 DPI ou mais é o ideal para impressão.';
      badge.removeAttribute('role');
      badge.removeAttribute('tabindex');
    }
  }

  return {
    render(view) {
      lastView = view;
      const { hasImages, multi, items, loading } = view;
      if (view.imageIds !== shownIds) {
        shownIds = view.imageIds;
        resetConfirm();
      }

      $('imagesTitle').textContent = multi ? `Imagens (${items.length})` : 'Imagem';
      $('empty').hidden = hasImages;
      $('pick').hidden = multi;
      $('pick').disabled = Boolean(loading);
      $('thumb').hidden = !hasImages || multi;
      list.hidden = !multi;
      removeAll.hidden = !multi;
      removeAll.disabled = Boolean(loading);
      $('addImages').hidden = !hasImages;
      $('addImages').textContent = multi ? '+ Adicionar imagens' : '+ Adicionar mais imagens';
      $('addImages').disabled = Boolean(loading) || view.room === 0;
      $('addImages').title = view.room === 0 ? `Limite de ${MAX_IMAGES} imagens` : '';
      $('loadingText').hidden = !loading;
      $('loadingText').textContent = loading ? `Carregando ${Math.min(loading.done + 1, loading.total)} de ${loading.total}…` : '';
      $('imgInfo').hidden = !hasImages;

      if (!multi && listKey) {
        listKey = '';
        shownSelected = null;
        rows = new Map();
        list.replaceChildren();
        list.removeAttribute('aria-activedescendant');
      }
      if (!hasImages) {
        resetPick();
        return;
      }
      if (multi) {
        shownUrl = '';
        renderList(view);
        $('imgPx').textContent = `${items.length} imagens`;
      } else {
        renderSingle(items[0]);
        $('imgPx').textContent = `${items[0].image.widthPx} × ${items[0].image.heightPx} px`;
      }
      renderQuality(view);
    },
  };
}
