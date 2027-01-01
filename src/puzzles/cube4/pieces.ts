import type { State } from '../../engine/types';
import { add, cross, dot } from '../../engine/vec';
import { CORNERS as CORNERS_ON_CUBE3, CENTERS as CENTERS_ON_CUBE3, readCubies } from '../cube3/cubies';
import { FACE, FACE_NAMES, opposite } from '../shared/cubeFaces';
import { cube4Core } from './core';

const { stickers, pieces } = cube4Core.geometry;
const faceOf = (s: number) => stickers[s].face;
const ofSize = (n: number) => pieces.filter(p => p.stickers.length === n).map(p => p.stickers);

/** 24 merkez parçasının yeri, yüz sırasıyla dörder dörder. */
export const CENTERS: readonly number[] = ofSize(1)
  .flat()
  .sort((a, b) => a - b);

/**
 * 24 kenar yarısının yeri. Yarımlar ayna görüntüsüdür ve hiçbir hamle bunu değiştirmez: her
 * yarımın iki çıkartmasından hep aynısı başta yazılır. Böylece renklerin sırası parçayı belirler.
 */
export const WINGS: readonly (readonly [number, number])[] = ofSize(2).map(([a, b]) => {
  const [m, n] = [stickers[a].normal, stickers[b].normal];
  const along = dot(add(stickers[a].center, stickers[b].center), cross(m, n));
  return along > 0 ? [a, b] : [b, a];
});

const facesOf = (places: readonly number[]) =>
  places
    .map(s => FACE_NAMES[faceOf(s)])
    .sort()
    .join('');

/** Aynı kenarın öbür yarısı. */
export const PARTNER: readonly number[] = WINGS.map((w, i) =>
  WINGS.findIndex((other, j) => j !== i && facesOf(other) === facesOf(w)),
);

const corners = ofSize(3);
/** 3x3'ün köşe sırasıyla köşe yerleri; çıkartmaları da aynı sıradadır. */
export const CORNERS: readonly number[][] = CORNERS_ON_CUBE3.map(slot => {
  const faces = slot.map(s => Math.floor(s / 9));
  const own = corners.find(c => c.every(s => faces.includes(faceOf(s))))!;
  return faces.map(f => own.find(s => faceOf(s) === f)!);
});

/**
 * Bir yerin çıkartmaları, istenen yüz sırasıyla. Köşe `UFR` üç, kenar `UF` iki yarımın
 * dört çıkartması (önce ilk yüzdekiler), tek harf `U` yüzün dört merkezidir.
 */
export function slotStickers(slot: string): number[] {
  const faces = [...slot].map(name => FACE[name as keyof typeof FACE]);
  if (faces.length === 1) {
    return CENTERS.filter(s => faceOf(s) === faces[0]);
  }
  const key = [...slot].sort().join('');
  const own = [...WINGS, ...corners].filter(p => facesOf(p) === key).flat();
  if (own.length === 0) {
    throw new Error(`Böyle bir yer yok: ${slot}`);
  }
  return faces.flatMap(face => own.filter(s => faceOf(s) === face));
}

const WING_HOMES = new Map(WINGS.map(([a, b], i) => [faceOf(a) * 6 + faceOf(b), i]));

/** Her kenar yerinde duran yarımın asıl yeri; renkleri bir arada bulunmuyorsa tanımsız. */
export const readWings = (state: State): (number | undefined)[] =>
  WINGS.map(([a, b]) => WING_HOMES.get(state[a] * 6 + state[b]));

/**
 * Köşeleri 3x3'ün okuyucusuyla okur. Parçanın hangisi olduğu renklerinden bellidir; dönüşü ise
 * yüzlerin rengine (`colors`) göre ölçülür.
 */
export function readCorners(state: State, colors: readonly number[] = [0, 1, 2, 3, 4, 5]) {
  const onCube3 = [...toCube3(state)];
  CENTERS_ON_CUBE3.forEach((s, face) => (onCube3[s] = colors[face]));
  return readCubies(onCube3).corners;
}

/** Ortadaki merkezler sabit değildir; yüzlerin rengi yerinde sayılan bir köşeden okunur. */
export function colorsFrom(state: State, corner: string): number[] {
  const colors = Array<number>(6).fill(0);
  for (const s of slotStickers(corner)) {
    colors[faceOf(s)] = state[s];
    colors[opposite(faceOf(s))] = opposite(state[s]);
  }
  return colors;
}

/**
 * 3x3'ün çıkartmalarının 4x4'teki karşılığı. Merkez ve kenarda birden çok çıkartma aynı
 * yere düşer; yarımlar birleşmişse hepsi aynı renktedir.
 */
export const ON_CUBE3: readonly number[] = stickers.map((_, i) => {
  const shrink = (k: number) => Math.floor((k + 1) / 2);
  const place = i % 16;
  return Math.floor(i / 16) * 9 + shrink(Math.floor(place / 4)) * 3 + shrink(place % 4);
});

/** Merkezleri ve kenarları toplanmış 4x4'ün 3x3 karşılığı. */
export function toCube3(state: State): State {
  const result = Array<number>(54).fill(-1);
  state.forEach((color, i) => {
    result[ON_CUBE3[i]] = color;
  });
  return result;
}

/** 3x3 çıkartmalarının 4x4'teki yerleri. */
export const fromCube3 = (places: readonly number[]): number[] =>
  places.flatMap(p => ON_CUBE3.flatMap((q, i) => (q === p ? [i] : [])));

/** Her yüzün dört merkezi aynı renkte ve her kenarın iki yarısı eş mi? */
export function isReduced(state: State): boolean {
  const wings = readWings(state);
  return (
    CENTERS.every((s, i) => state[s] === state[CENTERS[i - (i % 4)]]) &&
    wings.every((w, i) => w !== undefined && wings[PARTNER[i]] === PARTNER[w])
  );
}

