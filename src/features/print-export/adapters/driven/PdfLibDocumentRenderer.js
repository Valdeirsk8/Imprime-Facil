// Adaptador: implementa PrintDocumentRenderer com a biblioteca pdf-lib.
// JPEG e PNG são embutidos com os bytes originais (sem recompressão) e uma única
// vez por documento; cada cópia apenas referencia o objeto da sua imagem.
// Com várias imagens, elas são embutidas uma de cada vez (nunca todas ao mesmo tempo),
// para não multiplicar o pico de memória.
//
// O pdf-lib só é carregado (import dinâmico) na primeira geração de PDF: o processo
// principal importa este adaptador antes de abrir a janela, e carregar o pdf-lib ali
// atrasava a abertura do app em ~250 ms (#3).
import { mmToPt } from '../../../../shared/domain/units.js';
import { placeCopy } from '../../domain/CopyPlacement.js';
import { computeCutMarks } from '../../domain/CutMarks.js';

const CUT_MARK_GRAY = 0.55;
const CUT_MARK_THICKNESS_PT = 0.35;

/** @implements {import('../../application/ports.js').PrintDocumentRenderer} */
export class PdfLibDocumentRenderer {
  /** @param {import('../../domain/PrintJob.js').PrintJob} job */
  async render(job) {
    const pdf = await loadPdfLib();
    const doc = await pdf.PDFDocument.create();
    doc.setTitle(job.title);
    doc.setCreator('Imprime Fácil');
    doc.setProducer('Imprime Fácil (pdf-lib)');

    // cada imagem é embutida na primeira cópia que a usa
    const embedded = new Map();
    const embed = async (index) => {
      if (!embedded.has(index)) {
        const { bytes, format } = job.images[index];
        embedded.set(index, format === 'jpeg' ? await doc.embedJpg(bytes) : await doc.embedPng(bytes));
      }
      return embedded.get(index);
    };

    for (const slots of job.sheets) {
      const page = doc.addPage([mmToPt(job.page.widthMm), mmToPt(job.page.heightMm)]);
      for (const slot of slots) {
        const source = job.images[slot.imageIndex];
        const placement = placeCopy(slot, job.page.heightMm, source, job.fitMode, {
          shape: job.shape, cornerRadiusMm: job.cornerRadiusMm, framing: source.framing,
        });
        drawCopy(pdf, page, await embed(slot.imageIndex), placement);
      }
      if (job.cutMarks) drawCutMarks(pdf, page, computeCutMarks(slots, job.page), job.page.heightMm);
    }
    return doc.save();
  }
}

let loading = null;

/** Carrega o pdf-lib uma única vez. Uma falha não fica guardada: a próxima geração tenta de novo. */
function loadPdfLib() {
  loading ??= import('pdf-lib').catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
}

function drawCopy(pdf, page, image, placement) {
  const [a, b, c, d, e, f] = placement.transform;
  page.pushOperators(
    pdf.pushGraphicsState(),
    pdf.concatTransformationMatrix(a, b, c, d, mmToPt(e), mmToPt(f)),
    ...outlineOperators(pdf, placement.outline),
    pdf.clip(),
    pdf.endPath(),
  );
  page.drawImage(image, {
    x: mmToPt(placement.image.x),
    y: mmToPt(placement.image.y),
    width: mmToPt(placement.image.width),
    height: mmToPt(placement.image.height),
  });
  page.pushOperators(pdf.popGraphicsState());
}

// contorno em mm (origem inferior esquerda da cópia) → operadores de caminho do PDF
function outlineOperators(pdf, outline) {
  return outline.map((cmd) => {
    switch (cmd.op) {
      case 'M': return pdf.moveTo(mmToPt(cmd.x), mmToPt(cmd.y));
      case 'L': return pdf.lineTo(mmToPt(cmd.x), mmToPt(cmd.y));
      case 'C': return pdf.appendBezierCurve(
        mmToPt(cmd.x1), mmToPt(cmd.y1), mmToPt(cmd.x2), mmToPt(cmd.y2), mmToPt(cmd.x), mmToPt(cmd.y),
      );
      case 'Z': return pdf.closePath();
      default: throw new Error(`Comando de contorno desconhecido: ${cmd.op}`);
    }
  });
}

// marcas vêm com origem no topo-esquerdo; o PDF usa o canto inferior esquerdo
function drawCutMarks(pdf, page, marks, pageHeightMm) {
  const color = pdf.rgb(CUT_MARK_GRAY, CUT_MARK_GRAY, CUT_MARK_GRAY);
  for (const m of marks) {
    page.drawLine({
      start: { x: mmToPt(m.x1), y: mmToPt(pageHeightMm - m.y1) },
      end: { x: mmToPt(m.x2), y: mmToPt(pageHeightMm - m.y2) },
      thickness: CUT_MARK_THICKNESS_PT,
      color,
    });
  }
}
