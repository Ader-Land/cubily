import type { State } from '../../engine/types';
import { checkColors, checkPieces } from '../shared/checks';
import { permutationParity } from '../shared/permutations';
import type { ValidationIssue } from '../types';
import { COLOR_IDS, EDGES, faceColors, slotStickers, VERTICES } from './core';
import { readEdges, readTwist } from './solver';

const colorsOf = (state: State, slot: string) => slotStickers(slot).map(s => state[s]);

/** Merkezler hiç yer değiştirmez; her biri, diğerlerinde olmayan bir üçlü taşır. */
function checkCenters(state: State): ValidationIssue[] {
  const unknown = VERTICES.filter(v => new Set(colorsOf(state, v)).size < 3);
  if (unknown.length > 0) {
    return unknown.map(v => ({ key: 'pyraminx.issues.center', stickers: slotStickers(v) }));
  }
  const trio = (v: string) => colorsOf(state, v).sort().join();
  const twins = VERTICES.filter(v => VERTICES.some(w => w !== v && trio(w) === trio(v)));
  if (twins.length > 0) {
    return [{ key: 'pyraminx.issues.sameCenters', stickers: twins.flatMap(slotStickers) }];
  }
  const colors = faceColors(state);
  return VERTICES.filter(v => readTwist(state, v, colors) < 0).map(v => ({
    key: 'pyraminx.issues.center',
    stickers: slotStickers(v),
  }));
}

export function validatePyraminx(state: State): ValidationIssue[] {
  const counts = checkColors(state, COLOR_IDS);
  if (counts.length > 0) {
    return counts;
  }
  const centers = checkCenters(state);
  if (centers.length > 0) {
    return centers;
  }
  const colors = faceColors(state);
  const edges = readEdges(state, colors);
  const pieces = [
    ...VERTICES.map(v => v.toLowerCase())
      .filter(tip => readTwist(state, tip, colors) < 0)
      .map(tip => ({ key: 'pyraminx.issues.tip', stickers: slotStickers(tip) })),
    ...checkPieces(edges, EDGES.map(slotStickers), 'Edge'),
  ];
  if (pieces.length > 0) {
    return pieces;
  }
  const issues: ValidationIssue[] = [];
  if (edges.reduce((sum, e) => sum + e!.flip, 0) % 2 !== 0) {
    issues.push({ key: 'issues.flippedEdge', stickers: [] });
  }
  if (permutationParity(edges.map(e => e!.piece)) !== 0) {
    issues.push({ key: 'issues.swappedPieces', stickers: [] });
  }
  return issues;
}
