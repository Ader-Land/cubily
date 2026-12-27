import type { State } from '../../engine/types';
import type { ValidationIssue } from '../types';
import { checkColors, checkPieces } from '../shared/checks';
import { COLOR_IDS } from '../shared/cubeFaces';
import { permutationParity } from '../shared/permutations';
import { CENTERS, CORNERS, EDGES, readCubies } from './cubies';

/** Girilen renklerin gerçek bir küpe ait olup olmadığını söyler. Sorun yoksa boş liste döner. */
export function validateCube3(state: State): ValidationIssue[] {
  const colors = checkColors(state, COLOR_IDS);
  if (colors.length > 0) {
    return colors;
  }

  const repeated = CENTERS.filter(a => CENTERS.some(b => a !== b && state[a] === state[b]));
  if (repeated.length > 0) {
    return [{ key: 'issues.centers', stickers: repeated }];
  }

  const { corners, edges } = readCubies(state);
  const pieceIssues = [
    ...checkPieces(corners, CORNERS, 'Corner'),
    ...checkPieces(edges, EDGES, 'Edge'),
  ];
  if (pieceIssues.length > 0) {
    return pieceIssues;
  }

  // Parçaların hepsi gerçek; kalan üç kural, küpün sökülmeden bu hale gelip gelemeyeceğini söyler.
  const issues: ValidationIssue[] = [];
  const total = (list: typeof corners) => list.reduce((sum, p) => sum + p!.turn, 0);
  if (total(corners) % 3 !== 0) {
    issues.push({ key: 'issues.twistedCorner', stickers: [] });
  }
  if (total(edges) % 2 !== 0) {
    issues.push({ key: 'issues.flippedEdge', stickers: [] });
  }
  const parity = (list: typeof corners) => permutationParity(list.map(p => p!.piece));
  if (parity(corners) !== parity(edges)) {
    issues.push({ key: 'issues.swappedPieces', stickers: [] });
  }
  return issues;
}
