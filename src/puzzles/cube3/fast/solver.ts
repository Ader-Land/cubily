import type { State } from '../../../engine/types';
import { applyCubieMove, type Cubies, toCubies } from '../cubies';
import {
  buildSlice4Moves,
  CUBIE_MOVES,
  edge8Of,
  FLIP_SIZE,
  flipOf,
  MOVE_COUNT,
  MOVE_TOKENS,
  PERM4_SIZE,
  PERM8_SIZE,
  PHASE2_MOVES,
  rankPermutation,
  SLICE_SIZE,
  slice4Of,
  sliceOf,
  TWIST_SIZE,
  twistOf,
} from './coordinates';
import { decodeBase64, type PackedTables, unpackDistances, unpackUint16 } from './packing';

interface Tables {
  twistMoves: Uint16Array;
  flipMoves: Uint16Array;
  sliceMoves: Uint16Array;
  slice4Moves: Uint16Array;
  cornerMoves: Uint16Array;
  edgeMoves: Uint16Array;
  twistSlice: Uint8Array;
  flipSlice: Uint8Array;
  cornerSlice: Uint8Array;
  edgeSlice: Uint8Array;
}

let cached: Tables | undefined;

/** Tabloları bir kez açar. Telefonda bir iki saniye sürer; her `yield` ekrana sıra bırakır. */
function* loadTables(): Generator<void, Tables> {
  if (cached) {
    return cached;
  }
  const packed: PackedTables = require('./tables.json');
  const moves = (text: string) => unpackUint16(decodeBase64(text));
  const distances = (text: string, length: number) => unpackDistances(decodeBase64(text), length);
  const twistMoves = moves(packed.twistMoves);
  const flipMoves = moves(packed.flipMoves);
  const sliceMoves = moves(packed.sliceMoves);
  const slice4Moves = buildSlice4Moves();
  yield;
  const cornerMoves = moves(packed.cornerMoves);
  yield;
  const edgeMoves = moves(packed.edgeMoves);
  yield;
  const twistSlice = distances(packed.twistSlice, TWIST_SIZE * SLICE_SIZE);
  yield;
  const flipSlice = distances(packed.flipSlice, FLIP_SIZE * SLICE_SIZE);
  yield;
  const cornerSlice = distances(packed.cornerSlice, PERM8_SIZE * PERM4_SIZE);
  yield;
  const edgeSlice = distances(packed.edgeSlice, PERM8_SIZE * PERM4_SIZE);
  cached = {
    twistMoves,
    flipMoves,
    sliceMoves,
    slice4Moves,
    cornerMoves,
    edgeMoves,
    twistSlice,
    flipSlice,
    cornerSlice,
    edgeSlice,
  };
  return cached;
}

const PHASE2_COUNT = PHASE2_MOVES.length;
const faceOf = (move: number) => Math.floor(move / 3);

/**
 * Son çevrilen yüze göre denenecek hamleler. Aynı yüzü iki kez çevirmek gereksizdir;
 * karşılıklı yüzlerin de tek sırası yeter. Son satır, henüz hamle yapılmamış haldir.
 */
const NO_FACE = 6;
const nextMoves = (keep: (move: number) => boolean) =>
  Array.from({ length: NO_FACE + 1 }, (_, previous) =>
    Array.from({ length: MOVE_COUNT }, (__, m) => m).filter(
      m => keep(m) && faceOf(m) !== previous && faceOf(m) + 3 !== previous,
    ),
  );
const NEXT = nextMoves(() => true);
/**
 * 1. aşamanın son hamlesi 2. aşamaya ait olamaz: aynı çözüm daha kısa bir 1. aşamayla
 * zaten denenmiştir.
 */
const NEXT_LAST = nextMoves(m => !PHASE2_MOVES.includes(m));
/** 2. aşama hamleleri, `PHASE2_MOVES` içindeki sıralarıyla. */
const NEXT_PHASE2 = nextMoves(m => PHASE2_MOVES.includes(m)).map(list =>
  list.map(m => PHASE2_MOVES.indexOf(m)),
);

