/**
 * Caso de uso: o usuário escolhe uma ou várias imagens no diálogo e elas são carregadas.
 * Os bytes de cada arquivo só atravessam para a interface quando chega a vez dele.
 * Retorna null se a escolha for cancelada.
 */
export class PickSourceImages {
  /**
   * @param {{
   *   picker: import('./ports.js').ImageFilePicker,
   *   loadSourceImages: import('./LoadSourceImages.js').LoadSourceImages
   * }} deps
   */
  constructor({ picker, loadSourceImages }) {
    this.picker = picker;
    this.loadSourceImages = loadSourceImages;
  }

  /**
   * @param {Parameters<import('./LoadSourceImages.js').LoadSourceImages['execute']>[1]} [options]
   * @returns {Promise<import('./LoadSourceImages.js').LoadedBatch | null>}
   */
  async execute(options) {
    const picked = await this.picker.pick();
    if (!picked) return null;
    const files = picked.map(({ token, name, path }) => ({ name, path, read: () => this.picker.read(token) }));
    return this.loadSourceImages.execute(files, options);
  }
}
