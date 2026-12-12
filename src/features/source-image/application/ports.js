// Portas (interfaces) que a feature precisa do mundo externo.
// Implementações ficam em ../adapters/driven.

/**
 * Imagem decodificada (um bitmap em memória). Precisa ser fechada com close().
 * @typedef {object} DecodedImage
 * @property {number} widthPx
 * @property {number} heightPx
 * @property {(options:{mime:string, quality?:number, widthPx?:number, heightPx?:number}) => Promise<Uint8Array>} encode
 *   Grava o bitmap no formato pedido, opcionalmente reduzido para widthPx × heightPx.
 * @property {() => void} close
 */

/**
 * Decodifica imagens (implementado com APIs de navegador/canvas).
 * @typedef {object} ImageDecoder
 * @property {(bytes:Uint8Array, options:{applyOrientation:boolean}) => Promise<DecodedImage>} open
 *   Decodifica uma única vez. Com applyOrientation, aplica a rotação EXIF; sem ela, usa os
 *   pixels como estão gravados (como o PDF os desenha).
 */

/**
 * Permite ao usuário escolher um arquivo de imagem.
 * @typedef {object} ImageFilePicker
 * @property {() => Promise<{name:string, path:string, bytes:Uint8Array} | null>} pick
 *   null quando o usuário cancela.
 */

export {};
