import type { State } from '../../engine/types';
import type { Lesson, LessonCase } from '../types';
import { FACE } from '../shared/cubeFaces';
import { createLessonKit } from '../shared/lessonKit';
import { cube3Core } from './core';
import { CENTERS, slotStickers } from './cubies';
import { ALGORITHMS, CUBE3_STAGES } from './teaching';

const YELLOW = FACE.D;
/** Dersler boyunca beyaz altta, sarı üsttedir. */
const HOME = cube3Core.apply(cube3Core.solved, 'x2');
const kit = createLessonKit({
  id: 'cube3',
  core: cube3Core,
  home: HOME,
  always: CENTERS,
  slotStickers,
});
const { show, before, example, placing, leadingTo, lesson } = kit;

const places = (...slots: string[]) => slots.flatMap(slotStickers);
const WHITE_EDGES = places('DF', 'DR', 'DB', 'DL');
const FIRST_LAYER = [...WHITE_EDGES, ...places('DFR', 'DRB', 'DBL', 'DLF')];
const TWO_LAYERS = [...FIRST_LAYER, ...places('FR', 'RB', 'BL', 'LF')];
const TOP_EDGES = places('UF', 'UR', 'UB', 'UL');
/** Üst kenarların yukarı bakan çıkartmaları: ön, sağ, arka, sol. */
const CROSS = ['UF', 'UR', 'UB', 'UL'].map(slot => slotStickers(slot)[0]);
const TOP_CORNERS = ['UFR', 'URB', 'UBL', 'ULF'];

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
    placing('cube3.steps.petalFromRight', "F'", daisy, 'UF'),
    { ...placing('cube3.steps.petalFromLeft', 'F', daisy, 'UF'), fromLeft: true },
    placing('cube3.steps.petalFromBottom', 'F2', daisy, 'UF'),
    placing('cube3.examples.petalFlipped', 'F R', withoutFront, 'UR'),
    example('cube3.steps.petalDown', daisy, 'F2', slotStickers('UF')),
  ];
}

function whiteCorners(): LessonCase[] {
  const end = show(FIRST_LAYER);
  // Köşe iki kez dönünce kendi yerinde, ama yanlış yönde kalır.
  const stuck = cube3Core.apply(end, "R U R' U' R U R' U'");
  return [
    placing('cube3.steps.cornerRight', ALGORITHMS.cornerRight, end, 'DFR'),
    placing('cube3.steps.cornerFront', ALGORITHMS.cornerFront, end, 'DFR'),
    placing('cube3.steps.cornerTop', ALGORITHMS.cornerTop, end, 'DFR'),
    example(
      'cube3.steps.cornerOut',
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
    placing('cube3.steps.edgeRight', ALGORITHMS.edgeRight, end, 'FR'),
    {
      ...placing('cube3.steps.edgeLeft', ALGORITHMS.edgeLeft, end, 'FL'),
      fromLeft: true,
    },
    example('cube3.steps.edgeOut', flipped, ALGORITHMS.edgeRight, slotStickers('FR')),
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
    example('cube3.steps.crossDot', dot, moves),
    example('cube3.steps.crossCorner', corner, moves),
    example('cube3.steps.crossLine', line, moves),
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
    example('cube3.steps.edgesAlign', before(end, 'U'), 'U'),
    example('cube3.steps.edgesNeighbours', neighbours, moves),
    example('cube3.steps.edgesOpposite', opposite, moves),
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
    example('cube3.steps.cornersOneRight', oneRight, moves, slotStickers('UFR')),
    example('cube3.steps.cornersNoneRight', noneRight, moves),
  ];
}

function cornerTwists(): LessonCase[] {
  const twist = (times: number) =>
    Array(times).fill(ALGORITHMS.cornerTwist).join(' ');
  const second = `U ${twist(4)} U'`;
  const between = before(HOME, second);
  const start = before(between, twist(2));
  return [
    example('cube3.steps.cornerTwist', start, twist(2), slotStickers('UFR'), {
      times: 2,
    }),
    example('cube.examples.cornerTwistNext', between, second, slotStickers('URB'), {
      times: 4,
    }),
  ];
}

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

export const CUBE3_LESSONS: readonly Lesson[] = [
  kit.basics(),
  ...CUBE3_STAGES.map(stage =>
    lesson(stage, `cube3.stages.${stage}`, CASES[stage].picture, CASES[stage].cases),
  ),
];
