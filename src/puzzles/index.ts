import { cube2 } from './cube2';
import { cube3 } from './cube3';
import { cube4 } from './cube4';
import { cube5 } from './cube5';
import { cube6 } from './cube6';
import { cube7 } from './cube7';
import { pyraminx } from './pyraminx';
import { skewb } from './skewb';
import type { PuzzleDefinition } from './types';

/** Uygulamadaki küpler, gösterilme sırasıyla. Yeni tür buraya tek satırla eklenir. */
export const puzzles: readonly PuzzleDefinition[] = [
  cube3,
  cube2,
  pyraminx,
  skewb,
  cube4,
  cube5,
  cube6,
  cube7,
];
