/* eslint-disable no-bitwise */
import { applyCubieMove, cubieMove, type Cubies } from '../cubies';

/**
 * Kociemba'nın iki aşamalı yöntemi. Hamle numarası: yüz * 3 + (dönüş - 1), yüzler U R F D L B.
 * 1. aşama küpü <U, D, R2, L2, F2, B2> ile çözülebilir hale getirir, 2. aşama bitirir.
 */
export const MOVE_COUNT = 18;
export const MOVE_TOKENS: readonly string[] = ['U', 'R', 'F', 'D', 'L', 'B'].flatMap(f => [
  f,
  `${f}2`,
  `${f}'`,
]);
export const CUBIE_MOVES = MOVE_TOKENS.map(cubieMove);

/** 2. aşamada izinli hamleler: U U2 U' R2 F2 D D2 D' L2 B2. */
export const PHASE2_MOVES: readonly number[] = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];

export const TWIST_SIZE = 2187;
export const FLIP_SIZE = 2048;
export const SLICE_SIZE = 495;
export const PERM8_SIZE = 40320;
export const PERM4_SIZE = 24;

export const twistOf = (co: readonly number[]): number =>
  co.slice(0, 7).reduce((sum, o) => sum * 3 + o, 0);

function twistToCo(twist: number): number[] {
  const co = Array(8).fill(0);
  let sum = 0;
  for (let i = 6; i >= 0; i--) {
    co[i] = twist % 3;
    twist = Math.floor(twist / 3);
    sum += co[i];
  }
  co[7] = (3 - (sum % 3)) % 3;
  return co;
}

export const flipOf = (eo: readonly number[]): number =>
  eo.slice(0, 11).reduce((sum, o) => sum * 2 + o, 0);

function flipToEo(flip: number): number[] {
  const eo = Array(12).fill(0);
  let sum = 0;
  for (let i = 10; i >= 0; i--) {
    eo[i] = flip & 1;
    flip >>= 1;
    sum += eo[i];
  }
  eo[11] = sum % 2;
  return eo;
}

/** Orta katman kenarlarının bulunduğu 4 yer, bit maskesi olarak. 0 numara çözülmüş haldir. */
const SOLVED_SLICE = 0b111100000000;
const sliceMasks: number[] = [SOLVED_SLICE];
const sliceIndex = new Map<number, number>([[SOLVED_SLICE, 0]]);
for (let mask = 0; mask < 4096; mask++) {
  const bits = mask.toString(2).replace(/0/g, '').length;
  if (bits === 4 && mask !== SOLVED_SLICE) {
    sliceIndex.set(mask, sliceMasks.length);
    sliceMasks.push(mask);
  }
}

export const sliceOf = (ep: readonly number[]): number =>
  sliceIndex.get(ep.reduce((mask, piece, i) => (piece >= 8 ? mask | (1 << i) : mask), 0))!;

function sliceToEp(slice: number): number[] {
  let sliceEdge = 8;
  let otherEdge = 0;
  return Array.from({ length: 12 }, (_, i) =>
    sliceMasks[slice] & (1 << i) ? sliceEdge++ : otherEdge++,
  );
}

/** Dizilişin sıra numarası; sıralı diziliş 0'dır. */
export function rankPermutation(p: readonly number[]): number {
  let rank = 0;
  for (let i = 0; i < p.length; i++) {
    let smaller = 0;
    for (let j = i + 1; j < p.length; j++) {
      smaller += p[j] < p[i] ? 1 : 0;
    }
    rank = rank * (p.length - i) + smaller;
  }
  return rank;
}

export function unrankPermutation(rank: number, size: number): number[] {
  const digits: number[] = [];
  for (let base = 1; base <= size; base++) {
    digits.unshift(rank % base);
    rank = Math.floor(rank / base);
  }
  const left = Array.from({ length: size }, (_, i) => i);
  return digits.map(d => left.splice(d, 1)[0]);
}

const identity = (n: number) => Array.from({ length: n }, (_, i) => i);
const base = (): Cubies => ({
  cp: identity(8),
  co: Array(8).fill(0),
  ep: identity(12),
  eo: Array(12).fill(0),
});

/** Her durum ve hamle için sonraki durumu tablolar: tablo[durum * hamleSayısı + hamle]. */
function buildMoveTable(
  size: number,
  moves: readonly number[],
  decode: (index: number) => Cubies,
  encode: (cubies: Cubies) => number,
): Uint16Array {
  const table = new Uint16Array(size * moves.length);
  for (let index = 0; index < size; index++) {
    const cubies = decode(index);
    moves.forEach((move, k) => {
      table[index * moves.length + k] = encode(applyCubieMove(cubies, CUBIE_MOVES[move]));
    });
  }
  return table;
}

const ALL_MOVES = identity(MOVE_COUNT);

export const buildTwistMoves = () =>
  buildMoveTable(TWIST_SIZE, ALL_MOVES, i => ({ ...base(), co: twistToCo(i) }), c => twistOf(c.co));
export const buildFlipMoves = () =>
  buildMoveTable(FLIP_SIZE, ALL_MOVES, i => ({ ...base(), eo: flipToEo(i) }), c => flipOf(c.eo));
export const buildSliceMoves = () =>
  buildMoveTable(SLICE_SIZE, ALL_MOVES, i => ({ ...base(), ep: sliceToEp(i) }), c => sliceOf(c.ep));
export const buildCornerMoves = () =>
  buildMoveTable(
    PERM8_SIZE,
    PHASE2_MOVES,
    i => ({ ...base(), cp: unrankPermutation(i, 8) }),
    c => rankPermutation(c.cp),
  );
export const edge8Of = (ep: readonly number[]) => rankPermutation(ep.slice(0, 8));
export const slice4Of = (ep: readonly number[]) => rankPermutation(ep.slice(8));
export const buildEdge8Moves = () =>
  buildMoveTable(
    PERM8_SIZE,
    PHASE2_MOVES,
    i => ({ ...base(), ep: [...unrankPermutation(i, 8), 8, 9, 10, 11] }),
    c => edge8Of(c.ep),
  );
export const buildSlice4Moves = () =>
  buildMoveTable(
    PERM4_SIZE,
    PHASE2_MOVES,
    i => ({ ...base(), ep: [...identity(8), ...unrankPermutation(i, 4).map(e => e + 8)] }),
    c => slice4Of(c.ep),
  );

/** (a, b) çiftinin hedefe en az kaç hamle uzakta olduğu; çift numarası a * sizeB + b. */
export function buildDistances(
  sizeA: number,
  movesA: Uint16Array,
  sizeB: number,
  movesB: Uint16Array,
  moveCount: number,
): Uint8Array {
  const distances = new Uint8Array(sizeA * sizeB).fill(255);
  distances[0] = 0;
  let frontier = [0];
  for (let depth = 1; frontier.length > 0; depth++) {
    const next: number[] = [];
    for (const pair of frontier) {
      const a = Math.floor(pair / sizeB) * moveCount;
      const b = (pair % sizeB) * moveCount;
      for (let m = 0; m < moveCount; m++) {
        const target = movesA[a + m] * sizeB + movesB[b + m];
        if (distances[target] === 255) {
          distances[target] = depth;
          next.push(target);
        }
      }
    }
    frontier = next;
  }
  return distances;
}
