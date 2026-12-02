import { ensure } from '../../../shared/domain/DomainError.js';
import { ImageFormat } from './ImageFormat.js';

/**
 * Imagem pronta para impressão: bytes em JPEG ou PNG (embutíveis sem recompressão)
 * já na orientação correta, com as dimensões em pixels.
 *
 * @typedef {{
 *   name:string, path:string, bytes:Uint8Array,
 *   format:'jpeg'|'png', widthPx:number, heightPx:number
 * }} SourceImage
 */

/** @returns {SourceImage} */
export function createSourceImage({ name, path = '', bytes, format, widthPx, heightPx }) {
  ensure(bytes && bytes.length > 0, 'A imagem está vazia.');
  ensure(format === ImageFormat.JPEG || format === ImageFormat.PNG, 'Formato de imagem não suportado para impressão.');
  ensure(Number.isInteger(widthPx) && widthPx > 0 && Number.isInteger(heightPx) && heightPx > 0,
    'Não foi possível ler as dimensões da imagem.');
  return Object.freeze({ name: name || 'imagem', path, bytes, format, widthPx, heightPx });
}
