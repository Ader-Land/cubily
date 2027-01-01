/* eslint-disable no-bitwise */
import type { State } from '../../../engine/types';
import { prepareFast as prepareCube3, solveInSteps as solveCube3InSteps } from '../../cube3/fast/solver';
import { validateCube3 } from '../../cube3/validate';
import { distancesInSteps, uint16InSteps } from '../../shared/packing';
import { permutationParity, rankPermutation } from '../../shared/permutations';
import { runInSlices } from '../../shared/slices';
import { cube4Core } from '../core';
import { CENTERS, isReduced, readCorners, readWings, toCube3 } from '../pieces';
import {
  AROUND_SIZE,
  aroundMoves,
  aroundOf,
  CENTER_TO,
  FB_PLACES,
  familyTable,
  FIRST_WINGS,
  INNER_SIZE,
  innerMoves,
  MOVES,
  nextTable,
  OUTER_SIZE,
  pairOf,
  PAIR_SIZE,
  QUAD_COUNT,
  QUAD_INDEX,
  QUAD_MASKS,
  quadMoves,
  rankStage1,
  RL_PLACES,
  RL_SIZE,
  rlMoves,
  rlOf,
  SECOND_WINGS,
  SIDE_SIZE,
  sideMoves,
  STAGE1,
  STAGE1_SIZE,
  STAGE2,
  STAGE3,
  STAGE4,
  STAGE4_ROWS,
  START,
  turnMask,
  UD_FB_SIZE,
  UD_PLACES,
  udFbMoves,
  WING_KIND,
  WING_SLOT,
  WING_TO,
} from './coordinates';
import type { PackedTables } from './packed';

type Loaded = ReturnType<typeof loadTables> extends Generator<void, infer T> ? T : never;
let cached: Loaded | undefined;

/** Tabloları bir kez açar; her `yield` ekrana sıra bırakır. */
function* loadTables() {
  const packed: PackedTables = require('./tables.json');
  const stage1 = yield* distancesInSteps(packed.stage1, STAGE1_SIZE);
  const stage2 = yield* distancesInSteps(packed.stage2, AROUND_SIZE * SIDE_SIZE);
  const quads = yield* distancesInSteps(packed.quads, QUAD_COUNT * QUAD_COUNT);
  const centers3 = yield* distancesInSteps(packed.centers3, UD_FB_SIZE * RL_SIZE);
  const centers4 = yield* distancesInSteps(packed.centers4, UD_FB_SIZE * RL_SIZE);
  const matches = yield* distancesInSteps(packed.matches, OUTER_SIZE * INNER_SIZE);
  const matchCenters = yield* distancesInSteps(packed.matchCenters, OUTER_SIZE * RL_SIZE);
  const outer = yield* uint16InSteps(packed.outerMoves);
  const around = aroundMoves();
  yield;
  return {
    stage1,
    stage2,
    quads,
    centers3,
    centers4,
    matches,
    matchCenters,
    moves: {
      around,
      side: sideMoves(),
      outer,
      inner: innerMoves(),
      first: quadMoves(FIRST_WINGS),
      second: quadMoves(SECOND_WINGS),
      udFb: udFbMoves(),
      rl: rlMoves(),
    },
  };
}

function* tablesOnce(): Generator<void, Loaded> {
  cached ??= yield* loadTables();
  return cached;
}

export interface Limits {
  /** 1. aşama en kısasından kaç hamle uzun olabilir. Çok sonuç, kısa bir 2. aşama buldurur. */
  detour: number;
  /** 2. aşamanın sonunda denenecek farklı durum sayısı. */
  reductions: number;
  /** Her biri için 3. aşamanın denenecek sonuç sayısı. */
  middles: number;
}
const DEFAULTS: Limits = { detour: 0, reductions: 6, middles: 6 };

/** Bir aşamanın hamleleri: hamle numarası, katmanı ve hangi katmandan sonra denenebildiği. */
const stageOf = (moves: readonly number[]) => ({
  moves,
  count: moves.length,
  next: nextTable(moves),
  family: familyTable(moves),
});
const S1 = stageOf(STAGE1);
const S2 = stageOf(STAGE2);
const S3 = stageOf(STAGE3);
const S4 = stageOf(STAGE4);
/** Aşamanın son hamlesi sonrakine ait olamaz: aynı çözüm daha kısa bir aşamayla denenmiştir. */
const closing = (stage: readonly number[], next: readonly number[]) =>
  Uint8Array.from(stage, m => (next.includes(m) ? 0 : 1));
