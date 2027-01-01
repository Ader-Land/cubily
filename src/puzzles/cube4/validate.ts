import type { State } from '../../engine/types';
import { checkColors, checkPieces } from '../shared/checks';
import { COLOR_IDS } from '../shared/cubeFaces';
import type { ValidationIssue } from '../types';
import { colorsFrom, CORNERS, readCorners, readWings, WINGS } from './pieces';

export function validateCube4(state: State): ValidationIssue[] {
  const colors = checkColors(state, COLOR_IDS);
  if (colors.length > 0) {
    return colors;
  }
  const wings = readWings(state).map(piece => (piece === undefined ? undefined : { piece }));
  const pieces = [
    ...checkPieces(readCorners(state), CORNERS, 'Corner'),
    ...checkPieces(wings, WINGS, 'Edge'),
  ];
  if (pieces.length > 0) {
    return pieces;
  }
  // Kenar yarılarının ve merkezlerin her dizilişi mümkündür, köşelerin de; tek kural,
  // köşe dönüşlerinin toplamının tutmasıdır.
  const twist = readCorners(state, colorsFrom(state, 'DBL')).reduce((sum, c) => sum + c!.turn, 0);
  return twist % 3 === 0 ? [] : [{ key: 'issues.twistedCorner', stickers: [] }];
}
