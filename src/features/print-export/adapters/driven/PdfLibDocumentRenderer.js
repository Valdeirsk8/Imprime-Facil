// Adaptador: implementa PrintDocumentRenderer com a biblioteca pdf-lib.
// JPEG e PNG são embutidos com os bytes originais (sem recompressão) e uma única
// vez por documento; cada cópia apenas referencia o mesmo objeto de imagem.
import {
  PDFDocument, rgb,
  pushGraphicsState, popGraphicsState, concatTransformationMatrix,
  rectangle, clip, endPath,
} from 'pdf-lib';
import { mmToPt } from '../../../../shared/domain/units.js';
import { placeCopy } from '../../domain/CopyPlacement.js';
import { computeCutMarks } from '../../domain/CutMarks.js';

const CUT_MARK_COLOR = rgb(0.55, 0.55, 0.55);
const CUT_MARK_THICKNESS_PT = 0.35;

/** @implements {import('../../application/ports.js').PrintDocumentRenderer} */
export class PdfLibDocumentRenderer {
  /** @param {import('../../domain/PrintJob.js').PrintJob} job */
  async render(job) {
    const doc = await PDFDocument.create();
    doc.setTitle(job.title);
    doc.setCreator('Imprime Fácil');
    doc.setProducer('Imprime Fácil (pdf-lib)');

    const image = job.image.format === 'jpeg'
      ? await doc.embedJpg(job.image.bytes)
      : await doc.embedPng(job.image.bytes);
    const imagePx = { widthPx: job.image.widthPx, heightPx: job.image.heightPx };

    for (const slots of job.sheets) {
      const page = doc.addPage([mmToPt(job.page.widthMm), mmToPt(job.page.heightMm)]);
      for (const slot of slots) drawCopy(page, image, placeCopy(slot, job.page.heightMm, imagePx, job.fitMode));
      if (job.cutMarks) drawCutMarks(page, computeCutMarks(slots, job.page), job.page.heightMm);
    }
    return doc.save();
  }
}

function drawCopy(page, image, placement) {
  const [a, b, c, d, e, f] = placement.transform;
  page.pushOperators(
    pushGraphicsState(),
    concatTransformationMatrix(a, b, c, d, mmToPt(e), mmToPt(f)),
    rectangle(0, 0, mmToPt(placement.clip.width), mmToPt(placement.clip.height)),
    clip(),
    endPath(),
  );
  page.drawImage(image, {
    x: mmToPt(placement.image.x),
    y: mmToPt(placement.image.y),
    width: mmToPt(placement.image.width),
    height: mmToPt(placement.image.height),
  });
  page.pushOperators(popGraphicsState());
}

// marcas vêm com origem no topo-esquerdo; o PDF usa o canto inferior esquerdo
function drawCutMarks(page, marks, pageHeightMm) {
  for (const m of marks) {
    page.drawLine({
      start: { x: mmToPt(m.x1), y: mmToPt(pageHeightMm - m.y1) },
      end: { x: mmToPt(m.x2), y: mmToPt(pageHeightMm - m.y2) },
      thickness: CUT_MARK_THICKNESS_PT,
      color: CUT_MARK_COLOR,
    });
  }
}
