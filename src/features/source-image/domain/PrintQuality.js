// Qualidade de impressão: quantos pixels da imagem caem em cada polegada do papel.
import { FitMode } from '../../../shared/domain/FitMode.js';
import { MM_PER_INCH } from '../../../shared/domain/units.js';

export const QualityLevel = Object.freeze({
  GREAT: 'great',
  GOOD: 'good',
  OK: 'ok',
  LOW: 'low',
});

const THRESHOLDS = [
  { minDpi: 300, level: QualityLevel.GREAT, label: 'Qualidade excelente' },
  { minDpi: 200, level: QualityLevel.GOOD, label: 'Qualidade boa' },
  { minDpi: 150, level: QualityLevel.OK, label: 'Qualidade aceitável' },
  { minDpi: 0, level: QualityLevel.LOW, label: 'Pode sair borrada' },
];

/**
 * DPI efetivo da imagem impressa numa cópia de widthMm × heightMm.
 * COVER/STRETCH: vale o eixo mais ampliado. CONTAIN: a imagem inteira cabe pelo eixo limitante.
 */
export function effectiveDpi(image, copy, fitMode) {
  const mmPerPxX = copy.widthMm / image.widthPx;
  const mmPerPxY = copy.heightMm / image.heightPx;
  const mmPerPx = fitMode === FitMode.CONTAIN ? Math.min(mmPerPxX, mmPerPxY) : Math.max(mmPerPxX, mmPerPxY);
  return MM_PER_INCH / mmPerPx;
}

/** @returns {{dpi:number, level:string, label:string}} */
export function assessPrintQuality(image, copy, fitMode) {
  const dpi = Math.round(effectiveDpi(image, copy, fitMode));
  const { level, label } = THRESHOLDS.find((t) => dpi >= t.minDpi);
  return Object.freeze({ dpi, level, label });
}
