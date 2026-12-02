import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LoadSourceImage } from './LoadSourceImage.js';
import { PickSourceImage } from './PickSourceImage.js';
import { DomainError } from '../../../shared/domain/DomainError.js';
import { JPEG_40x20, JPEG_40x20_EXIF_ROTATED, PNG_40x20 } from '../../../shared/__fixtures__/images.js';

function fakeDecoder({ failConversion = false } = {}) {
  const calls = { toOrientedPng: 0 };
  return {
    calls,
    async measure(bytes, format) {
      return format === 'png' && bytes === CONVERTED ? { widthPx: 20, heightPx: 40 } : { widthPx: 40, heightPx: 20 };
    },
    async toOrientedPng() {
      calls.toOrientedPng++;
      if (failConversion) throw new Error('decode failed');
      return CONVERTED;
    },
  };
}
const CONVERTED = PNG_40x20.slice();

test('JPEG normal é mantido byte a byte (sem recompressão)', async () => {
  const decoder = fakeDecoder();
  const image = await new LoadSourceImage({ decoder }).execute({ name: 'a.jpg', path: 'C:/a.jpg', bytes: JPEG_40x20 });
  assert.equal(image.bytes, JPEG_40x20);
  assert.equal(image.format, 'jpeg');
  assert.equal(decoder.calls.toOrientedPng, 0);
  assert.deepEqual([image.widthPx, image.heightPx, image.path], [40, 20, 'C:/a.jpg']);
});

test('PNG é mantido byte a byte', async () => {
  const image = await new LoadSourceImage({ decoder: fakeDecoder() }).execute({ name: 'a.png', bytes: PNG_40x20 });
  assert.equal(image.bytes, PNG_40x20);
  assert.equal(image.format, 'png');
});

test('JPEG com rotação EXIF é convertido para PNG já girado', async () => {
  const decoder = fakeDecoder();
  const image = await new LoadSourceImage({ decoder }).execute({ name: 'foto.jpg', bytes: JPEG_40x20_EXIF_ROTATED });
  assert.equal(decoder.calls.toOrientedPng, 1);
  assert.equal(image.format, 'png');
  assert.deepEqual([image.widthPx, image.heightPx], [20, 40]);
});

test('outros formatos são convertidos para PNG', async () => {
  const decoder = fakeDecoder();
  const image = await new LoadSourceImage({ decoder }).execute({ name: 'a.webp', bytes: new Uint8Array([1, 2, 3, 4]) });
  assert.equal(decoder.calls.toOrientedPng, 1);
  assert.equal(image.format, 'png');
});

test('arquivo vazio ou ilegível gera DomainError', async () => {
  const load = new LoadSourceImage({ decoder: fakeDecoder({ failConversion: true }) });
  await assert.rejects(load.execute({ name: 'x', bytes: new Uint8Array() }), DomainError);
  await assert.rejects(load.execute({ name: 'x.txt', bytes: new Uint8Array([1, 2, 3]) }), DomainError);
});

test('PickSourceImage: cancelar retorna null; escolher carrega a imagem', async () => {
  const loadSourceImage = new LoadSourceImage({ decoder: fakeDecoder() });
  const cancelled = new PickSourceImage({ picker: { pick: async () => null }, loadSourceImage });
  assert.equal(await cancelled.execute(), null);

  const picked = new PickSourceImage({
    picker: { pick: async () => ({ name: 'a.png', path: 'C:/a.png', bytes: PNG_40x20 }) },
    loadSourceImage,
  });
  assert.equal((await picked.execute()).name, 'a.png');
});
