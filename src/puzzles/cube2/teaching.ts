import type { State } from '../../engine/types';
import { cube3Core } from '../cube3/core';
import { slotStickers as slotOnCube3 } from '../cube3/cubies';
import { cornerPlaces, cornerTwists, whiteCorners } from '../cube3/teaching';
import { FACE } from '../shared/cubeFaces';
import { TeachingRun } from '../shared/teachingRun';
import type { TeachingStep } from '../types';
import { centersFrom, cube2Core, fromCube3, slotStickers, toCube3 } from './core';

/** 3x3'ün köşe aşamaları: 2x2'nin tamamı köşedir. */
export const CUBE2_STAGES = ['whiteCorners', 'cornerPlaces', 'cornerTwists'] as const;

const WHITE = FACE.U;
const BOTTOM = ['DLF', 'DFR', 'DRB', 'DBL'];

/** Küpü tutmanın 24 yolu, kısadan uzuna. */
const HOLDS = ['', 'x', "x'", 'x2', 'z', "z'"]
  .flatMap(tilt => ['', 'y', "y'", 'y2'].map(y => [tilt, y].filter(t => t !== '')))
  .sort((a, b) => a.length - b.length);

/** Beyazı aşağı bakan sol ön köşeye göre alt katta yerinde duran köşe sayısı; yoksa 0. */
function placedBelow(state: State): number {
  if (state[slotStickers('DLF')[0]] !== WHITE) {
    return 0;
  }
  const centers = centersFrom(state, 'DLF');
  return BOTTOM.filter(slot =>
    slotStickers(slot).every(p => state[p] === centers[cube2Core.solved[p]]),
  ).length;
}

export function solveTeachingCube2(state: State): TeachingStep[] {
  if (cube2Core.isSolved(state)) {
    return [];
  }
  // İlk köşe, hazırda en çok köşesi yerinde duran beyaz kattan seçilir.
  const count = HOLDS.map(hold => placedBelow(cube2Core.apply(state, hold)));
  const hold = HOLDS[count.indexOf(Math.max(...count))];
  const held = cube2Core.apply(state, hold);
  // Merkezler, ilk köşeye göre bellidir; küple birlikte başa döndürülür.
  const start = toCube3(held, centersFrom(held, 'DLF'));
  const run = new TeachingRun(cube3Core, start, 'cube2');
  if (hold.length > 0) {
    run.holdFirst('whiteCorners', 'firstCorner', hold, slotOnCube3('DLF'));
  }
  whiteCorners(run);
  cornerPlaces(run, true);
  cornerTwists(run);
  return run.steps.map(step => ({ ...step, focus: fromCube3(step.focus) }));
}
