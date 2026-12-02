// Leitura da tag EXIF Orientation (0x0112) de um JPEG.
// 1 = normal; outros valores indicam que a foto precisa ser girada/espelhada para exibição.

export const NORMAL_ORIENTATION = 1;

export function readJpegOrientation(bytes) {
  let i = 2; // pula SOI (FFD8)
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) return NORMAL_ORIENTATION;
    const marker = bytes[i + 1];
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    if (marker === 0xe1 && isExifHeader(bytes, i + 4)) {
      return readOrientationFromTiff(bytes, i + 10);
    }
    if (marker === 0xda) return NORMAL_ORIENTATION; // início dos dados da imagem
    i += 2 + length;
  }
  return NORMAL_ORIENTATION;
}

function isExifHeader(b, o) {
  return b[o] === 0x45 && b[o + 1] === 0x78 && b[o + 2] === 0x69 && b[o + 3] === 0x66; // "Exif"
}

function readOrientationFromTiff(b, tiff) {
  const littleEndian = b[tiff] === 0x49; // "II"
  const u16 = (o) => (littleEndian ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1]);
  const u32 = (o) => (littleEndian
    ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0
    : ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0);

  const ifd = tiff + u32(tiff + 4);
  if (ifd + 2 > b.length) return NORMAL_ORIENTATION;
  const entries = u16(ifd);
  for (let k = 0; k < entries; k++) {
    const entry = ifd + 2 + k * 12;
    if (entry + 10 > b.length) break;
    if (u16(entry) === 0x0112) {
      const value = u16(entry + 8);
      return value >= 1 && value <= 8 ? value : NORMAL_ORIENTATION;
    }
  }
  return NORMAL_ORIENTATION;
}
