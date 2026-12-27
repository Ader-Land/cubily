import type { State } from '../../engine/types';
import { turnToken } from '../../engine/notation';
import {
  packDigits,
  rankPermutation,
  unpackDigits,
  unrankPermutation,
} from '../shared/permutations';
import { ShortestSolver, together } from '../shared/shortestSolver';
import { EDGES, faceColors, pyraminxCore, slotStickers, VERTICES } from './core';

const SLOTS = EDGES.map(slotStickers);
const { stickers } = pyraminxCore.geometry;

/** Merkezin ya da ucun, kendi yerinde kaç kez çevrilmiş göründüğü (0-2); renkler tutmuyorsa -1. */
export function readTwist(state: State, slot: string, colors: readonly number[]): number {
  const own = slotStickers(slot);
  return [0, 1, 2].findIndex(count => {
    const turned = pyraminxCore.apply(pyraminxCore.solved, Array(count).fill(slot));
    return own.every(s => state[s] === colors[turned[s]]);
  });
}

export interface PlacedEdge {
  /** `EDGES` içindeki sırası. */
  piece: number;
  flip: number;
}

/** Her kenar yerinde duran parça; renkleri hiçbir kenara uymuyorsa tanımsız. */
export const readEdges = (state: State, colors: readonly number[]): (PlacedEdge | undefined)[] =>
  SLOTS.map(([first, second]) => {
    const home = (color: number) => colors.indexOf(color);
    const [a, b] = [home(state[first]), home(state[second])];
    for (let piece = 0; piece < SLOTS.length; piece++) {
      const [x, y] = SLOTS[piece].map(s => stickers[s].face);
      if ((a === x && b === y) || (a === y && b === x)) {
        return { piece, flip: a === x ? 0 : 1 };
      }
    }
    return undefined;
  });

/** Bir kez saat yönünde çevrilince her kenar yerine nereden, ters dönerek mi gelindiği. */
const quarters = VERTICES.map(name => {
  const { source } = pyraminxCore.turn(name);
  const from = SLOTS.map(([first]) => SLOTS.findIndex(s => s.includes(source[first])));
  return { from, flip: SLOTS.map(([first], i) => (SLOTS[from[i]][0] === source[first] ? 0 : 1)) };
});

const FLIPS = 32;
/** Son kenarın yönü diğerlerinden bellidir: ters dönenlerin sayısı hep çifttir. */
const rankFlips = (flips: readonly number[]) => packDigits(flips.slice(0, -1), 2);
function unrankFlips(rank: number): number[] {
  const flips = unpackDigits(rank, 2, SLOTS.length - 1);
  return [...flips, flips.reduce((a, b) => a + b, 0) % 2];
}

/**
 * Merkezler yalnızca kendi çevresinde döner, kenarlar yer değiştirir:
 * 3^4 x 6!/2 x 2^5 = 933.120 durum, en uzağı 11 hamle. Uçlar ayrıca birer hamledir.
 */
export const pyraminxSolver = new ShortestSolver(VERTICES, 3, [
  together(
    {
      size: 720,
      turn: (value, family) => {
        const perm = unrankPermutation(value, SLOTS.length);
        return rankPermutation(quarters[family].from.map(p => perm[p]));
      },
    },
    {
      size: FLIPS,
      turn: (value, family) => {
        const flips = unrankFlips(value);
        const { from, flip } = quarters[family];
        return rankFlips(from.map((p, i) => (flips[p] + flip[i]) % 2));
      },
    },
  ),
  {
    size: 81,
    turn: (value, family) =>
      packDigits(
        unpackDigits(value, 3, 4).map((twist, v) => (v === family ? (twist + 1) % 3 : twist)),
        3,
      ),
  },
]);

/** Durumun tablolardaki sırası; piramit nasıl tutulursa tutulsun merkezler esas alınır. */
export function toCoordinates(state: State): number[] {
  const colors = faceColors(state);
  const edges = readEdges(state, colors);
  return [
    rankPermutation(edges.map(e => e!.piece)) * FLIPS + rankFlips(edges.map(e => e!.flip)),
    packDigits(VERTICES.map(v => readTwist(state, v, colors)), 3),
  ];
}

/** Uçları altlarındaki merkezle buluşturan hamleler. */
export function tipMoves(state: State): string[] {
  const colors = faceColors(state);
  return VERTICES.flatMap(v => {
    const tip = v.toLowerCase();
    const behind = (readTwist(state, v, colors) - readTwist(state, tip, colors) + 3) % 3;
    return behind === 0 ? [] : [turnToken(tip, behind, 3)];
  });
}

/** Doğrulanmış piramidin en kısa çözümü. */
export const solvePyraminx = (state: State): string[] => [
  ...tipMoves(state),
  ...pyraminxSolver.solve(toCoordinates(state)),
];
