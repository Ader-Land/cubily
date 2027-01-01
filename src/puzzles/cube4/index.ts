import type { State } from '../../engine/types';
import { cubeBasics } from '../shared/cubeFaces';
import { InvalidStateError, type PuzzleDefinition } from '../types';
import { cube4Core } from './core';
import { prepareFast, solveFastAsync } from './fast/solver';
import { CUBE4_LESSONS } from './lessons';
import { CUBE4_STAGES, solveTeachingCube4 } from './teaching';
import { validateCube4 } from './validate';

function assertValid(state: State): void {
  const issues = validateCube4(state);
  if (issues.length > 0) {
    throw new InvalidStateError(issues);
  }
}

const OUTER = ['U', 'R', 'F', 'D', 'L', 'B'];
const WIDE = OUTER.map(name => `${name}w`);

export const cube4: PuzzleDefinition = {
  ...cubeBasics('cube4'),
  core: cube4Core,
  scrambleFamilies: [...OUTER, ...WIDE],
  scrambleLength: 40,
  // Dıştaki sıradan tutunca tek kat, içtekinden tutunca iki kat döner.
  playFamilies: [...OUTER, ...WIDE],
  stages: CUBE4_STAGES,
  lessons: CUBE4_LESSONS,
  validate: validateCube4,
  prepareFast,
  solveFast: async state => {
    assertValid(state);
    return solveFastAsync(state);
  },
  solveTeaching: state => {
    assertValid(state);
    return solveTeachingCube4(state);
  },
};
