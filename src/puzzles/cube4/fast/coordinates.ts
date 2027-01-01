/* eslint-disable no-bitwise */
import { rankPermutation, unrankPermutation } from '../../shared/permutations';
import { cube4Core } from '../core';
import { CENTERS, PARTNER, WINGS } from '../pieces';

/**
 * 4x4'ü 3x3'e çeviren dört aşama. Her aşama, bir sonrakinin hamleleriyle çözülebilen bir
 * duruma varır; kalan hamleler o durumu bozmaz.
 *
 * 1. Bir renk çiftinin 8 merkezi sağ ve sol yüze gelir.
 * 2. Öbür iki çiftin merkezleri de kendi karşılıklı yüzlerine ayrılır. Her kenarın iki
 *    yarısı, artık birbirine karışmayan iki ayrı sınıfta olmalıdır (`kind`).
 * 3. Orta kattaki dört kenarın yarıları orta katta buluşur.
 * 4. Merkezler ve kenarlar birlikte toplanır. 3x3'te olamayacak durumlar (ters kenar, iki
 *    parçanın yer değiştirmesi) bu aşamada önlenir.
 */
const turns = (names: readonly string[]) => names.flatMap(n => [n, `${n}2`, `${n}'`]);
export const MOVES: readonly string[] = turns(['U', 'R', 'F', 'D', 'L', 'B', 'Uw', 'Rw', 'Fw']);
const without = (from: readonly number[], ...names: string[]) =>
  from.filter(m => !names.includes(MOVES[m].replace("'", '')));
export const STAGE1: readonly number[] = MOVES.map((_, m) => m);
export const STAGE2 = without(STAGE1, 'Uw', 'Fw');
export const STAGE3 = without(STAGE2, 'R', 'L', 'Rw');
export const STAGE4 = without(STAGE3, 'F', 'B');

/** Aynı eksende dönen hamleler birbirini etkilemez; yalnızca tek sıralarıyla denenir. */
const familyOf = (move: number) => Math.floor(move / 3);
export const START = 9;
const NEXT = Array.from({ length: START + 1 }, (_, last) =>
  Array.from({ length: START }, (__, family) =>
    last === START || family % 3 !== last % 3 || family > last ? 1 : 0,
  ),
);
/** `next[sonAile * hamleSayısı + k]`: k. hamle, son çevrilen katmandan sonra denenir mi? */
export const nextTable = (stage: readonly number[]): Uint8Array =>
  Uint8Array.from(NEXT.flatMap(row => stage.map(m => row[familyOf(m)])));
export const familyTable = (stage: readonly number[]): Uint8Array =>
  Uint8Array.from(stage.map(familyOf));

/** `to[hamle][yer]`: o yerdeki parçanın gittiği yer. */
const movesOf = (places: readonly (readonly number[])[]) =>
  MOVES.map(token => {
    const { source } = cube4Core.turn(token);
    const to = Array<number>(places.length);
    places.forEach((place, target) => {
      to[places.findIndex(p => p.includes(source[place[0]]))] = target;
    });
    return to;
  });
export const CENTER_TO = movesOf(CENTERS.map(s => [s]));
export const WING_TO = movesOf(WINGS);

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// --- Yer kümeleri, bit maskesi olarak ---

const countBits = (mask: number) => {
  let count = 0;
  for (let rest = mask; rest > 0; rest &= rest - 1) {
    count++;
  }
  return count;
};
const maskOf = (places: readonly number[]) => places.reduce((mask, p) => mask | (1 << p), 0);

/** Maskeyi çeviren işlev; en çok 16 yer için. Baytların karşılığı baştan hazırlanır. */
function maskMover(to: readonly number[]): (mask: number) => number {
  const low = new Uint16Array(256);
  const high = new Uint16Array(256);
  for (let value = 1; value < 256; value++) {
    const rest = value & (value - 1);
    const place = 31 - Math.clz32(value ^ rest);
    low[value] = low[rest] | (place < to.length ? 1 << to[place] : 0);
    high[value] = high[rest] | (place + 8 < to.length ? 1 << to[place + 8] : 0);
  }
  return mask => low[mask & 255] | high[mask >> 8];
}

