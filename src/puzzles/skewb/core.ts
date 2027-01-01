import { PuzzleCore } from '../../engine/puzzleCore';
import type { Geometry, Sticker, TurnFamily } from '../../engine/types';
import { add, scale, type Vec3 } from '../../engine/vec';
import { FACE, FACE_NAMES } from '../shared/cubeFaces';
import { cubeTurnFamilies, FACES } from '../shared/cubeGeometry';

/** Kenarın yarısı; boyu 3x3 ile aynıdır. */
const HALF = 1.5;

/** Her yüzde okuma sırasıyla: iki köşe üçgeni, ortada merkez, iki köşe üçgeni. */
const CENTER_AT = 2;
const PER_FACE = 5;

const mean = (points: readonly Vec3[]): Vec3 =>
  scale(points.reduce(add, [0, 0, 0] as Vec3), 1 / points.length);

/** Kesikler kenarların ortasından geçer: merkezler 45 derece dönük kare, köşeler üçgendir. */
function createGeometry(): Geometry {
  const stickers: Sticker[] = [];
  const pieces = new Map<string, { index: number; stickers: number[] }>();
  FACES.forEach(({ normal, right, down }, face) => {
    const point = (r: number, d: number): Vec3 =>
      scale(add(normal, add(scale(right, r), scale(down, d))), HALF);
    const triangle = (r: number, d: number) => ({
      place: point(r, d).join(),
      outline: [point(r, d), point(r, 0), point(0, d)],
    });
    const middle = {
      place: normal.join(),
      outline: [point(0, -1), point(1, 0), point(0, 1), point(-1, 0)],
    };
    for (const { place, outline } of [
      triangle(-1, -1),
      triangle(1, -1),
      middle,
      triangle(-1, 1),
      triangle(1, 1),
    ]) {
      const piece = pieces.get(place) ?? { index: pieces.size, stickers: [] };
      pieces.set(place, piece);
      piece.stickers.push(stickers.length);
      const center = mean(outline);
      stickers.push({ index: stickers.length, face, piece: piece.index, normal, center, outline });
    }
  });
  return {
    faces: FACES.map(({ id, normal }) => ({ id, normal })),
    pieces: [...pieces.values()].map(piece => ({
      ...piece,
      center: mean(piece.stickers.map(s => stickers[s].center)),
    })),
    stickers,
  };
}

/** Hamleler çevrilen köşenin adını taşır: büyük harf üstteki, küçük harf altındaki köşedir. */
export const CORNER_OF = {
  F: 'UFL',
  R: 'UFR',
  B: 'UBR',
  L: 'UBL',
  f: 'DFL',
  r: 'DFR',
  b: 'DBR',
  l: 'DBL',
} as const;
export type Family = keyof typeof CORNER_OF;
const FAMILIES = Object.keys(CORNER_OF) as Family[];

/** Her kesik küpü tam ortadan böler; köşeyle birlikte küpün yarısı döner. */
const half = (name: Family): TurnFamily => {
  const normals = [...CORNER_OF[name]].map(id => FACES.find(f => f.id === id)!.normal);
  return {
    name,
    axis: scale(normals.reduce(add), 1 / Math.sqrt(3)),
    order: 3,
    from: 0,
    to: HALF * Math.sqrt(3),
  };
};

const wholeTurns = cubeTurnFamilies(3).filter(({ name }) => 'xyz'.includes(name));
export const skewbCore = new PuzzleCore(createGeometry(), [...FAMILIES.map(half), ...wholeTurns]);

/** Yüz sırasıyla merkez çıkartmaları. */
export const CENTERS = FACE_NAMES.map((_, face) => face * PER_FACE + CENTER_AT);

/** Köşenin çıkartmaları, istenen yüz sırasıyla: `slotStickers('UFR')`; tek harf merkezdir. */
export function slotStickers(slot: string): number[] {
  const { pieces, stickers } = skewbCore.geometry;
  const faces = [...slot].map(name => FACE[name as keyof typeof FACE]);
  const piece = pieces.find(
    p =>
      p.stickers.length === faces.length &&
      p.stickers.every(s => faces.includes(stickers[s].face as never)),
  );
  if (!piece) {
    throw new Error(`Böyle bir yer yok: ${slot}`);
  }
  return faces.map(face => piece.stickers.find(s => stickers[s].face === face)!);
}
