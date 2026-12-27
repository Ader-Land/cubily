import type { State } from '../../engine/types';
import { InvalidStateError, type PuzzleDefinition } from '../types';
import { cubeBasics } from '../shared/cubeFaces';
import { cube3Core } from './core';
import { prepareFast, solveFastAsync } from './fast/solver';
import { CUBE3_LESSONS } from './lessons';
import { CUBE3_STAGES, solveTeachingCube3 } from './teaching';
import { validateCube3 } from './validate';

function assertValid(state: State): void {
  const issues = validateCube3(state);
  if (issues.length > 0) {
    throw new InvalidStateError(issues);
  }
}

export const cube3: PuzzleDefinition = {
  ...cubeBasics('cube3'),
  core: cube3Core,
  scrambleLength: 25,
  playFamilies: ['U', 'R', 'F', 'D', 'L', 'B', 'M', 'E', 'S'],
  stages: CUBE3_STAGES,
  lessons: CUBE3_LESSONS,
  validate: validateCube3,
  prepareFast,
  solveFast: async state => {
    assertValid(state);
    return solveFastAsync(state);
  },
  solveTeaching: state => {
    assertValid(state);
    return solveTeachingCube3(state);
  },
};
