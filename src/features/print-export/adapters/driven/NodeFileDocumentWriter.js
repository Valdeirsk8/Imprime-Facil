// Adaptador: grava o documento no sistema de arquivos.
import { writeFile } from 'node:fs/promises';

/** @implements {import('../../application/ports.js').DocumentWriter} */
export class NodeFileDocumentWriter {
  async write(path, bytes) {
    await writeFile(path, bytes);
  }
}
