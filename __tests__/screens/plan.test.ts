import { seededRandom } from '../../src/engine/random';
import tr from '../../src/i18n/tr.json';
import { cube3 } from '../../src/puzzles/cube3';
import { planFast, planTeaching, segmentAt } from '../../src/screens/solution/plan';
import { randomCube } from '../cube3/helpers';

const { core } = cube3;
const start = randomCube(seededRandom(8));

test('öğretici plan adımları boşluksuz sıralar ve çözülmüş küpte biter', () => {
  const steps = cube3.solveTeaching(start);
  const { timeline, segments } = planTeaching(cube3, start, steps);
  expect(segments).toHaveLength(steps.length);
  segments.forEach((s, i) => expect(s.from).toBe(i === 0 ? 0 : segments[i - 1].to));
  expect(segments[segments.length - 1].to).toBe(timeline.tokens.length);
  expect(core.isSolved(timeline.states[timeline.tokens.length])).toBe(true);
});

test('her hamlenin çizim verisi ve sırası var', () => {
  const { timeline, segments } = planTeaching(cube3, start, cube3.solveTeaching(start));
  timeline.tokens.forEach((token, i) => {
    expect(timeline.shapes[token]).toBeDefined();
    const segment = segmentAt(segments, i)!;
    expect(i >= segment.from && i < segment.to).toBe(true);
  });
  expect(segmentAt(segments, timeline.tokens.length)).toBeUndefined();
});

test('hamlesiz plan boştur', () => {
  const { timeline, segments } = planFast(cube3, core.solved, []);
  expect(timeline.states).toEqual([core.solved]);
  expect(segments).toEqual([]);
});

test('her hamlenin sözle anlatımı yazılmış', () => {
  for (const token of core.turns.keys()) {
    const name = cube3.describeTurn(token).key.replace('cube3.turns.', '');
    expect(tr.cube3.turns).toHaveProperty([name]);
  }
});