/** `size` yerden `count` tanesini seçmenin yolları. */
interface Subsets {
  masks: readonly number[];
  index: Int16Array;
}

function subsets(size: number, count: number): Subsets {
  const index = new Int16Array(1 << size).fill(-1);
  const masks: number[] = [];
  for (let mask = 0; mask < 1 << size; mask++) {
    if (countBits(mask) === count) {
      index[mask] = masks.length;
      masks.push(mask);
    }
  }
  return { masks, index };
}

/** Verilen yerlerin kendi içindeki hareketi. */
const within = (to: readonly number[], places: readonly number[]) =>
  places.map(p => places.indexOf(to[p]));

/** Kümelerin hamle tablosu: `tablo[küme * hamleSayısı + k]`. */
function subsetMoves({ masks, index }: Subsets, tos: readonly (readonly number[])[]): Uint16Array {
  const table = new Uint16Array(masks.length * tos.length);
  tos.forEach((to, k) => {
    const move = maskMover(to);
    for (let i = 0; i < masks.length; i++) {
      table[i * tos.length + k] = index[move(masks[i])];
    }
  });
  return table;
}

// --- 1. aşama: 24 yerden 8'i ---

const LOW = range(13).map(count => subsets(12, count));
export const STAGE1_SIZE = 735471;
/** Maske 12'şer bitlik iki yarıya ayrılır; üst yarının başladığı sıra hazır durur. */
const HIGH_START = (() => {
  const start = new Int32Array(4096);
  let next = 0;
  for (let high = 0; high < 4096; high++) {
    const rest = 8 - countBits(high);
    start[high] = next;
    next += rest >= 0 ? LOW[rest].masks.length : 0;
  }
  return start;
})();
const LOW_INDEX = (() => {
  const index = new Int16Array(4096);
  LOW.forEach(({ masks }) => masks.forEach((mask, i) => (index[mask] = i)));
  return index;
})();
export const rankStage1 = (mask: number): number =>
  HIGH_START[mask >> 12] + LOW_INDEX[mask & 4095];

/** 24 bitlik maskeyi üç bayt halinde çevirir: `tablo[(hamle * 3 + bayt) * 256 + değer]`. */
export const MASK_MOVES = (() => {
  const table = new Int32Array(MOVES.length * 3 * 256);
  CENTER_TO.forEach((to, m) => {
    for (let byte = 0; byte < 3; byte++) {
      const at = (m * 3 + byte) * 256;
      for (let value = 1; value < 256; value++) {
        const rest = value & (value - 1);
        const place = 31 - Math.clz32(value ^ rest) + byte * 8;
        table[at + value] = table[at + rest] | (1 << to[place]);
      }
    }
  });
  return table;
})();
export const turnMask = (mask: number, move: number): number => {
  const at = move * 768;
  return (
    MASK_MOVES[at + (mask & 255)] |
    MASK_MOVES[at + 256 + ((mask >> 8) & 255)] |
    MASK_MOVES[at + 512 + (mask >> 16)]
  );
};

const faces = (...list: number[]) => list.flatMap(f => range(4).map(k => f * 4 + k));
/** Karşılıklı yüzlerin merkez yerleri. */
export const UD_PLACES = faces(0, 3);
export const RL_PLACES = faces(1, 4);
export const FB_PLACES = faces(2, 5);
const AROUND = [...UD_PLACES, ...FB_PLACES];

// --- 2. aşama ---

const half16 = subsets(16, 8);
const half8 = subsets(8, 4);
export const AROUND_SIZE = half16.masks.length;
export const PAIR_SIZE = half8.masks.length;
/** Sağ-sol merkezleri ve kenar yarılarının dizilişinin tek mi çift mi olduğu. */
export const SIDE_SIZE = PAIR_SIZE * 2;

