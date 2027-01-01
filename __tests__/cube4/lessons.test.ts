import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { cube4 } from '../../src/puzzles/cube4';
import { CENTERS, isReduced, slotStickers, toCube3 } from '../../src/puzzles/cube4/pieces';
import { validateCube3 } from '../../src/puzzles/cube3/validate';
import { BLANK } from '../../src/puzzles/entry';

const { core, lessons } = cube4;
const text = (key: string) =>
  key.split('.').reduce<any>((node, part) => node?.[part], tr as unknown);
const casesOf = (id: string) => lessons.find(l => l.id === id)!.cases;
const end = ({ start, moves }: (typeof lessons)[number]['cases'][number]) =>
  core.apply(start, moves);
const at = (s: State, slot: string) => slotStickers(slot).map(p => s[p]);
const count = (s: State, face: string, color: number) => at(s, face).filter(c => c === color).length;
const TOP = ['UFR', 'URB', 'UBL', 'ULF'];

test('dersler hamlelerle başlar, 4x4 aşamalarını sırayla anlatır, metinleri yazılmıştır', () => {
  expect(lessons.map(l => l.id)).toEqual([
    'basics',
    'firstCenters',
    'sideCenters',
    'edgePairs',
    'likeCube3',
    'flipParity',
    'swapParity',
  ]);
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
      expect(cube4.playFamilies).toContain(core.turn(token).family.name);
    }
    expect(start).toHaveLength(96);
    expect(focus.every(p => start[p] !== BLANK)).toBe(true);
  }
});

test('merkez örnekleri anlatılan sayıda parça taşır ve üst merkezi bitirir', () => {
  for (const c of [...casesOf('firstCenters'), ...casesOf('sideCenters')]) {
    const color = at(end(c), 'U')[0];
    expect(count(end(c), 'U', color)).toBe(4);
    expect(count(c.start, 'U', color)).toBe(4 - c.focus.length);
    expect(c.focus.map(p => c.start[p])).toEqual(c.focus.map(() => color));
  }
  const last = casesOf('sideCenters')[2];
  expect(CENTERS.every((s, i) => end(last)[s] === end(last)[CENTERS[i - (i % 4)]])).toBe(true);
});

test('yan merkezlerin sırası metindeki gibidir', () => {
  // Beyaz solda, sarı sağda; küp yukarı yuvarlandıkça üste gelen renkler.
  let cube = core.apply(core.solved, 'x2 z');
  expect([at(cube, 'L')[0], at(cube, 'R')[0]]).toEqual([0, 3]);
  const order = ['turuncu', 'mavi', 'kırmızı', 'yeşil'];
  const names = Object.values(tr.colors);
  for (const name of order) {
    expect(names[at(cube, 'U')[0]]).toBe(name);
    cube = core.apply(cube, 'x');
  }
  expect(tr.cube4.lessons.sideCenters.second).toContain(order.join(', '));
});

test('kenar örneklerinde iki yarım sol önde birleşir', () => {
  for (const c of casesOf('edgePairs')) {
    const [f1, f2, l1, l2] = at(end(c), 'FL');
    expect([f1 === f2, l1 === l2, f1 !== BLANK]).toEqual([true, true, true]);
    expect(c.focus).toHaveLength(4);
  }
});

test('parite örnekleri anlatıldığı gibidir', () => {
  const [flip] = casesOf('flipParity');
  const up = (s: State) => ['UF', 'UR', 'UB', 'UL'].filter(e => at(s, e)[0] === 3).length;
  expect([up(flip.start), up(end(flip))]).toEqual([3, 4]);

  const [swap, again] = casesOf('swapParity');
  expect(cube4.validate(swap.start)).toEqual([]);
  expect(isReduced(swap.start)).toBe(true);
  expect(validateCube3(toCube3(swap.start)).map(i => i.key)).toEqual(['issues.swappedPieces']);
  const placed = TOP.filter(slot =>
    [...slot].every(face => at(swap.start, slot).includes(at(swap.start, face)[0])),
  );
  expect(placed).toHaveLength(2);
  expect(validateCube3(toCube3(end(swap)))).toEqual([]);
  const fits = (s: State, side: string) => at(s, `U${side}`)[2] === at(s, side)[0];
  expect(['F', 'B', 'L', 'R'].map(side => fits(swap.start, side))).toEqual([true, true, true, true]);
  expect(['F', 'B', 'L', 'R'].map(side => fits(again.start, side))).toEqual([true, true, false, false]);
  expect(core.apply(end(swap), 'y')).toEqual(again.start);
});
