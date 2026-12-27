import { createInstance } from 'i18next';
import { seededRandom } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { cube3 } from '../../src/puzzles/cube3';
import { fromCubies, slotStickers, toCubies } from '../../src/puzzles/cube3/cubies';
import { InvalidStateError } from '../../src/puzzles/types';
import { randomCube } from './helpers';

const { core } = cube3;
const keys = (state: State) => cube3.validate(state).map(i => i.key.replace('cube3.issues.', ''));

function edit(state: State, change: (draft: number[]) => void): State {
  const draft = [...state];
  change(draft);
  return draft;
}

/** Bir yerin çıkartmalarını kendi içinde kaydırır. */
const turnSlot = (slot: string) => (draft: number[]) => {
  const places = slotStickers(slot);
  const colors = places.map(p => draft[p]);
  places.forEach((p, i) => {
    draft[p] = colors[(i + 1) % places.length];
  });
};

const swapSlots = (a: string, b: string) => (draft: number[]) => {
  const [from, to] = [slotStickers(a), slotStickers(b)];
  from.forEach((p, i) => {
    [draft[p], draft[to[i]]] = [draft[to[i]], draft[p]];
  });
};

test('gerçek küpleri kabul eder, hangi yönde tutulursa tutulsun', () => {
  const random = seededRandom(1);
  for (let i = 0; i < 200; i++) {
    const state = randomCube(random);
    expect(keys(state)).toEqual([]);
    expect(keys(core.apply(state, "x y'"))).toEqual([]);
    expect(fromCubies(toCubies(state))).toEqual(state);
  }
});

const random = seededRandom(2);
describe.each([
  ['çözülmüş', core.solved],
  ['karışık', randomCube(random)],
])('%s küpte imkânsız durumlar', (_, state) => {
  test('ters köşe', () => {
    expect(keys(edit(state, turnSlot('UFR')))).toEqual(['twistedCorner']);
  });
  test('ters kenar', () => {
    expect(keys(edit(state, turnSlot('UF')))).toEqual(['flippedEdge']);
  });
  test('yer değiştirmiş iki kenar', () => {
    expect(keys(edit(state, swapSlots('UF', 'UB')))).toEqual(['swappedPieces']);
  });
  test('eksik renk', () => {
    expect(keys(edit(state, d => (d[0] = -1)))).toEqual(['blank']);
  });
  test('iki merkez aynı renkte', () => {
    const other = state.findIndex((c, i) => c === state[4] && i !== 4);
    const swapped = edit(state, d => {
      [d[13], d[other]] = [d[other], d[13]];
    });
    expect(keys(swapped)).toEqual(['centers']);
  });
});

test('fazla ve eksik rengi sayar', () => {
  const issues = cube3.validate(edit(core.solved, d => (d[0] = 1)));
  expect(issues.map(i => i.params)).toEqual([
    { color: 'white', count: 8, expected: 9 },
    { color: 'red', count: 10, expected: 9 },
  ]);
});

test('var olmayan parçanın yerini gösterir', () => {
  const [u, f] = slotStickers('UF');
  const [, b] = slotStickers('UB');
  const [d] = slotStickers('DF');
  // UF kenarı beyaz-sarı olur; böyle bir kenar yoktur.
  const state = edit(core.solved, s => {
    [s[f], s[d]] = [s[d], s[f]];
  });
  const issues = cube3.validate(state);
  expect(issues.every(i => i.key === 'cube3.issues.unknownEdge')).toBe(true);
  expect(issues.flatMap(i => i.stickers)).toEqual(expect.arrayContaining([u, f]));
  expect(issues.flatMap(i => i.stickers)).not.toContain(b);
});

test('çözücüler geçersiz küpü reddeder', async () => {
  const broken = edit(core.solved, turnSlot('UFR'));
  await expect(cube3.solveFast!(broken)).rejects.toThrow(InvalidStateError);
  expect(() => cube3.solveTeaching(broken)).toThrow(InvalidStateError);
});

test('hata metinleri Türkçe ve eksiksiz yazılır', async () => {
  const i18n = createInstance();
  await i18n.init({ lng: 'tr', resources: { tr: { translation: tr } } });
  const [, red] = cube3.validate(edit(core.solved, d => (d[0] = 1)));
  expect(i18n.t(red.key, { ...red.params })).toBe('10 kırmızı kare var, 9 olmalı.');
});
