import type { State } from '../../engine/types';
import { BLANK } from '../entry';
import { CORNERS, readCubies, slotStickers as slotOnCube3 } from '../cube3/cubies';
import { FACE_NAMES, opposite } from '../shared/cubeFaces';
import {
  packDigits,
  rankPermutation,
  unpackDigits,
  unrankPermutation,
} from '../shared/permutations';
import { type Coordinate, ShortestSolver, together } from '../shared/shortestSolver';
import { CENTERS, type Family, skewbCore, slotStickers } from './core';

const faceOf = (sticker: number) => skewbCore.geometry.stickers[sticker].face;
const slotName = (places: readonly number[]) => places.map(p => FACE_NAMES[Math.floor(p / 9)]).join('');
/** 3x3'ün köşe sırasıyla köşe yerleri; çıkartmaları da aynı sıradadır. */
export const CORNER_SLOTS: readonly number[][] = CORNERS.map(c => slotStickers(slotName(c)));
const slotIndex = (slot: string) => CORNERS.findIndex(c => c.includes(slotOnCube3(slot)[0]));

/**
 * Arkadaki gizli köşe elde sabit tutulur. Kalan dört köşenin her biri bir ekseni çevirir;
 * bunlar küpün önden görünen köşeleridir.
 */
const FIXED = 'DBL';
export const FAMILIES: readonly Family[] = ['F', 'R', 'B', 'r'];
/** Köşeler birbirine komşu olmayan iki dörtlüye ayrılır ve dörtlüsünden hiç çıkmaz. */
const FREE = ['DFL', 'DBR', 'UBL', 'UFR'].map(slotIndex);
const TIED = ['DFR', 'UBR', 'UFL'].map(slotIndex);

export interface SkewbReading {
  /** Yüz sırasıyla, orada duran merkezin ait olduğu yüz. */
  centers: number[];
  /** Köşe yerlerindeki parçalar ve yönleri; rengi hiçbir parçaya uymayan yerde tanımsız. */
  corners: ({ piece: number; turn: number } | undefined)[];
}

/** Yüzlerin rengi sabit köşeden bellidir, küp nasıl tutulursa tutulsun. */
function colorsFromFixed(state: State): number[] {
  const colors = Array<number>(6).fill(BLANK);
  for (const s of slotStickers(FIXED)) {
    colors[faceOf(s)] = state[s];
    colors[opposite(faceOf(s))] = opposite(state[s]);
  }
  return colors;
}

export function readSkewb(state: State, colors = colorsFromFixed(state)): SkewbReading {
  // Köşeleri 3x3'ün köşeleridir; merkezler yüzlerin rengini taşıyan bir 3x3 gibi okunur.
  const cube = Array<number>(54).fill(BLANK);
  CORNERS.forEach((slot, i) =>
    slot.forEach((place, k) => {
      cube[place] = state[CORNER_SLOTS[i][k]];
    }),
  );
  colors.forEach((color, face) => {
    cube[face * 9 + 4] = color;
  });
  return { centers: CENTERS.map(c => colors.indexOf(state[c])), corners: readCubies(cube).corners };
}

interface Effect {
  from: number[];
  turn: number[];
}

/** Hamlenin, verilen köşe yerlerine etkisi. */
function effectOn(slots: readonly number[], family: Family): Effect {
  const { source } = skewbCore.turn(family);
  const origins = slots.map(p => source[CORNER_SLOTS[p][0]]);
  const from = origins.map(o => slots.findIndex(p => CORNER_SLOTS[p].includes(o)));
  return {
    from,
    turn: origins.map((o, i) => (3 - CORNER_SLOTS[slots[from[i]]].indexOf(o)) % 3),
  };
}

const permutation = (size: number, from: readonly (readonly number[])[]): Coordinate => ({
  size: [1, 1, 2, 6, 24, 120, 720][size],
  turn: (value, family) => {
    const perm = unrankPermutation(value, size);
    return rankPermutation(from[family].map(p => perm[p]));
  },
});

const twists = (size: number, effects: readonly Effect[]): Coordinate => ({
  size: 3 ** size,
  turn: (value, family) => {
    const twist = unpackDigits(value, 3, size);
    const { from, turn } = effects[family];
    return packDigits(from.map((p, i) => (twist[p] + turn[i]) % 3), 3);
  },
});

const freeEffects = FAMILIES.map(f => effectOn(FREE, f));
const tiedEffects = FAMILIES.map(f => effectOn(TIED, f));
const centerFrom = FAMILIES.map(f => {
  const { source } = skewbCore.turn(f);
  return CENTERS.map(c => CENTERS.indexOf(source[c]));
});

const centers = permutation(6, centerFrom);
const freePlaces = permutation(4, freeEffects.map(e => e.from));
const tiedPlaces = permutation(3, tiedEffects.map(e => e.from));

const places = together(freePlaces, tiedPlaces);
const freeTwists = twists(FREE.length, freeEffects);
const tiedTwists = twists(TIED.length, tiedEffects);

/** 3.149.280 durum, en uzağı 11 hamle. */
export const skewbSolver = new ShortestSolver(FAMILIES, 3, [
  together(centers, tiedTwists),
  together(places, freeTwists),
]);

/** Parçaların yerleri ve yönleri; bir köşe dörtlüsünden çıkmışsa sırası -1'dir. */
export function readParts(state: State) {
  const { centers: middle, corners } = readSkewb(state);
  const order = (slots: readonly number[]) => slots.map(s => slots.indexOf(corners[s]!.piece));
  const turns = (slots: readonly number[]) => slots.map(s => corners[s]!.turn);
  return {
    centers: middle,
    free: { order: order(FREE), turns: turns(FREE) },
    tied: { order: order(TIED), turns: turns(TIED) },
  };
}

/** Durumun tablolardaki sırası. */
export function toCoordinates(state: State): number[] {
  const { centers: middle, free, tied } = readParts(state);
  return [
    rankPermutation(middle) * tiedTwists.size + packDigits(tied.turns, 3),
    (rankPermutation(free.order) * tiedPlaces.size + rankPermutation(tied.order)) *
      freeTwists.size +
      packDigits(free.turns, 3),
  ];
}

/** Doğrulanmış küpün en kısa çözümü. */
export const solveSkewb = (state: State): string[] => skewbSolver.solve(toCoordinates(state));
