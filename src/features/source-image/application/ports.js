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
 * Arquivo escolhido no diálogo. Os bytes ficam no processo principal até serem pedidos
 * (um por vez), e só arquivos escolhidos pelo usuário podem ser lidos.
 * @typedef {{token:string, name:string, path:string}} PickedFile
 */

/**
 * Permite ao usuário escolher arquivos de imagem (um ou vários).
 * @typedef {object} ImageFilePicker
 * @property {() => Promise<PickedFile[] | null>} pick  null quando o usuário cancela.
 * @property {(token:string) => Promise<Uint8Array>} read  lê um arquivo escolhido (uma única vez).
 */

export {};
