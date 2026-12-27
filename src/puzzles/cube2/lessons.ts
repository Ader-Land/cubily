import type { State } from '../../engine/types';
import { ALGORITHMS } from '../cube3/teaching';
import { createLessonKit } from '../shared/lessonKit';
import type { Lesson } from '../types';
import { cube2Core, slotStickers } from './core';

/** Dersler boyunca beyaz altta, sarı üsttedir. */
const HOME = cube2Core.apply(cube2Core.solved, 'x2');
const kit = createLessonKit({
  id: 'cube2',
  core: cube2Core,
  home: HOME,
  always: [],
  slotStickers,
});
const { show, before, example, placing, leadingTo, lesson } = kit;

const TOP = ['UFR', 'URB', 'UBL', 'ULF'];

/** Köşe, yönü ne olursa olsun kendi yerinde mi? */
const isPlaced = (state: State, slot: string) => {
  const own = slotStickers(slot);
  return own.every(p => own.some(q => state[q] === HOME[p]));
};
/** Üst kat nasıl çevrilirse çevrilsin algoritmaya hazır tek bir doğru köşe kalmıyor. */
const noneRight = (state: State) =>
  ['U', 'U', 'U', 'U'].every((_, turns, list) => {
    const turned = cube2Core.apply(state, list.slice(0, turns));
    const placed = TOP.filter(slot => isPlaced(turned, slot)).length;
    return placed === 0 || placed === 2;
  }) && ['DFR', 'DRB', 'DBL', 'DLF'].every(slot => isPlaced(state, slot));

function whiteCorners(): Lesson {
  const end = show(['DFR', 'DRB', 'DBL', 'DLF'].flatMap(slotStickers));
  // Köşe iki kez dönünce kendi yerinde, ama yanlış yönde kalır.
  const stuck = cube2Core.apply(end, "R U R' U' R U R' U'");
  return lesson('whiteCorners', 'cube2.stages.whiteCorners', end, [
    placing('cube2.steps.cornerRight', ALGORITHMS.cornerRight, end, 'DFR'),
    placing('cube2.steps.cornerFront', ALGORITHMS.cornerFront, end, 'DFR'),
    placing('cube2.steps.cornerTop', ALGORITHMS.cornerTop, end, 'DFR'),
    example('cube2.steps.cornerOut', stuck, ALGORITHMS.cornerRight, slotStickers('DFR')),
  ]);
}

function cornerPlaces(): Lesson {
  const moves = ALGORITHMS.cornerCycle;
  const oneRight = before(HOME, moves);
  const none = leadingTo(oneRight, moves, noneRight);
  return lesson('cornerPlaces', 'cube2.stages.cornerPlaces', HOME, [
    example('cube2.steps.cornersOneRight', oneRight, moves, slotStickers('UFR')),
    example('cube2.steps.cornersNoneRight', none, moves),
  ]);
}

function cornerTwists(): Lesson {
  const twist = (times: number) => Array(times).fill(ALGORITHMS.cornerTwist).join(' ');
  const second = `U ${twist(4)} U'`;
  const between = before(HOME, second);
  const start = before(between, twist(2));
  return lesson('cornerTwists', 'cube2.stages.cornerTwists', HOME, [
    example('cube2.steps.cornerTwist', start, twist(2), slotStickers('UFR'), { times: 2 }),
    example('cube.examples.cornerTwistNext', between, second, slotStickers('URB'), { times: 4 }),
  ]);
}

export const CUBE2_LESSONS: readonly Lesson[] = [
  kit.basics(),
  whiteCorners(),
  cornerPlaces(),
  cornerTwists(),
];
