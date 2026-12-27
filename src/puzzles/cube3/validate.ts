import type { State } from '../../engine/types';
import type { ValidationIssue } from '../types';
import { COLOR_IDS } from './core';
import { CENTERS, CORNERS, EDGES, permutationParity, readCubies } from './cubies';

const COLOR_COUNT = 6;
const PER_COLOR = 9;

/** Girilen renklerin gerçek bir küpe ait olup olmadığını söyler. Sorun yoksa boş liste döner. */
export function validateCube3(state: State): ValidationIssue[] {
  const blank = state.flatMap((c, i) => (c >= 0 && c < COLOR_COUNT ? [] : [i]));
  if (blank.length > 0) {
    return [{ key: 'cube3.issues.blank', params: { count: blank.length }, stickers: blank }];
  }

  const counts: ValidationIssue[] = [];
  for (let color = 0; color < COLOR_COUNT; color++) {
    const places = state.flatMap((c, i) => (c === color ? [i] : []));
    if (places.length !== PER_COLOR) {
      counts.push({
        key: 'cube3.issues.colorCount',
        params: { color: COLOR_IDS[color], count: places.length, expected: PER_COLOR },
        // Eksik rengin nerede olması gerektiği bilinmez; fazla olanlardan biri yanlıştır.
        stickers: places.length > PER_COLOR ? places : [],
      });
    }
  }
  if (counts.length > 0) {
    return counts.sort((a, b) => b.stickers.length - a.stickers.length);
  }

  const repeated = CENTERS.filter(a => CENTERS.some(b => a !== b && state[a] === state[b]));
  if (repeated.length > 0) {
    return [{ key: 'cube3.issues.centers', stickers: repeated }];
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
    issues.push({ key: 'cube3.issues.twistedCorner', stickers: [] });
  }
  if (total(edges) % 2 !== 0) {
    issues.push({ key: 'cube3.issues.flippedEdge', stickers: [] });
  }
  const parity = (list: typeof corners) => permutationParity(list.map(p => p!.piece));
  if (parity(corners) !== parity(edges)) {
    issues.push({ key: 'cube3.issues.swappedPieces', stickers: [] });
  }
  return issues;
}

function checkPieces(
  read: readonly ({ piece: number } | undefined)[],
  slots: readonly number[][],
  kind: 'Corner' | 'Edge',
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  read.forEach((p, i) => {
    if (!p) {
      issues.push({ key: `cube3.issues.unknown${kind}`, stickers: slots[i] });
    }
  });
  for (let piece = 0; piece < slots.length; piece++) {
    const places = slots.filter((_, i) => read[i]?.piece === piece);
    if (places.length > 1) {
      issues.push({ key: `cube3.issues.duplicate${kind}`, stickers: places.flat() });
    }
  }
  return issues;
}