const CLOSES1 = closing(STAGE1, STAGE2);
const CLOSES2 = closing(STAGE2, STAGE3);
const CLOSES3 = closing(STAGE3, STAGE4);

const isQuarter = (move: number) => move % 3 !== 1;
const isWide = (move: number) => move >= 18;

/** 1. aşamanın bir sonucu ve 2. aşamanın oradan en az kaç hamle süreceği. */
interface Start {
  path: number[];
  around: number;
  side: number;
  axis: number;
  last: number;
  distance: number;
}

/** 1. ve 2. aşamadan geçmiş bir durum; `axes`: yüz çiftlerindeki (UD, RL, FB) renk çiftleri. */
interface Reduction {
  path: number[];
  axes: readonly [number, number, number];
}

class Search {
  best: number[] | undefined;
  private readonly path: number[] = [];
  private readonly starts: Start[] = [];
  private readonly reductions: Reduction[] = [];
  private readonly centers: readonly number[];
  /** `wings[kenar * 2 + yarım]`: yarımın durduğu yer. */
  private readonly wings = new Uint8Array(24);
  private readonly wingParity: number;
  private readonly cornerParity: number;
  private readonly tables: Loaded;
  private readonly limits: Limits;

  constructor(state: State, tables: Loaded, limits: Limits) {
    this.tables = tables;
    this.limits = limits;
    this.centers = CENTERS.map(s => state[s]);
    const homes = readWings(state).map(w => w!);
    homes.forEach((home, place) => (this.wings[WING_SLOT[home] * 2 + WING_KIND[home]] = place));
    this.wingParity = permutationParity(homes);
    this.cornerParity = permutationParity(readCorners(state).map(c => c!.piece));
  }

  private maskOf(test: (color: number) => boolean): number {
    return this.centers.reduce((mask, color, i) => (test(color) ? mask | (1 << i) : mask), 0);
  }

  *run(): Generator<void> {
    for (let axis = 0; axis < 3; axis++) {
      const mask = this.maskOf(c => c % 3 === axis);
      const least = this.tables.stage1[rankStage1(mask)];
      for (let depth = least; depth <= least + this.limits.detour; depth++) {
        yield* this.stage1(mask, axis, depth, START);
      }
    }
    for (let total = 0; !this.collected; total++) {
      for (const { path, around, side, axis, last, distance } of this.starts) {
        if (path.length + distance <= total) {
          this.path.splice(0, this.path.length, ...path);
          yield* this.splitStage2({ around, side, axis, last }, total - path.length, 2);
        }
        if (this.collected) {
          break;
        }
      }
    }
    for (const reduction of this.reductions) {
      yield* this.pairUp(reduction);
    }
  }

  private get collected(): boolean {
    return this.reductions.length >= this.limits.reductions;
  }

  private *stage1(mask: number, axis: number, left: number, last: number): Generator<void> {
    if (left === 0) {
      this.starts.push(this.startStage2(axis, last));
      yield;
      return;
    }
    const { stage1 } = this.tables;
    for (let k = 0; k < S1.count; k++) {
      if (!S1.next[last * S1.count + k] || (left === 1 && !CLOSES1[k])) {
        continue;
      }
      const next = turnMask(mask, k);
      if (stage1[rankStage1(next)] >= left) {
        continue;
      }
      this.path.push(k);
      yield* this.stage1(next, axis, left - 1, S1.family[k]);
      this.path.pop();
    }
  }

  private startStage2(axis: number, last: number): Start {
    const follow = (mask: number) => this.path.reduce(turnMask, mask);
    const other = follow(this.maskOf(c => c % 3 === (axis + 1) % 3));
    const own = follow(this.maskOf(c => c === axis));
    const parity = this.path.reduce(
      (sum, m) => sum ^ (isWide(m) && isQuarter(m) ? 1 : 0),
      this.wingParity,
    );
    const around = aroundOf(p => ((other >> p) & 1) === 1);
    const side = pairOf(RL_PLACES, p => ((own >> p) & 1) === 1) * 2 + parity;
    const distance = this.tables.stage2[around * SIDE_SIZE + side];
    return { path: [...this.path], around, side, axis, last, distance };
  }

  /** İlk iki hamleyi ayrı ayrı açar; aralarda ekrana sıra bırakılır. */
  private *splitStage2(
    { around, side, axis, last }: Pick<Start, 'around' | 'side' | 'axis' | 'last'>,
    left: number,
    levels: number,
  ): Generator<void> {
    if (levels === 0 || left < 3) {
      this.stage2(around, side, axis, left, last);
      yield;
      return;
    }
    for (const next of this.stage2Moves(around, side, left, last)) {
      this.path.push(next.move);
      yield* this.splitStage2({ ...next, axis }, left - 1, levels - 1);
      this.path.pop();
      if (this.collected) {
        return;
      }
    }
  }

