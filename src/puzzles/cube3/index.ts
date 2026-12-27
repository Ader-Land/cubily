import type { State } from '../../engine/types';
import { InvalidStateError, type PuzzleDefinition } from '../types';
import { COLOR_IDS, cube3Core, FACE } from './core';
import { prepareFast, solveFastAsync } from './fast/solver';
import { CUBE3_LESSONS } from './lessons';
import { CUBE3_STAGES, solveTeachingCube3 } from './teaching';
import { validateCube3 } from './validate';

const HEX = ['#FFFFFF', '#C41E3A', '#009B48', '#FFD500', '#FF5800', '#0051BA'];

function assertValid(state: State): void {
  const issues = validateCube3(state);
  if (issues.length > 0) {
    throw new InvalidStateError(issues);
  }
}

export const cube3: PuzzleDefinition = {
  id: 'cube3',
  name: { key: 'cube3.name' },
  hold: { key: 'cube3.hold' },
  describeTurn: token => ({ key: `cube3.turns.${token}` }),
  core: cube3Core,
  colors: COLOR_IDS.map((id, face) => ({ id, hex: HEX[face] })),
  entryFaces: (['F', 'R', 'B', 'L', 'U', 'D'] as const).map(id => ({
    face: FACE[id],
    name: { key: `cube3.faces.${id}.name` },
    hold: { key: `cube3.faces.${id}.hold` },
  })),
  scrambleFamilies: ['U', 'R', 'F', 'D', 'L', 'B'],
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
