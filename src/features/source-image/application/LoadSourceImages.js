import { MAX_IMAGES, naturalOrder } from '../domain/ImageList.js';

const UNREADABLE = 'Não consegui abrir essa imagem.';

/**
 * Um arquivo a carregar: os bytes são lidos só quando chega a vez dele.
 * @typedef {{name:string, path?:string, read: () => Promise<Uint8Array>}} ImageFileSource
 */

/**
 * Resultado de um lote: as imagens que abriram (na ordem natural dos nomes), as que
 * falharam e quantas ficaram de fora por passar do limite.
 * @typedef {{
 *   loaded: import('./LoadSourceImage.js').LoadedImage[],
 *   failed: {name:string, message:string}[],
 *   skipped: number
 * }} LoadedBatch
 */

/**
 * Caso de uso: carregar várias imagens de uma vez (escolhidas no diálogo ou arrastadas).
 *  - ordem natural pelo nome ("2-Bruno" antes de "10-Ana");
 *  - no máximo `room` imagens; o excesso fica de fora e é informado;
 *  - poucas ao mesmo tempo (fotos de celular ocupam ~48 MB cada enquanto decodificam);
 *  - um arquivo que falha não impede os outros.
 */
export class LoadSourceImages {
  /**
   * @param {{
   *   loadSourceImage: import('./LoadSourceImage.js').LoadSourceImage,
   *   warn?: (message:string, error:unknown) => void
   * }} deps  warn: a causa técnica de cada arquivo que não abriu (a tela mostra só o nome)
   */
  constructor({ loadSourceImage, warn = () => {} }) {
    this.loadSourceImage = loadSourceImage;
    this.warn = warn;
  }

  /**
   * @param {ImageFileSource[]} files
   * @param {{room?:number, concurrency?:number, onProgress?:(done:number, total:number) => void}} [options]
   * @returns {Promise<LoadedBatch>}
   */
  async execute(files, { room = MAX_IMAGES, concurrency = 3, onProgress = () => {} } = {}) {
    const ordered = naturalOrder(files, (f) => f.name);
    const batch = ordered.slice(0, Math.max(0, room));
    const results = new Array(batch.length);
    let next = 0;
    let done = 0;
    if (batch.length) onProgress(0, batch.length);

    const worker = async () => {
      while (next < batch.length) {
        const index = next++;
        const file = batch[index];
        try {
          const bytes = await file.read();
          results[index] = { loaded: await this.loadSourceImage.execute({ name: file.name, path: file.path ?? '', bytes }) };
        } catch (error) {
          this.warn(`Não abriu ${file.name}.`, error);
          results[index] = { failed: { name: file.name, message: error?.name === 'DomainError' ? error.message : UNREADABLE } };
        }
        onProgress(++done, batch.length);
      }
    };
    const workers = Math.min(Math.max(1, Math.trunc(concurrency) || 1), batch.length);
    await Promise.all(Array.from({ length: workers }, worker));

    return {
      loaded: results.filter((r) => r.loaded).map((r) => r.loaded),
      failed: results.filter((r) => r.failed).map((r) => r.failed),
      skipped: ordered.length - batch.length,
    };
  }
}
