import { PuzzleCore } from '../../engine/puzzleCore';
import type { Geometry, Piece, State, Sticker, TurnFamily } from '../../engine/types';
import { add, scale, type Vec3 } from '../../engine/vec';

/** Köşenin merkeze uzaklığı; çıkartmaların kenarı yaklaşık 1,5 birim olur. */
const RADIUS = 2.75;
/** Köşeler: üst, sol ön, sağ ön, arka. Hamleler bu köşelerin adını taşır. */
export type Vertex = 'U' | 'L' | 'R' | 'B';
export const VERTICES: readonly Vertex[] = ['U', 'L', 'R', 'B'];
const DIRECTION: Record<Vertex, Vec3> = {
  U: [0, 1, 0],
  L: [-Math.sqrt(6) / 3, -1 / 3, Math.sqrt(2) / 3],
  R: [Math.sqrt(6) / 3, -1 / 3, Math.sqrt(2) / 3],
  B: [0, -1 / 3, (-2 * Math.sqrt(2)) / 3],
};

/** Yüzler: ön, sağ, sol, alt. Çözülmüş halde renk de aynı sayıdır. */
export const FACE = { F: 0, R: 1, L: 2, D: 3 } as const;
export type FaceName = keyof typeof FACE;
/** Yüz sırasıyla renk adları. */
export const COLOR_IDS = ['green', 'blue', 'red', 'yellow'] as const;
const FACE_NAMES = Object.keys(FACE) as FaceName[];

/**
 * Yüze dışarıdan bakınca tepe, sol ve sağ köşesi. Alt yüz, piramit geriye yatırılınca
 * göründüğü gibidir: arka köşe aşağıda kalır.
 */
const CORNERS: Record<FaceName, { apex: Vertex; left: Vertex; right: Vertex; apexDown?: true }> = {
  F: { apex: 'U', left: 'L', right: 'R' },
  R: { apex: 'U', left: 'R', right: 'B' },
  L: { apex: 'U', left: 'B', right: 'L' },
  D: { apex: 'B', left: 'L', right: 'R', apexDown: true },
};

/** Köşenin karşısındaki yüz: köşenin değmediği tek yüz. */
export const OPPOSITE = Object.fromEntries(
  VERTICES.map(v => [
    v,
    FACE_NAMES.find(f => {
      const { apex, left, right } = CORNERS[f];
      return ![apex, left, right].includes(v);
    })!,
  ]),
) as Record<Vertex, FaceName>;

const mean = (points: readonly Vec3[]): Vec3 =>
  scale(points.reduce(add, [0, 0, 0] as Vec3), 1 / points.length);

const edgeName = (a: Vertex, b: Vertex) =>
  VERTICES.indexOf(a) < VERTICES.indexOf(b) ? a + b : b + a;

/**
 * Parça adları: `u` uç, `U` ucun altındaki merkez, `UL` iki köşenin arasındaki kenar.
 * Her yüzde satır satır 1, 3 ve 5 üçgen vardır; tek sıradakiler ters durur.
 */
const places: { slot: string; face: FaceName }[] = [];

function createGeometry(): Geometry {
  const stickers: Sticker[] = [];
  const pieces = new Map<string, { index: number; stickers: number[] }>();
  for (const face of FACE_NAMES) {
    const { apex, left, right, apexDown } = CORNERS[face];
    const point = (row: number, col: number): Vec3 =>
      add(
        scale(DIRECTION[apex], (RADIUS * (3 - row)) / 3),
        add(
          scale(DIRECTION[left], (RADIUS * (row - col)) / 3),
          scale(DIRECTION[right], (RADIUS * col) / 3),
        ),
      );
    const slots = [
      [apex.toLowerCase()],
      [edgeName(apex, left), apex, edgeName(apex, right)],
      [left.toLowerCase(), left, edgeName(left, right), right, right.toLowerCase()],
    ];
    const normal = scale(DIRECTION[VERTICES.find(v => OPPOSITE[v] === face)!], -1);
    // Numaralar ekrandaki okuma sırasını izler.
    for (const row of apexDown ? [2, 1, 0] : [0, 1, 2]) {
      slots[row].forEach((slot, k) => {
        const col = Math.floor(k / 2);
        const outline =
          k % 2 === 0
            ? [point(row, col), point(row + 1, col + 1), point(row + 1, col)]
            : [point(row, col), point(row, col + 1), point(row + 1, col + 1)];
        const piece = pieces.get(slot) ?? { index: pieces.size, stickers: [] };
        pieces.set(slot, piece);
        piece.stickers.push(stickers.length);
        places.push({ slot, face });
        stickers.push({
          index: stickers.length,
          face: FACE[face],
          piece: piece.index,
          normal,
          center: mean(outline),
          outline,
        });
      });
    }
  }
  return {
    faces: FACE_NAMES.map(id => ({ id, normal: stickers.find(s => s.face === FACE[id])!.normal })),
    pieces: [...pieces.values()].map(
      ({ index, stickers: own }): Piece => ({
        index,
        stickers: own,
        center: mean(own.map(s => stickers[s].center)),
      }),
    ),
    stickers,
  };
}

const layer = (name: string, vertex: Vertex, from: number): TurnFamily => ({
  name,
  axis: DIRECTION[vertex],
  order: 3,
  from: from * RADIUS,
  to: RADIUS,
});

/** Büyük harf köşenin iki katını, küçük harf yalnızca ucu çevirir; `y` piramidin tamamını. */
export const pyraminxCore = new PuzzleCore(createGeometry(), [
  ...VERTICES.map(v => layer(v, v, 1 / 9)),
  ...VERTICES.map(v => layer(v.toLowerCase(), v, 5 / 9)),
  layer('y', 'U', -1),
]);

/** Parçanın verilen yüzdeki çıkartması: `at('UR', 'F')`. */
export function at(slot: string, face: FaceName): number {
  const index = places.findIndex(p => p.slot === slot && p.face === face);
  if (index < 0) {
    throw new Error(`Böyle bir yer yok: ${slot}, ${face}`);
  }
  return index;
}

/** Parçanın bütün çıkartmaları, yüz sırasıyla. */
export const slotStickers = (slot: string): number[] =>
  places.flatMap((p, i) => (p.slot === slot ? [i] : []));

export const EDGES = ['UL', 'UR', 'UB', 'LR', 'LB', 'RB'] as const;

/**
 * Yüzlerin rengi. Merkezler hiç yer değiştirmez ve her merkez, karşısındaki yüzün rengi dışındaki
 * üç rengi taşır. Böylece piramit nasıl tutulursa tutulsun her yüzün rengi bellidir.
 */
export function faceColors(state: State): number[] {
  const colors = Array<number>(4).fill(-1);
  for (const v of VERTICES) {
    const own = slotStickers(v).map(s => state[s]);
    const missing = [0, 1, 2, 3].filter(c => !own.includes(c));
    colors[FACE[OPPOSITE[v]]] = missing.length === 1 ? missing[0] : -1;
  }
  return colors;
}
