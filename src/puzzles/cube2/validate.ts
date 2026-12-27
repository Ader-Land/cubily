import type { State } from '../../engine/types';
import { readCubies } from '../cube3/cubies';
import { checkColors, checkPieces } from '../shared/checks';
import { COLOR_IDS } from '../shared/cubeFaces';
import type { ValidationIssue } from '../types';
import { centersFrom, CORNER_SLOTS, toCube3 } from './core';

/** Parçanın hangisi olduğu renklerinden bellidir, küpün tutuluşuna bağlı değildir. */
const ANY_HOLD = COLOR_IDS.map((_, face) => face);

export function validateCube2(state: State): ValidationIssue[] {
  const colors = checkColors(state, COLOR_IDS);
  if (colors.length > 0) {
    return colors;
  }
  const pieces = checkPieces(readCubies(toCube3(state, ANY_HOLD)).corners, CORNER_SLOTS, 'Corner');
  if (pieces.length > 0) {
    return pieces;
  }
  // Köşelerin her dizilişi mümkündür; tek kural, dönüşlerin toplamının tutmasıdır.
  const { corners } = readCubies(toCube3(state, centersFrom(state, 'DBL')));
  const twist = corners.reduce((sum, c) => sum + c!.turn, 0);
  return twist % 3 === 0 ? [] : [{ key: 'issues.twistedCorner', stickers: [] }];
}
