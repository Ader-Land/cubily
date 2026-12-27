import { seededRandom } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { cube2 } from '../../src/puzzles/cube2';
import { slotStickers } from '../../src/puzzles/cube2/core';
import { randomCube2 } from './helpers';

const { core } = cube2;
const WHITE = 0;
const YELLOW = 3;
const BOTTOM = ['DFR', 'DRB', 'DBL', 'DLF'];

const whiteLayer = (s: State) =>
  BOTTOM.every((slot, i) => {
    const [down, , right] = slotStickers(slot);
    const [, left] = slotStickers(BOTTOM[(i + 1) % 4]);
    // Komşu iki köşe, aralarındaki yüzde aynı rengi gösterir.
    return s[down] === WHITE && s[right] === s[left];
  });
/** Üstteki her köşe, altındakiyle aynı yan renkleri taşır. */
const placed = (s: State) =>
  BOTTOM.every(slot => {
    const [, ...sides] = slotStickers(slot).map(p => s[p]);
    const above = slotStickers(slot.replace('D', 'U')).map(p => s[p]);
    return [YELLOW, ...sides].every(c => above.includes(c));
  });

const GOALS: Record<string, (s: State) => boolean> = {
  whiteCorners: whiteLayer,
  cornerPlaces: s => whiteLayer(s) && placed(s),
  cornerTwists: s => core.isSolved(s),
};

test('1.000 rastgele küpü aşama aşama çözer', () => {
  const random = seededRandom(2002);
  const used = new Set<string>();
  const lengths: number[] = [];
  for (let i = 0; i < 1000; i++) {
    let state = randomCube2(random);
    const steps = cube2.solveTeaching(state);
    let count = 0;
    let at = 0;
    steps.forEach((step, n) => {
      used.add(step.text.key);
      expect(step.focus).not.toContain(-1);
      expect(new Set(step.focus.map(s => core.geometry.stickers[s].piece)).size).toBeLessThan(2);
      const all = [...step.prepare, ...step.moves];
      expect(all.length).toBeGreaterThan(0);
      state = core.apply(state, all);
      count += all.length;
      const stage = cube2.stages.indexOf(step.stage);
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
    Object.keys(tr.cube2.steps)
      .map(k => `cube2.steps.${k}`)
      .sort(),
  );
});

test('çözülmüş küpte adım yoktur, aşamaların adı yazılmıştır', () => {
  expect(cube2.solveTeaching(core.solved)).toEqual([]);
  expect(Object.keys(tr.cube2.stages)).toEqual([...cube2.stages]);
});

test('beyaz katı hazır küpte oradan devam eder', () => {
  const state = core.apply(core.solved, "x2 U R U' L' U R' U' L");
  const stages = cube2.solveTeaching(state).map(s => s.stage);
  expect(stages).not.toContain('whiteCorners');
});
