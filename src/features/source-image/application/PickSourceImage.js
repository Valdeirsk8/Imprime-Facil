/**
 * Caso de uso: o usuário escolhe um arquivo e ele é carregado como SourceImage.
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

  async execute() {
    const file = await this.picker.pick();
    return file ? this.loadSourceImage.execute(file) : null;
  }
}
