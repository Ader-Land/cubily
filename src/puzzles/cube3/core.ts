import { PuzzleCore } from '../../engine/puzzleCore';
import { createCubeGeometry, cubeTurnFamilies } from '../shared/cubeGeometry';

export const cube3Core = new PuzzleCore(createCubeGeometry(3), cubeTurnFamilies(3));
