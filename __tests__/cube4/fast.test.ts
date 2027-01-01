import { seededRandom } from '../../src/engine/random';
import { cube4 } from '../../src/puzzles/cube4';
import { buildPackedTables } from '../../src/puzzles/cube4/fast/buildTables';
import { solveFastSync } from '../../src/puzzles/cube4/fast/solver';
import { randomCube } from '../cube3/helpers';
import { fromCube3 } from '../../src/puzzles/cube4/pieces';
import { randomCube4 } from './helpers';

const { core } = cube4;

test('gömülü tablolar güncel (değilse: npm run build:tables)', () => {
  const fresh = buildPackedTables();
  const embedded = require('../../src/puzzles/cube4/fast/tables.json');
  for (const name of Object.keys(fresh) as (keyof typeof fresh)[]) {
    expect([name, fresh[name] === embedded[name]]).toEqual([name, true]);
  }
}, 60000);

test('az karışmış küpü az hamlede çözer', () => {
  expect(solveFastSync(core.solved)).toEqual([]);
  expect(solveFastSync(core.apply(core.solved, 'x y'))).toEqual([]);
  for (const moves of ['Rw', "Uw'", 'Fw2', 'Rw U', 'Rw F Uw', "Dw L'", 'Bw']) {
    const state = core.apply(core.solved, moves);
    const solution = solveFastSync(state);
    expect(solution.length).toBeLessThanOrEqual(moves.split(' ').length);
    expect(core.isSolved(core.apply(state, solution))).toBe(true);
  }
});

test('toplanmış küpü doğrudan 3x3 gibi çözer', () => {
  const small = randomCube(seededRandom(12));
  const state = [...core.solved];
  small.forEach((color, place) => fromCube3([place]).forEach(s => (state[s] = color)));
  const solution = solveFastSync(state);
  expect(solution.length).toBeLessThanOrEqual(23);
  expect(solution.some(t => t.includes('w'))).toBe(false);
  expect(core.isSolved(core.apply(state, solution))).toBe(true);
});

test('3x3 olmayan iki durum da çözülür: ters kenar ve yer değiştirmiş iki kenar', () => {
  for (const moves of ["Rw' U2 Lw F2 Lw' F2 Rw2 U2 Rw U2 Rw' U2 F2 Rw2 F2", 'Rw2 F2 U2 Rw2 R2 U2 F2 Rw2']) {
    const state = core.apply(core.solved, moves);
    expect(core.isSolved(core.apply(state, solveFastSync(state)))).toBe(true);
  }
});

test('çözümde art arda aynı kat dönmez ve hesap sürerken ekrana sıra bırakılır', async () => {
  const random = seededRandom(31);
  let ticks = 0;
  const timer = setInterval(() => ticks++, 1);
  for (let i = 0; i < 20; i++) {
    const solution = (await cube4.solveFast!(randomCube4(random)))!;
    const layers = solution.map(t => t.replace(/[2']/, ''));
    expect(layers.some((l, k) => l === layers[k + 1])).toBe(false);
  }
  clearInterval(timer);
  expect(ticks).toBeGreaterThan(0);
}, 30000);
