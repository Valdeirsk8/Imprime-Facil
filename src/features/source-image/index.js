// API pública da feature (somente domínio e aplicação — sem adaptadores de plataforma).
export { LoadSourceImage } from './application/LoadSourceImage.js';
export { PickSourceImage } from './application/PickSourceImage.js';
export { createSourceImage } from './domain/SourceImage.js';
export { ImageFormat, MIME_TYPES, SUPPORTED_EXTENSIONS, detectImageFormat, hasSupportedExtension } from './domain/ImageFormat.js';
export { assessPrintQuality, effectiveDpi, QualityLevel } from './domain/PrintQuality.js';
