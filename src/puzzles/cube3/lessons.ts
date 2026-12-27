import { parseAlgorithm } from '../../engine/notation';
import type { State } from '../../engine/types';
import { BLANK } from '../entry';
import type { Lesson, LessonCase } from '../types';
import { cube3Core, FACE } from './core';
import { CENTERS, slotStickers } from './cubies';
import { ALGORITHMS, CUBE3_STAGES } from './teaching';

const YELLOW = FACE.D;
/** Dersler boyunca beyaz altta, sarı üsttedir. */
const HOME = cube3Core.apply(cube3Core.solved, 'x2');
const PLACES = cube3Core.solved.map((_, i) => i);

const places = (...slots: string[]) => slots.flatMap(slotStickers);
const WHITE_EDGES = places('DF', 'DR', 'DB', 'DL');
const FIRST_LAYER = [...WHITE_EDGES, ...places('DFR', 'DRB', 'DBL', 'DLF')];
const TWO_LAYERS = [...FIRST_LAYER, ...places('FR', 'RB', 'BL', 'LF')];
const TOP_EDGES = places('UF', 'UR', 'UB', 'UL');
/** Üst kenarların yukarı bakan çıkartmaları: ön, sağ, arka, sol. */
const CROSS = ['UF', 'UR', 'UB', 'UL'].map(slot => slotStickers(slot)[0]);
const TOP_CORNERS = ['UFR', 'URB', 'UBL', 'ULF'];

/** Yalnızca konuyla ilgili çıkartmaları boyalı bırakır. Merkezler hep görünür. */
const show = (visible: readonly number[]): State =>
  HOME.map((c, i) => (visible.includes(i) || CENTERS.includes(i) ? c : BLANK));

/** Hamleler yapılınca `end` durumuna varan başlangıç. */
const before = (end: State, moves: string) =>
  cube3Core.apply(end, cube3Core.invert(parseAlgorithm(moves)));

/** Hamlelerin sonunda `slot` yerine gelecek parçanın baştaki yeri. */
function comingTo(slot: string, moves: string): number[] {
  const start = before(PLACES, moves);
  return slotStickers(slot).map(place => start.indexOf(place));
}

function example(
  text: string,
  start: State,
  moves: string,
  focus: readonly number[] = [],
  params?: Record<string, number>,
): LessonCase {
  const key = `cube3.${text}`;
  return {
    text: { key, ...(params && { params }) },
    start,
    moves: parseAlgorithm(moves),
    focus,
  };
}

/** Algoritmanın `slot` yerine oturttuğu parça. */
const placing = (text: string, moves: string, end: State, slot: string) =>
  example(text, before(end, moves), moves, comingTo(slot, moves));

const SETUPS = ['', 'U', "U'", 'U2'].flatMap(u =>
  ['', 'y', "y'", 'y2'].map(y => `${y} ${u}`),
);

/** `next` durumuna götüren, `test` şartına uyan başlangıç; ara çevirmeler denenerek bulunur. */
function leadingTo(
  next: State,
  moves: string,
  test: (s: State) => boolean,
): State {
  const start = SETUPS.map(setup => before(next, `${moves} ${setup}`)).find(
    test,
  );
  if (!start) {
    throw new Error(`Ders örneği kurulamadı: ${moves}`);
  }
  return start;
}

const matchesCenter = (s: State, place: number) =>
  s[place] === s[CENTERS[cube3Core.geometry.stickers[place].face]];
const fits = (s: State, slot: string) =>
  slotStickers(slot).every(p => matchesCenter(s, p));
/** Köşe, yönü ne olursa olsun kendi yerinde mi? */
const isAtHome = (s: State, slot: string) => {
  const own = slotStickers(slot);
  const colors = own.map(p => s[p]);
  return own.every(p =>
    colors.includes(s[CENTERS[cube3Core.geometry.stickers[p].face]]),
  );
};

/** Beyaz kenarları üstteki sarı merkezin çevresine çıkaran hamleler. */
const DAISY = 'F2 R2 B2 L2';
const daisy = cube3Core.apply(show(WHITE_EDGES), DAISY);

function whiteCross(): LessonCase[] {
  const withoutFront = cube3Core.apply(show(places('DR', 'DB', 'DL')), DAISY);
  return [
    placing('steps.petalFromRight', "F'", daisy, 'UF'),
    { ...placing('steps.petalFromLeft', 'F', daisy, 'UF'), fromLeft: true },
    placing('steps.petalFromBottom', 'F2', daisy, 'UF'),
    placing('examples.petalFlipped', 'F R', withoutFront, 'UR'),
    example('steps.petalDown', daisy, 'F2', slotStickers('UF')),
  ];
}

