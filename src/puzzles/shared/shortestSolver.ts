import { turnToken } from '../../engine/notation';

/** Durumun bir parçasını (yerler, yönler...) tek sayıyla anlatır. Çözülmüş halde değeri 0'dır. */
export interface Coordinate {
  size: number;
  /** `family` katmanı bir kez saat yönünde dönünce alacağı değer. */
  turn(value: number, family: number): number;
}

/** İki parçayı birlikte izler; birinin hamlesi diğerine bağlı değildir. */
export function together(first: Coordinate, second: Coordinate): Coordinate {
  const known = [first, second].map(({ size, turn }) => {
    const values: number[] = [];
    return (value: number, family: number) =>
      (values[family * size + value] ??= turn(value, family));
  });
  return {
    size: first.size * second.size,
    turn: (value, family) =>
      known[0](Math.floor(value / second.size), family) * second.size +
      known[1](value % second.size, family),
  };
}

export interface CoordinateTable {
  /** Değer ve hamle sırasına göre yeni değer. */
  moves: Uint16Array;
  /** Her değerin çözülmüş hale en az kaç hamle uzakta olduğu. */
  distance: Uint8Array;
}

function buildTable({ size, turn }: Coordinate, families: number, order: number): CoordinateTable {
  const amounts = order - 1;
  const count = families * amounts;
  const moves = new Uint16Array(size * count);
  for (let family = 0; family < families; family++) {
    const first = family * amounts;
    for (let value = 0; value < size; value++) {
      moves[value * count + first] = turn(value, family);
    }
    // Çeyrek tur hesaplanır, diğerleri onun tekrarıdır.
    for (let m = first + 1; m < first + amounts; m++) {
      for (let value = 0; value < size; value++) {
        moves[value * count + m] = moves[moves[value * count + m - 1] * count + first];
      }
    }
  }
  const distance = new Uint8Array(size).fill(255);
  distance[0] = 0;
  let frontier = [0];
  for (let depth = 1; frontier.length > 0; depth++) {
    const next: number[] = [];
    for (const value of frontier) {
      for (let m = 0; m < count; m++) {
        const to = moves[value * count + m];
        if (distance[to] === 255) {
          distance[to] = depth;
          next.push(to);
        }
      }
    }
    frontier = next;
  }
  return { moves, distance };
}

/**
 * Durum sayısı az olan küpler için en kısa çözüm. Uzunluğu birer birer artırarak arar;
 * tek başına bile kalan hamlede çözülemeyecek bir parça görünce o yolu bırakır.
 */
export class ShortestSolver {
  private readonly names: readonly string[];
  private readonly order: number;
  private readonly coordinates: readonly Coordinate[];
  private built?: readonly CoordinateTable[];

  constructor(names: readonly string[], order: number, coordinates: readonly Coordinate[]) {
    this.names = names;
    this.order = order;
    this.coordinates = coordinates;
  }

  /** İlk çağrıda hesaplanır. */
  get tables(): readonly CoordinateTable[] {
    this.built ??= this.coordinates.map(c => buildTable(c, this.names.length, this.order));
    return this.built;
  }

  solve(start: readonly number[]): string[] {
    const { tables } = this;
    const amounts = this.order - 1;
    const families = this.names.length;
    const count = families * amounts;
    const size = tables.length;
    /** Her derinlikteki değerler; arama boyunca yeni dizi açılmaz. */
    const stack: number[][] = [[...start]];
    const path: number[] = [];

    const search = (depth: number, left: number, last: number): boolean => {
      const values = stack[depth];
      if (left === 0) {
        return values.every(v => v === 0);
      }
      const next = (stack[depth + 1] ??= Array<number>(size).fill(0));
      for (let family = 0; family < families; family++) {
        if (family === last) {
          continue;
        }
        for (let m = family * amounts; m < (family + 1) * amounts; m++) {
          let c = 0;
          for (; c < size; c++) {
            const value = tables[c].moves[values[c] * count + m];
            if (tables[c].distance[value] >= left) {
              break;
            }
            next[c] = value;
          }
          if (c === size && search(depth + 1, left - 1, family)) {
            path.push(m);
            return true;
          }
        }
      }
      return false;
    };

    let length = Math.max(...tables.map(({ distance }, c) => distance[start[c]]));
    while (!search(0, length, -1)) {
      length++;
    }
    return path
      .reverse()
      .map(m => turnToken(this.names[Math.floor(m / amounts)], (m % amounts) + 1, this.order));
  }
}
