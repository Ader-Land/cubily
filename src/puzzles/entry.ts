import type { State } from '../engine/types';
import type { PuzzleDefinition } from './types';

/** Rengi henüz girilmemiş çıkartma. */
export const BLANK = -1;

interface Draft {
  state: State;
  /** Sıradaki rengin gideceği çıkartma. Hepsi doluysa ve biri seçilmediyse tanımsız. */
  cursor?: number;
}

/** Renk girişinin durumu. Her değişiklik yeni bir değer üretir, öncekiler geri alınabilir. */
export interface Entry extends Draft {
  past: readonly Draft[];
}

/** Hiçbir hamleyle yerinden oynamayan çıkartmalar (küpte merkezler). Tutuş belli olunca renkleri de bellidir. */
export function fixedStickers({ core, scrambleFamilies }: PuzzleDefinition): boolean[] {
  const turns = scrambleFamilies.map(name => core.turn(name));
  return core.solved.map((_, i) => turns.every(t => t.source[i] === i));
}

export function blankState(puzzle: PuzzleDefinition): State {
  const fixed = fixedStickers(puzzle);
  return puzzle.core.solved.map((color, i) => (fixed[i] ? color : BLANK));
}

/** `after` yerinden sonraki ilk boş çıkartma: önce aynı yüzde, sonra sıradaki yüzlerde. */
function nextBlank(puzzle: PuzzleDefinition, state: State, after?: number): number | undefined {
  const { stickers } = puzzle.core.geometry;
  const onFace = puzzle.entryFaces.map(({ face }) =>
    stickers.filter(s => s.face === face).map(s => s.index),
  );
  const rotated = <T>(list: readonly T[], from: number) => [
    ...list.slice(from),
    ...list.slice(0, from),
  ];
  const at = Math.max(
    0,
    onFace.findIndex(places => after !== undefined && places.includes(after)),
  );
  const [current, ...others] = rotated(onFace, at);
  const places = after === undefined ? current : rotated(current, current.indexOf(after) + 1);
  return [...places, ...others.flat()].find(i => state[i] === BLANK);
}

export const startEntry = (puzzle: PuzzleDefinition, state = blankState(puzzle)): Entry => ({
  state,
  cursor: nextBlank(puzzle, state),
  past: [],
});

const change = ({ past, ...before }: Entry, after: Draft): Entry => ({
  ...after,
  past: [...past, before],
});

/** Seçili çıkartmayı boyar ve sıradaki boş çıkartmaya geçer. */
export function paint(puzzle: PuzzleDefinition, entry: Entry, color: number): Entry {
  const { state, cursor } = entry;
  if (cursor === undefined) {
    return entry;
  }
  const painted = state.map((c, i) => (i === cursor ? color : c));
  return change(entry, { state: painted, cursor: nextBlank(puzzle, painted, cursor) });
}

export const select = (entry: Entry, cursor: number): Entry => ({ ...entry, cursor });

export function undo(entry: Entry): Entry {
  const last = entry.past[entry.past.length - 1];
  return last ? { ...last, past: entry.past.slice(0, -1) } : entry;
}

/** Silmek de geri alınabilir. */
export function clear(puzzle: PuzzleDefinition, entry: Entry): Entry {
  const { state, cursor } = startEntry(puzzle);
  return change(entry, { state, cursor });
}

/** Kullanıcının girdiği ve girmesi gereken çıkartma sayısı; `face` verilirse yalnızca o yüzde. */
export function entryCount(puzzle: PuzzleDefinition, state: State, face?: number) {
  const { stickers } = puzzle.core.geometry;
  const places = stickers.filter(s => face === undefined || s.face === face);
  return {
    done: places.filter(s => state[s.index] !== BLANK).length,
    total: places.length,
  };
}

/** Her renkten kaç çıkartma daha girilebileceği; eksi sayı fazlalıktır. */
export const colorsLeft = ({ core, colors }: PuzzleDefinition, state: State): number[] =>
  colors.map(
    (_, color) =>
      core.solved.filter(c => c === color).length - state.filter(c => c === color).length,
  );
