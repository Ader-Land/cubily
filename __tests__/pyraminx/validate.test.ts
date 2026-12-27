import { seededRandom } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { blankState, entryCount, paint, startEntry } from '../../src/puzzles/entry';
import { pyraminx } from '../../src/puzzles/pyraminx';
import { slotStickers } from '../../src/puzzles/pyraminx/core';
import { InvalidStateError } from '../../src/puzzles/types';
import { randomPyraminx, withEdges } from './helpers';

const { core, validate } = pyraminx;
const keys = (state: State) => validate(state).map(i => i.key);
const NO_FLIP = [0, 0, 0, 0, 0, 0];
const swap = (state: State, a: number, b: number): State =>
  state.map((_, i) => state[i === a ? b : i === b ? a : i]);

test('gerçek piramitleri kabul eder, hangi yönde tutulursa tutulsun', () => {
  const random = seededRandom(4);
  for (let i = 0; i < 1000; i++) {
    expect(keys(randomPyraminx(random))).toEqual([]);
  }
});

test('ters dönmüş ve yer değiştirmiş kenarı yakalar', async () => {
  const flipped = withEdges([0, 1, 2, 3, 4, 5], [0, 1, 0, 0, 0, 0]);
  expect(keys(flipped)).toEqual(['issues.flippedEdge']);
  expect(keys(withEdges([1, 0, 2, 3, 4, 5], NO_FLIP))).toEqual(['issues.swappedPieces']);
  expect(keys(withEdges([1, 2, 0, 3, 4, 5], NO_FLIP))).toEqual([]);
  expect(() => pyraminx.solveTeaching(flipped)).toThrow(InvalidStateError);
  await expect(pyraminx.solveFast!(flipped)).rejects.toThrow(InvalidStateError);
});

test('ters girilen ucu ve merkezi yeriyle söyler', () => {
  const [a, b] = slotStickers('u');
  expect(validate(swap(core.solved, a, b))).toEqual([
    { key: 'pyraminx.issues.tip', stickers: slotStickers('u') },
  ]);
  const [c, d] = slotStickers('R');
  expect(validate(swap(core.solved, c, d))).toEqual([
    { key: 'pyraminx.issues.center', stickers: slotStickers('R') },
  ]);
});

test('olmayan merkezi, tekrar eden merkezi ve kenarı söyler', () => {
  // Üst merkezin mavisi sarı girilince, sol merkezle aynı üç rengi taşır.
  const upper = slotStickers('U').find(s => core.solved[s] === 1)!;
  const lower = slotStickers('LR').find(s => core.solved[s] === 3)!;
  expect(validate(swap(core.solved, upper, lower))).toEqual([
    { key: 'pyraminx.issues.sameCenters', stickers: [...slotStickers('U'), ...slotStickers('L')] },
  ]);
  const green = slotStickers('L').find(s => core.solved[s] === 0)!;
  const doubled = validate(swap(core.solved, upper, green));
  expect(doubled.map(i => i.key)).toEqual(['pyraminx.issues.center']);
  expect(doubled[0].stickers).toEqual(slotStickers('U'));

  expect(keys(swap(core.solved, slotStickers('UL')[0], slotStickers('LB')[0]))).toContain('issues.unknownEdge');
});

test('eksik ve fazla rengi sayar', () => {
  const change = (at: number, color: number) => core.solved.map((c, i) => (i === at ? color : c));
  expect(validate(change(5, -1))).toEqual([
    { key: 'issues.blank', params: { count: 1 }, stickers: [5] },
  ]);
  expect(validate(change(0, 1)).map(i => i.params)).toEqual([
    { color: 'blue', count: 10, expected: 9 },
    { color: 'green', count: 8, expected: 9 },
  ]);
});

test('36 üçgen sırayla girilince piramit hazırdır', () => {
  const wanted = randomPyraminx(seededRandom(6));
  expect(entryCount(pyraminx, blankState(pyraminx))).toEqual({ done: 0, total: 36 });
  let entry = startEntry(pyraminx);
  const faces: number[] = [];
  while (entry.cursor !== undefined) {
    const { face } = core.geometry.stickers[entry.cursor];
    if (faces[faces.length - 1] !== face) {
      faces.push(face);
    }
    entry = paint(pyraminx, entry, wanted[entry.cursor]);
  }
  expect(faces).toEqual([0, 1, 2, 3]);
  expect(entry.state).toEqual(wanted);
  expect(keys(entry.state)).toEqual([]);
});

test('bütün sorunların metni yazılmıştır', () => {
  expect(Object.keys(tr.pyraminx.issues)).toEqual(['center', 'sameCenters', 'tip']);
});
