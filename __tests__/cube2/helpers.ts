import { randomInt, type Random } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import { cube2Core, ON_CUBE3 } from '../../src/puzzles/cube2/core';
import { randomCube } from '../cube3/helpers';

const HOLDS = ['', 'x', "x'", 'x2', 'z', "z'"].flatMap(a =>
  ['', 'y', "y'", 'y2'].map(b => `${a} ${b}`.trim()),
);

/** Bütün 2x2 durumları ve tutuşları içinden eşit olasılıkla seçer. */
export function randomCube2(random: Random): State {
  const corners = randomCube(random);
  const state = ON_CUBE3.map(place => corners[place]);
  return cube2Core.apply(state, HOLDS[randomInt(random, HOLDS.length)]);
}
