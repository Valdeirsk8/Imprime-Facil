import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NORMAL_ORIENTATION, readJpegOrientation } from './ExifOrientation.js';
import { JPEG_40x20, JPEG_40x20_EXIF_ROTATED } from '../../../shared/__fixtures__/images.js';

test('JPEG sem EXIF tem orientação normal', () => {
  assert.equal(readJpegOrientation(JPEG_40x20), NORMAL_ORIENTATION);
});

test('lê a orientação EXIF de um JPEG girado', () => {
  assert.equal(readJpegOrientation(JPEG_40x20_EXIF_ROTATED), 6);
});

test('dados truncados ou inválidos não quebram a leitura', () => {
  assert.equal(readJpegOrientation(JPEG_40x20_EXIF_ROTATED.slice(0, 40)), NORMAL_ORIENTATION);
  assert.equal(readJpegOrientation(new Uint8Array([0xff, 0xd8, 0x00, 0x00])), NORMAL_ORIENTATION);
});
