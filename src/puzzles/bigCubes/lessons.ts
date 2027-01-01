import type { State } from '../../engine/types';
import { COLOR_IDS } from '../shared/cubeFaces';
import { createLessonKit } from '../shared/lessonKit';
import { likeCube3Lessons } from '../shared/likeCube3Lessons';
import type { Lesson } from '../types';
import type { BigCube } from './cube';
import { wingSwap } from './edges';
import { PARITY } from './teaching';

const ID = 'bigCubes';
/** Derslerde kullanılan hamleler; öğretici çözümün en sık yaptıklarıdır. */
const MOVES = {
  centerBar: "Rw U2 Rw'",
  centerTurn: "Rw U Rw'",
  centerSingle: "Rw U Lw' U' Rw' U Lw",
  edgeOut: "Dw R U R' Dw'",
  edgeFlip: "Dw R F' U R' F Dw'",
  edgeCycle: "Dw R U R' Dw' R U' R'",
  edgeSwap: wingSwap(1),
} as const;

export function createLessons(cube: BigCube): Lesson[] {
  const { core, n, depth, centers, fixedCenters, slotStickers } = cube;
  const labels = core.solved.map((_, i) => i);
  const places = (...slots: string[]) => slots.flatMap(slotStickers);

  /** Küp her derste, o aşamada tutulduğu gibi durur. */
  const kitFor = (hold: string, always: readonly number[]) => {
    const home = core.apply(core.solved, hold);
    return { home, ...createLessonKit({ id: ID, core, home, always, slotStickers }) };
  };
  /** Beyaz üstte. */
  const first = kitFor('', []);
  /** Beyaz solda, sarı sağda. */
  const sides = kitFor('x2 z', places('L', 'R'));
  /** Beyaz altta, sarı üstte; merkezler bitmiş. */
  const main = kitFor('x2', centers);

  /** Anlatımın ikinci paragrafı, küpün katlarına göre değişen ders. */
  const withSecond = (lesson: Lesson, key: string): Lesson => ({
    ...lesson,
    intro: [lesson.intro[0], { key: `${ID}.lessons.${lesson.id}.${key}` }],
  });

  function basics(): Lesson {
    const { solved } = core;
    const lesson = first.lesson('basics', 'cube.basics', solved, [
      first.example('cube.examples.moveRight', solved, 'R'),
      first.example('cube4.examples.wide', solved, 'Rw'),
      first.example('cube4.examples.wideBackwards', solved, "Uw'"),
      ...(depth > 2 ? [first.example(`${ID}.examples.three`, solved, '3Rw')] : []),
      ...(fixedCenters ? [first.example(`${ID}.examples.middle`, solved, "M'")] : []),
    ]);
    return depth > 2 ? withSecond(lesson, 'secondLarge') : lesson;
  }

  /** Hamlelerle önden üst yüze çıkan merkezler, hamleden önceki yerleriyle. */
  function comingUp(moves: string): number[] {
    const moved = core.apply(labels, moves);
    return slotStickers('U')
      .map(s => moved[s])
      .filter(s => slotStickers('F').includes(s));
  }

  /** Üst yüzü `end` durumuna getiren hamleler. */
  const centerCases = (
    kit: typeof first,
    end: State,
    names: readonly ('centerBar' | 'centerTurn' | 'centerSingle')[],
  ) =>
    names.map(name => {
      const moves = MOVES[name];
      const focus = comingUp(moves);
      return kit.example(`${ID}.steps.${name}`, kit.before(end, moves), moves, focus, {
        color: COLOR_IDS[end[slotStickers('U')[0]]],
        count: focus.length,
      });
    });

  function firstCenters(): Lesson {
    const lesson = first.lesson(
      'firstCenters',
      `${ID}.stages.firstCenters`,
      first.show(places('U', 'D')),
      centerCases(first, first.show(places('U')), ['centerBar', 'centerTurn', 'centerSingle']),
    );
    return {
      ...lesson,
      intro: [
        { key: `${ID}.lessons.firstCenters.${fixedCenters ? 'first' : 'firstEven'}` },
        lesson.intro[1],
      ],
    };
  }

  function sideCenters(): Lesson {
    const all = sides.show(centers);
    const moves = MOVES.centerSingle;
    return sides.lesson('sideCenters', `${ID}.stages.sideCenters`, all, [
      ...centerCases(sides, sides.show(places('U')), ['centerBar', 'centerSingle']),
      sides.example(
        `${ID}.examples.lastCenters`,
        sides.before(all, moves),
        moves,
        comingUp(moves),
      ),
    ]);
  }

  /** Sağ öndeki kenarın üst yarısı; çift sayılı küpte ortadaki iki parçanın üstteki dahil. */
  const upperHalf = ['FR', 'RF'].flatMap(slot =>
    slotStickers(slot).slice(0, Math.ceil((n - 2) / 2)),
  );

  function edgePairs(): Lesson {
    const end = main.show(places('UF'));
    const flipped = main.show(upperHalf);
    const source = core.apply(labels, MOVES.edgeFlip);
    const count = 1;
    return main.lesson('edgePairs', `${ID}.stages.edgePairs`, main.show(places(...EDGES)), [
      main.placing(`${ID}.steps.edgeOut`, MOVES.edgeOut, end, 'UF', { count }),
      main.placing(`${ID}.examples.edgeFromTop`, `U' F' ${MOVES.edgeOut}`, end, 'UF'),
      main.example(
        `${ID}.steps.edgeFlip`,
        main.before(flipped, MOVES.edgeFlip),
        MOVES.edgeFlip,
        upperHalf.map(s => source[s]),
        { count },
      ),
    ]);
  }

  /** Son birkaç parça: üçlü dolaşım ve aynı kenardaki iki parçanın yer değişimi. */
  function lastEdges(): Lesson {
    const all = main.show(places(...EDGES));
    const { edgeCycle, edgeSwap } = MOVES;
    const cycled = core.apply(labels, edgeCycle);
    const moving = places(...EDGES).filter(s => cycled[s] !== s);
    const wings = cube.wingLevels[0].filter(w => w.every(s => slotStickers('UF').includes(s)));
    return main.lesson('lastEdges', `${ID}.lessons.lastEdges.name`, all, [
      main.example(
        `${ID}.steps.edgeCycle`,
        main.before(all, edgeCycle),
        edgeCycle,
        moving.map(s => cycled[s]),
        { count: moving.length / 2 },
      ),
      main.example(`${ID}.steps.edgeSwap`, main.before(all, edgeSwap), edgeSwap, wings.flat()),
    ]);
  }

  return [
    basics(),
    firstCenters(),
    sideCenters(),
    edgePairs(),
    lastEdges(),
    ...likeCube3Lessons({
      id: ID,
      core,
      home: main.home,
      kit: main,
      slotStickers,
      parity: fixedCenters ? undefined : PARITY,
    }),
  ];
}

const EDGES = ['UF', 'UR', 'UB', 'UL', 'DF', 'DR', 'DB', 'DL', 'FR', 'RB', 'BL', 'LF'];
