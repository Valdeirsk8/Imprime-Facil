// Conversões de unidades usadas em todo o domínio.
// Convenção: o domínio trabalha em milímetros; centímetros só na borda (UI).

export const MM_PER_INCH = 25.4;
export const PT_PER_INCH = 72;

export const cmToMm = (cm) => cm * 10;
export const mmToPt = (mm) => (mm * PT_PER_INCH) / MM_PER_INCH;

/** Arredonda para 2 casas (precisão usada nas medidas em cm). */
export const round2 = (value) => Math.round(value * 100) / 100;
