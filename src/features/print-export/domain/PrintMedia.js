// Papel que será pedido ao driver da impressora para imprimir as folhas do trabalho.
//
// Regras (validadas no spike da issue #1):
//  - o tamanho vai sempre em retrato (lado menor × maior) com a orientação à parte:
//    pedir a folha "deitada" faz os drivers escolherem outro papel;
//  - o conteúdo nunca é reescalado: se o papel for um pouco maior, a folha sai centralizada;
//  - os papéis de foto do app são métricos, mas o papel fotográfico vendido é em polegadas.
//    Pedir 4×6 pol. faz o driver usar a forma nativa (ex.: HP_4X6_IN_10X15_CM) e as cópias
//    continuam no tamanho exato;
//  - o papel pedido nunca é menor que a folha: se fosse, o Chromium reduziria a escala.
//    Por isso a Foto 13×18 (127×178) não vira 5×7 pol. (127×177,8): ela já casa com esse
//    papel pela tolerância e vai no tamanho exato.
import { ensure } from '../../../shared/domain/DomainError.js';

/** Diferença máxima (mm) para considerar que um papel do driver é o mesmo da folha. */
export const MEDIA_TOLERANCE_MM = 1;

/** Abaixo disso a impressora pode cortar a borda (área não imprimível típica de ~3 mm). */
export const SMALL_MARGIN_MM = 4;

const INCH_EQUIVALENTS = Object.freeze([
  { metric: { shortMm: 100, longMm: 150 }, inch: { shortMm: 101.6, longMm: 152.4 } }, // Foto 10×15 → 4×6 pol.
]);

const EXACT_MM = 0.01;

/**
 * @param {{widthMm:number, heightMm:number}} page  folha do trabalho, já na orientação final
 * @param {{name:string, widthMm:number, heightMm:number}[]|null} papers
 *   papéis oferecidos pelo driver; null quando não foi possível consultá-los
 * @returns {{
 *   widthMm:number, heightMm:number, landscape:boolean,
 *   supported:boolean|null, paperName:string|null
 * }}
 *   widthMm × heightMm sempre em retrato. supported: o driver oferece esse papel
 *   (null = desconhecido). paperName: nome do papel no driver, quando encontrado.
 */
export function planPrintMedia(page, papers) {
  ensure(page && isPositive(page.widthMm) && isPositive(page.heightMm), 'Tamanho de folha inválido.');
  const shortMm = Math.min(page.widthMm, page.heightMm);
  const longMm = Math.max(page.widthMm, page.heightMm);
  const landscape = page.widthMm > page.heightMm;

  const equivalent = INCH_EQUIVALENTS.find((e) =>
    Math.abs(e.metric.shortMm - shortMm) <= EXACT_MM && Math.abs(e.metric.longMm - longMm) <= EXACT_MM);
  const fitsPage = (size) => size.shortMm >= shortMm - EXACT_MM && size.longMm >= longMm - EXACT_MM;
  const candidates = [equivalent?.inch, { shortMm, longMm }].filter((size) => size && fitsPage(size));

  const media = (size, supported, paperName) => Object.freeze({
    widthMm: size.shortMm, heightMm: size.longMm, landscape, supported, paperName,
  });

  if (!Array.isArray(papers)) return media(candidates[0], null, null);
  for (const size of candidates) {
    const paper = papers.find((p) => matches(p, size));
    if (paper) return media(size, true, paper.name);
  }
  return media(candidates[0], false, null);
}

/** A margem escolhida é pequena demais para a maioria das impressoras? */
export function isSmallMargin(marginMm) {
  return Number.isFinite(marginMm) && marginMm < SMALL_MARGIN_MM;
}

function matches(paper, size) {
  if (!paper || !isPositive(paper.widthMm) || !isPositive(paper.heightMm)) return false;
  return Math.abs(Math.min(paper.widthMm, paper.heightMm) - size.shortMm) <= MEDIA_TOLERANCE_MM
    && Math.abs(Math.max(paper.widthMm, paper.heightMm) - size.longMm) <= MEDIA_TOLERANCE_MM;
}

function isPositive(n) {
  return Number.isFinite(n) && n > 0;
}
