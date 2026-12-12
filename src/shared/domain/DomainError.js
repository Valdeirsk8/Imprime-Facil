/** Erro de regra de negócio. A mensagem é exibível ao usuário. */
export class DomainError extends Error {
  /** @param {string} message @param {{cause?: unknown}} [options] causa técnica, para o console */
  constructor(message, options) {
    super(message, options);
    this.name = 'DomainError';
  }
}

export function ensure(condition, message) {
  if (!condition) throw new DomainError(message);
}
