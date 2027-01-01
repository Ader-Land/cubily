import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { validateCube3 } from '../../src/puzzles/cube3/validate';
import { BLANK } from '../../src/puzzles/entry';
import { BIG_CUBES } from './helpers';

const text = (key: string) =>
  key.split('.').reduce<any>((node, part) => node?.[part], tr as unknown);
const TOP = ['UFR', 'URB', 'UBL', 'ULF'];
const EDGES = ['UF', 'UR', 'UB', 'UL', 'DF', 'DR', 'DB', 'DL', 'FR', 'RB', 'BL', 'LF'];

describe.each(BIG_CUBES)('$n x $n', ({ n, cube, puzzle }) => {
  const { core, lessons } = puzzle;
  const { slotStickers } = cube;
  const even = n % 2 === 0;
  const casesOf = (id: string) => lessons.find(l => l.id === id)!.cases;
  type Case = ReturnType<typeof casesOf>[number];
  const end = ({ start, moves }: Case) => core.apply(start, moves);
  const at = (s: State, slot: string) => slotStickers(slot).map(p => s[p]);
  const count = (s: State, face: string, color: number) =>
    at(s, face).filter(c => c === color).length;
  const whole = (s: State, slot: string) => {
    const own = at(s, slot);
    const side = own.length / slot.length;
    return !own.includes(BLANK) && own.every((c, i) => c === own[i - (i % side)]);
  };

  test('dersler sıralı, metinleri yazılmış', () => {
    expect(lessons.map(l => l.id)).toEqual([
      'basics',
      'firstCenters',
      'sideCenters',
      'edgePairs',
      'lastEdges',
      'likeCube3',
      ...(even ? ['flipParity', 'swapParity'] : []),
    ]);
    for (const { name, goal, intro, cases } of lessons) {
      for (const { key } of [name, goal, ...intro, ...cases.map(c => c.text)]) {
        expect([key, typeof text(key)]).toEqual([key, 'string']);
      }
    }
    expect(puzzle.stages.every(s => typeof text(`bigCubes.stages.${s}`) === 'string')).toBe(true);
    for (const { name, hold } of puzzle.entryFaces) {
      expect([typeof text(name.key), typeof text(hold.key)]).toEqual(['string', 'string']);
    }
    for (const token of core.turns.keys()) {
      const { key } = puzzle.describeTurn(token);
      // Anahtardaki nokta ayırıcıdır, hamle adında nokta yoktur.
      expect([token, typeof text(key)]).toEqual([token, 'string']);
    }
  });

  test('her hamle parmakla yapılabilir ve işaretli parça boyalıdır', () => {
    for (const { moves, start, focus } of lessons.flatMap(l => l.cases)) {
      expect(moves.length).toBeGreaterThan(0);
      for (const token of moves) {
        expect(puzzle.playFamilies).toContain(core.turn(token).family.name);
      }
      expect(start).toHaveLength(6 * n * n);
      expect(focus.every(p => start[p] !== BLANK)).toBe(true);
    }
  });

  test('merkez örnekleri anlatılan sayıda parça taşır ve üst merkezi bitirir', () => {
    const all = (n - 2) ** 2;
    for (const c of [...casesOf('firstCenters'), ...casesOf('sideCenters')]) {
      const color = at(end(c), 'U')[0];
      expect(count(end(c), 'U', color)).toBe(all);
      expect(count(c.start, 'U', color)).toBe(all - c.focus.length);
      expect(c.focus.map(p => c.start[p])).toEqual(c.focus.map(() => color));
      expect(c.text.params?.count ?? 1).toBe(c.focus.length);
    }
    const last = end(casesOf('sideCenters')[2]);
    expect([...'URFDLB'].every(face => whole(last, face))).toBe(true);
  });

  test('kenar örnekleri anlatıldığı gibi biter', () => {
    const [out, fromTop, flip] = casesOf('edgePairs');
    for (const c of [out, fromTop]) {
      expect([whole(c.start, 'UF'), whole(end(c), 'UF')]).toEqual([false, true]);
      expect(c.focus).toHaveLength(2 * (n - 2));
    }
    const upper = at(end(flip), 'FR').slice(0, Math.ceil((n - 2) / 2));
    expect(new Set(upper).size).toBe(1);
    expect(upper).not.toContain(BLANK);

    const [cycle, swap] = casesOf('lastEdges');
    expect(cycle.text.params?.count).toBe(3);
    expect(cycle.moves).toHaveLength(8);
    for (const c of [cycle, swap]) {
      expect(EDGES.every(slot => whole(end(c), slot))).toBe(true);
    }
    expect(EDGES.filter(slot => !whole(cycle.start, slot))).toHaveLength(3);
    expect(EDGES.filter(slot => !whole(swap.start, slot))).toEqual(['UF']);
  });

  if (even) {
    test('parite örnekleri anlatıldığı gibidir', () => {
      const [flip] = casesOf('flipParity');
      const up = (s: State) => ['UF', 'UR', 'UB', 'UL'].filter(e => at(s, e)[0] === 3).length;
      expect([up(flip.start), up(end(flip))]).toEqual([3, 4]);

      const [swap, again] = casesOf('swapParity');
      expect(puzzle.validate(swap.start)).toEqual([]);
      const issues = (s: State) => validateCube3(cube.toCube3(s)).map(i => i.key);
      expect([issues(swap.start), issues(end(swap))]).toEqual([['issues.swappedPieces'], []]);
      const placed = TOP.filter(slot =>
        [...slot].every(face => at(swap.start, slot).includes(at(swap.start, face)[0])),
      );
      expect(placed).toHaveLength(2);
      const fits = (s: State) =>
        ['F', 'B', 'L', 'R'].map(side => at(s, `${side}U`)[0] === at(s, side)[0]);
      expect(fits(swap.start)).toEqual([true, true, true, true]);
      expect(fits(again.start)).toEqual([true, true, false, false]);
      expect(core.apply(end(swap), 'y')).toEqual(again.start);
    });
  }
});

test('yan merkezlerin sırası metindeki gibidir', () => {
  const { core } = BIG_CUBES[0].puzzle;
  const { slotStickers } = BIG_CUBES[0].cube;
  let state = core.apply(core.solved, 'x2 z');
  const order = ['turuncu', 'mavi', 'kırmızı', 'yeşil'];
  for (const name of order) {
    expect(Object.values(tr.colors)[state[slotStickers('U')[0]]]).toBe(name);
    state = core.apply(state, 'x');
  }
  expect(tr.bigCubes.lessons.sideCenters.second).toContain(order.join(', '));
});
