import type { State } from '../../engine/types';
import { ALGORITHMS as ON_CUBE3 } from '../cube3/teaching';
import { COLOR_IDS } from '../shared/cubeFaces';
import { createLessonKit } from '../shared/lessonKit';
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
const TWO_LAYERS = [...FIRST_LAYER, ...places('FR', 'RB', 'BL', 'LF')];
/** Üst kenarların yalnızca yukarı bakan çıkartmaları. */
const CROSS = ['UF', 'UR', 'UB', 'UL'].flatMap(slot => slotStickers(slot).slice(0, 2));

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

/** Merkezler ve kenarlar bittikten sonrası: 3x3'ün adımları, dört katlı küpte. */
function likeCube3(): Lesson {
  const cross = main.show(places('DF', 'DR', 'DB', 'DL'));
  const layer = main.show(FIRST_LAYER);
  const layers = main.show(TWO_LAYERS);
  const yellow = main.show([...TWO_LAYERS, ...CROSS]);
  return main.lesson('likeCube3', 'cube4.lessons.likeCube3.name', layers, [
    main.placing('cube4.examples.edgeDown', 'F2', cross, 'DF'),
    main.placing('cube3.steps.cornerRight', ON_CUBE3.cornerRight, layer, 'DFR'),
    main.placing('cube3.steps.edgeRight', ON_CUBE3.edgeRight, layers, 'FR'),
    main.example('cube3.steps.crossLine', main.before(yellow, ON_CUBE3.yellowCross), ON_CUBE3.yellowCross),
  ]);
}

function flipParity(): Lesson {
  const moves = ALGORITHMS.flipParity;
  const end = main.show([...TWO_LAYERS, ...CROSS]);
  // Ters kenarın sarısı öne bakar; yan rengi bu aşamada önemsizdir.
  const yellow = slotStickers('FU').slice(0, 2);
  return main.lesson('flipParity', 'cube4.stages.flipParity', end, [
    main.example('cube4.steps.flipParity', main.before(end, moves), moves, yellow),
  ]);
}

function swapParity(): Lesson {
  const moves = ALGORITHMS.swapParity;
  const edges = ON_CUBE3.yellowEdges;
  // Kenarlar yerinde, sağdaki iki köşe birbirinin yerinde.
  const start = cube4Core.apply(
    main.home,
    `${moves} U ${edges} U2 ${edges} ${ON_CUBE3.cornerCycle}`,
  );
  const between = cube4Core.apply(start, `${moves} y`);
  return main.lesson('swapParity', 'cube4.stages.swapParity', main.home, [
    main.example('cube4.steps.swapParity', start, moves, places('UF', 'UB')),
    main.example('cube4.examples.edgesAgain', between, edges, places('UF', 'UB')),
  ]);
}

export const CUBE4_LESSONS: readonly Lesson[] = [
  basics(),
  firstCenters(),
  sideCenters(),
  edgePairs(),
  likeCube3(),
  flipParity(),
  swapParity(),
];
