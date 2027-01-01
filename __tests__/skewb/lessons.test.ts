import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { BLANK } from '../../src/puzzles/entry';
import { skewb } from '../../src/puzzles/skewb';
import { CENTERS, slotStickers } from '../../src/puzzles/skewb/core';

const { core, lessons } = skewb;
const text = (key: string) =>
  key.split('.').reduce<any>((node, part) => node?.[part], tr as unknown);
const casesOf = (id: string) => lessons.find(l => l.id === id)!.cases;
const end = ({ start, moves }: (typeof lessons)[number]['cases'][number]) =>
  core.apply(start, moves);
/** Derslerde beyaz alttadır. */
const HOME = core.apply(core.solved, 'x2');
const home = (state: State, ...slots: string[]) =>
  slots.flatMap(slotStickers).every(s => state[s] === HOME[s]);
/** Küp yana çevrilmiş olabilir. */
const fits = (state: State, ...slots: string[]) =>
  ['', 'y', "y'", 'y2'].some(turn => home(core.apply(state, turn), ...slots));
const LOWER = ['DFR', 'DRB', 'DBL', 'DLF', 'D'];
const UPPER = ['UFR', 'URB', 'UBL', 'ULF'];

test('dersler hamlelerle başlar, çözümün aşamalarıyla sürer, metinleri yazılmıştır', () => {
  expect(lessons.map(l => l.id)).toEqual(['basics', ...skewb.stages]);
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
      expect(skewb.playFamilies).toContain(core.turn(token).family.name);
    }
    expect(start).toHaveLength(30);
    expect(focus.every(p => start[p] !== BLANK)).toBe(true);
  }
});

test('beyaz köşe örnekleri tek köşe eksik başlar, beyaz yüzle biter', () => {
  for (const c of casesOf('whiteCorners')) {
    expect(home(c.start, 'DRB', 'DBL', 'DLF', 'D')).toBe(true);
    expect(home(c.start, 'DFR')).toBe(false);
    expect(c.focus.filter(p => c.start[p] === 0)).toHaveLength(1);
    expect(home(end(c), ...LOWER)).toBe(true);
  }
});

test('üst köşe örnekleri: dördü bir kez, ikisi iki kez yapılınca düzelir', () => {
  const [four, two] = casesOf('topCorners');
  const up = (s: State) => UPPER.filter(slot => s[slotStickers(slot)[0]] === 3).length;
  expect([up(four.start), up(end(four))]).toEqual([0, 4]);
  expect([up(two.start), up(end(two))]).toEqual([2, 0]);
  expect(home(end(four), ...LOWER, ...UPPER)).toBe(true);
  expect(fits(end(two), ...LOWER)).toBe(true);
});

test('merkez örnekleri gerçek küplerdir; ilk ikisi küpü bitirir', () => {
  const [cycle, swap, up] = casesOf('centers');
  for (const c of [cycle, swap, up]) {
    expect(skewb.validate(c.start)).toEqual([]);
    expect(fits(c.start, ...LOWER, ...UPPER)).toBe(true);
  }
  expect(core.isSolved(end(cycle))).toBe(true);
  expect(core.isSolved(end(swap))).toBe(true);
  expect(home(swap.start, 'B')).toBe(true);
  expect(home(up.start, 'U')).toBe(true);
  expect(end(up)).toEqual(swap.start);
  // Anlatıldığı gibi öndeki merkez yanlış, arkadaki de doğru değil.
  for (const [face, corner] of [[2, 'FDR'], [5, 'BDR']] as const) {
    expect(up.start[CENTERS[face]]).not.toBe(up.start[slotStickers(corner)[0]]);
  }
});
