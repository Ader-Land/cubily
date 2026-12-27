import { seededRandom } from '../../src/engine/random';
import { pyraminx } from '../../src/puzzles/pyraminx';
import { pyraminxSolver, tipMoves, toCoordinates } from '../../src/puzzles/pyraminx/solver';
import { randomPyraminx } from './helpers';

const { core } = pyraminx;
const TWISTS = 81;

/** Bütün durumların gerçek uzaklığı; aramadan bağımsız sayılır. */
function allDistances(): { distance: Int8Array; counts: number[] } {
  const [edgeMove, twistMove] = pyraminxSolver.tables.map(t => t.moves);
  const distance = new Int8Array(720 * 32 * TWISTS).fill(-1);
  distance[0] = 0;
  let frontier = [0];
  const counts: number[] = [];
  while (frontier.length > 0) {
    counts.push(frontier.length);
    const next: number[] = [];
    for (const s of frontier) {
      const edges = Math.floor(s / TWISTS) * 8;
      const twist = (s % TWISTS) * 8;
      for (let m = 0; m < 8; m++) {
        const to = edgeMove[edges + m] * TWISTS + twistMove[twist + m];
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

test('933.120 durumun hepsine ulaşılır, en uzağı 11 hamledir', () => {
  // Pyraminx için bilinen dağılım (uçlar sayılmaz).
  expect(counts).toEqual([1, 8, 48, 288, 1728, 9896, 51808, 220111, 480467, 166276, 2457, 32]);
});

test('1.000 rastgele piramidi, hangi yönde tutulursa tutulsun, en az hamleyle çözer', async () => {
  const random = seededRandom(33);
  for (let i = 0; i < 1000; i++) {
    const state = randomPyraminx(random);
    const moves = await pyraminx.solveFast!(state);
    expect(core.isSolved(core.apply(state, moves))).toBe(true);
    const [edges, twist] = toCoordinates(state);
    expect(moves).toHaveLength(distance[edges * TWISTS + twist] + tipMoves(state).length);
  }
});

test('en zor 32 durum da çözülür', () => {
  let slowest = 0;
  let count = 0;
  distance.forEach((d, s) => {
    if (d === 11) {
      const from = Date.now();
      expect(pyraminxSolver.solve([Math.floor(s / TWISTS), s % TWISTS])).toHaveLength(11);
      slowest = Math.max(slowest, Date.now() - from);
      count++;
    }
  });
  expect(count).toBe(32);
  console.info(`11 hamlelik piramit en çok ${slowest} ms`);
});

test('uçları birer hamleyle düzeltir, çözülmüşe hamle vermez', async () => {
  expect(await pyraminx.solveFast!(core.apply(core.solved, "u l' b"))).toEqual(["u'", 'l', "b'"]);
  expect(await pyraminx.solveFast!(core.apply(core.solved, "y"))).toEqual([]);
});
