import { createLessonKit } from '../shared/lessonKit';
import type { Lesson } from '../types';
import { CENTERS, skewbCore, slotStickers } from './core';
import { ALGORITHMS, CORNER_CASES } from './teaching';
import { FACE } from '../shared/cubeFaces';

/** Dersler boyunca beyaz altta, sarı üsttedir. */
const HOME = skewbCore.apply(skewbCore.solved, 'x2');
const { show, before, example, lesson } = createLessonKit({
  id: 'skewb',
  core: skewbCore,
  home: HOME,
  always: [],
  slotStickers,
});

const BOTTOM = ['DFR', 'DRB', 'DBL', 'DLF'].flatMap(slotStickers);
const TOP = ['UFR', 'URB', 'UBL', 'ULF'].flatMap(slotStickers);
const TOP_CENTER = CENTERS[FACE.U];
const step = (name: string) => `skewb.steps.${name}`;

function basics(): Lesson {
  const { solved } = skewbCore;
  return lesson('basics', 'cube.basics', solved, [
    example('skewb.examples.corner', solved, 'R'),
    example('skewb.examples.backwards', solved, "F'"),
    example('skewb.examples.lower', solved, 'r'),
    example('skewb.examples.sequence', solved, ALGORITHMS.four),
  ]);
}

function whiteCorners(): Lesson {
  const end = show([...BOTTOM, CENTERS[FACE.D]]);
  const insert = (name: keyof typeof CORNER_CASES) => {
    const { from, moves } = CORNER_CASES[name];
    return example(step(name), before(end, moves), moves, slotStickers(from));
  };
  return lesson('whiteCorners', 'skewb.stages.whiteCorners', end, [
    { ...insert('leftSide'), fromLeft: true },
    insert('leftFront'),
    insert('backRight'),
    insert('backUp'),
    insert('twistedRight'),
  ]);
}

function topCorners(): Lesson {
  const end = show([...BOTTOM, CENTERS[FACE.D], ...TOP]);
  const four = before(end, ALGORITHMS.four);
  // Küp çevrilip dörtlü bir kez daha geri alınınca yalnızca iki köşe yanlış kalır.
  const turned = ['', 'y', "y'", 'y2'].map(y => before(skewbCore.apply(four, y), ALGORITHMS.four));
  const [front] = slotStickers('FUR');
  const two = turned.find(
    state =>
      state[front] === FACE.D && TOP.filter((s, i) => i % 3 === 0 && state[s] === FACE.D).length === 2,
  )!;
  return lesson('topCorners', 'skewb.stages.topCorners', end, [
    example(step('fourSideways'), four, ALGORITHMS.four),
    example(step('twoSideways'), two, ALGORITHMS.four, slotStickers('UFR')),
  ]);
}

function centers(): Lesson {
  const { centerCycle, centerSwap } = ALGORITHMS;
  // Sarı üstte, yanlardaki dört merkez karşısındakiyle yer değiştirmiş: önce sekiz hamle, sonra üç dörtlü.
  const up = before(HOME, `${centerCycle} ${centerSwap}`);
  return lesson('centers', 'skewb.stages.centers', HOME, [
    example(step('centerCycle'), before(HOME, centerCycle), centerCycle, [TOP_CENTER]),
    example(step('centerSwap'), before(HOME, centerSwap), centerSwap, [TOP_CENTER]),
    example(step('centerUp'), up, centerCycle, [CENTERS[FACE.F]]),
  ]);
}

export const SKEWB_LESSONS: readonly Lesson[] = [
  basics(),
  whiteCorners(),
  topCorners(),
  centers(),
];
