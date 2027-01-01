import { parseAlgorithm } from '../../src/engine/notation';
import { seededRandom } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import { cube3Core } from '../../src/puzzles/cube3/core';
import { cube4 } from '../../src/puzzles/cube4';
import {
  CENTERS,
  CORNERS,
  fromCube3,
  isReduced,
  PARTNER,
  readWings,
  slotStickers,
  toCube3,
  WINGS,
} from '../../src/puzzles/cube4/pieces';
import { ALGORITHMS } from '../../src/puzzles/cube4/teaching';
import { slotStickers as slotOnCube3 } from '../../src/puzzles/cube3/cubies';
import { randomCube } from '../cube3/helpers';

const { core } = cube4;
const order = (moves: string) => {
  let state: State = core.solved.map((_, i) => i);
  const start = state.join();
  for (let n = 1; n < 2000; n++) {
    state = core.apply(state, moves);
    if (state.join() === start) {
      return n;
    }
  }
  return 0;
};

test('96 çıkartma, 24 merkez, 24 kenar yarısı ve 8 köşe', () => {
  expect(core.geometry.stickers).toHaveLength(96);
  expect([CENTERS.length, WINGS.length, CORNERS.length]).toEqual([24, 24, 8]);
  expect(new Set([...CENTERS, ...WINGS.flat(), ...CORNERS.flat()]).size).toBe(96);
  PARTNER.forEach((p, i) => expect([p === i, PARTNER[p]]).toEqual([false, i]));
});

test('bilinen dizilerin tekrar sayıları doğrudur', () => {
  expect(order("R U R' U'")).toBe(6);
  expect(order('Rw')).toBe(4);
  expect(order('Rw2 U2')).toBe(6);
  for (const token of core.turns.keys()) {
    expect(core.apply(core.apply(core.solved, token), core.invert([token]))).toEqual(core.solved);
  }
});

test('geniş hamle dıştaki iki katı çevirir', () => {
  const changed = (moves: string) =>
    core.turn(moves).source.filter((from, to) => from !== to).length;
  // Dış kat: yüzün 16 karesi ve çevresindeki 16 kare. Geniş kat çevreden 16 kare daha alır.
  expect([changed('R'), changed('Rw')]).toEqual([32, 48]);
  // Karşıdaki iki kat, bütün küple aynı şeyi yapar.
  expect(core.apply(core.solved, "Rw Lw'")).toEqual(core.apply(core.solved, 'x'));
});

test('kenar yarısını renklerinin sırası belirler, hiçbir hamle bunu bozmaz', () => {
  for (const token of core.turns.keys()) {
    const wings = readWings(core.apply(core.solved, token));
    expect(new Set(wings).size).toBe(24);
    expect(wings).not.toContain(undefined);
  }
});

test('toplanmış küp, dış katlar çevrilince 3x3 gibi davranır', () => {
  const random = seededRandom(1);
  for (let i = 0; i < 50; i++) {
    const small = randomCube(random);
    const big = core.solved.map((_, s) => small[fromPlace(s)]);
    expect(isReduced(big)).toBe(true);
    expect(toCube3(big)).toEqual(small);
    for (const token of ['U', "R'", 'F2', 'D', 'L', 'B', 'x', "y'", 'z2']) {
      expect(toCube3(core.apply(big, token))).toEqual(cube3Core.apply(small, token));
    }
  }
  expect(isReduced(core.apply(core.solved, 'Rw'))).toBe(false);
  expect(isReduced(core.apply(core.solved, 'Rw2 R2'))).toBe(false);
});

const PLACES = cube3Core.solved.flatMap((_, p) => fromCube3([p]).map(s => [s, p] as const));
const fromPlace = (s: number) => PLACES.find(([place]) => place === s)![1];

test('yer adları 3x3 ile aynı yüzlere bakar', () => {
  for (const slot of ['U', 'UF', 'FR', 'UFR', 'DBL']) {
    const own = slot.length === 1 ? [slotOnCenter(slot)] : slotOnCube3(slot);
    expect([...slotStickers(slot)].sort()).toEqual(fromCube3(own).sort());
  }
  expect(() => slotStickers('UD')).toThrow();
});
const slotOnCenter = (face: string) => 'URFDLB'.indexOf(face) * 9 + 4;

const moved = (moves: string) => {
  const end = core.apply(
    core.solved.map((_, i) => i),
    parseAlgorithm(moves),
  );
  return end.flatMap((from, to) => (from === to ? [] : [to]));
};
const faceOf = (s: number) => 'URFDLB'[core.geometry.stickers[s].face];

test('merkez hamleleri yalnızca iki yüzün merkezlerini değiştirir', () => {
  const faces = (moves: string) =>
    [...new Set(moved(moves).filter(s => CENTERS.includes(s)).map(faceOf))].join('');
  expect(faces(ALGORITHMS.oneFront)).toBe('UF');
  expect(faces(ALGORITHMS.pairFront)).toBe('UF');
  expect(faces(ALGORITHMS.oneBottom)).toBe('UD');
  expect(faces(ALGORITHMS.pairBottom)).toBe('UD');
});

test('kenar ve parite algoritmaları anlatılandan fazlasını bozmaz', () => {
  const colorsKept = (moves: string, places: readonly number[]) => {
    const end = core.apply(core.solved, moves);
    return places.every(s => end[s] === core.solved[s]);
  };
  const { edgePair, flipParity, swapParity } = ALGORITHMS;
  for (const moves of [edgePair, flipParity, swapParity]) {
    expect(colorsKept(moves, CENTERS)).toBe(true);
  }
  // Toplanmış kenarlardan yalnızca ön yüzün iki yanındakiler ayrılır.
  const wings = readWings(core.apply(core.solved, edgePair));
  const split = wings.flatMap((w, i) => (wings[PARTNER[i]] === PARTNER[w!] ? [] : [i]));
  const front = ['FL', 'FR'].flatMap(slotStickers);
  expect(split.flatMap(i => WINGS[i]).sort()).toEqual([...front].sort());

  const lower = ['DF', 'DR', 'DB', 'DL', 'FR', 'RB', 'BL', 'LF', 'DFR', 'DRB', 'DBL', 'DLF'];
  expect(colorsKept(flipParity, lower.flatMap(slotStickers))).toBe(true);
  const flipped = core.apply(core.solved, flipParity);
  const ups = ['UF', 'UR', 'UB', 'UL'].map(slot => flipped[slotStickers(slot)[0]]);
  expect(ups).toEqual([2, 0, 0, 0]);
  const changed = core
    .apply(core.solved, swapParity)
    .flatMap((c, s) => (c === core.solved[s] ? [] : [s]));
  expect(changed).toEqual(
    [...slotStickers('FU').slice(0, 2), ...slotStickers('BU').slice(0, 2)].sort((a, b) => a - b),
  );
});
