import tr from '../../src/i18n/tr.json';
import { cube2 } from '../../src/puzzles/cube2';
import { slotStickers } from '../../src/puzzles/cube2/core';
import { BLANK } from '../../src/puzzles/entry';

const { core, lessons } = cube2;
const [WHITE, YELLOW] = [0, 3];
const HOME = core.apply(core.solved, 'x2');
const text = (key: string) =>
  key.split('.').reduce<any>((node, part) => node?.[part], tr as unknown);
const casesOf = (id: string) => lessons.find(l => l.id === id)!.cases;
const end = ({ start, moves }: (typeof lessons)[number]['cases'][number]) =>
  core.apply(start, moves);

test('dersler hamlelerle başlar, çözümün aşamalarıyla sürer, metinleri yazılmıştır', () => {
  expect(lessons.map(l => l.id)).toEqual(['basics', ...cube2.stages]);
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
      expect(cube2.playFamilies).toContain(core.turn(token).family.name);
    }
    expect(start).toHaveLength(24);
    expect(focus.every(p => start[p] !== BLANK)).toBe(true);
  }
});

test('beyaz köşe örnekleri anlatılan yönden başlar, köşe yerine iner', () => {
  const [right, front, top, out] = casesOf('whiteCorners');
  const own = slotStickers('DFR');
  [
    [right, 'RUF'],
    [front, 'FUR'],
    [top, 'UFR'],
  ].forEach(([c, at]) => {
    const example = c as typeof right;
    expect(example.start[slotStickers(at as string)[0]]).toBe(WHITE);
    expect(own.map(p => end(example)[p])).toEqual(own.map(p => HOME[p]));
  });
  expect(own.some(p => out.start[p] === WHITE)).toBe(true);
  expect(out.start[own[0]]).not.toBe(WHITE);
  expect(own.every(p => end(out)[p] !== WHITE)).toBe(true);
});

test('köşe dersleri birbirini izler ve küpü bitirir', () => {
  const [one, none] = casesOf('cornerPlaces');
  expect(cube2.validate(none.start)).toEqual([]);
  expect(core.isSolved(end(one))).toBe(true);
  const [first, second] = casesOf('cornerTwists');
  expect(cube2.validate(first.start)).toEqual([]);
  expect(end(first)).toEqual(second.start);
  expect(second.start[slotStickers('UFR')[0]]).toBe(YELLOW);
  expect(core.isSolved(end(second))).toBe(true);
});
