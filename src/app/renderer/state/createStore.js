/**
 * Store mínimo e observável para o estado da interface.
 * update() aceita um patch parcial ou uma função (estado) => novo estado.
 */
export function createStore(initialState) {
  let state = initialState;
  const listeners = new Set();

  return {
    getState: () => state,
    update(change) {
      state = typeof change === 'function' ? change(state) : { ...state, ...change };
      listeners.forEach((listener) => listener(state));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
