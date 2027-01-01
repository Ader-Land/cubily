import { dot } from '../../src/engine/vec';
import { skewb } from '../../src/puzzles/skewb';
import { CENTERS, CORNER_OF, type Family, skewbCore, slotStickers } from '../../src/puzzles/skewb/core';

const { geometry, solved } = skewbCore;
const order = (moves: string) => {
  const start = solved.map((_, i) => i);
  let state: readonly number[] = start;
  for (let count = 1; ; count++) {
    state = skewbCore.apply(state, moves);
    if (state.join() === start.join()) {
      return count;
    }
  }
};

test('6 yüzde 30 çıkartma; 8 köşe ve 6 merkez vardır', () => {
  expect(geometry.stickers).toHaveLength(30);
  expect(geometry.pieces.map(p => p.stickers.length).sort()).toEqual([
    ...Array(6).fill(1),
    ...Array(8).fill(3),
  ]);
  for (const { normal, center, outline } of geometry.stickers) {
    outline.forEach(p => expect(dot(p, normal)).toBeCloseTo(1.5));
    expect(dot(center, normal)).toBeCloseTo(1.5);
  }
  const slots = [...'URFDLB', ...Object.values(CORNER_OF)];
  expect(slots.flatMap(slotStickers).sort((a, b) => a - b)).toEqual(solved.map((_, i) => i));
  expect(() => slotStickers('UF')).toThrow();
});

test('her hamle bir köşeyi, üç komşusunu ve üç merkezi üçte bir döndürür', () => {
  for (const [name, slot] of Object.entries(CORNER_OF)) {
    const { pieces, source } = skewbCore.turn(name);
    expect(order(name)).toBe(3);
    expect(pieces).toHaveLength(7);
    expect(source.filter((from, i) => from !== i)).toHaveLength(15);
    // Çevrilen köşe yerinde kalır, yalnızca döner.
    expect([...slotStickers(slot)].sort()).toEqual(slotStickers(slot).map(s => source[s]).sort());
  }
  expect(['x', 'y', 'z'].map(order)).toEqual([4, 4, 4]);
});

test('köşeler, karşıdan bakınca saat yönünde döner', () => {
  const go = (move: string, face: number) => skewbCore.turn(move).source.indexOf(CENTERS[face]);
  const [U, R, F, D, L] = [0, 1, 2, 3, 4];
  expect(go('R', U)).toBe(CENTERS[R]);
  expect(go('R', R)).toBe(CENTERS[F]);
  expect(go('F', U)).toBe(CENTERS[F]);
  expect(go('F', F)).toBe(CENTERS[L]);
  expect(go('r', F)).toBe(CENTERS[R]);
  expect(go('r', R)).toBe(CENTERS[D]);
});

test('bir köşeyi çevirmek, karşısındakini ters çevirip küpü döndürmekle aynıdır', () => {
  const opposite: Record<string, Family> = { F: 'b', R: 'l', B: 'f', L: 'r' };
  const colors = (moves: string) => skewbCore.apply(solved, moves);
  for (const [a, b] of Object.entries(opposite)) {
    expect(skewbCore.isSolved(colors(`${a} ${b}'`))).toBe(true);
    expect(skewbCore.isSolved(colors(`${a} ${b}`))).toBe(false);
  }
});

test('hiçbir yer önceden boyalı gelmez', () => {
  const moved = new Set(
    skewb.scrambleFamilies.flatMap(f => skewbCore.turn(f).source.flatMap((s, i) => (s === i ? [] : [i]))),
  );
  expect(moved.size).toBe(30);
});
