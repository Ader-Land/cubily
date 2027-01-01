import { PuzzleCore } from '../../engine/puzzleCore';
import { createCubeGeometry, cubeTurnFamilies, wideTurnFamilies } from '../shared/cubeGeometry';

export const cube4Core = new PuzzleCore(createCubeGeometry(4), [
  ...cubeTurnFamilies(4),
  ...wideTurnFamilies(4),
]);