  private stage2Moves(around: number, side: number, left: number, last: number) {
    const { stage2, moves } = this.tables;
    return S2.moves.flatMap((move, k) => {
      const next = {
        move,
        around: moves.around[around * S2.count + k],
        side: moves.side[side * S2.count + k],
        last: S2.family[k],
      };
      const distance = stage2[next.around * SIDE_SIZE + next.side];
      return S2.next[last * S2.count + k] && distance < left ? [next] : [];
    });
  }

  private stage2(around: number, side: number, axis: number, left: number, last: number): void {
    if (left === 0) {
      if (this.wingsAreSplit()) {
        this.reductions.push({ path: [...this.path], axes: this.axesAt(around, axis) });
      }
      return;
    }
    const { stage2, moves } = this.tables;
    const aroundRow = around * S2.count;
    const sideRow = side * S2.count;
    for (let k = 0; k < S2.count; k++) {
      if (!S2.next[last * S2.count + k] || (left === 1 && !CLOSES2[k])) {
        continue;
      }
      const nextAround = moves.around[aroundRow + k];
      const nextSide = moves.side[sideRow + k];
      if (stage2[nextAround * SIDE_SIZE + nextSide] >= left) {
        continue;
      }
      this.path.push(S2.moves[k]);
      this.stage2(nextAround, nextSide, axis, left - 1, S2.family[k]);
      this.path.pop();
      if (this.collected) {
        return;
      }
    }
  }

  /**
   * Her kenarın iki yarısı ayrı sınıflarda mı? Yarısı öbür sınıfa geçmiş kenarlar 3x3'te ters
   * duran kenarlardır, sayıları çift olmalıdır.
   */
  private wingsAreSplit(): boolean {
    const { path, wings } = this;
    let flipped = 0;
    for (let edge = 0; edge < 24; edge += 2) {
      let a = wings[edge];
      let b = wings[edge + 1];
      for (let i = 0; i < path.length; i++) {
        const to = WING_TO[path[i]];
        a = to[a];
        b = to[b];
      }
      if (WING_KIND[a] === WING_KIND[b]) {
        return false;
      }
      flipped += WING_KIND[a];
    }
    return flipped % 2 === 0;
  }

  private axesAt(around: number, axis: number): Reduction['axes'] {
    const next = (axis + 1) % 3;
    const last = (axis + 2) % 3;
    return around === aroundOf(p => UD_PLACES.includes(p)) ? [next, axis, last] : [last, axis, next];
  }

  // --- 3. ve 4. aşama ---

  private *pairUp({ path, axes }: Reduction): Generator<void> {
    const centers = Array<number>(24);
    this.centers.forEach((color, i) => {
      centers[path.reduce((place, m) => CENTER_TO[m][place], i)] = color;
    });
    // Yüz çiftlerinin sırası renk sırasının aynadaki haliyse üstteki renk karşıtıyla değişir;
    // böylece köşelerle merkezler aynı küpe ait olur.
    const mirrored = (axes[1] - axes[0] + 3) % 3 === 2;
    const [up, right, front] = [axes[0] + (mirrored ? 3 : 0), axes[1], axes[2]];
    const pair = (places: readonly number[], color: number) =>
      pairOf(places, p => centers[p] === color);
    const udFb = pair(UD_PLACES, up) * PAIR_SIZE + pair(FB_PLACES, front);

    const first = new Uint8Array(12);
    const second = new Uint8Array(12);
    const edgeAt = Array<number>(12);
    this.wings.forEach((start, wing) => {
      const place = path.reduce((p, m) => WING_TO[m][p], start);
      (WING_KIND[place] === 0 ? first : second)[wing >> 1] = WING_SLOT[place];
      if (WING_KIND[place] === 0) {
        edgeAt[WING_SLOT[place]] = wing >> 1;
      }
    });
    const quarters = path.filter(isQuarter).length;
    const parity =
      (this.cornerParity + quarters + permutationParity(edgeAt) + (mirrored ? 1 : 0)) % 2;
    const rl = rlOf(pair(RL_PLACES, right), parity);
    yield;

    // Orta kata hangi dört kenarın geleceği serbesttir.
    const choices = QUAD_MASKS.map(chosen => {
      let a = 0;
      let b = 0;
      for (let edge = 0; edge < 12; edge++) {
        if ((chosen >> edge) & 1) {
          a |= 1 << first[edge];
          b |= 1 << second[edge];
        }
      }
      return QUAD_INDEX[a] * QUAD_COUNT + QUAD_INDEX[b];
    });
    yield;
    const pairing = new Pairing(this.tables, first, second);
    const { quads, centers3 } = this.tables;
    let tried = 0;
    for (let depth = centers3[udFb * RL_SIZE + rl]; tried < this.limits.middles; depth++) {
      if (this.best && path.length + depth >= this.best.length) {
        return;
      }
      for (const quad of choices) {
        if (quads[quad] > depth) {
          continue;
        }
        for (const middle of pairing.middles(quad, udFb, rl, depth)) {
          if (!middle) {
            yield;
            continue;
          }
          const room = this.best ? this.best.length - 1 - path.length - depth : Infinity;
          const end = yield* pairing.finish(middle, room);
          if (end) {
            this.best = [...path, ...middle.path, ...end];
          }
          tried++;
          yield;
          if (tried >= this.limits.middles) {
            return;
          }
        }
        yield;
      }
      yield;
    }
  }
}

