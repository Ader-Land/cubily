import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { BLANK } from '../../src/puzzles/entry';
import { pyraminx } from '../../src/puzzles/pyraminx';
import { slotStickers } from '../../src/puzzles/pyraminx/core';

const { core, lessons } = pyraminx;
const text = (key: string) =>
  key.split('.').reduce<any>((node, part) => node?.[part], tr as unknown);
const casesOf = (id: string) => lessons.find(l => l.id === id)!.cases;
const end = ({ start, moves }: (typeof lessons)[number]['cases'][number]) =>
  core.apply(start, moves);
/** Boyalı parçalar çözülmüş haldeki gibi mi? */
const home = (state: State, ...slots: string[]) =>
  slots.flatMap(slotStickers).every(s => state[s] === core.solved[s]);

test('dersler hamlelerle başlar, çözümün aşamalarıyla sürer, metinleri yazılmıştır', () => {
  expect(lessons.map(l => l.id)).toEqual(['basics', ...pyraminx.stages]);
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
      expect(pyraminx.playFamilies).toContain(core.turn(token).family.name);
    }
    expect(start).toHaveLength(36);
    expect(focus.every(p => start[p] !== BLANK)).toBe(true);
  }
});

test('uç ve merkez örnekleri yanlış başlar, doğru biter', () => {
  const [tip, second] = casesOf('tips');
  expect(home(tip.start, 'u')).toBe(false);
  expect(home(end(tip), 'u', 'U')).toBe(true);
  expect(home(second.start, 'r')).toBe(false);
  expect(home(end(second), 'r', 'R')).toBe(true);
  const [right, left] = casesOf('centers');
  expect(home(right.start, 'R')).toBe(false);
  expect(end(right)).toEqual(left.start);
  expect(home(end(left), 'L', 'R', 'B')).toBe(true);
});

test('alt kenar örnekleri anlatılan yerden başlar, kenar yerine iner', () => {
  const [left, right, out] = casesOf('firstEdges');
  const [GREEN, YELLOW] = [0, 3];
  expect(slotStickers('UL').map(s => left.start[s])).toEqual([GREEN, YELLOW]);
  expect(slotStickers('UR').map(s => right.start[s])).toEqual([GREEN, YELLOW]);
  for (const c of [left, right]) {
    expect(home(end(c), 'L', 'R', 'B', 'LR', 'LB', 'RB')).toBe(true);
  }
  // Ters duran kenar: iki rengi de doğru, yerleri yanlış.
  expect(slotStickers('LR').map(s => out.start[s])).toEqual([YELLOW, GREEN]);
  expect(home(out.start, 'L', 'R', 'B', 'LB', 'RB')).toBe(true);
  expect(slotStickers('LR').every(s => end(out)[s] === BLANK)).toBe(true);
});

test('üst kenar örnekleri gerçek piramitlerdir ve piramidi bitirir', () => {
  const [right, left, flip] = casesOf('lastEdges');
  for (const c of [right, left, flip]) {
    expect(pyraminx.validate(c.start)).toEqual([]);
  }
  expect(core.isSolved(end(right))).toBe(true);
  expect(end(left)).toEqual(flip.start);
  expect(home(flip.start, 'UB')).toBe(true);
  expect(core.isSolved(end(flip))).toBe(true);
});