export interface SearchOptions {
  /** Bu uzunlukta ya da daha kısa çözüm bulununca durur. */
  target: number;
  /** Çözüm bulunduktan sonra, daha kısasını aramak için bakılacak en fazla durum. */
  maxNodes: number;
}

const DEFAULTS: SearchOptions = { target: 20, maxNodes: 30_000 };
/** 2. aşama önce kısa tutulur; uzunu, 1. aşamayı bir hamle uzatmaktan pahalıdır. */
const PHASE2_LIMIT = 11;
/** Çok zor küplerde arama uzayıp gitmesin diye 2. aşamanın sınırı bundan sonra gevşer. */
const PATIENT_NODES = 200_000;
const NODES_PER_EXTRA_MOVE = 40_000;

class Search {
  best: number[] | undefined;
  private nodes = 0;
  private readonly path: number[] = [];
  private readonly tables: Tables;
  private readonly start: Cubies;
  private readonly options: SearchOptions;

  constructor(start: Cubies, tables: Tables, options: SearchOptions) {
    this.start = start;
    this.tables = tables;
    this.options = options;
  }

  private get finished(): boolean {
    return (
      this.best !== undefined &&
      (this.best.length <= this.options.target || this.nodes > this.options.maxNodes)
    );
  }

  /** Aramayı küçük parçalara böler; her `yield` ekranın nefes alabileceği yerdir. */
  *run(): Generator<void> {
    const twist = twistOf(this.start.co);
    const flip = flipOf(this.start.eo);
    const slice = sliceOf(this.start.ep);
    for (let depth = 0; !this.finished; depth++) {
      if (this.best && depth >= this.best.length) {
        return;
      }
      if (this.phase1Distance(twist, flip, slice) <= depth) {
        yield* this.split(twist, flip, slice, depth, 2);
      }
    }
  }

  private *split(
    twist: number,
    flip: number,
    slice: number,
    left: number,
    levels: number,
  ): Generator<void> {
    if (levels === 0 || left < 4) {
      this.phase1(twist, flip, slice, left);
      yield;
      return;
    }
    const { twistMoves, flipMoves, sliceMoves } = this.tables;
    for (const m of NEXT[this.previousFace()]) {
      const nextTwist = twistMoves[twist * MOVE_COUNT + m];
      const nextFlip = flipMoves[flip * MOVE_COUNT + m];
      const nextSlice = sliceMoves[slice * MOVE_COUNT + m];
      if (this.phase1Distance(nextTwist, nextFlip, nextSlice) < left) {
        this.path.push(m);
        yield* this.split(nextTwist, nextFlip, nextSlice, left - 1, levels - 1);
        this.path.pop();
      }
      if (this.finished) {
        return;
      }
    }
  }

  private previousFace(): number {
    return this.path.length > 0 ? faceOf(this.path[this.path.length - 1]) : NO_FACE;
  }

  private phase1Distance(twist: number, flip: number, slice: number): number {
    const { twistSlice, flipSlice } = this.tables;
    return Math.max(
      twistSlice[twist * SLICE_SIZE + slice],
      flipSlice[flip * SLICE_SIZE + slice],
    );
  }

