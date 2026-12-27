import { PuzzleCore } from '../../engine/puzzleCore';
import type { State } from '../../engine/types';
import { CENTERS, CORNERS, slotStickers as slotOnCube3 } from '../cube3/cubies';
import { BLANK } from '../entry';
import { createCubeGeometry, cubeTurnFamilies } from '../shared/cubeGeometry';
import { FACE, opposite } from '../shared/cubeFaces';

export const cube2Core = new PuzzleCore(createCubeGeometry(2), cubeTurnFamilies(2));

/**
 * 2x2, 3x3'ün yalnızca köşeleridir. Köşelerle ilgili her hesap 3x3'ün kodunu kullanır;
 * bu dizi 2x2 çıkartmasının 3x3'teki yerini verir.
 */
export const ON_CUBE3: readonly number[] = cube2Core.solved.map((face, i) => {
  const row = Math.floor((i % 4) / 2);
  const col = i % 2;
  return face * 9 + row * 6 + col * 2;
});

export const fromCube3 = (places: readonly number[]): number[] =>
  places.map(p => ON_CUBE3.indexOf(p));

/** Bir köşenin çıkartmaları, istenen yüz sırasıyla: `slotStickers('UFR')`. */
export const slotStickers = (slot: string): number[] => fromCube3(slotOnCube3(slot));

export const CORNER_SLOTS: readonly number[][] = CORNERS.map(fromCube3);

/** Merkezi olmayan küpte yüzlerin rengi, yerinde sayılan bir köşeden okunur: `DLF`. */
export function centersFrom(state: State, corner: string): number[] {
  const places = slotStickers(corner);
  const centers = Array<number>(6).fill(BLANK);
  [...corner].forEach((name, i) => {
    const face = FACE[name as keyof typeof FACE];
    centers[face] = state[places[i]];
    centers[opposite(face)] = opposite(state[places[i]]);
  });
  return centers;
}

/** Kenarları boş, merkezleri verilen 3x3. */
export function toCube3(state: State, centers: readonly number[]): State {
  const result = Array<number>(54).fill(BLANK);
  state.forEach((color, i) => {
    result[ON_CUBE3[i]] = color;
  });
  centers.forEach((color, face) => {
    result[CENTERS[face]] = color;
  });
  return result;
}
