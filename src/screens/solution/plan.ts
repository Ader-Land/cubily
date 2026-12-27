import type { State } from '../../engine/types';
import type { Message, PuzzleDefinition, TeachingStep } from '../../puzzles/types';
import {
  buildTimeline,
  followStickers,
  type Timeline,
  type TimelineMove,
} from '../../render/timeline';

/** Zaman çizgisinde bir arada oynatılan parça: öğreticide bir adım, kısa çözümde hepsi. */
export interface Segment {
  from: number;
  to: number;
  stage?: string;
  text?: Message;
}

export interface Plan {
  timeline: Timeline;
  segments: readonly Segment[];
}

export function planFast(
  puzzle: PuzzleDefinition,
  start: State,
  tokens: readonly string[],
): Plan {
  return {
    timeline: buildTimeline(
      puzzle.core,
      start,
      tokens.map(token => ({ token, focus: [] })),
    ),
    segments: tokens.length > 0 ? [{ from: 0, to: tokens.length }] : [],
  };
}

export function planTeaching(
  puzzle: PuzzleDefinition,
  start: State,
  steps: readonly TeachingStep[],
): Plan {
  const moves: TimelineMove[] = [];
  const segments: Segment[] = [];
  for (const { prepare, moves: main, focus, stage, text } of steps) {
    const from = moves.length;
    let places = focus;
    for (const token of [...prepare, ...main]) {
      moves.push({ token, focus: places });
      places = followStickers(puzzle.core, places, token);
    }
    segments.push({ from, to: moves.length, stage, text });
  }
  return { timeline: buildTimeline(puzzle.core, start, moves), segments };
}

/** `index` numaralı hamlenin parçası; çözüm bittiyse tanımsız. */
export const segmentAt = (segments: readonly Segment[], index: number): Segment | undefined =>
  segments.find(s => index >= s.from && index < s.to);
