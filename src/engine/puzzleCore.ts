import { parseAlgorithm, parseToken, turnToken } from './notation';
import type { Geometry, State, Turn, TurnFamily } from './types';
import { dot, rotate, type Vec3 } from './vec';

const EPSILON = 1e-6;

const key = (center: Vec3, normal: Vec3): string =>
  [...center, ...normal].map(x => Math.round(x * 1000) + 0).join();

/** Hamlelerin etkisini geometriden hesaplar. Hiçbir küp türünü bilmez. */
export class PuzzleCore {
  readonly geometry: Geometry;
  readonly solved: State;
  readonly turns: ReadonlyMap<string, Turn>;
  private readonly families: ReadonlyMap<string, TurnFamily>;

  constructor(geometry: Geometry, families: readonly TurnFamily[]) {
    this.geometry = geometry;
    this.solved = geometry.stickers.map(s => s.face);
    this.families = new Map(families.map(f => [f.name, f]));

    const places = new Map(geometry.stickers.map(s => [key(s.center, s.normal), s.index]));
    const turns = new Map<string, Turn>();
    for (const family of families) {
      const { pieces, source: once } = this.buildTurn(family, places);
      let source = once;
      for (let amount = 1; amount < family.order; amount++) {
        const token = turnToken(family.name, amount, family.order);
        const angle = (-2 * Math.PI * amount) / family.order;
        turns.set(token, { token, family, amount, angle, pieces, source });
        // Sonraki dönüş, bir dönüşün tekrarıdır.
        const previous = source;
        source = once.map(from => previous[from]);
      }
    }
    this.turns = turns;
  }

  /** Katmanın bir dönüşünde oynayan parçalar ve çıkartmaların geldiği yerler. */
  private buildTurn(family: TurnFamily, places: Map<string, number>) {
    const angle = (-2 * Math.PI) / family.order;
    const { pieces, stickers } = this.geometry;
    const moving = pieces.filter(p => {
      const depth = dot(p.center, family.axis);
      return depth > family.from - EPSILON && depth < family.to + EPSILON;
    });
    const source = stickers.map(s => s.index);
    for (const index of moving.flatMap(p => p.stickers)) {
      const { center, normal } = stickers[index];
      const target = places.get(
        key(rotate(center, family.axis, angle), rotate(normal, family.axis, angle)),
      );
      if (target === undefined) {
        throw new Error(`${family.name} hamlesi çıkartmaları yerlerine oturtmuyor`);
      }
      source[target] = index;
    }
    return { pieces: moving.map(p => p.index), source };
  }

  turn(token: string): Turn {
    const turn = this.turns.get(token);
    if (!turn) {
      throw new Error(`Bilinmeyen hamle: ${token}`);
    }
    return turn;
  }

  apply(state: State, algorithm: string | readonly string[]): State {
    const tokens = typeof algorithm === 'string' ? parseAlgorithm(algorithm) : algorithm;
    let result = state;
    for (const token of tokens) {
      const current = result;
      result = this.turn(token).source.map(from => current[from]);
    }
    return result;
  }

  /** Küpün tutuluş yönü önemli değildir: her yüz tek renkse çözülmüştür. */
  isSolved(state: State): boolean {
    const colors = new Map<number, number>();
    return this.geometry.stickers.every(({ face, index }) => {
      if (!colors.has(face)) {
        colors.set(face, state[index]);
      }
      return colors.get(face) === state[index];
    });
  }

  invert(tokens: readonly string[]): string[] {
    return [...tokens].reverse().map(token => {
      const { family, amount } = this.turn(token);
      return turnToken(family.name, family.order - amount, family.order);
    });
  }

  /** Arka arkaya gelen aynı katman hamlelerini birleştirir: R R -> R2, U U' -> (yok). */
  simplify(tokens: readonly string[]): string[] {
    const stack: { family: TurnFamily; amount: number }[] = [];
    for (const token of tokens) {
      const { name, count } = parseToken(token);
      const family = this.families.get(name);
      if (!family) {
        throw new Error(`Bilinmeyen hamle: ${token}`);
      }
      const last = stack[stack.length - 1];
      const previous = last?.family === family ? stack.pop()!.amount : 0;
      const amount = (((previous + count) % family.order) + family.order) % family.order;
      if (amount !== 0) {
        stack.push({ family, amount });
      }
    }
    return stack.map(({ family, amount }) => turnToken(family.name, amount, family.order));
  }
}
