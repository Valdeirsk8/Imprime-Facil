import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MEDIA_TOLERANCE_MM, isSmallMargin, planPrintMedia } from './PrintMedia.js';
import { createPrintOptions } from './PrintOptions.js';
import { DomainError } from '../../../shared/domain/DomainError.js';

// papéis como o driver da HP informa (centésimos de polegada convertidos para mm)
const HP = [
  { name: 'A4', widthMm: 210.06, heightMm: 296.93 },
  { name: '4x6pol./10x15cm', widthMm: 101.6, heightMm: 152.4 },
  { name: '5x7pol./13x18cm', widthMm: 127, heightMm: 177.8 },
];
const PDF_ONLY_A4 = [{ name: 'A4', widthMm: 210.06, heightMm: 296.93 }, { name: 'Letter', widthMm: 215.9, heightMm: 279.4 }];

test('A4 em retrato: tamanho do driver dentro da tolerância', () => {
  assert.deepEqual({ ...planPrintMedia({ widthMm: 210, heightMm: 297 }, HP) },
    { widthMm: 210, heightMm: 297, landscape: false, supported: true, paperName: 'A4' });
});

test('folha em paisagem vai em retrato com a orientação à parte', () => {
  const media = planPrintMedia({ widthMm: 297, heightMm: 210 }, HP);
  assert.equal(media.widthMm, 210);
  assert.equal(media.heightMm, 297);
  assert.equal(media.landscape, true);
});

test('Foto 10×15 é pedida como 4×6 pol. quando o driver oferece', () => {
  const media = planPrintMedia({ widthMm: 150, heightMm: 100 }, HP);
  assert.deepEqual({ ...media },
    { widthMm: 101.6, heightMm: 152.4, landscape: true, supported: true, paperName: '4x6pol./10x15cm' });
});

test('Foto 13×18 casa com 5×7 pol. pela tolerância, mas vai no tamanho exato (o papel nunca é menor que a folha)', () => {
  const media = planPrintMedia({ widthMm: 127, heightMm: 178 }, HP);
  assert.equal(media.supported, true);
  assert.equal(media.paperName, '5x7pol./13x18cm');
  assert.equal(media.heightMm, 178);
});

test('o papel pedido nunca é menor que a folha (evita redução de escala)', () => {
  const pages = [[210, 297], [297, 210], [100, 150], [150, 100], [127, 178], [215.9, 279.4], [148, 210]];
  for (const [widthMm, heightMm] of pages) {
    for (const papers of [HP, PDF_ONLY_A4, null]) {
      const m = planPrintMedia({ widthMm, heightMm }, papers);
      assert.ok(m.widthMm >= Math.min(widthMm, heightMm) - 0.01 && m.heightMm >= Math.max(widthMm, heightMm) - 0.01,
        `${widthMm}×${heightMm} → ${m.widthMm}×${m.heightMm}`);
    }
  }
});

test('Foto 10×15 aceita um papel métrico de 100×150 se for o que o driver tem', () => {
  const media = planPrintMedia({ widthMm: 100, heightMm: 150 }, [{ name: '10x15cm', widthMm: 100, heightMm: 150 }]);
  assert.equal(media.supported, true);
  assert.equal(media.widthMm, 100);
});

test('papel ausente no driver: não suportado, mas ainda escolhe o papel ideal', () => {
  const media = planPrintMedia({ widthMm: 100, heightMm: 150 }, PDF_ONLY_A4);
  assert.equal(media.supported, false);
  assert.equal(media.paperName, null);
  assert.equal(media.widthMm, 101.6); // é o papel fotográfico de verdade
});

test('papéis desconhecidos (consulta falhou): suporte indeterminado', () => {
  const media = planPrintMedia({ widthMm: 210, heightMm: 297 }, null);
  assert.equal(media.supported, null);
  assert.equal(media.widthMm, 210);
});

test('tolerância: aceita até 1 mm de diferença, recusa acima disso', () => {
  const near = [{ name: 'quase', widthMm: 210 + MEDIA_TOLERANCE_MM, heightMm: 297 }];
  const far = [{ name: 'longe', widthMm: 210 + MEDIA_TOLERANCE_MM + 0.1, heightMm: 297 }];
  assert.equal(planPrintMedia({ widthMm: 210, heightMm: 297 }, near).supported, true);
  assert.equal(planPrintMedia({ widthMm: 210, heightMm: 297 }, far).supported, false);
});

test('papel do driver em paisagem também casa', () => {
  assert.equal(planPrintMedia({ widthMm: 210, heightMm: 297 }, [{ name: 'A4 deitado', widthMm: 297, heightMm: 210 }]).supported, true);
});

test('folha inválida é recusada', () => {
  assert.throws(() => planPrintMedia({ widthMm: 0, heightMm: 297 }, null), DomainError);
  assert.throws(() => planPrintMedia(null, null), DomainError);
});

test('margem pequena: abaixo de 4 mm', () => {
  assert.equal(isSmallMargin(3.5), true);
  assert.equal(isSmallMargin(4), false);
  assert.equal(isSmallMargin(5), false);
});

test('opções de impressão exigem o nome da impressora', () => {
  assert.deepEqual({ ...createPrintOptions({ printerName: 'HP Smart Tank' }) }, { printerName: 'HP Smart Tank' });
  for (const printerName of [undefined, '', '   ', 42, 'x'.repeat(257)]) {
    assert.throws(() => createPrintOptions({ printerName }), DomainError);
  }
  assert.throws(() => createPrintOptions(), DomainError);
});
