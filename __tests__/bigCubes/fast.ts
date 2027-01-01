import { seededRandom } from '../../src/engine/random';
import { createFastSolver } from '../../src/puzzles/bigCubes/fast/solver';
import { randomCube } from '../cube3/helpers';
import { BIG_CUBES, randomBigCube } from './helpers';

/** Kısa çözücüyü rastgele küplerde dener. `mean` ve `longest`: hamle sayısının üst sınırları. */
export function testFast(n: number, cubes: number, mean: number, longest: number): void {
  const { cube, puzzle, solveFastSync } = BIG_CUBES.find(c => c.n === n)!;
  const { core } = puzzle;

  test(`${cubes} rastgele küpü kısa yoldan çözer`, () => {
    const random = seededRandom(700 + n);
    const lengths: number[] = [];
    for (let i = 0; i < cubes; i++) {
      const state = randomBigCube(cube, random);
      const solution = solveFastSync(state);
      if (!core.isSolved(core.apply(state, solution))) {
        throw new Error(`${i}. küp çözülmedi: ${state.join('')}`);
      }
      const layers = solution.map(t => t.replace(/2?'?$/, ''));
      expect(layers.some((l, k) => l === layers[k + 1])).toBe(false);
      lengths.push(solution.length);
    }
    const average = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    console.info(`hamle: ort ${average.toFixed(1)}, en çok ${Math.max(...lengths)}`);
    expect(average).toBeLessThan(mean);
    expect(Math.max(...lengths)).toBeLessThan(longest);
  }, 120000);

  test('az karışmış ve toplanmış küpleri uzatmaz', () => {
    expect(solveFastSync(core.solved)).toEqual([]);
    expect(solveFastSync(core.apply(core.solved, 'x y'))).toEqual([]);
    for (const moves of ['Rw', "Uw'", 'Fw2', "Dw L'"]) {
      const state = core.apply(core.solved, moves);
      const solution = solveFastSync(state);
      expect([moves, solution.length]).toEqual([moves, moves.split(' ').length]);
      expect(core.isSolved(core.apply(state, solution))).toBe(true);
    }
    const small = randomCube(seededRandom(12));
    const state = [...core.solved];
    small.forEach((color, place) => cube.fromCube3([place]).forEach(s => (state[s] = color)));
    const solution = solveFastSync(state);
    expect(solution.length).toBeLessThanOrEqual(23);
    expect(core.isSolved(core.apply(state, solution))).toBe(true);
  }, 30000);

  test('arama çok dar tutulsa da takılmaz', () => {
    const narrow = createFastSolver(cube, {
      centers: { width: 1, looks: 4, touching: 0.7, oddCost: 4 },
      edges: { width: 1 },
    });
    const random = seededRandom(13);
    for (let i = 0; i < 10; i++) {
      const state = randomBigCube(cube, random);
      expect(core.isSolved(core.apply(state, narrow.solveSync(state)))).toBe(true);
    }
  }, 60000);

  test('hesap sürerken ekrana sıra bırakılır', async () => {
    let ticks = 0;
    const timer = setInterval(() => ticks++, 1);
    await puzzle.solveFast!(randomBigCube(cube, seededRandom(31)));
    clearInterval(timer);
    expect(ticks).toBeGreaterThan(1);
  }, 30000);
}
