import type { State } from '../../engine/types';
import { CORNERS, cubieMove, readCubies, slotStickers } from '../cube3/cubies';
import { centersFrom, toCube3 } from './core';

/**
 * En kısa çözüm. Arka sol alt köşe yerinde sayılır, geri kalan yedi köşe yalnızca U, R ve F
 * ile çözülür: 7! x 3^6 = 3.674.160 durum, en uzağı 11 hamle.
 */
const FIXED = CORNERS.findIndex(c => c.includes(slotStickers('DBL')[0]));
const PLACES = CORNERS.map((_, i) => i).filter(i => i !== FIXED);
const COUNT = PLACES.length;
const PERMS = 5040;
const TWISTS = 729;

const TOKENS = ['U', 'R', 'F'].flatMap(f => [f, `${f}2`, `${f}'`]);
const MOVES = TOKENS.length;

function rankPerm(perm: readonly number[]): number {
  let rank = 0;
  for (let i = 0; i < COUNT; i++) {
    let smaller = 0;
    for (let j = i + 1; j < COUNT; j++) {
      smaller += perm[j] < perm[i] ? 1 : 0;
    }
    rank = rank * (COUNT - i) + smaller;
  }
  return rank;
}

function unrankPerm(rank: number): number[] {
  const digits: number[] = [];
  let rest = rank;
  for (let base = 1; base <= COUNT; base++) {
    digits.unshift(rest % base);
    rest = Math.floor(rest / base);
  }
  const left = PLACES.map((_, i) => i);
  return digits.map(d => left.splice(d, 1)[0]);
}

/** Son köşenin yönü diğerlerinden bellidir. */
const rankTwist = (twist: readonly number[]): number =>
  twist.slice(0, COUNT - 1).reduce((rank, t) => rank * 3 + t, 0);

function unrankTwist(rank: number): number[] {
  const twist: number[] = [];
  let rest = rank;
  for (let i = 0; i < COUNT - 1; i++) {
    twist.unshift(rest % 3);
    rest = Math.floor(rest / 3);
  }
  const sum = twist.reduce((a, b) => a + b, 0);
  return [...twist, (3 - (sum % 3)) % 3];
}

interface Tables {
  permMove: Uint16Array;
  twistMove: Uint16Array;
  permDistance: Uint8Array;
  twistDistance: Uint8Array;
}

/** Durumların hamle tablosu. Çeyrek tur hesaplanır, diğerleri onun tekrarıdır. */
function moveTable(size: number, quarter: (state: number, family: number) => number): Uint16Array {
  const table = new Uint16Array(size * MOVES);
  for (let family = 0; family < 3; family++) {
    for (let s = 0; s < size; s++) {
      table[s * MOVES + family * 3] = quarter(s, family);
    }
    for (let amount = 1; amount < 3; amount++) {
      for (let s = 0; s < size; s++) {
        const previous = table[s * MOVES + family * 3 + amount - 1];
        table[s * MOVES + family * 3 + amount] = table[previous * MOVES + family * 3];
      }
    }
  }
  return table;
}

function distances(moves: Uint16Array): Uint8Array {
  const distance = new Uint8Array(moves.length / MOVES).fill(255);
  distance[0] = 0;
  let frontier = [0];
  for (let depth = 1; frontier.length > 0; depth++) {
    const next: number[] = [];
    for (const s of frontier) {
      for (let m = 0; m < MOVES; m++) {
        const to = moves[s * MOVES + m];
        if (distance[to] === 255) {
          distance[to] = depth;
          next.push(to);
        }
      }
    }
    frontier = next;
  }
  return distance;
}

let tables: Tables | undefined;

export function cube2Tables(): Tables {
  if (!tables) {
    const quarters = ['U', 'R', 'F'].map(name => {
      const { cornerFrom, cornerTurn } = cubieMove(name);
      return {
        from: PLACES.map(p => PLACES.indexOf(cornerFrom[p])),
        turn: PLACES.map(p => cornerTurn[p]),
      };
    });
    const perms = Array.from({ length: PERMS }, (_, i) => unrankPerm(i));
    const permMove = moveTable(PERMS, (s, f) => rankPerm(quarters[f].from.map(p => perms[s][p])));
    const twistMove = moveTable(TWISTS, (s, f) => {
      const twist = unrankTwist(s);
      const { from, turn } = quarters[f];
      return rankTwist(from.map((p, i) => (twist[p] + turn[i]) % 3));
    });
    tables = {
      permMove,
      twistMove,
      permDistance: distances(permMove),
      twistDistance: distances(twistMove),
    };
  }
  return tables;
}

/** Durumun tablolardaki sırası. Küp nasıl tutulursa tutulsun sabit köşe esas alınır. */
export function toCoordinates(state: State): { perm: number; twist: number } {
  const { corners } = readCubies(toCube3(state, centersFrom(state, 'DBL')));
  return {
    perm: rankPerm(PLACES.map(p => PLACES.indexOf(corners[p]!.piece))),
    twist: rankTwist(PLACES.map(p => corners[p]!.turn)),
  };
}

/** Doğrulanmış küpün en kısa çözümü. */
export function solveCube2(state: State): string[] {
  const { permMove, twistMove, permDistance, twistDistance } = cube2Tables();
  const { perm, twist } = toCoordinates(state);
  const path: number[] = [];

  /** `left` hamlede çözülebiliyorsa yolu `path` içine yazar. */
  const search = (p: number, t: number, left: number, last: number): boolean => {
    if (left === 0) {
      return p === 0 && t === 0;
    }
    for (let m = 0; m < MOVES; m++) {
      const family = Math.floor(m / 3);
      if (family === last) {
        continue;
      }
      const nextPerm = permMove[p * MOVES + m];
      const nextTwist = twistMove[t * MOVES + m];
      if (permDistance[nextPerm] >= left || twistDistance[nextTwist] >= left) {
        continue;
      }
      if (search(nextPerm, nextTwist, left - 1, family)) {
        path.push(m);
        return true;
      }
    }
    return false;
  };

  let length = Math.max(permDistance[perm], twistDistance[twist]);
  while (!search(perm, twist, length, -1)) {
    length++;
  }
  return path.reverse().map(m => TOKENS[m]);
}