function whiteCorners(): LessonCase[] {
  const end = show(FIRST_LAYER);
  // Köşe iki kez dönünce kendi yerinde, ama yanlış yönde kalır.
  const stuck = cube3Core.apply(end, "R U R' U' R U R' U'");
  return [
    placing('steps.cornerRight', ALGORITHMS.cornerRight, end, 'DFR'),
    placing('steps.cornerFront', ALGORITHMS.cornerFront, end, 'DFR'),
    placing('steps.cornerTop', ALGORITHMS.cornerTop, end, 'DFR'),
    example(
      'steps.cornerOut',
      stuck,
      ALGORITHMS.cornerRight,
      slotStickers('DFR'),
    ),
  ];
}

function middleLayer(): LessonCase[] {
  const end = show(TWO_LAYERS);
  const flipped = cube3Core.apply(
    end,
    `${ALGORITHMS.edgeRight} U2 ${ALGORITHMS.edgeRight}`,
  );
  return [
    placing('steps.edgeRight', ALGORITHMS.edgeRight, end, 'FR'),
    {
      ...placing('steps.edgeLeft', ALGORITHMS.edgeLeft, end, 'FL'),
      fromLeft: true,
    },
    example('steps.edgeOut', flipped, ALGORITHMS.edgeRight, slotStickers('FR')),
  ];
}

function yellowCross(): LessonCase[] {
  const moves = ALGORITHMS.yellowCross;
  const shape = (s: State) =>
    CROSS.map(p => (s[p] === YELLOW ? 1 : 0)).join('');
  const line = before(show([...TWO_LAYERS, ...CROSS]), moves);
  const corner = leadingTo(line, moves, s => shape(s) === '0011');
  const dot = leadingTo(corner, moves, s => shape(s) === '0000');
  return [
    example('steps.crossDot', dot, moves),
    example('steps.crossCorner', corner, moves),
    example('steps.crossLine', line, moves),
  ];
}

function yellowEdges(): LessonCase[] {
  const moves = ALGORITHMS.yellowEdges;
  const end = show([...TWO_LAYERS, ...TOP_EDGES]);
  const neighbours = before(end, moves);
  const opposite = leadingTo(
    neighbours,
    moves,
    s => fits(s, 'UF') && fits(s, 'UB') && !fits(s, 'UL') && !fits(s, 'UR'),
  );
  return [
    example('steps.edgesAlign', before(end, 'U'), 'U'),
    example('steps.edgesNeighbours', neighbours, moves),
    example('steps.edgesOpposite', opposite, moves),
  ];
}

function cornerPlaces(): LessonCase[] {
  const moves = ALGORITHMS.cornerCycle;
  const oneRight = before(HOME, moves);
  const noneRight = leadingTo(
    oneRight,
    moves,
    s => !TOP_CORNERS.some(c => isAtHome(s, c)),
  );
  return [
    example('steps.cornersOneRight', oneRight, moves, slotStickers('UFR')),
    example('steps.cornersNoneRight', noneRight, moves),
  ];
}

function cornerTwists(): LessonCase[] {
  const twist = (times: number) =>
    Array(times).fill(ALGORITHMS.cornerTwist).join(' ');
  const second = `U ${twist(4)} U'`;
  const between = before(HOME, second);
  const start = before(between, twist(2));
  return [
    example('steps.cornerTwist', start, twist(2), slotStickers('UFR'), {
      times: 2,
    }),
    example('examples.cornerTwistNext', between, second, slotStickers('URB'), {
      times: 4,
    }),
  ];
}

const { solved } = cube3Core;
const CASES: Record<
  (typeof CUBE3_STAGES)[number],
  { picture: State; cases: LessonCase[] }
> = {
  // Beyaz artı altta kalıp görünmez; resimde ona götüren papatya durur.
  whiteCross: { picture: daisy, cases: whiteCross() },
  whiteCorners: { picture: show(FIRST_LAYER), cases: whiteCorners() },
  middleLayer: { picture: show(TWO_LAYERS), cases: middleLayer() },
  yellowCross: {
    picture: show([...TWO_LAYERS, ...CROSS]),
    cases: yellowCross(),
  },
  yellowEdges: {
    picture: show([...TWO_LAYERS, ...TOP_EDGES]),
    cases: yellowEdges(),
  },
  cornerPlaces: { picture: HOME, cases: cornerPlaces() },
  cornerTwists: { picture: HOME, cases: cornerTwists() },
};

const lesson = (
  id: string,
  name: string,
  picture: State,
  cases: LessonCase[],
): Lesson => ({
  id,
  name: { key: name },
  goal: { key: `cube3.lessons.${id}.goal` },
  intro: ['first', 'second'].map(part => ({
    key: `cube3.lessons.${id}.${part}`,
  })),
  picture,
  cases,
});

export const CUBE3_LESSONS: readonly Lesson[] = [
  lesson('basics', 'cube3.lessons.basics.name', solved, [
    example('examples.moveRight', solved, 'R'),
    example('examples.moveBackwards', solved, "U'"),
    example('examples.moveTwice', solved, 'F2'),
    example('examples.moveSequence', solved, "R U R' U'"),
  ]),
  ...CUBE3_STAGES.map(stage =>
    lesson(
      stage,
      `cube3.stages.${stage}`,
      CASES[stage].picture,
      CASES[stage].cases,
    ),
  ),
];
