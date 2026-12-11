// Contador de trabalhos em andamento no processo principal (gerar PDF, imprimir,
// diálogos do Windows). "Atualizar agora" só fecha o app quando não há nenhum.

export function createActiveWork() {
  let running = 0;

  /** Executa `task` contando-a como trabalho em andamento até terminar (com sucesso ou erro). */
  async function run(task) {
    running += 1;
    try {
      return await task();
    } finally {
      running -= 1;
    }
  }

  /**
   * Envolve métodos de um objeto (caso de uso ou adaptador) para que cada chamada conte.
   * @template T
   * @param {T} target
   * @param {string[]} methods
   * @returns {T}
   */
  function track(target, methods) {
    const wrapped = Object.create(target);
    for (const name of methods) wrapped[name] = (...args) => run(() => target[name](...args));
    return wrapped;
  }

  return { run, track, isIdle: () => running === 0 };
}
