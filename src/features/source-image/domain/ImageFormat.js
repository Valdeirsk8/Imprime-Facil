// Formatos que podem ser embutidos no PDF sem recompressão.
export const ImageFormat = Object.freeze({
  JPEG: 'jpeg',
  PNG: 'png',
  OTHER: 'other',
});

export const MIME_TYPES = Object.freeze({
  [ImageFormat.JPEG]: 'image/jpeg',
  [ImageFormat.PNG]: 'image/png',
});

/** Extensões aceitas na escolha/arraste de arquivos. */
export const SUPPORTED_EXTENSIONS = Object.freeze(['jpg', 'jpeg', 'jfif', 'png', 'webp', 'bmp', 'gif', 'avif']);

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Detecta o formato pela assinatura dos bytes (não pela extensão). */
export function detectImageFormat(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return ImageFormat.JPEG;
  if (bytes.length >= 8 && PNG_SIGNATURE.every((b, i) => bytes[i] === b)) return ImageFormat.PNG;
  return ImageFormat.OTHER;
}

export function hasSupportedExtension(fileName) {
  const ext = String(fileName).split('.').pop().toLowerCase();
  return SUPPORTED_EXTENSIONS.includes(ext);
}