/** 4. aşamanın izlediği sayılar. */
interface Stage4State {
  outer: number;
  inner: number;
  udFb: number;
  rl: number;
}

/** 3. aşamanın bir sonucu. */
interface Middle extends Stage4State {
  path: number[];
}

/** Tek bir durumun 3. ve 4. aşaması. */
class Pairing {
  private readonly path: number[] = [];
  private readonly tables: Loaded;
  private readonly first: Uint8Array;
  private readonly second: Uint8Array;

  constructor(tables: Loaded, first: Uint8Array, second: Uint8Array) {
    this.tables = tables;
    this.first = first;
    this.second = second;
  }

  /** Bulduğu sonuçları verir; arama uzun sürerse arada boş döner ki ekrana sıra bırakılsın. */
  *middles(
    quad: number,
    udFb: number,
    rl: number,
    left: number,
    last = START,
  ): Generator<Middle | undefined> {
    if (left === 0) {
      const match = this.match();
      if (this.tables.matches[match.outer * INNER_SIZE + match.inner] < 15) {
        yield { path: [...this.path], ...match, udFb, rl };
      }
      return;
    }
    if (left === 4) {
      yield undefined;
    }
    const { quads, centers3, moves } = this.tables;
    const a = Math.floor(quad / QUAD_COUNT) * S3.count;
    const b = (quad % QUAD_COUNT) * S3.count;
    for (let k = 0; k < S3.count; k++) {
      if (!S3.next[last * S3.count + k] || (left === 1 && !CLOSES3[k])) {
        continue;
      }
      const nextQuad = moves.first[a + k] * QUAD_COUNT + moves.second[b + k];
      if (quads[nextQuad] >= left) {
        continue;
      }
      const nextUdFb = moves.udFb[udFb * S3.count + k];
      const nextRl = moves.rl[rl * S3.count + k];
      if (centers3[nextUdFb * RL_SIZE + nextRl] >= left) {
        continue;
      }
      this.path.push(S3.moves[k]);
      yield* this.middles(nextQuad, nextUdFb, nextRl, left - 1, S3.family[k]);
      this.path.pop();
    }
  }

  /** Birinci sınıfın her yerindeki yarımın eşi, ikinci sınıfın kaçıncı yerinde? */
  private match() {
    const mates = Array<number>(12);
    const follow = (place: number) => this.path.reduce((p, m) => WING_TO[m][p], place);
    this.first.forEach((slot, edge) => {
      const a = WING_SLOT[follow(FIRST_WINGS[slot])];
      mates[a] = WING_SLOT[follow(SECOND_WINGS[this.second[edge]])];
    });
    return {
      outer: rankPermutation(mates.slice(0, 8)),
      inner: rankPermutation(mates.slice(8)),
    };
  }

  /** En kısa 4. aşama; `limit` hamleyi aşacaksa tanımsız. */
  *finish(middle: Middle, limit: number): Generator<void, number[] | undefined> {
    const start = { ...middle, last: START };
    for (let depth = this.distance4(start); depth <= limit; depth++) {
      const path: number[] = [];
      if (yield* this.splitStage4(start, depth, 2, path)) {
        return path.reverse();
      }
    }
    return undefined;
  }

