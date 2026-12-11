import { ensure } from '../../../shared/domain/DomainError.js';

/** Nomes de impressora do Windows têm no máximo 220 caracteres; a folga cobre outros sistemas. */
const MAX_PRINTER_NAME = 256;

/**
 * Opções de uma impressão direta. Chegam pela fronteira IPC, portanto são validadas aqui.
 * @returns {{printerName:string}}
 */
export function createPrintOptions({ printerName } = {}) {
  ensure(typeof printerName === 'string' && printerName.trim().length > 0 && printerName.length <= MAX_PRINTER_NAME,
    'Escolha uma impressora.');
  return Object.freeze({ printerName });
}
