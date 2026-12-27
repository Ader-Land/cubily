import type { PuzzleCore } from '../engine/puzzleCore';
import type { State } from '../engine/types';
import { buildTurnShape, type TurnShape } from './mesh';

export interface TimelineMove {
  token: string;
  /** Vurgulanacak çıkartmaların, bu hamleden önceki yerleri. */
  focus: readonly number[];
}

/**
 * Bir çözümün baştan sona çizilebilir hali. Zaman tek bir sayıdır: 3.25, dördüncü
 * hamlenin çeyreği demektir. Böylece kare atlamadan ileri, geri ve sıçrama yapılabilir.
 */
export interface Timeline {
  tokens: readonly string[];
  /** Hamle sayısından bir fazla: ilk hal ve her hamlenin sonu. */
  states: readonly State[];
  focus: readonly (readonly number[])[];
  shapes: Readonly<Record<string, TurnShape>>;
}

export function buildTimeline(
  core: PuzzleCore,
  start: State,
  moves: readonly TimelineMove[],
): Timeline {
  const states: State[] = [start];
  const shapes: Record<string, TurnShape> = {};
  for (const { token } of moves) {
    states.push(core.apply(states[states.length - 1], [token]));
    shapes[token] ??= buildTurnShape(core, token);
  }
  return {
    tokens: moves.map(m => m.token),
    states,
    focus: [...moves.map(m => m.focus), []],
    shapes,
  };
}

/** Çıkartma yerlerini bir hamle boyunca izler. */
export function followStickers(
  core: PuzzleCore,
  places: readonly number[],
  token: string,
): number[] {
  const { source } = core.turn(token);
  return places.map(p => source.indexOf(p));
}
