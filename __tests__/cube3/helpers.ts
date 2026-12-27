import { randomInt, type Random } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import { fromCubies } from '../../src/puzzles/cube3/cubies';
import { permutationParity } from '../../src/puzzles/shared/permutations';
import { FACE_NAMES } from '../../src/puzzles/shared/cubeFaces';

function shuffled(size: number, random: Random): number[] {
  const list = Array.from({ length: size }, (_, i) => i);
  for (let i = size - 1; i > 0; i--) {
    const j = randomInt(random, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function turns(size: number, base: number, random: Random): number[] {
  const list = Array.from({ length: size }, () => randomInt(random, base));
  const rest = list.slice(1).reduce((a, b) => a + b, 0);
  list[0] = (base - (rest % base)) % base;
  return list;
}

/** Bütün 43 kentilyon durum içinden eşit olasılıkla seçer. */
export function randomCube(random: Random): State {
  const cp = shuffled(8, random);
  const ep = shuffled(12, random);
  if (permutationParity(cp) !== permutationParity(ep)) {
    [ep[0], ep[1]] = [ep[1], ep[0]];
  }
  return fromCubies({ cp, ep, co: turns(8, 3, random), eo: turns(12, 2, random) });
}

export const toText = (state: State) => state.map(c => FACE_NAMES[c]).join('');
export const fromText = (text: string): State =>
  [...text].map(c => (FACE_NAMES as readonly string[]).indexOf(c));
