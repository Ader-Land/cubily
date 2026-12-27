/* eslint-disable no-bitwise */
import type { State } from '../../engine/types';
import { cross, dot } from '../../engine/vec';
import { FACE, FACE_NAMES } from '../shared/cubeFaces';
import { cube3Core } from './core';

/**
 * Küpün parça olarak hali. `cp[i]`: i. köşe yerindeki parça, `co[i]`: parçanın ana
 * çıkartmasının (beyaz/sarı) o yerdeki sırası. Kenarlar için `ep` ve `eo` aynı mantıktadır.
 */
export interface Cubies {
  cp: number[];
  co: number[];
  ep: number[];
  eo: number[];
}

const { stickers, pieces } = cube3Core.geometry;
const isUD = (s: number) => stickers[s].face === FACE.U || stickers[s].face === FACE.D;
const isFB = (s: number) => stickers[s].face === FACE.F || stickers[s].face === FACE.B;

/** Ana çıkartma başta, diğerleri dışarıdan bakınca saat yönünde. */
function orderCorner(list: readonly number[]): number[] {
  const first = list.find(isUD)!;
  const [a, b] = list.filter(s => s !== first);
  const n = (s: number) => stickers[s].normal;
  return dot(n(first), cross(n(a), n(b))) < 0 ? [first, a, b] : [first, b, a];
}

function orderEdge(list: readonly number[]): number[] {
  const first = list.find(isUD) ?? list.find(isFB)!;
  return [first, list.find(s => s !== first)!];
}

const ofSize = (n: number) => pieces.filter(p => p.stickers.length === n).map(p => p.stickers);
const edges = ofSize(2).map(orderEdge);

export const CORNERS: readonly number[][] = ofSize(3).map(orderCorner);
/** İlk 8 kenar üst ve alt katmanda, son 4 kenar orta katmandadır. */
export const EDGES: readonly number[][] = [
  ...edges.filter(e => isUD(e[0])),
  ...edges.filter(e => !isUD(e[0])),
];
/** Merkez çıkartmaları, yüz sırasıyla. */
export const CENTERS: readonly number[] = ofSize(1)
  .map(p => p[0])
  .sort((a, b) => stickers[a].face - stickers[b].face);

const slots = new Map<string, readonly number[]>();
for (const slot of [...CORNERS, ...EDGES]) {
  slots.set(slot.map(s => FACE_NAMES[stickers[s].face]).sort().join(''), slot);
}

/** Bir yerin çıkartmaları, istenen yüz sırasıyla. Örnek: `slotStickers('UFR')`. */
export function slotStickers(faces: string): number[] {
  const slot = slots.get([...faces].sort().join(''));
  if (!slot) {
    throw new Error(`Böyle bir yer yok: ${faces}`);
  }
  return [...faces].map(f => slot.find(s => FACE_NAMES[stickers[s].face] === f)!);
}

const faceOf = (s: number) => stickers[s].face;
const CORNER_COLORS = CORNERS.map(c => c.map(faceOf));
const EDGE_COLORS = EDGES.map(e => e.map(faceOf));

/** Verilen renklerin hangi parçaya ve yöne denk geldiğini bulur. */
function identify(colors: readonly number[], known: readonly number[][]) {
  const size = colors.length;
  for (let piece = 0; piece < known.length; piece++) {
    for (let turn = 0; turn < size; turn++) {
      if (known[piece].every((c, k) => colors[(turn + k) % size] === c)) {
        return { piece, turn };
      }
    }
  }
  return undefined;
}

export interface CubieReading {
  corners: ({ piece: number; turn: number } | undefined)[];
  edges: ({ piece: number; turn: number } | undefined)[];
}

/** Renkleri parçalara çevirir. Küp hangi yönde tutulursa tutulsun merkezler esas alınır. */
export function readCubies(state: State): CubieReading {
  const faceByColor = new Map(CENTERS.map((s, face) => [state[s], face]));
  const read = (slot: readonly number[]) => slot.map(s => faceByColor.get(state[s]) ?? -1);
  return {
    corners: CORNERS.map(c => identify(read(c), CORNER_COLORS)),
    edges: EDGES.map(e => identify(read(e), EDGE_COLORS)),
  };
}

/** Yalnızca doğrulanmış durumlar için. */
export function toCubies(state: State): Cubies {
  const { corners, edges: read } = readCubies(state);
  return {
    cp: corners.map(c => c!.piece),
    co: corners.map(c => c!.turn),
    ep: read.map(e => e!.piece),
    eo: read.map(e => e!.turn),
  };
}

export function fromCubies({ cp, co, ep, eo }: Cubies): State {
  const state = [...cube3Core.solved];
  const paint = (slot: readonly number[], colors: readonly number[], turn: number) =>
    colors.forEach((color, k) => {
      state[slot[(turn + k) % slot.length]] = color;
    });
  CORNERS.forEach((slot, i) => paint(slot, CORNER_COLORS[cp[i]], co[i]));
  EDGES.forEach((slot, i) => paint(slot, EDGE_COLORS[ep[i]], eo[i]));
  return state;
}

export function permutationParity(p: readonly number[]): number {
  let parity = 0;
  for (let i = 0; i < p.length; i++) {
    for (let j = 0; j < i; j++) {
      parity ^= p[j] > p[i] ? 1 : 0;
    }
  }
  return parity;
}

/** Bir hamlenin parçalara etkisi: i. yere `from[i]` yerindeki parça gelir, yönü `turn[i]` kadar değişir. */
export interface CubieMove {
  cornerFrom: number[];
  cornerTurn: number[];
  edgeFrom: number[];
  edgeTurn: number[];
}

export function cubieMove(token: string): CubieMove {
  const { source } = cube3Core.turn(token);
  const track = (list: readonly number[][]) => {
    const from: number[] = [];
    const turn: number[] = [];
    for (const slot of list) {
      const origin = source[slot[0]];
      const slotIndex = list.findIndex(s => s.includes(origin));
      from.push(slotIndex);
      turn.push((slot.length - list[slotIndex].indexOf(origin)) % slot.length);
    }
    return { from, turn };
  };
  const c = track(CORNERS);
  const e = track(EDGES);
  return { cornerFrom: c.from, cornerTurn: c.turn, edgeFrom: e.from, edgeTurn: e.turn };
}

export function applyCubieMove(s: Cubies, m: CubieMove): Cubies {
  return {
    cp: m.cornerFrom.map(from => s.cp[from]),
    co: m.cornerFrom.map((from, i) => (s.co[from] + m.cornerTurn[i]) % 3),
    ep: m.edgeFrom.map(from => s.ep[from]),
    eo: m.edgeFrom.map((from, i) => (s.eo[from] + m.edgeTurn[i]) % 2),
  };
}
