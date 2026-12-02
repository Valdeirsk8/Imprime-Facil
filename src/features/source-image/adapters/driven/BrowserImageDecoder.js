// Adaptador (processo renderer): implementa a porta ImageDecoder com APIs do Chromium.
import { MIME_TYPES } from '../../domain/ImageFormat.js';

/** @implements {import('../../application/ports.js').ImageDecoder} */
export class BrowserImageDecoder {
  async measure(bytes, format) {
    const bitmap = await createImageBitmap(new Blob([bytes], { type: MIME_TYPES[format] }), { imageOrientation: 'none' });
    try {
      return { widthPx: bitmap.width, heightPx: bitmap.height };
    } finally {
      bitmap.close();
    }
  }

  async toOrientedPng(bytes) {
    const bitmap = await createImageBitmap(new Blob([bytes]), { imageOrientation: 'from-image' });
    try {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      canvas.getContext('2d').drawImage(bitmap, 0, 0);
      const png = await canvas.convertToBlob({ type: 'image/png' });
      return new Uint8Array(await png.arrayBuffer());
    } finally {
      bitmap.close();
    }
  }
}
