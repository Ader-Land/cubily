import type { State } from '../../engine/types';
import { COLOR_IDS } from '../shared/cubeFaces';
import { createLessonKit } from '../shared/lessonKit';
import { likeCube3Lessons } from '../shared/likeCube3Lessons';
import type { Lesson } from '../types';
import { cube4Core } from './core';
import { CENTERS, slotStickers } from './pieces';
import { ALGORITHMS } from './teaching';

/** Küp her derste, o aşamada tutulduğu gibi durur. */
const kitFor = (hold: string, always: readonly number[]) => {
  const home = cube4Core.apply(cube4Core.solved, hold);
  return { home, ...createLessonKit({ id: 'cube4', core: cube4Core, home, always, slotStickers }) };
};
/** Beyaz üstte. */
const first = kitFor('', []);
/** Beyaz solda, sarı sağda. */
const sides = kitFor('x2 z', ['L', 'R'].flatMap(slotStickers));
/** Beyaz altta, sarı üstte; merkezler bitmiş. */
const main = kitFor('x2', CENTERS);

const places = (...slots: string[]) => slots.flatMap(slotStickers);
const FIRST_LAYER = places('DF', 'DR', 'DB', 'DL', 'DFR', 'DRB', 'DBL', 'DLF');

function basics(): Lesson {
  const { solved } = cube4Core;
  return first.lesson('basics', 'cube.basics', solved, [
    first.example('cube.examples.moveRight', solved, 'R'),
    first.example('cube4.examples.wide', solved, 'Rw'),
    first.example('cube4.examples.wideBackwards', solved, "Uw'"),
    first.example('cube4.examples.sequence', solved, "Rw U Rw'"),
  ]);
}

/** Üst yüzün merkezine gelen parçalar, hamleden önceki yerleriyle. */
function comingUp(moves: string, from: string): number[] {
  const labels = cube4Core.solved.map((_, i) => i);
  const moved = cube4Core.apply(labels, moves);
  return slotStickers('U')
    .map(s => moved[s])
    .filter(s => slotStickers(from).includes(s));
}

function centerCases(kit: typeof first, end: State, names: readonly (keyof typeof ALGORITHMS)[]) {
  const color = COLOR_IDS[end[slotStickers('U')[0]]];
  const texts: Partial<Record<keyof typeof ALGORITHMS, string>> = {
    oneFront: 'centerOneFront',
    pairFront: 'centerPairFront',
    oneBottom: 'centerOneBottom',
  };
  return names.map(name => {
    const moves = ALGORITHMS[name];
    const from = name === 'oneBottom' ? 'D' : 'F';
    const focus = comingUp(moves, from);
    return kit.example(`cube4.steps.${texts[name]}`, kit.before(end, moves), moves, focus, { color });
  });
}

function firstCenters(): Lesson {
  const white = first.show(places('U'));
  return first.lesson('firstCenters', 'cube4.stages.firstCenters', first.show(places('U', 'D')), [
    ...centerCases(first, white, ['oneFront', 'pairFront', 'oneBottom']),
  ]);
}

function sideCenters(): Lesson {
  const top = sides.show(places('U'));
  const all = sides.show(CENTERS);
  const moves = ALGORITHMS.oneFront;
  return sides.lesson('sideCenters', 'cube4.stages.sideCenters', all, [
    ...centerCases(sides, top, ['pairFront', 'oneFront']),
    sides.example(
      'cube4.examples.lastCenters',
      sides.before(all, moves),
      moves,
      comingUp(moves, 'F'),
    ),
  ]);
}

function edgePairs(): Lesson {
  const end = main.show(places('FL'));
  const moves = ALGORITHMS.edgePair;
  const all = main.show([...CENTERS, ...FIRST_LAYER, ...places('FR', 'RB', 'BL', 'LF')]);
  const withSetup = (key: string, setup: string) =>
    main.placing(key, `${setup} ${moves}`, end, 'FL');
  return main.lesson('edgePairs', 'cube4.stages.edgePairs', all, [
    main.placing('cube4.steps.edgePair', moves, end, 'FL'),
    withSetup('cube4.examples.edgeFromTop', "U' R'"),
    withSetup('cube4.examples.edgeCrossed', "F D F' R"),
  ]);
}

export const CUBE4_LESSONS: readonly Lesson[] = [
  basics(),
  firstCenters(),
  sideCenters(),
  edgePairs(),
  ...likeCube3Lessons({
    id: 'cube4',
    core: cube4Core,
    home: main.home,
    kit: main,
    slotStickers,
    parity: ALGORITHMS,
  }),
];
