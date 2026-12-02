import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectImageFormat, hasSupportedExtension, ImageFormat } from './ImageFormat.js';
import { JPEG_40x20, PNG_40x20 } from '../../../shared/__fixtures__/images.js';

test('detecta formato pela assinatura dos bytes', () => {
  assert.equal(detectImageFormat(JPEG_40x20), ImageFormat.JPEG);
  assert.equal(detectImageFormat(PNG_40x20), ImageFormat.PNG);
  assert.equal(detectImageFormat(new TextEncoder().encode('GIF89a...')), ImageFormat.OTHER);
  assert.equal(detectImageFormat(new Uint8Array()), ImageFormat.OTHER);
});

test('extensões suportadas, sem diferenciar maiúsculas', () => {
  assert.ok(hasSupportedExtension('foto.JPG'));
  assert.ok(hasSupportedExtension('arte.webp'));
  assert.ok(!hasSupportedExtension('documento.pdf'));
});
