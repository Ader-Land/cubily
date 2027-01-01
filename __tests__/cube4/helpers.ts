import { randomInt, type Random } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import { cube4Core } from '../../src/puzzles/cube4/core';
import { CENTERS, CORNERS, WINGS } from '../../src/puzzles/cube4/pieces';
import { CORNERS as CORNERS_ON_CUBE3 } from '../../src/puzzles/cube3/cubies';
import { randomCube } from '../cube3/helpers';

const { solved } = cube4Core;
const HOLDS = ['', 'x', "x'", 'x2', 'z', "z'"].flatMap(a =>
  ['', 'y', "y'", 'y2'].map(b => `${a} ${b}`.trim()),
);

export function shuffled<T>(list: readonly T[], random: Random): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(random, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Parçaları hamle yapmadan, rastgele takar: köşeler gerçek bir 3x3'ten, kenar yarıları ve
 * merkezler her dizilişten eşit olasılıkla gelir.
 */
export function randomCube4(random: Random): State {
  const state = [...solved];
  const corners = randomCube(random);
  CORNERS.forEach((slot, i) =>
    slot.forEach((s, k) => (state[s] = corners[CORNERS_ON_CUBE3[i][k]])),
  );
  shuffled(WINGS, random).forEach((piece, i) =>
    WINGS[i].forEach((s, k) => (state[s] = solved[piece[k]])),
  );
  shuffled(CENTERS, random).forEach((from, i) => (state[CENTERS[i]] = solved[from]));
  return cube4Core.apply(state, HOLDS[randomInt(random, HOLDS.length)]);
}
