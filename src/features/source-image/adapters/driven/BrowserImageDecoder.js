// Adaptador (processo renderer): implementa a porta ImageDecoder com APIs do Chromium.
// A imagem é decodificada uma única vez (ImageBitmap); a versão convertida e a prévia
// reduzida saem desse mesmo bitmap.

/** @implements {import('../../application/ports.js').ImageDecoder} */
export class BrowserImageDecoder {
  async open(bytes, { applyOrientation }) {
    const bitmap = await createImageBitmap(new Blob([bytes]), {
      imageOrientation: applyOrientation ? 'from-image' : 'none',
    });
    return {
      widthPx: bitmap.width,
      heightPx: bitmap.height,
      async encode({ mime, quality, widthPx = bitmap.width, heightPx = bitmap.height }) {
        const canvas = new OffscreenCanvas(widthPx, heightPx);
        try {
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Contexto 2D indisponível.');
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(bitmap, 0, 0, widthPx, heightPx);
          const blob = await canvas.convertToBlob({ type: mime, quality });
          if (blob.type !== mime) throw new Error(`O navegador não gravou ${mime}.`);
          return new Uint8Array(await blob.arrayBuffer());
        } finally {
          // solta já a superfície nativa (~48 MB numa foto de 12 MP), sem esperar o coletor de lixo
          canvas.width = 0;
          canvas.height = 0;
        }
      },
      close: () => bitmap.close(),
    };
  }
}
