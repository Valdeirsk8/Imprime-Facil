/** Erro de regra de negócio. A mensagem é exibível ao usuário. */
export class DomainError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DomainError';
  }
}

export function ensure(condition, message) {
  if (!condition) throw new DomainError(message);
}
