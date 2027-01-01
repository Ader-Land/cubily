import { randomInt, seededRandom } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { cube4 } from '../../src/puzzles/cube4';
import { CORNERS, slotStickers, WINGS } from '../../src/puzzles/cube4/pieces';
import { blankState, entryCount, paint, startEntry } from '../../src/puzzles/entry';
import { InvalidStateError } from '../../src/puzzles/types';
import { randomCube4 } from './helpers';

const { core, validate } = cube4;
const keys = (state: State) => validate(state).map(i => i.key);
const swap = (state: State, a: number, b: number) =>
  state.map((c, i) => (i === a ? state[b] : i === b ? state[a] : c));

test('gerçek küpleri kabul eder, hangi yönde tutulursa tutulsun', () => {
  const random = seededRandom(4);
  for (let i = 0; i < 500; i++) {
    expect(keys(randomCube4(random))).toEqual([]);
  }
});

test('dönmüş köşeyi her yerde yakalar', async () => {
  const random = seededRandom(5);
  for (let i = 0; i < 100; i++) {
    const state = [...randomCube4(random)];
    const [a, b, c] = CORNERS[randomInt(random, 8)];
    [state[a], state[b], state[c]] = [state[b], state[c], state[a]];
    expect(keys(state)).toEqual(['issues.twistedCorner']);
    expect(() => cube4.solveTeaching(state)).toThrow(InvalidStateError);
    await expect(cube4.solveFast!(state)).rejects.toThrow(InvalidStateError);
  }
});

test('ters girilmiş kenar yarısını yeriyle söyler: aynı yarımdan iki tane olamaz', () => {
  const [a, b] = WINGS[5];
  const issues = validate(swap(core.solved, a, b));
  expect(issues.map(i => i.key)).toEqual(['issues.duplicateEdge']);
  expect(issues[0].stickers).toEqual(expect.arrayContaining([a, b]));
});

test('olmayan kenarı ve köşeyi yeriyle söyler', () => {
  const [white] = slotStickers('UF');
  const [yellow] = slotStickers('DF');
  const edge = validate(swap(core.solved, white, slotStickers('UB')[2]));
  expect(edge.map(i => i.key)).toContain('issues.unknownEdge');
  expect(keys(swap(core.solved, slotStickers('UFR')[0], yellow))).toContain('issues.unknownCorner');
});

test('eksik ve fazla rengi sayar', () => {
  const change = (at: number, color: number) => core.solved.map((c, i) => (i === at ? color : c));
  expect(validate(change(7, -1))).toEqual([
    { key: 'issues.blank', params: { count: 1 }, stickers: [7] },
  ]);
  expect(validate(change(0, 1)).map(i => i.params)).toEqual([
    { color: 'red', count: 17, expected: 16 },
    { color: 'white', count: 15, expected: 16 },
  ]);
});

test('96 yer sırayla girilince küp hazırdır', () => {
  const wanted = randomCube4(seededRandom(6));
  expect(entryCount(cube4, blankState(cube4))).toEqual({ done: 0, total: 96 });
  let entry = startEntry(cube4);
  const faces: string[] = [];
  while (entry.cursor !== undefined) {
    const face = core.geometry.faces[core.geometry.stickers[entry.cursor].face].id;
    if (faces[faces.length - 1] !== face) {
      faces.push(face);
    }
    entry = paint(cube4, entry, wanted[entry.cursor]);
  }
  expect(faces).toEqual(cube4.entryFaces.map(f => core.geometry.faces[f.face].id));
  expect(entry.state).toEqual(wanted);
  expect(Object.keys(tr.cube4.faces).sort()).toEqual([...faces].sort());
});
