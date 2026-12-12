/**
 * Caso de uso: o usuário escolhe um arquivo e ele é carregado (imagem + prévia).
 * Retorna null se a escolha for cancelada.
 */
export class PickSourceImage {
  /**
   * @param {{
   *   picker: import('./ports.js').ImageFilePicker,
   *   loadSourceImage: import('./LoadSourceImage.js').LoadSourceImage
   * }} deps
   */
  constructor({ picker, loadSourceImage }) {
    this.picker = picker;
    this.loadSourceImage = loadSourceImage;
  }

  /** @returns {Promise<import('./LoadSourceImage.js').LoadedImage | null>} */
  async execute() {
    const file = await this.picker.pick();
    return file ? this.loadSourceImage.execute(file) : null;
  }
}
