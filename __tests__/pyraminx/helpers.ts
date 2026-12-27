import { randomInt, type Random } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import {
  EDGES,
  pyraminxCore,
  slotStickers,
  VERTICES,
} from '../../src/puzzles/pyraminx/core';
import { permutationParity } from '../../src/puzzles/shared/permutations';

const { solved, geometry } = pyraminxCore;

/** Piramidi tutmanın 12 yolu, yüzlerin yeni rengi olarak: dört rengin çift dizilişleri. */
export const HOLDS: readonly (readonly number[])[] = [0, 1, 2, 3]
  .flatMap(a => [0, 1, 2, 3].flatMap(b => [0, 1, 2, 3].map(c => [a, b, c, 6 - a - b - c])))
  .filter(p => new Set(p).size === 4 && p.every(c => c >= 0 && c < 4) && permutationParity(p) === 0);

/** Verilen kenar dizilişi ve yönleriyle piramit; mümkün olup olmadığına bakmaz. */
export function withEdges(perm: readonly number[], flips: readonly number[]): State {
  const state = [...solved];
  EDGES.forEach((slot, i) => {
    const colors = slotStickers(EDGES[perm[i]]).map(s => solved[s]);
    slotStickers(slot).forEach((s, k) => {
      state[s] = colors[(k + flips[i]) % 2];
    });
  });
  return state;
}

/** Bütün durumlar ve tutuşlar içinden eşit olasılıkla seçer. */
export function randomPyraminx(random: Random): State {
  const perm = [0, 1, 2, 3, 4, 5];
  for (let i = 5; i > 0; i--) {
    const j = randomInt(random, i + 1);
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  if (permutationParity(perm) !== 0) {
    [perm[0], perm[1]] = [perm[1], perm[0]];
  }
  const flips = perm.map(() => randomInt(random, 2));
  flips[5] = flips.slice(0, 5).reduce((a, b) => a + b, 0) % 2;
  let state = withEdges(perm, flips);
  // Köşe katı yerine yalnızca merkezi ve ucu çeviren ayrı hamle yoktur; renkler elle kaydırılır.
  for (const slot of VERTICES.flatMap(v => [v, v.toLowerCase()])) {
    const { source } = pyraminxCore.turn(slot);
    const own = slotStickers(slot);
    for (let n = randomInt(random, 3); n > 0; n--) {
      const before = state;
      state = before.map((c, i) => (own.includes(i) ? before[source[i]] : c));
    }
  }
  const hold = HOLDS[randomInt(random, HOLDS.length)];
  return state.map(c => hold[c]);
}

export const pieceOf = (sticker: number) => geometry.stickers[sticker].piece;
