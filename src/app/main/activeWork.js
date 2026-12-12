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
    // os demais métodos continuam chamados no próprio objeto: com Object.create, eles
    // receberiam o embrulho como `this` e não enxergariam os campos privados (#campo)
    return new Proxy(target, {
      get(obj, name) {
        if (methods.includes(name)) return (...args) => run(() => obj[name](...args));
        const value = Reflect.get(obj, name, obj);
        return typeof value === 'function' && name !== 'constructor' ? value.bind(obj) : value;
      },
      set: (obj, name, value) => Reflect.set(obj, name, value, obj),
    });
  }

  return { run, track, isIdle: () => running === 0 };
}
