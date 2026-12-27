import { seededRandom } from '../../src/engine/random';
import { cube3 } from '../../src/puzzles/cube3';
import { solveFastSync } from '../../src/puzzles/cube3/fast/solver';
import { randomCube } from './helpers';

const CUBES = 1000;
const PARTS = 4;

/** 1.000 küplük deneme uzun sürdüğü için dörde bölünür, parçalar ayrı dosyalarda birlikte koşar. */
export function testBulk(part: 1 | 2 | 3 | 4): void {
  test(`1.000 rastgele küpü çözer (${part}/${PARTS})`, () => {
    const random = seededRandom(2026);
    const cubes = Array.from({ length: CUBES }, () => randomCube(random));
    const size = CUBES / PARTS;
    let longest = 0;
    cubes.slice((part - 1) * size, part * size).forEach((state, i) => {
      const solution = solveFastSync(state);
      if (!cube3.core.isSolved(cube3.core.apply(state, solution))) {
        throw new Error(`${(part - 1) * size + i}. küp çözülmedi: ${state.join('')}`);
      }
      longest = Math.max(longest, solution.length);
    });
    expect(longest).toBeLessThanOrEqual(23);
  }, 120000);
}
