// Dados válidos de um PrintJob para testes (cada chamada devolve uma cópia nova).
export const validJobInput = () => ({
  title: 'teste',
  images: [{ bytes: new Uint8Array([1, 2]), format: 'jpeg', widthPx: 40, heightPx: 20 }],
  layout: {
    pageWidthMm: 210,
    pageHeightMm: 297,
    sheets: [[{ x: 5, y: 5, width: 100, height: 50, rotated: false, imageIndex: 0 }]],
  },
  fitMode: 'cover',
  cutMarks: true,
});
