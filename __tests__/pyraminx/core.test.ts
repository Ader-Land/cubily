import { dot } from '../../src/engine/vec';
import { pyraminx } from '../../src/puzzles/pyraminx';
import {
  at,
  EDGES,
  faceColors,
  pyraminxCore,
  slotStickers,
  VERTICES,
} from '../../src/puzzles/pyraminx/core';
import { seededRandom } from '../../src/engine/random';
import { HOLDS, randomPyraminx } from './helpers';

const { geometry, solved } = pyraminxCore;
const order = (moves: string) => {
  let state: readonly number[] = solved.map((_, i) => i);
  const start = state.join();
  for (let count = 1; ; count++) {
    state = pyraminxCore.apply(state, moves);
    if (state.join() === start) {
      return count;
    }
  }
};

test('4 yüzde 36 üçgen; 4 uç, 4 merkez ve 6 kenar vardır', () => {
  expect(geometry.stickers).toHaveLength(36);
  expect(geometry.pieces.map(p => p.stickers.length).sort()).toEqual([
    ...Array(6).fill(2),
    ...Array(8).fill(3),
  ]);
  expect(solved.filter(c => c === 3)).toHaveLength(9);
  for (const { normal, center, outline } of geometry.stickers) {
    expect(Math.hypot(...normal)).toBeCloseTo(1);
    outline.forEach(p => expect(dot(p, normal)).toBeCloseTo(dot(center, normal)));
  }
});

test('katlar ve uçlar üçte bir döner, uç başka parçayı oynatmaz', () => {
  for (const v of VERTICES) {
    const tip = v.toLowerCase();
    expect([order(v), order(tip)]).toEqual([3, 3]);
    expect(pyraminxCore.turn(v).pieces).toHaveLength(5);
    expect(pyraminxCore.turn(tip).pieces).toHaveLength(1);
    expect(pyraminxCore.turn(v).source.filter((from, i) => from !== i)).toHaveLength(12);
  }
  expect(pyraminxCore.turn('y').pieces).toHaveLength(14);
  expect(order("R U' R' U")).toBe(order("L' U L U'"));
});

test('katlar, köşeye karşıdan bakınca saat yönünde döner', () => {
  const go = (move: string, place: number) => pyraminxCore.turn(move).source.indexOf(place);
  expect(go('U', at('UR', 'F'))).toBe(at('UL', 'L'));
  expect(go('R', at('LR', 'F'))).toBe(at('UR', 'R'));
  expect(go('L', at('UL', 'L'))).toBe(at('LR', 'F'));
  expect(go('y', at('u', 'F'))).toBe(at('u', 'L'));
});

test('yüzlerin rengi, piramit nasıl tutulursa ve karıştırılırsa karıştırılsın merkezlerden bulunur', () => {
  expect(HOLDS).toHaveLength(12);
  for (const hold of HOLDS) {
    const held = solved.map(c => hold[c]);
    expect(faceColors(pyraminxCore.apply(held, "R U' l B L r'"))).toEqual(hold);
  }
  expect(faceColors(pyraminxCore.apply(solved, 'y'))).not.toEqual([0, 1, 2, 3]);
});

test('hiçbir çıkartma sabit değildir; parça adları bütün çıkartmaları kapsar', () => {
  const slots = [...EDGES, ...VERTICES, ...VERTICES.map(v => v.toLowerCase())];
  expect(slots.flatMap(slotStickers).sort((a, b) => a - b)).toEqual(solved.map((_, i) => i));
  expect(() => at('UL', 'R')).toThrow();
  expect(randomPyraminx(seededRandom(1))).toHaveLength(pyraminx.core.solved.length);
});
