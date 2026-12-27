import type { State } from '../../engine/types';
import { InvalidStateError, type PuzzleDefinition } from '../types';
import { COLOR_IDS, FACE, pyraminxCore } from './core';
import { PYRAMINX_LESSONS } from './lessons';
import { pyraminxSolver, solvePyraminx } from './solver';
import { PYRAMINX_STAGES, solveTeachingPyraminx } from './teaching';
import { validatePyraminx } from './validate';

const LAYERS = ['U', 'L', 'R', 'B'];
const TIPS = ['u', 'l', 'r', 'b'];
const HEX = ['#009B48', '#0051BA', '#C41E3A', '#FFD500'];

function assertValid(state: State): void {
  const issues = validatePyraminx(state);
  if (issues.length > 0) {
    throw new InvalidStateError(issues);
  }
}

export const pyraminx: PuzzleDefinition = {
  id: 'pyraminx',
  name: { key: 'pyraminx.name' },
  hold: { key: 'pyraminx.hold' },
  angle: { yaw: -0.8, pitch: 0.35 },
  describeTurn: token => ({ key: `pyraminx.turns.${token}` }),
  core: pyraminxCore,
  colors: COLOR_IDS.map((id, face) => ({ id, hex: HEX[face] })),
  entryFaces: (['F', 'R', 'L', 'D'] as const).map(face => ({
    face: FACE[face],
    name: { key: `cube.faces.${face}` },
    hold: { key: `pyraminx.faces.${face}` },
  })),
  scrambleFamilies: [...LAYERS, ...TIPS],
  scrambleLength: 18,
  // Ucun üstünden sürükleyince yalnızca uç dönsün diye uçlar önce gelir.
  playFamilies: [...TIPS, ...LAYERS],
  stages: PYRAMINX_STAGES,
  lessons: PYRAMINX_LESSONS,
  validate: validatePyraminx,
  prepareFast: async () => {
    // Tablolar ilk okunuşta hesaplanır.
    pyraminxSolver.tables.at(0);
  },
  solveFast: async state => {
    assertValid(state);
    return solvePyraminx(state);
  },
  solveTeaching: state => {
    assertValid(state);
    return solveTeachingPyraminx(state);
  },
};
