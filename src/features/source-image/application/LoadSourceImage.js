import { DomainError } from '../../../shared/domain/DomainError.js';
import { ImageFormat, detectImageFormat } from '../domain/ImageFormat.js';
import { NORMAL_ORIENTATION, readJpegOrientation } from '../domain/ExifOrientation.js';
import { createSourceImage } from '../domain/SourceImage.js';

/**
 * Caso de uso: transformar um arquivo escolhido pelo usuário em SourceImage.
 * JPEG (sem rotação EXIF) e PNG são mantidos byte a byte, preservando a qualidade;
 * outros formatos ou JPEGs girados são convertidos para PNG (sem perda).
 */
export class LoadSourceImage {
  /** @param {{decoder: import('./ports.js').ImageDecoder}} deps */
  constructor({ decoder }) {
    this.decoder = decoder;
  }

  /** @param {{name:string, path?:string, bytes:Uint8Array}} file */
  async execute({ name, path = '', bytes }) {
    if (!bytes || !bytes.length) throw new DomainError('O arquivo está vazio.');

    let format = detectImageFormat(bytes);
    let data = bytes;
    if (needsConversion(format, bytes)) {
      try {
        data = await this.decoder.toOrientedPng(bytes);
      } catch {
        throw new DomainError('Não consegui abrir essa imagem. Tente um arquivo JPG ou PNG.');
      }
      format = ImageFormat.PNG;
    }

    const { widthPx, heightPx } = await this.decoder.measure(data, format);
    return createSourceImage({ name, path, bytes: data, format, widthPx, heightPx });
  }
}

function needsConversion(format, bytes) {
  if (format === ImageFormat.PNG) return false;
  if (format === ImageFormat.JPEG) return readJpegOrientation(bytes) !== NORMAL_ORIENTATION;
  return true;
}
