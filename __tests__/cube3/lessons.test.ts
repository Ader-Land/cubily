import tr from '../../src/i18n/tr.json';
import { cube3 } from '../../src/puzzles/cube3';
import { slotStickers } from '../../src/puzzles/cube3/cubies';
import { BLANK } from '../../src/puzzles/entry';

const { core, lessons } = cube3;
const WHITE = 0;
const YELLOW = 3;
const text = (key: string) =>
  key.split('.').reduce<any>((node, part) => node?.[part], tr as unknown);
const caseOf = (id: string, step: string) =>
  lessons
    .find(l => l.id === id)!
    .cases.find(c => c.text.key.endsWith(`.${step}`))!;
const centerOf = (state: readonly number[], place: number) =>
  state[Math.floor(place / 9) * 9 + 4];
const matches = (state: readonly number[], places: readonly number[]) =>
  places.every(p => state[p] === centerOf(state, p));

test('ilk ders hamleler, sonrakiler çözümün aşamalarıdır', () => {
  expect(lessons.map(l => l.id)).toEqual(['basics', ...cube3.stages]);
});

test('bütün ders metinleri yazılmış', () => {
  for (const { name, goal, intro, cases } of lessons) {
    for (const { key } of [name, goal, ...intro, ...cases.map(c => c.text)]) {
      expect([key, typeof text(key)]).toEqual([key, 'string']);
    }
  }
});

test('her hamle parmakla yapılabilir ve işaretli parça boyalıdır', () => {
  for (const { moves, start, focus } of lessons.flatMap(l => l.cases)) {
    expect(moves.length).toBeGreaterThan(0);
    for (const token of moves) {
      expect(cube3.playFamilies).toContain(core.turn(token).family.name);
    }
    expect(start).toHaveLength(54);
    expect(focus.every(p => start[p] !== BLANK)).toBe(true);
  }
});

/** Anlatım, küpte görünenle uyuşmalı. */
test('beyaz kenar örnekleri anlatıldığı gibi başlar', () => {
  const white = (step: string) => {
    const { start, focus } = caseOf('whiteCross', step);
    return focus.filter(p => start[p] === WHITE);
  };
  expect(white('petalFromRight')).toEqual([slotStickers('RF')[0]]);
  expect(white('petalFromLeft')).toEqual([slotStickers('LF')[0]]);
  expect(white('petalFromBottom')).toEqual([slotStickers('DF')[0]]);
  expect(white('petalFlipped')).toEqual([slotStickers('FU')[0]]);
  const flipped = caseOf('whiteCross', 'petalFlipped');
  expect(core.apply(flipped.start, flipped.moves)[slotStickers('UR')[0]]).toBe(
    WHITE,
  );
  const down = caseOf('whiteCross', 'petalDown');
  expect(matches(core.apply(down.start, down.moves), slotStickers('DF'))).toBe(
    true,
  );
});

test.each([
  ['whiteCorners', 'cornerRight', 'DFR', 'RUF'],
  ['whiteCorners', 'cornerFront', 'DFR', 'FUR'],
  ['whiteCorners', 'cornerTop', 'DFR', 'UFR'],
])(
  '%s/%s: köşe yerinin üstünde, beyazı söylenen yöne bakar ve yerine iner',
  (id, step, home, at) => {
    const { start, moves } = caseOf(id, step);
    expect(start[slotStickers(at)[0]]).toBe(WHITE);
    expect(matches(core.apply(start, moves), slotStickers(home))).toBe(true);
  },
);

test.each([
  ['edgeRight', 'FR', 'R'],
  ['edgeLeft', 'FL', 'L'],
])('%s: ön renk merkezle aynıdır, kenar yerine iner', (step, home, side) => {
  const { start, moves } = caseOf('middleLayer', step);
  const [top, front] = slotStickers('UF');
  expect(start[front]).toBe(centerOf(start, front));
  expect(start[top]).toBe(centerOf(start, slotStickers(`${side}U`)[0]));
  expect(matches(core.apply(start, moves), slotStickers(home))).toBe(true);
});

test('yerinde ters duran parçalar üst kata çıkar', () => {
  const corner = caseOf('whiteCorners', 'cornerOut');
  expect(corner.focus.some(p => corner.start[p] === WHITE)).toBe(true);
  expect(matches(corner.start, corner.focus)).toBe(false);
  expect(
    slotStickers('DFR').every(
      p => core.apply(corner.start, corner.moves)[p] !== WHITE,
    ),
  ).toBe(true);
  const edge = caseOf('middleLayer', 'edgeOut');
  const [f, r] = slotStickers('FR');
  expect([edge.start[f], edge.start[r]]).toEqual([
    centerOf(edge.start, r),
    centerOf(edge.start, f),
  ]);
  expect(core.apply(edge.start, edge.moves)[f]).toBe(BLANK);
});

test('sarı şekiller nokta, L, çizgi, artı sırasıyla ilerler', () => {
  const shape = (state: readonly number[]) =>
    ['UB', 'UR', 'UF', 'UL'].filter(s => state[slotStickers(s)[0]] === YELLOW)
      .length;
  const cases = lessons.find(l => l.id === 'yellowCross')!.cases;
  expect(cases.map(c => shape(c.start))).toEqual([0, 2, 2]);
  expect(cases.map(c => shape(core.apply(c.start, c.moves)))).toEqual([
    2, 2, 4,
  ]);
  const [, corner, line] = cases.map(c => c.start);
  expect([
    corner[slotStickers('UB')[0]],
    corner[slotStickers('UL')[0]],
  ]).toEqual([YELLOW, YELLOW]);
  expect([line[slotStickers('UR')[0]], line[slotStickers('UL')[0]]]).toEqual([
    YELLOW,
    YELLOW,
  ]);
});

test('uyan sarı kenarlar anlatılan yerdedir', () => {
  const fitting = (step: string) =>
    ['UF', 'UR', 'UB', 'UL'].filter(s =>
      matches(caseOf('yellowEdges', step).start, slotStickers(s)),
    );
  expect(fitting('edgesNeighbours')).toEqual(['UR', 'UB']);
  expect(fitting('edgesOpposite')).toEqual(['UF', 'UB']);
  for (const step of ['edgesAlign', 'edgesNeighbours']) {
    const { start, moves } = caseOf('yellowEdges', step);
    const end = core.apply(start, moves);
    expect(
      ['UF', 'UR', 'UB', 'UL'].every(s => matches(end, slotStickers(s))),
    ).toBe(true);
  }
});

test('son iki dersin örnekleri birbirini izler ve küpü bitirir', () => {
  const one = caseOf('cornerPlaces', 'cornersOneRight');
  expect(core.isSolved(core.apply(one.start, one.moves))).toBe(true);
  const [first, second] = lessons.find(l => l.id === 'cornerTwists')!.cases;
  // İlk örnek yalnızca bir köşeyi düzeltir; küp başta gerçek ve çözülebilirdir.
  expect(cube3.validate(first.start)).toEqual([]);
  expect(core.apply(first.start, first.moves)).toEqual(second.start);
  expect(core.isSolved(core.apply(second.start, second.moves))).toBe(true);
  expect(core.apply(first.start, first.moves)[slotStickers('UFR')[0]]).toBe(
    YELLOW,
  );
});
