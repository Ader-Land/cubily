import { randomInt, seededRandom } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { blankState, entryCount, paint, startEntry } from '../../src/puzzles/entry';
import { InvalidStateError } from '../../src/puzzles/types';
import { BIG_CUBES, randomBigCube } from './helpers';

const swap = (state: State, a: number, b: number) =>
  state.map((c, i) => (i === a ? state[b] : i === b ? state[a] : c));

describe.each(BIG_CUBES)('$n x $n', ({ n, cube, puzzle }) => {
  const { core, validate } = puzzle;
  const { slotStickers, centerOrbits, wingLevels } = cube;
  const keys = (state: State) => validate(state).map(i => i.key);

  test('gerçek küpleri kabul eder, hangi yönde tutulursa tutulsun', () => {
    const random = seededRandom(4);
    for (let i = 0; i < 100; i++) {
      expect(keys(randomBigCube(cube, random))).toEqual([]);
    }
  });

  test('dönmüş köşeyi her yerde yakalar, böyle küpü çözmeye kalkmaz', async () => {
    const random = seededRandom(5);
    for (let i = 0; i < 30; i++) {
      const state = [...randomBigCube(cube, random)];
      const [a, b, c] = cube.corners[randomInt(random, 8)];
      [state[a], state[b], state[c]] = [state[b], state[c], state[a]];
      expect(keys(state)).toEqual(['issues.twistedCorner']);
      expect(() => puzzle.solveTeaching(state)).toThrow(InvalidStateError);
      await expect(puzzle.solveFast!(state)).rejects.toThrow(InvalidStateError);
    }
  });

  test('ters girilmiş kenar parçasını yeriyle söyler', () => {
    for (const level of wingLevels) {
      const [a, b] = level[5];
      const issues = validate(swap(core.solved, a, b));
      expect(issues.map(i => i.key)).toEqual(['issues.duplicateEdge']);
      expect(issues[0].stickers).toEqual(expect.arrayContaining([a, b]));
    }
    if (n % 2 === 1) {
      const half = (n - 3) / 2;
      const middle = ['UF', 'FU'].map(slot => slotStickers(slot)[half]);
      expect(keys(swap(core.solved, middle[0], middle[1]))).toEqual(['issues.flippedEdge']);
    }
  });

  test('bir konumda fazla girilmiş merkez rengini yerleriyle söyler', () => {
    const [first, second] = centerOrbits;
    // Toplam renk sayısı doğru kalır, yörüngeler karışır.
    const white = first.find(s => core.solved[s] === 0)!;
    const red = second.find(s => core.solved[s] === 1)!;
    const issues = validate(swap(core.solved, white, red));
    expect(issues.map(i => [i.key, i.params])).toEqual(
      expect.arrayContaining([
        ['issues.centerCount', { color: 'red', count: 5 }],
        ['issues.centerCount', { color: 'white', count: 5 }],
      ]),
    );
    expect(issues).toHaveLength(2);
    issues.forEach(i => expect(i.stickers).toHaveLength(5));
    expect(tr.issues.centerCount).toContain('{{count}}');
  });

  test('eksik ve fazla rengi sayar', () => {
    const change = (at: number, color: number) =>
      core.solved.map((c, i) => (i === at ? color : c));
    expect(validate(change(7, -1))).toEqual([
      { key: 'issues.blank', params: { count: 1 }, stickers: [7] },
    ]);
    expect(validate(change(0, 1)).map(i => i.params)).toEqual([
      { color: 'red', count: n * n + 1, expected: n * n },
      { color: 'white', count: n * n - 1, expected: n * n },
    ]);
  });

  test('bütün yerler sırayla girilince küp hazırdır', () => {
    const fixed = n % 2 ? 6 : 0;
    expect(entryCount(puzzle, blankState(puzzle))).toEqual({ done: fixed, total: 6 * n * n });
    // Ortası sabit küp, ekrandaki tutuşla girilir.
    const held = randomBigCube(cube, seededRandom(6));
    const wanted = fixed
      ? ['', 'x', "x'", 'x2', 'z', "z'"]
          .flatMap(a => ['', 'y', "y'", 'y2'].map(b => core.apply(held, `${a} ${b}`)))
          .find(s => blankState(puzzle).every((c, i) => c === -1 || c === s[i]))!
      : held;
    let entry = startEntry(puzzle);
    const faces: string[] = [];
    while (entry.cursor !== undefined) {
      const face = core.geometry.faces[core.geometry.stickers[entry.cursor].face].id;
      if (faces[faces.length - 1] !== face) {
        faces.push(face);
      }
      entry = paint(puzzle, entry, wanted[entry.cursor]);
    }
    expect(faces).toEqual(['F', 'R', 'B', 'L', 'U', 'D']);
    expect(entry.state).toEqual(wanted);
    expect(validate(entry.state)).toEqual([]);
  });
});
