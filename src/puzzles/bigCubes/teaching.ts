import type { State } from '../../engine/types';
import { finishLikeCube3, type ParityAlgorithms } from '../shared/likeCube3';
import { TeachingRun } from '../shared/teachingRun';
import type { TeachingStep } from '../types';
import { createCenterStages } from './centers';
import type { BigCube } from './cube';
import { createEdgeStage, wingSwap } from './edges';

/** Önce merkezler ve kenarlar toplanır, sonra küp 3x3 gibi çözülür. */
const STAGES = [
  'firstCenters',
  'sideCenters',
  'edgePairs',
  'whiteCross',
  'whiteCorners',
  'middleLayer',
  'flipParity',
  'yellowCross',
  'yellowEdges',
  'swapParity',
  'cornerPlaces',
  'cornerTwists',
];
/** Yalnızca çift sayılı küplerde çıkan durumlar; tek sayılıda ortadaki parçalar bunları önler. */
const PARITY_STAGES = ['flipParity', 'swapParity'];

/** Küpün yarısını çeviren geniş hamlelerle, 4x4'ün algoritmaları. */
export const PARITY: ParityAlgorithms = {
  flipParity: wingSwap(3),
  swapParity: '3Rw2 F2 U2 3Rw2 R2 U2 F2 3Rw2',
};

export function createTeaching(cube: BigCube) {
  const { core, fixedCenters } = cube;
  let stages: { centers: (run: TeachingRun) => void; edges: (run: TeachingRun) => void };
  return {
    stages: fixedCenters ? STAGES.filter(s => !PARITY_STAGES.includes(s)) : STAGES,
    solve(state: State): TeachingStep[] {
      if (core.isSolved(state)) {
        return [];
      }
      stages ??= { centers: createCenterStages(cube), edges: createEdgeStage(cube) };
      const run = new TeachingRun(core, state, 'bigCubes');
      stages.centers(run);
      stages.edges(run);
      finishLikeCube3(run, cube, fixedCenters ? undefined : PARITY);
      return run.steps;
    },
  };
}
