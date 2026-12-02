// Marcas de corte: pequenos traços nas margens, alinhados às bordas das cópias.
// Uma marca só é desenhada se a linha entre a cópia e a borda da folha não
// atravessar outra cópia (senão indicaria um corte que destrói uma cópia vizinha).

export const CUT_MARK = Object.freeze({
  OFFSET_MM: 1.2, // distância entre a cópia e o início do traço
  LENGTH_MM: 4,
  MIN_SPACE_MM: 1, // espaço mínimo na margem para valer a pena desenhar
  EDGE_MM: 0.5, // não encostar na borda do papel
});

const EPS = 0.01;

/**
 * @param {{x:number,y:number,width:number,height:number}[]} slots  (mm, origem topo-esquerdo)
 * @param {{widthMm:number,heightMm:number}} page
 * @returns {{x1:number,y1:number,x2:number,y2:number}[]} segmentos em mm, origem topo-esquerdo
 */
export function computeCutMarks(slots, page) {
  const { OFFSET_MM: OFF, LENGTH_MM: LEN, MIN_SPACE_MM: MIN, EDGE_MM: EDGE } = CUT_MARK;
  const W = page.widthMm;
  const H = page.heightMm;
  const marks = new Map();
  const add = (x1, y1, x2, y2) => {
    if (touchesAnySlot(x1, y1, x2, y2)) return; // o traço em si nunca fica sobre uma cópia (nem na borda dela)
    const key = [x1, y1, x2, y2].map((v) => v.toFixed(2)).join(',');
    if (!marks.has(key)) marks.set(key, Object.freeze({ x1, y1, x2, y2 }));
  };

  const touchesAnySlot = (x1, y1, x2, y2) => slots.some((o) =>
    Math.max(x1, x2) >= o.x - EPS && Math.min(x1, x2) <= o.x + o.width + EPS
    && Math.max(y1, y2) >= o.y - EPS && Math.min(y1, y2) <= o.y + o.height + EPS);

  // a linha vertical x, entre y=from e y=to, atravessa o interior de alguma cópia?
  const crossesVertical = (x, from, to) => slots.some((o) =>
    x > o.x + EPS && x < o.x + o.width - EPS && o.y < Math.max(from, to) - EPS && o.y + o.height > Math.min(from, to) + EPS);
  const crossesHorizontal = (y, from, to) => slots.some((o) =>
    y > o.y + EPS && y < o.y + o.height - EPS && o.x < Math.max(from, to) - EPS && o.x + o.width > Math.min(from, to) + EPS);

  for (const s of slots) {
    const top = s.y;
    const bottom = s.y + s.height;
    const left = s.x;
    const right = s.x + s.width;

    for (const x of [left, right]) {
      if (top - OFF > MIN && !crossesVertical(x, 0, top)) add(x, Math.max(top - OFF - LEN, EDGE), x, top - OFF);
      if (H - bottom - OFF > MIN && !crossesVertical(x, bottom, H)) add(x, bottom + OFF, x, Math.min(bottom + OFF + LEN, H - EDGE));
    }
    for (const y of [top, bottom]) {
      if (left - OFF > MIN && !crossesHorizontal(y, 0, left)) add(Math.max(left - OFF - LEN, EDGE), y, left - OFF, y);
      if (W - right - OFF > MIN && !crossesHorizontal(y, right, W)) add(right + OFF, y, Math.min(right + OFF + LEN, W - EDGE), y);
    }
  }
  return [...marks.values()];
}
