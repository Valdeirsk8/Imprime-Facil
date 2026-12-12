import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LoadSourceImage } from './LoadSourceImage.js';
import { PickSourceImage } from './PickSourceImage.js';
import { DomainError } from '../../../shared/domain/DomainError.js';
import { JPEG_40x20, JPEG_40x20_EXIF_ROTATED, PNG_40x20 } from '../../../shared/__fixtures__/images.js';

/**
 * Decodificador falso: "decodifica" para o tamanho pedido (girado quando applyOrientation)
 * e devolve bytes marcados com o formato gravado.
 */
function fakeDecoder({ size = [40, 20], failOpen = false, failEncode = false, failEncodeAt = -1 } = {}) {
  const calls = { open: [], encode: [], closed: 0 };
  return {
    calls,
    async open(bytes, { applyOrientation }) {
      calls.open.push({ bytes, applyOrientation });
      if (failOpen) throw new Error('decode failed');
      const [w, h] = applyOrientation ? [size[1], size[0]] : size;
      return {
        widthPx: w,
        heightPx: h,
        async encode(options) {
          calls.encode.push(options);
          if (failEncode || calls.encode.length - 1 === failEncodeAt) throw new Error('encode failed');
          return new TextEncoder().encode(`${options.mime}@${options.widthPx ?? w}x${options.heightPx ?? h}`);
        },
        close: () => { calls.closed++; },
      };
    },
  };
}
const text = (bytes) => new TextDecoder().decode(bytes);

test('JPEG normal é mantido byte a byte (sem recompressão)', async () => {
  const decoder = fakeDecoder();
  const { image, preview } = await new LoadSourceImage({ decoder }).execute({ name: 'a.jpg', path: 'C:/a.jpg', bytes: JPEG_40x20 });
  assert.equal(image.bytes, JPEG_40x20);
  assert.equal(image.format, 'jpeg');
  assert.deepEqual([image.widthPx, image.heightPx, image.path], [40, 20, 'C:/a.jpg']);
  assert.equal(decoder.calls.open[0].applyOrientation, false, 'os pixels como o PDF vai desenhar');
  assert.deepEqual(decoder.calls.encode, []);
  assert.equal(preview, null, 'imagem pequena dispensa prévia');
  assert.equal(decoder.calls.closed, 1);
});

test('PNG é mantido byte a byte', async () => {
  const { image } = await new LoadSourceImage({ decoder: fakeDecoder() }).execute({ name: 'a.png', bytes: PNG_40x20 });
  assert.equal(image.bytes, PNG_40x20);
  assert.equal(image.format, 'png');
});

test('JPEG com rotação EXIF é girado e gravado de novo em JPEG de alta qualidade (não em PNG)', async () => {
  const decoder = fakeDecoder();
  const { image } = await new LoadSourceImage({ decoder }).execute({ name: 'foto.jpg', bytes: JPEG_40x20_EXIF_ROTATED });
  assert.equal(decoder.calls.open[0].applyOrientation, true);
  assert.deepEqual(decoder.calls.encode, [{ mime: 'image/jpeg', quality: 0.95 }]);
  assert.equal(image.format, 'jpeg');
  assert.equal(text(image.bytes), 'image/jpeg@20x40');
  assert.deepEqual([image.widthPx, image.heightPx], [20, 40], 'medidas já na orientação certa');
});

test('outros formatos são convertidos para PNG (sem perda)', async () => {
  const decoder = fakeDecoder();
  const { image } = await new LoadSourceImage({ decoder }).execute({ name: 'a.webp', bytes: new Uint8Array([1, 2, 3, 4]) });
  assert.equal(decoder.calls.open[0].applyOrientation, true);
  assert.deepEqual(decoder.calls.encode, [{ mime: 'image/png' }]);
  assert.equal(image.format, 'png');
});

test('imagem grande ganha prévia reduzida: JPEG para JPEG, WebP para PNG', async () => {
  const jpeg = await new LoadSourceImage({ decoder: fakeDecoder({ size: [4000, 3000] }) })
    .execute({ name: 'foto.jpg', bytes: JPEG_40x20 });
  assert.equal(jpeg.image.bytes, JPEG_40x20, 'a impressão continua com a imagem original');
  assert.deepEqual([jpeg.image.widthPx, jpeg.image.heightPx], [4000, 3000]);
  assert.equal(jpeg.preview.mime, 'image/jpeg');
  assert.equal(text(jpeg.preview.bytes), 'image/jpeg@1600x1200');

  const decoder = fakeDecoder({ size: [1000, 3200] });
  const png = await new LoadSourceImage({ decoder }).execute({ name: 'logo.png', bytes: PNG_40x20 });
  assert.equal(png.preview.mime, 'image/webp');
  assert.deepEqual(decoder.calls.encode, [{ mime: 'image/webp', quality: 0.9, widthPx: 500, heightPx: 1600 }]);
});

