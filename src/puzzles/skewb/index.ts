import type { State } from '../../engine/types';
import { cubeBasics } from '../shared/cubeFaces';
import { InvalidStateError, type PuzzleDefinition } from '../types';
import { type Family, skewbCore } from './core';
import { SKEWB_LESSONS } from './lessons';
import { skewbSolver, solveSkewb } from './solver';
import { SKEWB_STAGES, solveTeachingSkewb } from './teaching';
import { validateSkewb } from './validate';

const CORNERS: readonly Family[] = ['F', 'R', 'B', 'L', 'f', 'r', 'b', 'l'];
const basics = cubeBasics('skewb');

function assertValid(state: State): void {
  const issues = validateSkewb(state);
  if (issues.length > 0) {
    throw new InvalidStateError(issues);
  }
}

export const skewb: PuzzleDefinition = {
  ...basics,
  describeTurn: token =>
    /^[xyz]/.test(token) ? basics.describeTurn(token) : { key: `skewb.turns.${token}` },
  core: skewbCore,
  scrambleFamilies: CORNERS,
  scrambleLength: 15,
  playFamilies: CORNERS,
  stages: SKEWB_STAGES,
  lessons: SKEWB_LESSONS,
  validate: validateSkewb,
  prepareFast: async () => {
    // Tablolar ilk okunuşta hesaplanır.
    skewbSolver.tables.at(0);
  },
  solveFast: async state => {
    assertValid(state);
    return solveSkewb(state);
  },
  solveTeaching: state => {
    assertValid(state);
    return solveTeachingSkewb(state);
  },
};
