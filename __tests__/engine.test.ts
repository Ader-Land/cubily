import { formatAlgorithm, parseAlgorithm, parseToken, turnToken } from '../src/engine/notation';
import { PuzzleCore } from '../src/engine/puzzleCore';
import { scramble, seededRandom } from '../src/engine/random';
import { createCubeGeometry, cubeTurnFamilies } from '../src/puzzles/shared/cubeGeometry';
import { toText } from './cube3/helpers';

const cube = (n: number) => new PuzzleCore(createCubeGeometry(n), cubeTurnFamilies(n));
const core = cube(3);

function order(puzzle: PuzzleCore, algorithm: string): number {
  let state = puzzle.apply(puzzle.solved, algorithm);
  let count = 1;
  while (state.some((c, i) => c !== puzzle.solved[i])) {
    state = puzzle.apply(state, algorithm);
    count++;
  }
  return count;
}

describe('hamle yazımı', () => {
  test('dönüş sayısını kısa yoldan yazar', () => {
    expect([1, 2, 3].map(a => turnToken('R', a, 4))).toEqual(['R', 'R2', "R'"]);
    expect([1, 2].map(a => turnToken('R', a, 3))).toEqual(['R', "R'"]);
    expect([1, 2, 3, 4].map(a => turnToken('R', a, 5))).toEqual(['R', 'R2', "R2'", "R'"]);
  });

  test('okur ve hatalı yazımı reddeder', () => {
    expect(parseToken("R2'")).toEqual({ name: 'R', count: -2 });
    expect(formatAlgorithm(parseAlgorithm("  R U  R' "))).toBe("R U R'");
    expect(() => parseToken('R-')).toThrow();
    expect(() => core.apply(core.solved, 'Q')).toThrow();
  });
});

describe.each([2, 3, 4, 5, 7])('%i katmanlı küp geometrisi', n => {
  const puzzle = cube(n);

  test('parça ve çıkartma sayıları doğru', () => {
    expect(puzzle.geometry.stickers).toHaveLength(6 * n * n);
    expect(puzzle.geometry.pieces).toHaveLength(n ** 3 - (n - 2) ** 3);
  });

  test('her hamle çıkartmaları birebir taşır ve tersiyle geri alınır', () => {
    for (const { token, source } of puzzle.turns.values()) {
      expect(new Set(source).size).toBe(source.length);
      expect(puzzle.apply(puzzle.solved, [token, ...puzzle.invert([token])])).toEqual(
        puzzle.solved,
      );
    }
  });

  test('küpü bütün çevirmek çözülmüş hali bozmaz, yüz çevirmek bozar', () => {
    expect(puzzle.isSolved(puzzle.apply(puzzle.solved, "x y' z2"))).toBe(true);
    expect(puzzle.isSolved(puzzle.apply(puzzle.solved, 'R'))).toBe(false);
  });
});

describe('3x3 hamleleri', () => {
  test('R, yaygın kullanılan gösterimle aynı sonucu verir', () => {
    expect(toText(core.apply(core.solved, 'R'))).toBe(
      'UUFUUFUUFRRRRRRRRRFFDFFDFFDDDBDDBDDBLLLLLLLLLUBBUBBUBB',
    );
  });

  test('bilinen süperflip dizisi, bilinen süperflip deseninde biter', () => {
    const algorithm = "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2";
    expect(toText(core.apply(core.solved, algorithm))).toBe(
      'UBULURUFURURFRBRDRFUFLFRFDFDFDLDRDBDLULBLFLDLBUBRBLBDB',
    );
  });

  test.each([
    ['R', 4],
    ["R U R' U'", 6],
    ["R U R' U R U2 R'", 6],
    ['R U', 105],
    ["R U'", 63],
  ])('%s dizisi %i tekrarda başa döner', (algorithm, expected) => {
    expect(order(core, algorithm)).toBe(expected);
  });
});

test('sadeleştirme sonucu değiştirmez', () => {
  expect(core.simplify(parseAlgorithm("R R U U' R2 F F F y y'"))).toEqual(["F'"]);
  const random = seededRandom(5);
  for (let i = 0; i < 50; i++) {
    const tokens = scramble(core, ['R', 'U'], 30, random).flatMap(t => [t, t]);
    const short = core.simplify(tokens);
    expect(short.length).toBeLessThan(tokens.length);
    expect(core.apply(core.solved, short)).toEqual(core.apply(core.solved, tokens));
  }
});

test('karıştırma aynı tohumla aynıdır ve bir yüzü art arda çevirmez', () => {
  const make = () => scramble(core, ['U', 'R', 'F'], 25, seededRandom(9));
  expect(make()).toEqual(make());
  const names = make().map(t => t[0]);
  expect(names).toHaveLength(25);
  expect(names.some((name, i) => name === names[i - 1])).toBe(false);
});
