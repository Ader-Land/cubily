import { PuzzleCore } from '../../engine/puzzleCore';
import { createCubeGeometry, cubeTurnFamilies } from '../shared/cubeGeometry';

export const cube3Core = new PuzzleCore(createCubeGeometry(3), cubeTurnFamilies(3));

/** Yüz sıraları (U R F D L B). Çözülmüş küpte renk de aynı sayıdır: 0 beyaz, 3 sarı. */
export const FACE = { U: 0, R: 1, F: 2, D: 3, L: 4, B: 5 } as const;
/** Yüz sırasıyla renk adları. */
export const COLOR_IDS = ['white', 'red', 'green', 'yellow', 'orange', 'blue'] as const;
export const FACE_NAMES = ['U', 'R', 'F', 'D', 'L', 'B'] as const;
