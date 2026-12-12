import { DomainError } from '../../../shared/domain/DomainError.js';
import { ImageFormat, MIME_TYPES, detectImageFormat } from '../domain/ImageFormat.js';
import { NORMAL_ORIENTATION, readJpegOrientation } from '../domain/ExifOrientation.js';
import { ORIENTED_JPEG_QUALITY, PREVIEW_QUALITY, previewMimeFor, previewSizeFor } from '../domain/ImagePreview.js';
import { createSourceImage } from '../domain/SourceImage.js';

const UNREADABLE = 'Não consegui abrir essa imagem. Tente um arquivo JPG ou PNG.';

/**
 * Imagem carregada: a SourceImage (para imprimir) e, quando ela é grande, uma prévia
 * reduzida para mostrar na tela.
 * @typedef {{
 *   image: import('../domain/SourceImage.js').SourceImage,
 *   preview: {bytes:Uint8Array, mime:string} | null
 * }} LoadedImage
 */

/**
 * Caso de uso: transformar um arquivo escolhido pelo usuário em imagem pronta para imprimir.
 *  - JPEG sem rotação EXIF e PNG são mantidos byte a byte, preservando a qualidade;
 *  - JPEG com rotação EXIF é girado e gravado de novo em JPEG de alta qualidade
 *    (em PNG, uma foto de celular passaria de 3 MB para mais de 15 MB);
 *  - os demais formatos (WEBP, AVIF, BMP, GIF) são convertidos para PNG (sem perda).
 * A imagem é decodificada uma única vez, e esse mesmo bitmap gera a prévia.
 */
export class LoadSourceImage {
  /**
   * @param {{
   *   decoder: import('./ports.js').ImageDecoder,
   *   warn?: (message:string, error:unknown) => void
   * }} deps  warn: falhas que não impedem abrir a imagem (ex.: a prévia)
   */
  constructor({ decoder, warn = () => {} }) {
    this.decoder = decoder;
    this.warn = warn;
  }

  /**
   * @param {{name:string, path?:string, bytes:Uint8Array}} file
   * @returns {Promise<LoadedImage>}
   */
  async execute({ name, path = '', bytes }) {
    if (!bytes || !bytes.length) throw new DomainError('O arquivo está vazio.');

    const original = detectImageFormat(bytes);
    const converted = needsConversion(original, bytes);
    const format = original === ImageFormat.OTHER ? ImageFormat.PNG : original;

    let decoded;
    try {
      decoded = await this.decoder.open(bytes, { applyOrientation: converted });
    } catch (error) {
      throw new DomainError(UNREADABLE, { cause: error });
    }
    try {
      const { widthPx, heightPx } = decoded;
      const data = converted ? await this.#encode(decoded, format) : bytes;
      const image = createSourceImage({ name, path, bytes: data, format, widthPx, heightPx });
      return Object.freeze({ image, preview: await this.#preview(decoded, format, name) });
    } finally {
      decoded.close();
    }
  }

  async #encode(decoded, format) {
    try {
      return format === ImageFormat.JPEG
        ? await decoded.encode({ mime: MIME_TYPES.jpeg, quality: ORIENTED_JPEG_QUALITY })
        : await decoded.encode({ mime: MIME_TYPES.png });
    } catch (error) {
      throw new DomainError(UNREADABLE, { cause: error });
    }
  }

  async #preview(decoded, format, name) {
    const size = previewSizeFor(decoded.widthPx, decoded.heightPx);
    if (!size) return null;
    const mime = previewMimeFor(format);
    try {
      const bytes = await decoded.encode({ mime, quality: PREVIEW_QUALITY, ...size });
      return Object.freeze({ bytes, mime });
    } catch (error) {
      // sem prévia a tela usa a imagem original: só fica mais pesada
      this.warn(`Prévia de ${name} não gerada; a tela usa a imagem original.`, error);
      return null;
    }
  }
}

/** JPEG girado e formatos que o PDF não embute precisam ser gravados de novo. */
function needsConversion(format, bytes) {
  if (format === ImageFormat.PNG) return false;
  if (format === ImageFormat.JPEG) return readJpegOrientation(bytes) !== NORMAL_ORIENTATION;
  return true;
}
