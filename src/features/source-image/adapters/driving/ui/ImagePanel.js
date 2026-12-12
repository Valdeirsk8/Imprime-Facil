// Adaptador de entrada (UI): escolher/arrastar imagem e exibir seus dados e a qualidade.
import { hasSupportedExtension } from '../../../domain/ImageFormat.js';

/**
 * @param {{
 *   doc: Document,
 *   pickSourceImages: import('../../../application/PickSourceImages.js').PickSourceImages,
 *   loadSourceImages: import('../../../application/LoadSourceImages.js').LoadSourceImages,
 *   pathForFile: (file: File) => string,
 *   onImage: (loaded: import('../../../application/LoadSourceImage.js').LoadedImage) => void,
 *   onError: (message: string) => void,
 * }} deps
 */
export function mountImagePanel({ doc, pickSourceImages, loadSourceImages, pathForFile, onImage, onError }) {
  const $ = (id) => doc.getElementById(id);
  const win = doc.defaultView;

  async function run(load) {
    try {
      const batch = await load();
      if (!batch) return; // escolha cancelada
      if (batch.loaded.length) onImage(batch.loaded[0]);
      else if (batch.failed.length) onError(batch.failed[0].message);
    } catch (error) {
      console.error(error);
      onError('Não consegui abrir essa imagem. Tente um arquivo JPG ou PNG.');
    }
  }

  const pick = () => run(() => pickSourceImages.execute({ room: 1 }));
  $('pick').addEventListener('click', pick);
  $('empty').addEventListener('click', pick);

  // arrastar e soltar em qualquer lugar da janela
  let dragDepth = 0;
  const overlay = $('dropOverlay');
  win.addEventListener('dragenter', (e) => { e.preventDefault(); dragDepth++; overlay.hidden = false; });
  win.addEventListener('dragleave', (e) => {
    e.preventDefault();
    if (--dragDepth <= 0) { dragDepth = 0; overlay.hidden = true; }
  });
  win.addEventListener('dragover', (e) => e.preventDefault());
  win.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    overlay.hidden = true;
    const file = [...e.dataTransfer.files].find((f) => f.type.startsWith('image/') || hasSupportedExtension(f.name));
    if (!file) return onError('Esse arquivo não parece ser uma imagem.');
    run(() => loadSourceImages.execute([{
      name: file.name,
      path: pathForFile(file),
      read: async () => new Uint8Array(await file.arrayBuffer()),
    }]));
  });

  let shownUrl = null;

  return {
    render(view) {
      const { image, imageUrl, quality } = view;
      $('empty').hidden = Boolean(image);
      $('imgInfo').hidden = !image;
      $('thumb').hidden = !image;
      if (!image) return;

      if (shownUrl !== imageUrl) {
        shownUrl = imageUrl;
        $('thumb').src = imageUrl;
        const strong = doc.createElement('strong');
        strong.textContent = image.name;
        strong.title = image.name;
        const small = doc.createElement('small');
        small.textContent = 'clique para trocar';
        $('pickText').replaceChildren(strong, small);
        $('imgPx').textContent = `${image.widthPx} × ${image.heightPx} px`;
      }

      const badge = $('dpiBadge');
      badge.className = `badge ${quality.level}`;
      badge.textContent = `${quality.label} · ${quality.dpi} DPI`;
      badge.title = 'Pontos por polegada no tamanho escolhido. 300 DPI ou mais é o ideal para impressão.';
    },
  };
}