  /** En sık çalışan döngü: umutsuz hamleler, fonksiyon çağrılmadan burada elenir. */
  private phase1(twist: number, flip: number, slice: number, left: number): void {
    if (left === 0) {
      this.phase2();
      return;
    }
    this.nodes++;
    const { twistMoves, flipMoves, sliceMoves, twistSlice, flipSlice } = this.tables;
    const moves = (left === 1 ? NEXT_LAST : NEXT)[this.previousFace()];
    const twistRow = twist * MOVE_COUNT;
    const flipRow = flip * MOVE_COUNT;
    const sliceRow = slice * MOVE_COUNT;
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const nextSlice = sliceMoves[sliceRow + m];
      const nextTwist = twistMoves[twistRow + m];
      if (twistSlice[nextTwist * SLICE_SIZE + nextSlice] >= left) {
        continue;
      }
      const nextFlip = flipMoves[flipRow + m];
      if (flipSlice[nextFlip * SLICE_SIZE + nextSlice] >= left) {
        continue;
      }
      this.path.push(m);
      this.phase1(nextTwist, nextFlip, nextSlice, left - 1);
      this.path.pop();
      if (this.finished) {
        return;
      }
    }
  }

  private phase2(): void {
    const cubies = this.path.reduce((c, m) => applyCubieMove(c, CUBIE_MOVES[m]), this.start);
    const corner = rankPermutation(cubies.cp);
    const edge = edge8Of(cubies.ep);
    const slice = slice4Of(cubies.ep);
    const room = this.best ? this.best.length - 1 - this.path.length : Infinity;
    const overtime = Math.max(0, this.nodes - PATIENT_NODES);
    const patience = PHASE2_LIMIT + Math.ceil(overtime / NODES_PER_EXTRA_MOVE);
    const limit = Math.min(patience, room);
    for (let depth = this.phase2Distance(corner, edge, slice); depth <= limit; depth++) {
      if (this.finish(corner, edge, slice, depth)) {
        return;
      }
    }
  }

  private phase2Distance(corner: number, edge: number, slice: number): number {
    const { cornerSlice, edgeSlice } = this.tables;
    return Math.max(
      cornerSlice[corner * PERM4_SIZE + slice],
      edgeSlice[edge * PERM4_SIZE + slice],
    );
  }

  private finish(corner: number, edge: number, slice: number, left: number): boolean {
    if (left === 0) {
      this.best = [...this.path];
      return true;
    }
    this.nodes++;
    const { cornerMoves, edgeMoves, slice4Moves, cornerSlice, edgeSlice } = this.tables;
    const moves = NEXT_PHASE2[this.previousFace()];
    for (let i = 0; i < moves.length; i++) {
      const k = moves[i];
      const nextSlice = slice4Moves[slice * PHASE2_COUNT + k];
      const nextCorner = cornerMoves[corner * PHASE2_COUNT + k];
      if (cornerSlice[nextCorner * PERM4_SIZE + nextSlice] >= left) {
        continue;
      }
      const nextEdge = edgeMoves[edge * PHASE2_COUNT + k];
      if (edgeSlice[nextEdge * PERM4_SIZE + nextSlice] >= left) {
        continue;
      }
      this.path.push(PHASE2_MOVES[k]);
      const found = this.finish(nextCorner, nextEdge, nextSlice, left - 1);
      this.path.pop();
      if (found) {
        return true;
      }
    }
    return false;
  }
}

const toTokens = (moves: readonly number[]) => moves.map(m => MOVE_TOKENS[m]);

function* solve(state: State, options: Partial<SearchOptions>): Generator<void, string[]> {
  const tables = yield* loadTables();
  const search = new Search(toCubies(state), tables, { ...DEFAULTS, ...options });
  yield* search.run();
  return toTokens(search.best!);
}

/** Durum önceden doğrulanmış olmalı. */
export function solveFastSync(state: State, options: Partial<SearchOptions> = {}): string[] {
  const steps = solve(state, options);
  let step = steps.next();
  while (!step.done) {
    step = steps.next();
  }
  return step.value;
}

const SLICE_MS = 8;
const pause = () => new Promise<void>(resolve => setTimeout(resolve, 0));

/** Her 8 ms'de bir sırayı ekrana bırakır. */
async function runInSlices<T>(steps: Generator<void, T>): Promise<T> {
  await pause();
  let since = Date.now();
  let step = steps.next();
  while (!step.done) {
    if (Date.now() - since > SLICE_MS) {
      await pause();
      since = Date.now();
    }
    step = steps.next();
  }
  return step.value;
}

export const solveFastAsync = (state: State, options: Partial<SearchOptions> = {}) =>
  runInSlices(solve(state, options));

export async function prepareFast(): Promise<void> {
  await runInSlices(loadTables());
}
