import { seededRandom } from '../../src/engine/random';
import { cube4 } from '../../src/puzzles/cube4';
import { solveFastSync } from '../../src/puzzles/cube4/fast/solver';
import { randomCube4 } from './helpers';

const PARTS = 3;
const CUBES = 300;

/** 300 küplük deneme üçe bölünür, parçalar ayrı dosyalarda birlikte koşar. */
export function testBulk(part: 1 | 2 | 3): void {
  test(`300 rastgele küpü kısa yoldan çözer (${part}/${PARTS})`, () => {
    const random = seededRandom(404 + part);
    const lengths: number[] = [];
    for (let i = 0; i < CUBES / PARTS; i++) {
      const state = randomCube4(random);
      expect(cube4.validate(state)).toEqual([]);
      const solution = solveFastSync(state);
      if (!cube4.core.isSolved(cube4.core.apply(state, solution))) {
        throw new Error(`${i}. küp çözülmedi: ${state.join('')}`);
      }
      lengths.push(solution.length);
    }
    const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    console.info(`hamle: ort ${mean.toFixed(1)}, en çok ${Math.max(...lengths)}`);
    expect(Math.max(...lengths)).toBeLessThanOrEqual(58);
    expect(mean).toBeLessThan(51);
  }, 120000);
}
