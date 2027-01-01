import { randomInt, seededRandom } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { blankState, entryCount, paint, startEntry } from '../../src/puzzles/entry';
import { permutationParity } from '../../src/puzzles/shared/permutations';
import { skewb } from '../../src/puzzles/skewb';
import { CENTERS, skewbCore, slotStickers } from '../../src/puzzles/skewb/core';
import { CORNER_SLOTS, toCoordinates } from '../../src/puzzles/skewb/solver';
import { InvalidStateError } from '../../src/puzzles/types';
import { build, cornerKey, randomSkewb, reachableCorners, shuffled } from './helpers';

const { core, validate } = skewb;
const keys = (state: State) => validate(state).map(i => i.key);
const HOME = [0, 1, 2, 3, 4, 5, 6, 7];
const STRAIGHT = Array<number>(8).fill(0);
const indexOf = (slot: string) => CORNER_SLOTS.findIndex(c => c.includes(slotStickers(slot)[0]));
const swapPlaces = (a: string, b: string) => {
  const [i, j] = [indexOf(a), indexOf(b)];
  return HOME.map(p => (p === i ? j : p === j ? i : p));
};

test('gerçek küpleri kabul eder, hangi yönde tutulursa tutulsun', () => {
  const random = seededRandom(4);
  for (let i = 0; i < 1000; i++) {
    expect(keys(randomSkewb(random))).toEqual([]);
  }
});

test('rastgele takılmış parçalarda yalnızca hamlelerle ulaşılabilenleri kabul eder', () => {
  const random = seededRandom(9);
  const { index } = reachableCorners();
  const free = ['DFL', 'DBR', 'UBL', 'UFR'].map(indexOf);
  const tied = ['DFR', 'UBR', 'UFL'].map(indexOf);
  const seen: Record<string, number> = {};
  for (let i = 0; i < 4000; i++) {
    const places = [...HOME];
    shuffled(free, random).forEach((piece, k) => (places[free[k]] = piece));
    shuffled(tied, random).forEach((piece, k) => (places[tied[k]] = piece));
    const turns = HOME.map(p => (p === indexOf('DBL') ? 0 : randomInt(random, 3)));
    const centers = shuffled([0, 1, 2, 3, 4, 5], random);
    const state = build(places, turns, centers);
    const real = index.has(cornerKey(toCoordinates(state))) && permutationParity(centers) === 0;
    const [issue = 'yok'] = keys(state);
    expect([state.join(), issue === 'yok']).toEqual([state.join(), real]);
    seen[issue] = (seen[issue] ?? 0) + 1;
  }
  expect(Object.keys(seen).sort()).toEqual(['issues.swappedPieces', 'issues.twistedCorner', 'yok']);
});

test('dönmüş köşeyi, yer değiştirmiş parçaları ve karışmış dörtlüleri yakalar', async () => {
  for (const slot of ['UFR', 'DBL', 'UFL']) {
    const twisted = build(HOME, HOME.map(p => (p === indexOf(slot) ? 1 : 0)));
    expect(keys(twisted)).toEqual(['issues.twistedCorner']);
    expect(() => skewb.solveTeaching(twisted)).toThrow(InvalidStateError);
    await expect(skewb.solveFast!(twisted)).rejects.toThrow(InvalidStateError);
  }
  expect(keys(build(swapPlaces('UFR', 'UFL'), STRAIGHT))).toEqual(['issues.swappedPieces']);
  expect(keys(build(swapPlaces('UFR', 'UBL'), STRAIGHT))).toEqual(['issues.swappedPieces']);
  expect(keys(build(HOME, STRAIGHT, [1, 0, 2, 3, 4, 5]))).toEqual(['issues.swappedPieces']);
  expect(keys(build(HOME, STRAIGHT, [1, 2, 0, 3, 4, 5]))).toEqual([]);
});

test('aynı renkte iki merkezi ve olmayan köşeyi yeriyle söyler', () => {
  const swap = (a: number, b: number) =>
    core.solved.map((c, i) => core.solved[i === a ? b : i === b ? a : i] ?? c);
  const [whiteCorner] = slotStickers('UFR');
  expect(validate(swap(CENTERS[2], whiteCorner))).toEqual([
    { key: 'issues.centers', stickers: [CENTERS[0], CENTERS[2]] },
  ]);
  const unknown = validate(swap(whiteCorner, slotStickers('DFR')[1]));
  expect(unknown.map(i => i.key)).toContain('issues.unknownCorner');
});

test('eksik ve fazla rengi sayar', () => {
  const change = (at: number, color: number) => core.solved.map((c, i) => (i === at ? color : c));
  expect(validate(change(7, -1))).toEqual([
    { key: 'issues.blank', params: { count: 1 }, stickers: [7] },
  ]);
  expect(validate(change(0, 1)).map(i => i.params)).toEqual([
    { color: 'red', count: 6, expected: 5 },
    { color: 'white', count: 4, expected: 5 },
  ]);
});

test('30 yer sırayla girilince küp hazırdır', () => {
  const wanted = randomSkewb(seededRandom(6));
  expect(entryCount(skewb, blankState(skewb))).toEqual({ done: 0, total: 30 });
  let entry = startEntry(skewb);
  const faces: string[] = [];
  while (entry.cursor !== undefined) {
    const face = skewbCore.geometry.faces[core.geometry.stickers[entry.cursor].face].id;
    if (faces[faces.length - 1] !== face) {
      faces.push(face);
    }
    entry = paint(skewb, entry, wanted[entry.cursor]);
  }
  expect(faces).toEqual(skewb.entryFaces.map(f => core.geometry.faces[f.face].id));
  expect(entry.state).toEqual(wanted);
  expect(keys(entry.state)).toEqual([]);
  expect(Object.keys(tr.skewb.faces).sort()).toEqual([...faces].sort());
});
