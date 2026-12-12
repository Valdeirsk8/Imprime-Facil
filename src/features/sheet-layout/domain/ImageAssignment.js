// Qual imagem vai em cada espaço das folhas, quando o trabalho tem várias imagens.
import { ensure } from '../../../shared/domain/DomainError.js';

/**
 * Atribui as imagens aos espaços, na ordem das folhas e, dentro de cada folha, linha a
 * linha. As cópias de uma mesma imagem ficam juntas (A, A, B, B, C, C…): depois do corte
 * fica fácil separar, e frente e verso de um chaveiro saem lado a lado.
 *
 * @param {import('./LayoutPlanner.js').Slot[][]} sheets  espaços planejados para imageCount × copiesEach cópias
 * @param {number} imageCount
 * @param {number} copiesEach  cópias de cada imagem
 * @returns {Array<Array<import('./LayoutPlanner.js').Slot & {imageIndex:number}>>}
 */
export function assignImages(sheets, imageCount, copiesEach) {
  ensure(Number.isInteger(imageCount) && imageCount >= 1, 'Nenhuma imagem para distribuir.');
  ensure(Number.isInteger(copiesEach) && copiesEach >= 1, 'A quantidade de cópias precisa ser um número inteiro maior que zero.');
  const total = sheets.reduce((sum, slots) => sum + slots.length, 0);
  ensure(total === imageCount * copiesEach, 'A distribuição das cópias não confere com a quantidade pedida.');

  let next = 0;
  return Object.freeze(sheets.map((slots) => Object.freeze(slots.map((slot) => {
    const imageIndex = Math.floor(next / copiesEach);
    next += 1;
    return Object.freeze({ ...slot, imageIndex });
  }))));
}