/** Katman dilimi çeyrek dönünce yarımların dizilişi tekle çift arasında değişir. */
const oddWings = (move: number) => (/^.w'?$/.test(MOVES[move]) ? 1 : 0);

export const aroundMoves = () =>
  subsetMoves(half16, STAGE2.map(m => within(CENTER_TO[m], AROUND)));
export function sideMoves(): Uint16Array {
  const moves = subsetMoves(half8, STAGE2.map(m => within(CENTER_TO[m], RL_PLACES)));
  const count = STAGE2.length;
  return Uint16Array.from({ length: SIDE_SIZE * count }, (_, i) => {
    const k = i % count;
    const side = Math.floor(i / count);
    return moves[(side >> 1) * count + k] * 2 + ((side & 1) ^ oddWings(STAGE2[k]));
  });
}

/** Verilen merkez yerlerinden `test`e uyanların kümesi. */
const choose = (index: Int16Array, places: readonly number[], test: (place: number) => boolean) =>
  index[maskOf(places.flatMap((p, i) => (test(p) ? [i] : [])))];
export const aroundOf = (test: (place: number) => boolean) => choose(half16.index, AROUND, test);
export const pairOf = (places: readonly number[], test: (place: number) => boolean) =>
  choose(half8.index, places, test);

// --- Kenar yarıları ---

/** 3. ve 4. aşamanın hamleleri yarımları iki sınıfa ayırır; sınıf değiştiren olmaz. */
function orbit(start: number, tos: readonly (readonly number[])[]): number[] {
  const found = [start];
  for (const place of found) {
    for (const to of tos) {
      if (!found.includes(to[place])) {
        found.push(to[place]);
      }
    }
  }
  return found.sort((a, b) => a - b);
}
const FIRST = orbit(
  0,
  STAGE3.map(m => WING_TO[m]),
);
const MIDDLE_FACES = (place: number) =>
  WINGS[place].every(s => ![0, 3].includes(cube4Core.geometry.stickers[s].face));
/** Birinci sınıfın 12 yeri; son dördü orta kattadır. */
export const FIRST_WINGS = [
  ...FIRST.filter(p => !MIDDLE_FACES(p)),
  ...FIRST.filter(MIDDLE_FACES),
];
/** İkinci sınıf, birincinin eşleriyle aynı sırada. */
export const SECOND_WINGS = FIRST_WINGS.map(p => PARTNER[p]);
/** `kind[yer]`: 0 birinci, 1 ikinci sınıf. `slot[yer]`: sınıfı içindeki sırası. */
export const WING_KIND = Uint8Array.from(WINGS, (_, p) => (FIRST.includes(p) ? 0 : 1));
export const WING_SLOT = Uint8Array.from(WINGS, (_, p) =>
  Math.max(FIRST_WINGS.indexOf(p), SECOND_WINGS.indexOf(p)),
);

const quads = subsets(12, 4);
export const QUAD_COUNT = quads.masks.length;
export const QUAD_MASKS = quads.masks;
export const QUAD_INDEX = quads.index;
const MIDDLE_QUAD = quads.index[maskOf([8, 9, 10, 11])];
export const quadMoves = (wings: readonly number[]) =>
  subsetMoves(quads, STAGE3.map(m => within(WING_TO[m], wings)));
export const slotMoves = (wings: readonly number[]) =>
  Uint8Array.from(STAGE3.flatMap(m => within(WING_TO[m], wings)));

// --- 3. ve 4. aşamanın merkezleri ---

const pairMoves = (stage: readonly number[], places: readonly number[]) =>
  subsetMoves(half8, stage.map(m => within(CENTER_TO[m], places)));

/** Sağ-sol merkezlerinin 4. aşama hamleleriyle çözülebilen 12 hali. */
const SIDE_STATES = (() => {
  const moves = pairMoves(STAGE3, RL_PLACES);
  const found = [pairOf(RL_PLACES, p => p < 12)];
  for (const s of found) {
    STAGE3.forEach((_, k) => {
      const next = moves[s * STAGE3.length + k];
      if (!found.includes(next)) {
        found.push(next);
      }
    });
  }
  return found.sort((a, b) => a - b);
})();
/** 12 sağ-sol hali ve köşelerle kenarların dizilişi uyuşuyor mu bilgisi. */
export const RL_SIZE = SIDE_STATES.length * 2;
export const UD_FB_SIZE = PAIR_SIZE * PAIR_SIZE;
export const isSideReady = (pair: number) => SIDE_STATES.includes(pair);
export const rlOf = (pair: number, parity: number) => SIDE_STATES.indexOf(pair) * 2 + parity;

/** Dilimin yarım dönüşü kenarların dizilişini değiştirir, köşelerinkini değiştirmez. */
const breaksParity = (move: number) => (MOVES[move].includes('w') ? 1 : 0);
export function rlMoves(): Uint8Array {
  const moves = pairMoves(STAGE3, RL_PLACES);
  const count = STAGE3.length;
  return Uint8Array.from({ length: RL_SIZE * count }, (_, i) => {
    const k = i % count;
    const rl = Math.floor(i / count);
    return rlOf(moves[SIDE_STATES[rl >> 1] * count + k], (rl & 1) ^ breaksParity(STAGE3[k]));
  });
}
export function udFbMoves(): Uint16Array {
  const [ud, fb] = [UD_PLACES, FB_PLACES].map(places => pairMoves(STAGE3, places));
  const count = STAGE3.length;
  const table = new Uint16Array(UD_FB_SIZE * count);
  for (let u = 0; u < PAIR_SIZE; u++) {
    for (let f = 0; f < PAIR_SIZE; f++) {
      for (let k = 0; k < count; k++) {
        table[(u * PAIR_SIZE + f) * count + k] =
          ud[u * count + k] * PAIR_SIZE + fb[f * count + k];
      }
    }
  }
  return table;
}

/** Her yüzü tek renk dört hal: küp olduğu gibi ya da bir ekseni çevresinde yarım çevrilmiş. */
const SOLVED_CENTERS: readonly number[] = [[0, 0, 0], [1, 1, 0], [1, 0, 1], [0, 1, 1]].map(
  ([u, r, f]) => {
    const pair = (places: readonly number[], flipped: number) =>
      pairOf(places, p => p < 12 === (flipped === 0));
    const udFb = pair(UD_PLACES, u) * PAIR_SIZE + pair(FB_PLACES, f);
    return udFb * RL_SIZE + rlOf(pair(RL_PLACES, r), 0);
  },
);

// --- 4. aşama: birinci sınıftaki yarımın eşi, ikinci sınıfın kaçıncı yerinde? ---

export const OUTER_SIZE = 40320;
export const INNER_SIZE = 24;
/** Dış katların 8, orta katın 4 kenarı ayrı ayrı izlenir. */
export function matchMoves(from: number, size: number, states: number): Uint16Array {
  const slots = range(size).map(i => i + from);
  const maps = STAGE4.map(m => {
    const move = (wings: readonly number[]) =>
      within(WING_TO[m], wings).slice(from, from + size).map(p => slots.indexOf(p));
    return [move(FIRST_WINGS), move(SECOND_WINGS)];
  });
  const table = new Uint16Array(states * STAGE4.length);
  for (let state = 0; state < states; state++) {
    const match = unrankPermutation(state, size);
    maps.forEach(([first, second], k) => {
      const next = Array<number>(size);
      match.forEach((mate, i) => {
        next[first[i]] = second[mate];
      });
      table[state * STAGE4.length + k] = rankPermutation(next);
    });
  }
  return table;
}
export const innerMoves = () => matchMoves(8, 4, INNER_SIZE);

// --- Uzaklıklar ---

function distances(
  size: number,
  goals: readonly number[],
  moveCount: number,
  next: (state: number, k: number) => number,
): Uint8Array {
  const result = new Uint8Array(size).fill(15);
  let frontier = [...new Set(goals)];
  frontier.forEach(s => (result[s] = 0));
  for (let depth = 1; frontier.length > 0; depth++) {
    const found: number[] = [];
    for (const state of frontier) {
      for (let k = 0; k < moveCount; k++) {
        const target = next(state, k);
        if (result[target] === 15) {
          result[target] = depth;
          found.push(target);
        }
      }
    }
    frontier = found;
  }
  return result;
}

/** İki koordinatın birlikte uzaklığı: `a * sizeB + b`. */
const together = (
  [sizeA, movesA]: readonly [number, ArrayLike<number>],
  [sizeB, movesB]: readonly [number, ArrayLike<number>],
  rows: readonly number[],
  countA: number,
  countB: number,
  goals: readonly number[],
  rowsB = rows,
) =>
  distances(sizeA * sizeB, goals, rows.length, (state, k) => {
    const a = Math.floor(state / sizeB);
    return movesA[a * countA + rows[k]] * sizeB + movesB[(state % sizeB) * countB + rowsB[k]];
  });

export function stage1Distances(): Uint8Array {
  const result = new Uint8Array(STAGE1_SIZE).fill(15);
  let frontier = [maskOf(RL_PLACES)];
  result[rankStage1(frontier[0])] = 0;
  for (let depth = 1; frontier.length > 0; depth++) {
    const found: number[] = [];
    for (const mask of frontier) {
      for (const m of STAGE1) {
        const target = turnMask(mask, m);
        const rank = rankStage1(target);
        if (result[rank] === 15) {
          result[rank] = depth;
          found.push(target);
        }
      }
    }
    frontier = found;
  }
  return result;
}

const all = (stage: readonly number[]) => range(stage.length);

export function stage2Distances(): Uint8Array {
  const goals = [aroundOf(p => UD_PLACES.includes(p)), aroundOf(p => FB_PLACES.includes(p))];
  return together(
    [AROUND_SIZE, aroundMoves()],
    [SIDE_SIZE, sideMoves()],
    all(STAGE2),
    STAGE2.length,
    STAGE2.length,
    goals.flatMap(a => SIDE_STATES.map(s => a * SIDE_SIZE + s * 2)),
  );
}

export const quadDistances = () =>
  together(
    [QUAD_COUNT, quadMoves(FIRST_WINGS)],
    [QUAD_COUNT, quadMoves(SECOND_WINGS)],
    all(STAGE3),
    STAGE3.length,
    STAGE3.length,
    [MIDDLE_QUAD * QUAD_COUNT + MIDDLE_QUAD],
  );

/** 4. aşama hamlelerinin 3. aşama listesindeki sıraları. */
export const STAGE4_ROWS = STAGE4.map(m => STAGE3.indexOf(m));

const centerDistances = (rows: readonly number[], goals: readonly number[]) =>
  together([UD_FB_SIZE, udFbMoves()], [RL_SIZE, rlMoves()], rows, STAGE3.length, STAGE3.length, goals);
export const stage4CenterDistances = () => centerDistances(STAGE4_ROWS, SOLVED_CENTERS);
/** 3. aşamanın merkezler için hedefi: 4. aşamanın çözebildiği haller. */
export const stage3CenterDistances = () =>
  centerDistances(
    all(STAGE3),
    [...stage4CenterDistances()].flatMap((d, state) => (d < 15 ? [state] : [])),
  );

export const matchDistances = (outer: Uint16Array) =>
  together(
    [OUTER_SIZE, outer],
    [INNER_SIZE, innerMoves()],
    all(STAGE4),
    STAGE4.length,
    STAGE4.length,
    [0],
  );
export const matchCenterDistances = (outer: Uint16Array) =>
  together(
    [OUTER_SIZE, outer],
    [RL_SIZE, rlMoves()],
    all(STAGE4),
    STAGE4.length,
    STAGE3.length,
    SOLVED_CENTERS.map(s => s % RL_SIZE),
    STAGE4_ROWS,
  );
