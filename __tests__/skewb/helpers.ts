import { randomInt, type Random, scramble } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import { skewb } from '../../src/puzzles/skewb';
import { CENTERS, skewbCore } from '../../src/puzzles/skewb/core';
import { CORNER_SLOTS, skewbSolver } from '../../src/puzzles/skewb/solver';

const { solved } = skewbCore;

/** Köşeleri ve merkezleri istendiği gibi dizilmiş küp; mümkün olup olmadığına bakmaz. */
export function build(
  corners: readonly number[],
  turns: readonly number[],
  centers: readonly number[] = [0, 1, 2, 3, 4, 5],
): State {
  const state = [...solved];
  CORNER_SLOTS.forEach((slot, i) => {
    CORNER_SLOTS[corners[i]].forEach((from, k) => {
      state[slot[(turns[i] + k) % 3]] = solved[from];
    });
  });
  CENTERS.forEach((place, face) => {
    state[place] = centers[face];
  });
  return state;
}

/** Karışık ve rastgele bir yönde tutulan küp. */
export function randomSkewb(random: Random): State {
  const mixed = skewbCore.apply(solved, scramble(skewbCore, skewb.scrambleFamilies, 30, random));
  const hold = Array.from({ length: 4 }, () => 'xyz'[randomInt(random, 3)]);
  return skewbCore.apply(mixed, hold);
}

export function shuffled(list: readonly number[], random: Random): number[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(random, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const TWISTS = 27;
const MOVES = 8;

/** Ulaşılabilen köşe halleri; sırası `places * 27 + yönler`. */
export function reachableCorners() {
  const [withCenters, places] = skewbSolver.tables.map(t => t.moves);
  const index = new Map([[0, 0]]);
  const list = [0];
  const moves: number[] = [];
  for (const s of list) {
    for (let m = 0; m < MOVES; m++) {
      const twist = withCenters[(s % TWISTS) * MOVES + m] % TWISTS;
      const to = places[Math.floor(s / TWISTS) * MOVES + m] * TWISTS + twist;
      if (!index.has(to)) {
        index.set(to, list.length);
        list.push(to);
      }
      moves.push(index.get(to)!);
    }
  }
  const centers = Array.from({ length: 720 * MOVES }, (_, i) =>
    Math.floor(withCenters[Math.floor(i / MOVES) * TWISTS * MOVES + (i % MOVES)] / TWISTS),
  );
  return { index, list, moves, centers };
}

export const cornerKey = ([withCenters, places]: readonly number[]) =>
  places * TWISTS + (withCenters % TWISTS);
export const centerRank = ([withCenters]: readonly number[]) => Math.floor(withCenters / TWISTS);
export const toTables = (corner: number, center: number) => [
  center * TWISTS + (corner % TWISTS),
  Math.floor(corner / TWISTS),
];
