import type { State } from '../../engine/types';
import { checkColors, checkPieces } from '../shared/checks';
import { COLOR_IDS } from '../shared/cubeFaces';
import { permutationParity } from '../shared/permutations';
import type { ValidationIssue } from '../types';
import { CENTERS, skewbCore } from './core';
import { CORNER_SLOTS, FAMILIES, readParts, readSkewb } from './solver';

/** Parçanın hangisi olduğu renklerinden bellidir, küpün tutuluşuna bağlı değildir. */
const ANY_HOLD = COLOR_IDS.map((_, face) => face);

const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) % 3;

function describe(state: State) {
  const { centers, free, tied } = readParts(state);
  return {
    centers,
    places: `${free.order}/${tied.order}`,
    twists: `${sum(free.turns)}/${sum(tied.turns)}`,
  };
}

let known: ReadonlyMap<string, string> | undefined;

/**
 * Köşelerin mümkün olan dizilişleri (36) ve her birinde yönlerin toplamı. Bir dörtlünün
 * toplamı, öbür dörtlünün dizilişine bağlıdır; hamleler denenerek bulunur.
 */
function possibleCorners(): ReadonlyMap<string, string> {
  if (!known) {
    const found = new Map<string, string>();
    const queue: State[] = [skewbCore.solved];
    for (const state of queue) {
      const { places, twists } = describe(state);
      if (!found.has(places)) {
        found.set(places, twists);
        queue.push(...FAMILIES.map(name => skewbCore.apply(state, [name])));
      }
    }
    known = found;
  }
  return known;
}

export function validateSkewb(state: State): ValidationIssue[] {
  const colors = checkColors(state, COLOR_IDS);
  if (colors.length > 0) {
    return colors;
  }
  const repeated = CENTERS.filter(a => CENTERS.some(b => a !== b && state[a] === state[b]));
  if (repeated.length > 0) {
    return [{ key: 'issues.centers', stickers: repeated }];
  }
  const pieces = checkPieces(readSkewb(state, ANY_HOLD).corners, CORNER_SLOTS, 'Corner');
  if (pieces.length > 0) {
    return pieces;
  }
  const { centers, places, twists } = describe(state);
  const expected = possibleCorners().get(places);
  if (expected === undefined || permutationParity(centers) !== 0) {
    return [{ key: 'issues.swappedPieces', stickers: [] }];
  }
  return twists === expected ? [] : [{ key: 'issues.twistedCorner', stickers: [] }];
}
