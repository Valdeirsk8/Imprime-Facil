import { DomainError } from '../../../shared/domain/DomainError.js';

export const Orientation = Object.freeze({
  AUTO: 'auto',
  PORTRAIT: 'portrait',
  LANDSCAPE: 'landscape',
});

/** Catálogo de papéis (medidas em mm, sempre em retrato). */
export const PAPERS = Object.freeze([
  { id: 'A4', name: 'A4 · 21×29,7', widthMm: 210, heightMm: 297 },
  { id: 'A3', name: 'A3 · 29,7×42', widthMm: 297, heightMm: 420 },
  { id: 'A5', name: 'A5 · 14,8×21', widthMm: 148, heightMm: 210 },
  { id: 'Letter', name: 'Carta · 21,6×27,9', widthMm: 215.9, heightMm: 279.4 },
  { id: 'Legal', name: 'Ofício · 21,6×35,6', widthMm: 215.9, heightMm: 355.6 },
  { id: 'P10x15', name: 'Foto 10×15', widthMm: 100, heightMm: 150 },
  { id: 'P13x18', name: 'Foto 13×18', widthMm: 127, heightMm: 178 },
].map(Object.freeze));

export const DEFAULT_PAPER_ID = 'A4';

export function findPaper(id) {
  const paper = PAPERS.find((p) => p.id === id);
  if (!paper) throw new DomainError(`Papel desconhecido: ${id}`);
  return paper;
}

/** Dimensões da folha numa orientação concreta (retrato ou paisagem). */
export function orientPaper(paper, orientation) {
  return orientation === Orientation.LANDSCAPE
    ? { widthMm: paper.heightMm, heightMm: paper.widthMm, orientation }
    : { widthMm: paper.widthMm, heightMm: paper.heightMm, orientation: Orientation.PORTRAIT };
}

/** Orientações a testar para uma escolha do usuário. */
export function candidateOrientations(orientation) {
  return orientation === Orientation.AUTO
    ? [Orientation.PORTRAIT, Orientation.LANDSCAPE]
    : [orientation];
}
