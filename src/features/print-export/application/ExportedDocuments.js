/**
 * Registro (em memória) dos documentos exportados nesta sessão.
 * Só eles podem ser abertos/mostrados a pedido da interface.
 */
export class ExportedDocuments {
  #paths = new Set();

  add(path) {
    this.#paths.add(path);
  }

  has(path) {
    return this.#paths.has(path);
  }
}
