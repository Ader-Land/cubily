import { entryCount } from '../../puzzles/entry';
import type { Message, PuzzleDefinition } from '../../puzzles/types';
import type { SavedCube } from '../../storage/savedCubes';

/** Yarım kalan işin nerede açılacağı ve nasıl anlatılacağı. Yarım iş yoksa tanımsız. */
export function unfinished(
  puzzle: PuzzleDefinition,
  saved?: SavedCube,
): { screen: 'Entry' | 'Solution'; text: Message } | undefined {
  if (!saved) {
    return undefined;
  }
  const { state, solution } = saved;
  if (solution) {
    const { index, total } = solution;
    return index < total
      ? { screen: 'Solution', text: { key: 'progress.solution', params: { index, total } } }
      : undefined;
  }
  const { done, total } = entryCount(puzzle, state);
  return {
    screen: 'Entry',
    text:
      done < total
        ? { key: 'progress.entry', params: { done, total } }
        : { key: 'progress.check' },
  };
}
