import type { RouteProp } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { puzzles } from '../puzzles';
import type { PuzzleDefinition } from '../puzzles/types';

interface PuzzleParams {
  puzzleId: string;
}
/** `own`: kullanıcının renklerini girdiği küp mü, rastgele karışmış küp mü? */
interface CubeParams extends PuzzleParams {
  own: boolean;
}

export type Routes = {
  Home: undefined;
  Puzzle: PuzzleParams;
  Entry: CubeParams;
  Solution: CubeParams;
  Learn: PuzzleParams;
  Lesson: PuzzleParams & { lessonId: string };
  Play: PuzzleParams;
  Settings: undefined;
};

export type ScreenProps<Name extends keyof Routes> = NativeStackScreenProps<Routes, Name>;

export function puzzleOf(
  route: RouteProp<Routes, Exclude<keyof Routes, 'Home' | 'Settings'>>,
): PuzzleDefinition {
  const { puzzleId } = route.params;
  const puzzle = puzzles.find(p => p.id === puzzleId);
  if (!puzzle) {
    throw new Error(`Bilinmeyen küp türü: ${puzzleId}`);
  }
  return puzzle;
}
