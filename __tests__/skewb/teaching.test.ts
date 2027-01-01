import { seededRandom } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { skewb } from '../../src/puzzles/skewb';
import { CENTERS, slotStickers } from '../../src/puzzles/skewb/core';
import { ALGORITHMS, CORNER_CASES } from '../../src/puzzles/skewb/teaching';
import { randomSkewb } from './helpers';

const { core } = skewb;
const [WHITE, YELLOW] = [0, 3];
const SIDES = [2, 1, 5, 4];
const LOWER = ['DFR', 'DRB', 'DBL', 'DLF'].map(slotStickers);
const UPPER = ['UFR', 'URB', 'UBL', 'ULF'].map(slotStickers);

/** Alttaki dört köşe beyazı aşağıda ve yan renkleri birbiriyle uyumlu. */
const layerDone = (s: State) =>
  s[CENTERS[3]] === WHITE &&
  LOWER.every(([down, , right], i) => s[down] === WHITE && s[right] === s[LOWER[(i + 1) % 4][1]]);
const GOALS: Record<string, (s: State) => boolean> = {
  whiteCorners: layerDone,
  topCorners: s => layerDone(s) && UPPER.every(([up]) => s[up] === YELLOW),
  centers: s => core.isSolved(s),
};

test('2.000 rastgele küpü aşama aşama çözer, anlatılan yerleşim doğrudur', () => {
  const random = seededRandom(2003);
  const used = new Set<string>();
  const lengths: number[] = [];
  for (let i = 0; i < 2000; i++) {
    let state = randomSkewb(random);
    const steps = skewb.solveTeaching(state);
    let count = 0;
    let at = 0;
    steps.forEach((step, n) => {
      const name = step.text.key.replace('skewb.steps.', '');
      used.add(name);
      expect(step.focus).not.toContain(-1);
      expect(new Set(step.focus.map(s => core.geometry.stickers[s].piece)).size).toBeLessThan(2);
      const moves = [...step.prepare, ...step.moves];
      expect(moves.length).toBeGreaterThan(0);

      const ready = core.apply(state, step.prepare);
      const sides = UPPER.flatMap(([, a, b]) => [ready[a], ready[b]]);
      if (name in CORNER_CASES) {
        const { from } = CORNER_CASES[name as keyof typeof CORNER_CASES];
        expect([name, ready[slotStickers(from)[0]]]).toEqual([name, WHITE]);
      } else if (name === 'fourSideways') {
        expect(sides.filter(c => c === YELLOW)).toHaveLength(4);
        expect(slotStickers('RUF').concat(slotStickers('RUB')).filter((s, k) => k % 3 === 0 && ready[s] === YELLOW)).toHaveLength(2);
      } else if (name === 'twoSideways') {
        expect(sides.filter(c => c === YELLOW)).toHaveLength(2);
        expect(ready[slotStickers('FUR')[0]]).toBe(YELLOW);
      } else if (name.startsWith('center')) {
        const right = SIDES.map((f, k) => ready[CENTERS[f]] === ready[LOWER[k][1]]);
        const top = ready[CENTERS[0]];
        expect(right[0]).toBe(false);
        expect(top === YELLOW).toBe(name === 'centerUp');
        if (name !== 'centerUp') {
          expect(top).toBe(ready[LOWER[0][1]]);
          expect(right[2]).toBe(name === 'centerSwap');
        }
      }

      state = core.apply(state, moves);
      count += moves.length;
      const stage = skewb.stages.indexOf(step.stage);
      expect(stage).toBeGreaterThanOrEqual(at);
      at = stage;
      if (steps[n + 1]?.stage !== step.stage) {
        expect([step.stage, GOALS[step.stage](state)]).toEqual([step.stage, true]);
      }
    });
    expect(core.isSolved(state)).toBe(true);
    lengths.push(count);
  }
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  console.info(`hamle: ort ${mean.toFixed(0)}, en çok ${Math.max(...lengths)}`);
  expect([...used].sort()).toEqual(Object.keys(tr.skewb.steps).sort());
});

test('merkez algoritmaları yalnızca anlatılan merkezleri oynatır', () => {
  const labels = core.solved.map((_, i) => i);
  const [U, R, F, , L, B] = CENTERS;
  const moved = (moves: string) =>
    core.apply(labels, moves).flatMap((from, to) => (from === to ? [] : [[from, to]]));
  const pairs = (...list: number[][]) => list.sort((a, b) => a[1] - b[1]);
  expect(moved(ALGORITHMS.centerCycle)).toEqual(pairs([U, F], [F, B], [B, U]));
  expect(moved(ALGORITHMS.centerSwap)).toEqual(pairs([U, F], [F, U], [R, L], [L, R]));
});

test('çözülmüş küpte adım yoktur, aşamaların adı yazılmıştır', () => {
  expect(skewb.solveTeaching(core.solved)).toEqual([]);
  expect(skewb.solveTeaching(core.apply(core.solved, 'x y'))).toEqual([]);
  expect(Object.keys(tr.skewb.stages)).toEqual([...skewb.stages]);
});
