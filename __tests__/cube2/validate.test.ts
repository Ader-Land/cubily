import { seededRandom } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { cube2 } from '../../src/puzzles/cube2';
import { slotStickers } from '../../src/puzzles/cube2/core';
import { blankState, entryCount, paint, startEntry } from '../../src/puzzles/entry';
import { InvalidStateError } from '../../src/puzzles/types';
import { randomCube2 } from './helpers';

const { core } = cube2;
const keys = (state: State) => cube2.validate(state).map(i => i.key);
/** Çıkartmaların renklerini sırayla birbirine geçirir. */
const cycle = (state: State, places: readonly number[]): State => {
  const next = [...state];
  places.forEach((p, i) => {
    next[p] = state[places[(i + 1) % places.length]];
  });
  return next;
};

test('gerçek küpleri kabul eder, hangi yönde tutulursa tutulsun', () => {
  const random = seededRandom(4);
  for (let i = 0; i < 500; i++) {
    expect(keys(randomCube2(random))).toEqual([]);
  }
});

test('iki köşesi yer değiştirmiş küp de gerçektir', () => {
  const [a, b] = ['UFR', 'URB'].map(slotStickers);
  const swapped = a.reduce<State>((s, place, i) => cycle(s, [place, b[i]]), core.solved);
  expect(core.isSolved(swapped)).toBe(false);
  expect(keys(swapped)).toEqual([]);
});

test('sabit sayılan köşe dahil, dönmüş köşeyi yakalar', () => {
  const random = seededRandom(9);
  for (const slot of ['UFR', 'URB', 'UBL', 'ULF', 'DFR', 'DRB', 'DBL', 'DLF']) {
    const twisted = cycle(randomCube2(random), slotStickers(slot));
    expect(keys(twisted)).toEqual(['cube.issues.twistedCorner']);
    expect(() => cube2.solveTeaching(twisted)).toThrow(InvalidStateError);
  }
});

test('boş kareyi, fazla rengi ve olmayan köşeyi yerleriyle söyler', async () => {
  const change = (at: number, color: number) => core.solved.map((c, i) => (i === at ? color : c));
  expect(cube2.validate(change(5, -1))).toEqual([
    { key: 'cube.issues.blank', params: { count: 1 }, stickers: [5] },
  ]);
  expect(cube2.validate(change(0, 1)).map(i => i.params)).toEqual([
    { color: 'red', count: 5, expected: 4 },
    { color: 'white', count: 3, expected: 4 },
  ]);
  // Üstteki ve alttaki kare yer değiştirince iki köşe de gerçek olmaktan çıkar.
  const [u] = slotStickers('UFR');
  const [f] = slotStickers('FDL');
  const broken = cube2.validate(cycle(core.solved, [u, f]));
  expect(broken.map(i => i.key)).toContain('cube.issues.unknownCorner');
  expect(broken.flatMap(i => i.stickers)).toEqual(expect.arrayContaining([u, f]));
  await expect(cube2.solveFast!(change(0, 1))).rejects.toThrow(InvalidStateError);
});

test('hiçbir kare baştan boyalı değildir, 24 kare girilince küp hazırdır', () => {
  const cube = randomCube2(seededRandom(6));
  expect(entryCount(cube2, blankState(cube2))).toEqual({ done: 0, total: 24 });
  let entry = startEntry(cube2);
  while (entry.cursor !== undefined) {
    entry = paint(cube2, entry, cube[entry.cursor]);
  }
  expect(entry.state).toEqual(cube);
  expect(keys(entry.state)).toEqual([]);
});

test('merkezi olmayan küpte merkezden söz edilmez', () => {
  expect(JSON.stringify(tr.cube2)).not.toMatch(/merkez(?! yok)/i);
});
