import type { Geometry, Piece, Sticker, TurnFamily } from '../../engine/types';
import { add, scale, type Vec3 } from '../../engine/vec';

/** Yüzler U R F D L B sırasındadır; `right` ve `down` yüze dışarıdan bakan kişiye göredir. */
export const FACES: readonly { id: string; normal: Vec3; right: Vec3; down: Vec3 }[] = [
  { id: 'U', normal: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1] },
  { id: 'R', normal: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0] },
  { id: 'F', normal: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0] },
  { id: 'D', normal: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1] },
  { id: 'L', normal: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0] },
  { id: 'B', normal: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0] },
];

/** n x n x n küp. Her küçük küpün kenarı 1 birim, merkez (0,0,0). Çıkartmalar yüz yüz, satır satır sıralanır. */
export function createCubeGeometry(n: number): Geometry {
  const stickers: Sticker[] = [];
  const pieces = new Map<string, { center: Vec3; stickers: number[]; index: number }>();
  const offset = (i: number) => i - (n - 1) / 2;

  FACES.forEach((face, faceIndex) => {
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        const inPlane = add(scale(face.right, offset(col)), scale(face.down, offset(row)));
        const center = add(inPlane, scale(face.normal, n / 2));
        const pieceCenter = add(inPlane, scale(face.normal, (n - 1) / 2));
        const pieceKey = pieceCenter.map(x => x + 0).join();
        const piece = pieces.get(pieceKey) ?? {
          center: pieceCenter,
          stickers: [],
          index: pieces.size,
        };
        pieces.set(pieceKey, piece);
        const index = stickers.length;
        piece.stickers.push(index);
        const corner = (r: number, d: number) =>
          add(center, add(scale(face.right, r), scale(face.down, d)));
        stickers.push({
          index,
          face: faceIndex,
          piece: piece.index,
          normal: face.normal,
          center,
          outline: [corner(-0.5, -0.5), corner(0.5, -0.5), corner(0.5, 0.5), corner(-0.5, 0.5)],
        });
      }
    }
  });
  return {
    faces: FACES.map(({ id, normal }) => ({ id, normal })),
    pieces: [...pieces.values()] as Piece[],
    stickers,
  };
}

/** Orta dilimler, yönünü aldıkları yüzle. */
const SLICES = [
  ['M', 'L'],
  ['E', 'D'],
  ['S', 'F'],
] as const;

const normalOf = (id: string): Vec3 => FACES.find(f => f.id === id)!.normal;

/** Dış yüz hamleleri (U R F D L B), tek sayılı küplerde orta dilimler (M E S) ve küpü bütün olarak çevirme (x y z). */
export function cubeTurnFamilies(n: number): TurnFamily[] {
  const half = n / 2;
  const family = (name: string, face: string, from: number, to = half): TurnFamily => ({
    name,
    axis: normalOf(face),
    order: 4,
    from,
    to,
  });
  return [
    ...FACES.map(f => family(f.id, f.id, half - 1)),
    ...(n % 2 === 1 ? SLICES.map(([name, face]) => family(name, face, -0.5, 0.5)) : []),
    family('x', 'R', -half),
    family('y', 'U', -half),
    family('z', 'F', -half),
  ];
}

/** Dıştaki `depth` katmanı birlikte çeviren geniş hamleler: Uw Rw..., üç katmanda 3Uw 3Rw... */
export const wideTurnFamilies = (n: number, depth = 2): TurnFamily[] =>
  FACES.map(({ id, normal }) => ({
    name: `${depth > 2 ? depth : ''}${id}w`,
    axis: normal,
    order: 4,
    from: n / 2 - depth,
    to: n / 2,
  }));

/** Yalnızca dıştan `depth`. katmanı çeviren hamleler: 3U 3R... */
export const sliceTurnFamilies = (n: number, depth: number): TurnFamily[] =>
  FACES.map(({ id, normal }) => ({
    name: `${depth}${id}`,
    axis: normal,
    order: 4,
    from: n / 2 - depth,
    to: n / 2 - depth + 1,
  }));
