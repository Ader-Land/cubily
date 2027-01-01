import { randomInt, type Random } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import type { BigCube } from '../../src/puzzles/bigCubes/cube';
import * as five from '../../src/puzzles/cube5';
import * as six from '../../src/puzzles/cube6';
import * as seven from '../../src/puzzles/cube7';
import { CORNERS as CORNERS_ON_CUBE3, EDGES } from '../../src/puzzles/cube3/cubies';
import { randomCube } from '../cube3/helpers';
import { shuffled } from '../cube4/helpers';

/** Üç küp; testler hepsinde aynı kuralları arar. */
export const BIG_CUBES = [
  { n: 5, cube: five.cube, puzzle: five.cube5, solveFastSync: five.solveFastSync },
  { n: 6, cube: six.cube, puzzle: six.cube6, solveFastSync: six.solveFastSync },
  { n: 7, cube: seven.cube, puzzle: seven.cube7, solveFastSync: seven.solveFastSync },
];
export type Tested = (typeof BIG_CUBES)[number];

const HOLDS = ['', 'x', "x'", 'x2', 'z', "z'"].flatMap(a =>
  ['', 'y', "y'", 'y2'].map(b => `${a} ${b}`.trim()),
);

/**
 * Parçaları hamle yapmadan, rastgele takar: köşeler (ve varsa kenarların ortası) gerçek bir
 * 3x3'ten, kalan kenar parçaları ve merkezler her dizilişten eşit olasılıkla gelir.
 */
export function randomBigCube(cube: BigCube, random: Random): State {
  const { solved } = cube.core;
  const state = [...solved];
  const small = randomCube(random);
  cube.corners.forEach((slot, i) =>
    slot.forEach((s, k) => (state[s] = small[CORNERS_ON_CUBE3[i][k]])),
  );
  if (cube.fixedCenters) {
    EDGES.flat().forEach(place => (state[cube.mainSticker(place)] = small[place]));
  }
  for (const wings of cube.wingLevels) {
    shuffled(wings, random).forEach((piece, i) =>
      wings[i].forEach((s, k) => (state[s] = solved[piece[k]])),
    );
  }
  for (const orbit of cube.centerOrbits) {
    shuffled(orbit, random).forEach((from, i) => (state[orbit[i]] = solved[from]));
  }
  return cube.core.apply(state, HOLDS[randomInt(random, HOLDS.length)]);
}
