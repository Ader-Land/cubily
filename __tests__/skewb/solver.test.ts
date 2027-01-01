import { seededRandom } from '../../src/engine/random';
import { skewb } from '../../src/puzzles/skewb';
import { skewbSolver, toCoordinates } from '../../src/puzzles/skewb/solver';
import { centerRank, cornerKey, randomSkewb, reachableCorners, toTables } from './helpers';

const { core } = skewb;
const corners = reachableCorners();
const CORNERS = corners.list.length;

/** Bütün durumların gerçek uzaklığı; aramadan bağımsız sayılır. */
function allDistances(): { distance: Int8Array; counts: number[] } {
  const distance = new Int8Array(720 * CORNERS).fill(-1);
  distance[0] = 0;
  let frontier = [0];
  const counts: number[] = [];
  while (frontier.length > 0) {
    counts.push(frontier.length);
    const next: number[] = [];
    for (const s of frontier) {
      const center = Math.floor(s / CORNERS) * 8;
      const corner = (s % CORNERS) * 8;
      for (let m = 0; m < 8; m++) {
        const to = corners.centers[center + m] * CORNERS + corners.moves[corner + m];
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

test('3.149.280 durumun hepsine ulaşılır, en uzağı 11 hamledir', () => {
  // Skewb için bilinen dağılım.
  expect(counts).toEqual([
    1, 8, 48, 288, 1728, 10248, 59304, 315198, 1225483, 1455856, 81028, 90,
  ]);
});

test('1.000 rastgele küpü, hangi yönde tutulursa tutulsun, en az hamleyle çözer', async () => {
  const random = seededRandom(33);
  for (let i = 0; i < 1000; i++) {
    const state = randomSkewb(random);
    const moves = await skewb.solveFast!(state);
    expect(core.isSolved(core.apply(state, moves))).toBe(true);
    const place = toCoordinates(state);
    const corner = corners.index.get(cornerKey(place))!;
    expect(moves).toHaveLength(distance[centerRank(place) * CORNERS + corner]);
  }
});

test('en zor 90 durum da çözülür', () => {
  let slowest = 0;
  let count = 0;
  distance.forEach((d, s) => {
    if (d === 11) {
      const from = Date.now();
      const place = toTables(corners.list[s % CORNERS], Math.floor(s / CORNERS));
      expect(skewbSolver.solve(place)).toHaveLength(11);
      slowest = Math.max(slowest, Date.now() - from);
      count++;
    }
  });
  expect(count).toBe(90);
  console.info(`11 hamlelik küp en çok ${slowest} ms`);
});

test('çözülmüş küpe, nasıl tutulursa tutulsun, hamle vermez', async () => {
  for (const hold of ['', 'y', 'x2', "z y'"]) {
    expect(await skewb.solveFast!(core.apply(core.solved, hold))).toEqual([]);
  }
});
