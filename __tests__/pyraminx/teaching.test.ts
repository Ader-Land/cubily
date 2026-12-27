import { seededRandom } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { pyraminx } from '../../src/puzzles/pyraminx';
import { faceColors, slotStickers, VERTICES } from '../../src/puzzles/pyraminx/core';
import { pieceOf, randomPyraminx } from './helpers';

const { core } = pyraminx;
/** Verilen parçaların hepsi, durdukları yüzlerin rengini taşıyor mu? */
const right = (state: State, slots: readonly string[]) => {
  const colors = faceColors(state);
  return slots.flatMap(slotStickers).every(s => state[s] === colors[core.solved[s]]);
};
/** Uç ile merkez, değdikleri her yüzde aynı renktedir. */
const tipsRight = (state: State) =>
  VERTICES.every(v => {
    const center = slotStickers(v).map(s => state[s]);
    return slotStickers(v.toLowerCase()).every((s, i) => state[s] === center[i]);
  });
const LOWER = ['L', 'l', 'R', 'r', 'B', 'b'];

const GOALS: Record<string, (s: State) => boolean> = {
  tips: tipsRight,
  centers: s => tipsRight(s) && right(s, LOWER),
  firstEdges: s => right(s, [...LOWER, 'LR', 'LB', 'RB']),
  lastEdges: s => core.isSolved(s),
};

test('2.000 rastgele piramidi aşama aşama çözer', () => {
  const random = seededRandom(2003);
  const used = new Set<string>();
  const lengths: number[] = [];
  for (let i = 0; i < 2000; i++) {
    let state = randomPyraminx(random);
    const steps = pyraminx.solveTeaching(state);
    let count = 0;
    let at = 0;
    steps.forEach((step, n) => {
      const { key, params } = step.text;
      used.add(key);
      expect(step.focus).not.toContain(-1);
      expect(new Set(step.focus.map(pieceOf)).size).toBeLessThan(2);
      const all = [...step.prepare, ...step.moves];
      expect(all.length).toBeGreaterThan(0);
      if (key.endsWith('edgeLeft') || key.endsWith('edgeRight')) {
        // Anlatılan yerleşim: kenarın önü ön yüzle, yanı alt yüzle aynı renktedir.
        const ready = core.apply(state, step.prepare);
        const colors = faceColors(ready);
        const [front, side] = slotStickers(key.endsWith('Left') ? 'UL' : 'UR').map(s => ready[s]);
        expect([front, side]).toEqual([colors[0], colors[3]]);
        expect(params).toEqual({ color: pyraminx.colors[colors[3]].id });
      }
      state = core.apply(state, all);
      count += all.length;
      const stage = pyraminx.stages.indexOf(step.stage);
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
  expect([...used].sort()).toEqual(
    Object.keys(tr.pyraminx.steps)
      .map(k => `pyraminx.steps.${k}`)
      .sort(),
  );
});

test('çözülmüş piramitte adım yoktur, aşamaların adı yazılmıştır', () => {
  expect(pyraminx.solveTeaching(core.solved)).toEqual([]);
  expect(Object.keys(tr.pyraminx.stages)).toEqual([...pyraminx.stages]);
});
