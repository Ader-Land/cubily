import type { State } from '../../engine/types';
import { CORNERS, cubieMove, readCubies, slotStickers } from '../cube3/cubies';
import {
  packDigits,
  rankPermutation,
  unpackDigits,
  unrankPermutation,
} from '../shared/permutations';
import { ShortestSolver } from '../shared/shortestSolver';
import { centersFrom, toCube3 } from './core';

/**
 * Arka sol alt köşe yerinde sayılır, geri kalan yedi köşe yalnızca U, R ve F ile çözülür:
 * 7! x 3^6 = 3.674.160 durum, en uzağı 11 hamle.
 */
const FIXED = CORNERS.findIndex(c => c.includes(slotStickers('DBL')[0]));
const PLACES = CORNERS.map((_, i) => i).filter(i => i !== FIXED);
const COUNT = PLACES.length;
const FAMILIES = ['U', 'R', 'F'];

const quarters = FAMILIES.map(name => {
  const { cornerFrom, cornerTurn } = cubieMove(name);
  return {
    from: PLACES.map(p => PLACES.indexOf(cornerFrom[p])),
    turn: PLACES.map(p => cornerTurn[p]),
  };
});

/** Son köşenin yönü diğerlerinden bellidir. */
const rankTwist = (twist: readonly number[]) => packDigits(twist.slice(0, COUNT - 1), 3);

function unrankTwist(rank: number): number[] {
  const twist = unpackDigits(rank, 3, COUNT - 1);
  const sum = twist.reduce((a, b) => a + b, 0);
  return [...twist, (3 - (sum % 3)) % 3];
}

export const cube2Solver = new ShortestSolver(FAMILIES, 4, [
  {
    size: 5040,
    turn: (value, family) => {
      const perm = unrankPermutation(value, COUNT);
      return rankPermutation(quarters[family].from.map(p => perm[p]));
    },
  },
  {
    size: 729,
    turn: (value, family) => {
      const twist = unrankTwist(value);
      const { from, turn } = quarters[family];
      return rankTwist(from.map((p, i) => (twist[p] + turn[i]) % 3));
    },
  },
]);

/** Durumun tablolardaki sırası. Küp nasıl tutulursa tutulsun sabit köşe esas alınır. */
export function toCoordinates(state: State): number[] {
  const { corners } = readCubies(toCube3(state, centersFrom(state, 'DBL')));
  return [
    rankPermutation(PLACES.map(p => PLACES.indexOf(corners[p]!.piece))),
    rankTwist(PLACES.map(p => corners[p]!.turn)),
  ];
}

/** Doğrulanmış küpün en kısa çözümü. */
export const solveCube2 = (state: State): string[] => cube2Solver.solve(toCoordinates(state));
