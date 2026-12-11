// Monta, a partir da visão da interface, o pedido enviado ao processo principal:
// o mesmo trabalho serve para gerar o PDF e para imprimir direto.
import { documentTitle, suggestFileName } from '../../../domain/DocumentName.js';
import { CopyShape } from '../../../../../shared/domain/CopyShape.js';

/** @returns {{fileName:string, nearPath?:string, job:object}} */
export function buildPrintRequest({ settings, image, layout, fitMode, copy, framing }) {
  const { quantity } = settings;
  const { widthCm, heightCm } = copy;
  const circle = copy.shape === CopyShape.CIRCLE;
  return {
    fileName: suggestFileName(image.name, widthCm, heightCm, quantity, circle),
    nearPath: image.path,
    job: {
      title: documentTitle(image.name, widthCm, heightCm, quantity, circle),
      image: { bytes: image.bytes, format: image.format, widthPx: image.widthPx, heightPx: image.heightPx },
      layout: { pageWidthMm: layout.pageWidthMm, pageHeightMm: layout.pageHeightMm, sheets: layout.sheets },
      fitMode,
      shape: copy.shape,
      cornerRadiusMm: copy.cornerRadiusMm,
      framing: { zoom: framing.zoom, offsetX: framing.offsetX, offsetY: framing.offsetY },
      cutMarks: settings.cutMarks,
    },
  };
}
