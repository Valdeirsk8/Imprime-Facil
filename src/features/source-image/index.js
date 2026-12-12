// API pública da feature (somente domínio e aplicação — sem adaptadores de plataforma).
export { LoadSourceImage } from './application/LoadSourceImage.js';
export { LoadSourceImages } from './application/LoadSourceImages.js';
export { PickSourceImages } from './application/PickSourceImages.js';
export * as ImageList from './domain/ImageList.js';
export { createSourceImage } from './domain/SourceImage.js';
export { ImageFormat, MIME_TYPES, SUPPORTED_EXTENSIONS, detectImageFormat, hasSupportedExtension } from './domain/ImageFormat.js';
export { assessPrintQuality, effectiveDpi, QualityLevel } from './domain/PrintQuality.js';