test('falha ao gerar a prévia não impede abrir a imagem', async () => {
  const decoder = fakeDecoder({ size: [4000, 3000], failEncode: true });
  const { image, preview } = await new LoadSourceImage({ decoder }).execute({ name: 'foto.jpg', bytes: JPEG_40x20 });
  assert.equal(image.bytes, JPEG_40x20);
  assert.equal(preview, null);
  assert.equal(decoder.calls.closed, 1);
});

test('foto grande com rotação EXIF: o mesmo bitmap gera o JPEG girado e a prévia', async () => {
  const decoder = fakeDecoder({ size: [4000, 3000] });
  const { image, preview } = await new LoadSourceImage({ decoder }).execute({ name: 'celular.jpg', bytes: JPEG_40x20_EXIF_ROTATED });
  assert.equal(decoder.calls.open.length, 1, 'decodifica uma única vez');
  assert.equal(decoder.calls.open[0].applyOrientation, true);
  assert.deepEqual(decoder.calls.encode, [
    { mime: 'image/jpeg', quality: 0.95 },
    { mime: 'image/jpeg', quality: 0.9, widthPx: 1200, heightPx: 1600 },
  ]);
  assert.deepEqual([image.format, image.widthPx, image.heightPx], ['jpeg', 3000, 4000]);
  assert.equal(text(image.bytes), 'image/jpeg@3000x4000');
  assert.equal(text(preview.bytes), 'image/jpeg@1200x1600');
  assert.equal(decoder.calls.closed, 1);
});

test('WEBP grande: PNG para imprimir e prévia em WebP', async () => {
  const decoder = fakeDecoder({ size: [4000, 3000] });
  const { image, preview } = await new LoadSourceImage({ decoder }).execute({ name: 'arte.webp', bytes: new Uint8Array([1, 2, 3]) });
  assert.deepEqual(decoder.calls.encode, [
    { mime: 'image/png' },
    { mime: 'image/webp', quality: 0.9, widthPx: 1200, heightPx: 1600 }, // o falso gira ao aplicar a orientação
  ]);
  assert.equal(image.format, 'png');
  assert.equal(preview.mime, 'image/webp');
});

test('prévia que falha depois da conversão: a imagem convertida abre, sem prévia, e a falha é avisada', async () => {
  const decoder = fakeDecoder({ size: [4000, 3000], failEncodeAt: 1 });
  const warnings = [];
  const { image, preview } = await new LoadSourceImage({ decoder, warn: (...args) => warnings.push(args) })
    .execute({ name: 'celular.jpg', bytes: JPEG_40x20_EXIF_ROTATED });
  assert.equal(text(image.bytes), 'image/jpeg@3000x4000');
  assert.equal(preview, null);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0][0], /celular\.jpg/);
  assert.equal(warnings[0][1].message, 'encode failed');
  assert.equal(decoder.calls.closed, 1);
});

test('arquivo vazio, ilegível ou que não converte gera DomainError (e libera o bitmap)', async () => {
  const unreadable = new LoadSourceImage({ decoder: fakeDecoder({ failOpen: true }) });
  await assert.rejects(unreadable.execute({ name: 'x', bytes: new Uint8Array() }), DomainError);
  await assert.rejects(unreadable.execute({ name: 'x.txt', bytes: new Uint8Array([1, 2, 3]) }), DomainError);

  const decoder = fakeDecoder({ failEncode: true });
  await assert.rejects(new LoadSourceImage({ decoder }).execute({ name: 'a.webp', bytes: new Uint8Array([1, 2]) }),
    (error) => error instanceof DomainError && error.cause?.message === 'encode failed', 'guarda a causa para o console');
  assert.equal(decoder.calls.closed, 1);
});

test('PickSourceImage: cancelar retorna null; escolher carrega a imagem', async () => {
  const loadSourceImage = new LoadSourceImage({ decoder: fakeDecoder() });
  const cancelled = new PickSourceImage({ picker: { pick: async () => null }, loadSourceImage });
  assert.equal(await cancelled.execute(), null);

  const picked = new PickSourceImage({
    picker: { pick: async () => ({ name: 'a.png', path: 'C:/a.png', bytes: PNG_40x20 }) },
    loadSourceImage,
  });
  assert.equal((await picked.execute()).image.name, 'a.png');
});
