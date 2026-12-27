import { seededRandom } from '../../src/engine/random';
import { cube2 } from '../../src/puzzles/cube2';
import { cube2Solver, solveCube2, toCoordinates } from '../../src/puzzles/cube2/solver';
import { randomCube2 } from './helpers';

const { core } = cube2;
const TWISTS = 729;

/** Çözülmüş küpten başlayarak bütün durumların gerçek uzaklığı; çözücüden bağımsız sayılır. */
function allDistances(): { distance: Int8Array; counts: number[] } {
  const [permMove, twistMove] = cube2Solver.tables.map(t => t.moves);
  const distance = new Int8Array(5040 * TWISTS).fill(-1);
  distance[0] = 0;
  let frontier = [0];
  const counts: number[] = [];
  while (frontier.length > 0) {
    counts.push(frontier.length);
    const next: number[] = [];
    for (const s of frontier) {
      const perm = Math.floor(s / TWISTS) * 9;
      const twist = (s % TWISTS) * 9;
      for (let m = 0; m < 9; m++) {
        const to = permMove[perm + m] * TWISTS + twistMove[twist + m];
        if (distance[to] < 0) {
          distance[to] = counts.length;
          next.push(to);
        }
      }
    }
    frontier = next;
  }
  return { distance, counts };
}

const { distance, counts } = allDistances();

test('3.674.160 durumun hepsine ulaşılır, en uzağı 11 hamledir', () => {
  // 2x2 için bilinen dağılım.
  expect(counts).toEqual([
    1, 9, 54, 321, 1847, 9992, 50136, 227536, 870072, 1887748, 623800, 2644,
  ]);
});

test('300 rastgele küpü, hangi yönde tutulursa tutulsun, en az hamleyle çözer', () => {
  const random = seededRandom(22);
  for (let i = 0; i < 300; i++) {
    const state = randomCube2(random);
    const moves = solveCube2(state);
    expect(core.isSolved(core.apply(state, moves))).toBe(true);
    const [perm, twist] = toCoordinates(state);
    expect(moves).toHaveLength(distance[perm * TWISTS + twist]);
  }
});

test('en zor küpler de çözülür', () => {
  const random = seededRandom(7);
  let found = 0;
  let slowest = 0;
  while (found < 5) {
    const state = randomCube2(random);
    const [perm, twist] = toCoordinates(state);
    if (distance[perm * TWISTS + twist] === 11) {
      const from = Date.now();
      const moves = solveCube2(state);
      slowest = Math.max(slowest, Date.now() - from);
      expect(moves).toHaveLength(11);
      expect(core.isSolved(core.apply(state, moves))).toBe(true);
      found++;
    }
  }
  console.info(`11 hamlelik küp en çok ${slowest} ms`);
});

test('çözülmüş küpe hamle vermez', async () => {
  expect(await cube2.solveFast!(core.apply(core.solved, 'x y'))).toEqual([]);
});
