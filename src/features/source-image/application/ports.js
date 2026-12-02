// Portas (interfaces) que a feature precisa do mundo externo.
// Implementações ficam em ../adapters/driven.

/**
 * Decodifica imagens (implementado com APIs de navegador/canvas).
 * @typedef {object} ImageDecoder
 * @property {(bytes:Uint8Array, format:string) => Promise<{widthPx:number,heightPx:number}>} measure
 * @property {(bytes:Uint8Array) => Promise<Uint8Array>} toOrientedPng
 *   Converte para PNG (sem perda) aplicando a orientação EXIF.
 */

/**
 * Permite ao usuário escolher um arquivo de imagem.
 * @typedef {object} ImageFilePicker
 * @property {() => Promise<{name:string, path:string, bytes:Uint8Array} | null>} pick
 *   null quando o usuário cancela.
 */

export {};
