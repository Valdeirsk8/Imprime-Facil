// Preferências do usuário: valores padrão, saneamento e persistência.
import { FitMode, isFitMode } from '../../../shared/domain/FitMode.js';
import { CopyShape, isCopyShape, isCornerRadius } from '../../../shared/domain/CopyShape.js';
import { DEFAULT_PAPER_ID, Orientation, PAPERS } from '../../../features/sheet-layout/index.js';

export const DEFAULT_SETTINGS = Object.freeze({
  shape: CopyShape.RECTANGLE,
  roundedCorners: false,
  cornerRadiusMm: 3,
  widthCm: 10,
  heightCm: 10,
  lockAspect: true,
  fitMode: FitMode.COVER,
  quantity: 10,
  paperId: DEFAULT_PAPER_ID,
  orientation: Orientation.AUTO,
  marginMm: 5,
  gapMm: 0,
  allowRotation: true,
  cutMarks: true,
  lastPrinterName: '', // impressão direta: última impressora usada ('' = nenhuma)
});

const RULES = {
  shape: isCopyShape,
  roundedCorners: isBool,
  cornerRadiusMm: isCornerRadius,
  widthCm: (v) => isNum(v) && v >= 0.5 && v <= 100,
  heightCm: (v) => isNum(v) && v >= 0.5 && v <= 100,
  lockAspect: isBool,
  fitMode: isFitMode,
  quantity: (v) => Number.isInteger(v) && v >= 1 && v <= 9999,
  paperId: (v) => PAPERS.some((p) => p.id === v),
  orientation: (v) => Object.values(Orientation).includes(v),
  marginMm: (v) => isNum(v) && v >= 0 && v <= 40,
  gapMm: (v) => isNum(v) && v >= 0 && v <= 40,
  allowRotation: isBool,
  cutMarks: isBool,
  lastPrinterName: (v) => typeof v === 'string' && v.length <= 256,
};

function isNum(v) { return typeof v === 'number' && Number.isFinite(v); }
function isBool(v) { return typeof v === 'boolean'; }

/** Mantém só valores válidos; o resto volta ao padrão. */
export function sanitizeSettings(raw) {
  const out = { ...DEFAULT_SETTINGS };
  if (raw && typeof raw === 'object') {
    for (const [key, valid] of Object.entries(RULES)) if (valid(raw[key])) out[key] = raw[key];
  }
  return out;
}

const STORAGE_KEY = 'imprime-facil:settings:v2';

/** Repositório de preferências sobre um Storage (localStorage). */
export class SettingsRepository {
  /** @param {Storage} storage */
  constructor(storage) {
    this.storage = storage;
  }

  load() {
    try {
      return sanitizeSettings(JSON.parse(this.storage.getItem(STORAGE_KEY) || 'null'));
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  save(settings) {
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // armazenamento indisponível/cheio: preferências apenas não são lembradas
    }
  }
}
