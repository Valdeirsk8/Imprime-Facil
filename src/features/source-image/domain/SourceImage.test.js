import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSourceImage } from './SourceImage.js';
import { DomainError } from '../../../shared/domain/DomainError.js';

const valid = { name: 'a.png', bytes: new Uint8Array([1]), format: 'png', widthPx: 10, heightPx: 5 };

test('cria uma imagem imutável', () => {
  const image = createSourceImage(valid);
  assert.ok(Object.isFrozen(image));
  assert.equal(image.path, '');
});

test('rejeita dados inválidos', () => {
  assert.throws(() => createSourceImage({ ...valid, bytes: new Uint8Array() }), DomainError);
  assert.throws(() => createSourceImage({ ...valid, format: 'gif' }), DomainError);
  assert.throws(() => createSourceImage({ ...valid, widthPx: 0 }), DomainError);
});
