import { useCallback, useEffect, useRef, useState } from 'react';
import { scramble } from '../../engine/random';
import type { State } from '../../engine/types';
import type { PuzzleDefinition } from '../../puzzles/types';
import { type Plan, planFast, planTeaching } from './plan';

export type Mode = 'fast' | 'teaching';

export interface Solutions {
  start: State;
  plans?: Partial<Record<Mode, Plan>>;
}

const shuffled = ({ core, scrambleFamilies, scrambleLength }: PuzzleDefinition): State =>
  core.apply(core.solved, scramble(core, scrambleFamilies, scrambleLength));

/** Küpü karıştırır ve iki çözümünü hazırlar. Hesap sürerken `plans` tanımsızdır. */
export function useSolutions(puzzle: PuzzleDefinition) {
  const [solutions, setSolutions] = useState<Solutions>(() => ({ start: shuffled(puzzle) }));
  const { start, plans } = solutions;
  const latest = useRef(start);

  useEffect(() => {
    if (plans) {
      return;
    }
    latest.current = start;
    (async () => {
      const fast = await puzzle.solveFast?.(start);
      if (latest.current !== start) {
        return;
      }
      setSolutions({
        start,
        plans: {
          ...(fast && { fast: planFast(puzzle, start, fast) }),
          teaching: planTeaching(puzzle, start, puzzle.solveTeaching(start)),
        },
      });
    })();
  }, [puzzle, start, plans]);

  const shuffle = useCallback(() => setSolutions({ start: shuffled(puzzle) }), [puzzle]);
  return { ...solutions, shuffle };
}