  private distance4({ outer, inner, udFb, rl }: Stage4State): number {
    const { matches, matchCenters, centers4 } = this.tables;
    return Math.max(
      matches[outer * INNER_SIZE + inner],
      matchCenters[outer * RL_SIZE + rl],
      centers4[udFb * RL_SIZE + rl],
    );
  }

  /** İlk iki hamleyi ayrı ayrı açar; aralarda ekrana sıra bırakılır. */
  private *splitStage4(
    state: Stage4State & { last: number },
    left: number,
    levels: number,
    path: number[],
  ): Generator<void, boolean> {
    if (levels === 0 || left < 4) {
      yield;
      return this.stage4(state.outer, state.inner, state.udFb, state.rl, left, state.last, path);
    }
    const { moves } = this.tables;
    for (let k = 0; k < S4.count; k++) {
      const next = {
        outer: moves.outer[state.outer * S4.count + k],
        inner: moves.inner[state.inner * S4.count + k],
        udFb: moves.udFb[state.udFb * S3.count + STAGE4_ROWS[k]],
        rl: moves.rl[state.rl * S3.count + STAGE4_ROWS[k]],
        last: S4.family[k],
      };
      if (!S4.next[state.last * S4.count + k] || this.distance4(next) >= left) {
        continue;
      }
      if (yield* this.splitStage4(next, left - 1, levels - 1, path)) {
        path.push(S4.moves[k]);
        return true;
      }
    }
    return false;
  }

  private stage4(
    outer: number,
    inner: number,
    udFb: number,
    rl: number,
    left: number,
    last: number,
    path: number[],
  ): boolean {
    if (left === 0) {
      return true;
    }
    const { matches, matchCenters, centers4, moves } = this.tables;
    for (let k = 0; k < S4.count; k++) {
      if (!S4.next[last * S4.count + k]) {
        continue;
      }
      const nextOuter = moves.outer[outer * S4.count + k];
      const nextInner = moves.inner[inner * S4.count + k];
      if (matches[nextOuter * INNER_SIZE + nextInner] >= left) {
        continue;
      }
      const row = STAGE4_ROWS[k];
      const nextRl = moves.rl[rl * S3.count + row];
      if (matchCenters[nextOuter * RL_SIZE + nextRl] >= left) {
        continue;
      }
      const nextUdFb = moves.udFb[udFb * S3.count + row];
      if (centers4[nextUdFb * RL_SIZE + nextRl] >= left) {
        continue;
      }
      if (this.stage4(nextOuter, nextInner, nextUdFb, nextRl, left - 1, S4.family[k], path)) {
        path.push(S4.moves[k]);
        return true;
      }
    }
    return false;
  }
}

/** Art arda aynı katmanı çeviren hamleleri birleştirir; aşamaların birleştiği yerde olur. */
function joinTurns(tokens: readonly string[]): string[] {
  const joined: string[] = [];
  for (const token of tokens) {
    const name = token.replace(/[2']/g, '');
    const amount = (t: string) => (t.endsWith('2') ? 2 : t.endsWith("'") ? 3 : 1);
    const last = joined[joined.length - 1];
    if (last?.replace(/[2']/g, '') === name) {
      joined.pop();
      const sum = (amount(last) + amount(token)) % 4;
      if (sum > 0) {
        joined.push(name + ['', '', '2', "'"][sum]);
      }
    } else {
      joined.push(token);
    }
  }
  return joined;
}

function* solve(state: State, limits: Partial<Limits>): Generator<void, string[]> {
  let reduced = state;
  let start: string[] = [];
  if (!isReduced(state) || validateCube3(toCube3(state)).length > 0) {
    const tables = yield* tablesOnce();
    const search = new Search(state, tables, { ...DEFAULTS, ...limits });
    yield* search.run();
    start = search.best!.map(m => MOVES[m]);
    reduced = cube4Core.apply(state, start);
    yield;
  }
  const end = yield* solveCube3InSteps(toCube3(reduced), {});
  return joinTurns([...start, ...end]);
}

/** Durum önceden doğrulanmış olmalı. */
export function solveFastSync(state: State, limits: Partial<Limits> = {}): string[] {
  const steps = solve(state, limits);
  let step = steps.next();
  while (!step.done) {
    step = steps.next();
  }
  return step.value;
}

export const solveFastAsync = (state: State, limits: Partial<Limits> = {}) =>
  runInSlices(solve(state, limits));

export async function prepareFast(): Promise<void> {
  await runInSlices(tablesOnce());
  // Çözüm 3x3 çözücüsüyle biter.
  await prepareCube3();
}
