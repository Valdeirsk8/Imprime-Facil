// Monta, a partir da visão da interface, o pedido enviado ao processo principal:
// o mesmo trabalho serve para gerar o PDF e para imprimir direto.
import { documentTitle, suggestFileName } from '../../../domain/DocumentName.js';
import { CopyShape } from '../../../../../shared/domain/CopyShape.js';
import { assignImages } from '../../../../sheet-layout/index.js';

/**
 * @param {{
 *   settings:{cutMarks:boolean},
 *   layout:{pageWidthMm:number, pageHeightMm:number, sheets:object[][]},
 *   fitMode:string,
 *   copy:{shape:string, widthCm:number, heightCm:number, cornerRadiusMm:number},
 *   printImages:{image:import('../../../../source-image/domain/SourceImage.js').SourceImage, framing:object}[],
 *   copiesEach:number,
 * }} view  printImages: as imagens do trabalho, na ordem; copiesEach: cópias de cada uma
 * @returns {{fileName:string, nearPath:string, job:object}}
 */
export function buildPrintRequest({ settings, layout, fitMode, copy, printImages, copiesEach }) {
  const naming = {
    imageName: printImages[0].image.name,
    imageCount: printImages.length,
    widthCm: copy.widthCm,
    heightCm: copy.heightCm,
    quantity: printImages.length * copiesEach,
    circle: copy.shape === CopyShape.CIRCLE,
  };
  return {
    fileName: suggestFileName(naming),
    // "Salvar como" abre na pasta da primeira imagem que veio do disco
    nearPath: printImages.find((p) => p.image.path)?.image.path ?? '',
    job: {
      title: documentTitle(naming),
      images: printImages.map(({ image, framing }) => ({
        bytes: image.bytes,
        format: image.format,
        widthPx: image.widthPx,
        heightPx: image.heightPx,
        framing: { zoom: framing.zoom, offsetX: framing.offsetX, offsetY: framing.offsetY },
      })),
      layout: {
        pageWidthMm: layout.pageWidthMm,
        pageHeightMm: layout.pageHeightMm,
        sheets: assignImages(layout.sheets, printImages.length, copiesEach),
      },
      fitMode,
      shape: copy.shape,
      cornerRadiusMm: copy.cornerRadiusMm,
      cutMarks: settings.cutMarks,
    },
  };
}
