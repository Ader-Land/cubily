import { scramble, seededRandom } from '../../src/engine/random';
import { cube3 } from '../../src/puzzles/cube3';
import { solveFastSync } from '../../src/puzzles/cube3/fast/solver';
import { fromText, randomCube } from './helpers';

const { core } = cube3;

test('1.000 rastgele küpü çözer', () => {
  const random = seededRandom(2026);
  const lengths: number[] = [];
  const times: number[] = [];
  for (let i = 0; i < 1000; i++) {
    const state = randomCube(random);
    const since = Date.now();
    const solution = solveFastSync(state);
    times.push(Date.now() - since);
    if (!core.isSolved(core.apply(state, solution))) {
      throw new Error(`${i}. küp çözülmedi: ${state.join('')}`);
    }
    lengths.push(solution.length);
  }
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  console.info(
    `hamle: ort ${mean(lengths).toFixed(2)}, en çok ${Math.max(...lengths)} | ` +
      `süre: ort ${mean(times).toFixed(0)} ms, en çok ${Math.max(...times).toFixed(0)} ms`,
  );
  expect(Math.max(...lengths)).toBeLessThanOrEqual(23);
}, 120000);

test('yalnızca yarım turlarla ulaşılan durumları da çözer', () => {
  const random = seededRandom(7);
  for (let i = 0; i < 40; i++) {
    const half = scramble(core, ['U', 'D', 'R', 'L', 'F', 'B'], 30, random).map(
      t => (/[UD]/.test(t) ? t : `${t[0]}2`),
    );
    const state = core.apply(core.solved, half);
    expect(core.isSolved(core.apply(state, solveFastSync(state)))).toBe(true);
  }
}, 60000);

test('çözülmüş küp hamle istemez, tek hamlelik küp tek hamlede çözülür', () => {
  expect(solveFastSync(core.solved)).toEqual([]);
  expect(solveFastSync(core.apply(core.solved, 'R'), { target: 1 })).toEqual(["R'"]);
});

test('süperflip ve ters tutulan küp çözülür', async () => {
  const superflip = fromText('UBULURUFURURFRBRDRFUFLFRFDFDFDLDRDBDLULBLFLDLBUBRBLBDB');
  const turned = core.apply(randomCube(seededRandom(3)), "x2 y'");
  for (const state of [superflip, turned]) {
    expect(core.isSolved(core.apply(state, await cube3.solveFast!(state)))).toBe(true);
  }
});

test('hesap sürerken ekrana sıra bırakır', async () => {
  let ticks = 0;
  const timer = setInterval(() => ticks++, 1);
  const state = fromText('UBULURUFURURFRBRDRFUFLFRFDFDFDLDRDBDLULBLFLDLBUBRBLBDB');
  await cube3.solveFast!(state);
  clearInterval(timer);
  expect(ticks).toBeGreaterThan(0);
});
