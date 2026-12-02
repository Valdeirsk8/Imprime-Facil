import { cmToMm } from '../../../shared/domain/units.js';
import { findPaper } from '../domain/Paper.js';
import { planLayout } from '../domain/LayoutPlanner.js';

/**
 * Caso de uso: planejar as folhas a partir das configurações do usuário
 * (tamanho em cm, papel por id). Traduz o pedido para o modelo do domínio.
 *
 * @param {{
 *   paperId:string, orientation:string, widthCm:number, heightCm:number,
 *   marginMm:number, gapMm:number, allowRotation:boolean, quantity:number
 * }} request
 */
export function planSheetLayout(request) {
  return planLayout({
    paper: findPaper(request.paperId),
    orientation: request.orientation,
    copyWidthMm: cmToMm(request.widthCm),
    copyHeightMm: cmToMm(request.heightCm),
    marginMm: request.marginMm,
    gapMm: request.gapMm,
    allowRotation: request.allowRotation,
    quantity: request.quantity,
  });
}
