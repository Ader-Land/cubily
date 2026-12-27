import type { State } from '../../engine/types';
import { cubeBasics } from '../shared/cubeFaces';
import { InvalidStateError, type PuzzleDefinition } from '../types';
import { cube2Core } from './core';
import { CUBE2_LESSONS } from './lessons';
import { cube2Solver, solveCube2 } from './solver';
import { CUBE2_STAGES, solveTeachingCube2 } from './teaching';
import { validateCube2 } from './validate';

function assertValid(state: State): void {
  const issues = validateCube2(state);
  if (issues.length > 0) {
    throw new InvalidStateError(issues);
  }
}

export const cube2: PuzzleDefinition = {
  ...cubeBasics('cube2'),
  core: cube2Core,
  scrambleLength: 15,
  playFamilies: ['U', 'R', 'F', 'D', 'L', 'B'],
  stages: CUBE2_STAGES,
  lessons: CUBE2_LESSONS,
  validate: validateCube2,
  prepareFast: async () => {
    // Tablolar ilk okunuşta hesaplanır.
    cube2Solver.tables.at(0);
  },
  solveFast: async state => {
    assertValid(state);
    return solveCube2(state);
  },
  solveTeaching: state => {
    assertValid(state);
    return solveTeachingCube2(state);
  },
};
