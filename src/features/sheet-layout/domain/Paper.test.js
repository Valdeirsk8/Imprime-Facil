import { test } from 'node:test';
import assert from 'node:assert/strict';
import { candidateOrientations, findPaper, Orientation, orientPaper } from './Paper.js';
import { DomainError } from '../../../shared/domain/DomainError.js';

test('encontra papéis do catálogo e rejeita desconhecidos', () => {
  assert.equal(findPaper('A4').widthMm, 210);
  assert.throws(() => findPaper('A0'), DomainError);
});

test('orientPaper troca as dimensões em paisagem', () => {
  assert.deepEqual(orientPaper(findPaper('A4'), Orientation.LANDSCAPE),
    { widthMm: 297, heightMm: 210, orientation: Orientation.LANDSCAPE });
  assert.deepEqual(orientPaper(findPaper('A4'), Orientation.PORTRAIT),
    { widthMm: 210, heightMm: 297, orientation: Orientation.PORTRAIT });
});

test('automática testa retrato e paisagem', () => {
  assert.deepEqual(candidateOrientations(Orientation.AUTO), [Orientation.PORTRAIT, Orientation.LANDSCAPE]);
  assert.deepEqual(candidateOrientations(Orientation.LANDSCAPE), [Orientation.LANDSCAPE]);
});
