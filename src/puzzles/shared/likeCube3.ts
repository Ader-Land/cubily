import { turnToken } from '../../engine/notation';
import type { State } from '../../engine/types';
import { cube3Core } from '../cube3/core';
import {
  cornerPlaces,
  cornerTwists,
  holdWhiteDown,
  middleLayer,
  whiteCorners,
  whiteCross,
  yellowCross,
  yellowEdges,
} from '../cube3/teaching';
import { validateCube3 } from '../cube3/validate';
import { FACE } from './cubeFaces';
import { TeachingRun } from './teachingRun';

/** Merkezleri ve kenarları toplanınca 3x3'e inen küp. */
interface ReducibleCube {
  toCube3(state: State): State;
  /** 3x3 çıkartmalarının bu küpteki yerleri. */
  fromCube3(places: readonly number[]): number[];
  slotStickers(slot: string): number[];
}

/** 3x3'te olmayan, çift sayılı küplerde çıkan iki durumun algoritmaları. */
export interface ParityAlgorithms {
  /** Üst öndeki kenarı yerinde ters çevirir. */
  flipParity: string;
  /** Üst katın ön ve arka kenarlarının yerini değiştirir. */
  swapParity: string;
}

/** İnmiş küpü 3x3'ün adımlarıyla bitirir. Tek sayılı küplerde `parity` gerekmez. */
export function finishLikeCube3(
  run: TeachingRun,
  { toCube3, fromCube3, slotStickers }: ReducibleCube,
  parity?: ParityAlgorithms,
): void {
  /** 3x3'ün aşamalarını bu küpte yapar. `stage` verilirse adımlar o aşamaya yazılır. */
  const play = (stages: readonly ((inner: TeachingRun) => void)[], stage?: string) => {
    const inner = new TeachingRun(cube3Core, toCube3(run.state), 'cube3');
    stages.forEach(next => next(inner));
    for (const step of inner.steps) {
      run.add({ ...step, ...(stage && { stage }), focus: fromCube3(step.focus) });
    }
  };
  const hasIssue = (key: string) =>
    validateCube3(toCube3(run.state)).some(issue => issue.key === key);

  play([holdWhiteDown, whiteCross, whiteCorners, middleLayer]);
  if (parity && hasIssue('issues.flippedEdge')) {
    const [top] = slotStickers('UF');
    const turns = [[], ...[1, 3, 2].map(amount => [turnToken('U', amount, 4)])];
    const prepare = run.find(turns, s => s[top] !== FACE.D)!;
    run.step('flipParity', 'flipParity', prepare, parity.flipParity, slotStickers('UF'));
  }
  play([yellowCross, yellowEdges]);
  if (parity && hasIssue('issues.swappedPieces')) {
    run.step('swapParity', 'swapParity', [], parity.swapParity, [
      ...slotStickers('UF'),
      ...slotStickers('UB'),
    ]);
    play([yellowEdges], 'swapParity');
  }
  play([cornerPlaces, cornerTwists]);
}
