import { parseToken } from '../../src/engine/notation';
import { seededRandom } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import { cube3Core } from '../../src/puzzles/cube3/core';
import { wingSwap } from '../../src/puzzles/bigCubes/edges';
import { PARITY } from '../../src/puzzles/bigCubes/teaching';
import { randomCube } from '../cube3/helpers';
import { BIG_CUBES } from './helpers';

test('sayıyla başlayan hamleler okunur', () => {
  expect(parseToken("3Rw'")).toEqual({ name: '3Rw', count: -1 });
  expect(parseToken('3U2')).toEqual({ name: '3U', count: 2 });
});

describe.each(BIG_CUBES)('$n x $n', ({ n, cube, puzzle }) => {
  const { core, centers, centerOrbits, wingLevels, corners, slotStickers } = cube;
  const labels = core.solved.map((_, i) => i);
  const changed = (moves: string) => core.turn(moves).source.filter((s, i) => s !== i).length;

  test('parçalar eksiksiz ve birer kez sayılır', () => {
    expect(core.geometry.stickers).toHaveLength(6 * n * n);
    expect(centers).toHaveLength(6 * (n - 2) ** 2);
    expect(centerOrbits.flat()).toHaveLength(centers.length - (n % 2) * 6);
    centerOrbits.forEach(orbit => expect(orbit).toHaveLength(24));
    wingLevels.forEach(level => expect(level).toHaveLength(24));
    const all = [...centers, ...wingLevels.flat(2), ...corners.flat()];
    // Tek sayılı küpte kenarların ortasındaki 12 parça yarım sayılmaz.
    expect(new Set(all).size).toBe(6 * n * n - (n % 2) * 24);
  });

  test('her hamle adının söylediği kadar katı çevirir ve geri alınır', () => {
    const face = n * n - (n % 2);
    expect(changed('R')).toBe(face + 4 * n);
    expect(changed('Rw')).toBe(face + 8 * n);
    if (n > 5) {
      expect([changed('3Rw'), changed('3R')]).toEqual([face + 12 * n, 4 * n]);
      expect(core.apply(labels, "3Rw Rw'")).toEqual(core.apply(labels, '3R'));
    }
    for (const token of core.turns.keys()) {
      expect(core.apply(core.apply(labels, token), core.invert([token]))).toEqual(labels);
    }
  });

  test('yörüngeler ve kenar yarımlarının sırası hiçbir hamleyle bozulmaz', () => {
    for (const token of core.turns.keys()) {
      const { source } = core.turn(token);
      centerOrbits.forEach(orbit =>
        expect(orbit.every(s => orbit.includes(source[s]))).toBe(true),
      );
      wingLevels.forEach((_, level) => {
        const wings = cube.readWings(core.apply(core.solved, token), level);
        expect(wings).not.toContain(undefined);
        expect(new Set(wings).size).toBe(24);
      });
    }
  });

  test('toplanmış küp, dış katlar çevrilince 3x3 gibi davranır', () => {
    const random = seededRandom(n);
    const place = Array<number>(6 * n * n);
    cube3Core.solved.forEach((_, p) => cube.fromCube3([p]).forEach(s => (place[s] = p)));
    for (let i = 0; i < 10; i++) {
      const small = randomCube(random);
      const big = place.map(p => small[p]);
      expect(cube.toCube3(big)).toEqual(small);
      for (const token of ['U', "R'", 'F2', 'D', 'L', 'B', 'x', "y'", 'z2']) {
        const turned = core.apply(big, token);
        expect(turned).toEqual(place.map(p => cube3Core.apply(small, token)[p]));
      }
    }
  });

  test('sabit ve değişen merkezler girişte doğru ayrılır', () => {
    const turns = puzzle.scrambleFamilies.map(name => core.turn(name));
    const fixed = labels.filter(s => turns.every(t => t.source[s] === s));
    expect(fixed).toHaveLength(n % 2 ? 6 : 0);
    expect(cube.fixedCenters).toBe(n % 2 === 1);
  });

  const kept = (moves: string, places: readonly number[]) => {
    const end = core.apply(core.solved, moves);
    return places.every(s => end[s] === core.solved[s]);
  };

  test('yarım değiştirme algoritması yalnızca istenen katmanı ayırır', () => {
    for (let level = 0; level < wingLevels.length; level++) {
      const moves = wingSwap(level + 1);
      const end = core.apply(core.solved, moves);
      const lower = ['DF', 'DR', 'DB', 'DL', 'FR', 'RB', 'BL', 'LF', 'DFR', 'DRB', 'DBL', 'DLF'];
      expect(kept(moves, [...centers, ...lower.flatMap(slotStickers)])).toBe(true);
      // Üst kenarlardan yalnızca biri, yalnızca bu katmanda tek renk değildir.
      const mixed = ['UF', 'UR', 'UB', 'UL'].filter(slot => {
        const own = slotStickers(slot).map(s => end[s]);
        return own.some((c, i) => c !== own[i - (i % (n - 2))]);
      });
      expect(mixed).toEqual(['UF']);
    }
  });

  if (n % 2 === 0) {
    test('parite algoritmaları anlatılandan fazlasını bozmaz', () => {
      const end = core.apply(core.solved, PARITY.flipParity);
      const ups = ['UF', 'UR', 'UB', 'UL'].map(slot => end[slotStickers(slot)[0]]);
      expect(ups).toEqual([2, 0, 0, 0]);
      const after: State = core.apply(core.solved, PARITY.swapParity);
      const moved = labels.filter(s => after[s] !== core.solved[s]);
      const half = (slot: string) => slotStickers(slot).slice(0, n - 2);
      expect(moved).toEqual([...half('FU'), ...half('BU')].sort((a, b) => a - b));
    });
  }
});
