import type { State } from '../../engine/types';
import { validateCube3 } from '../cube3/validate';
import { checkColors, checkPieces } from '../shared/checks';
import { COLOR_IDS } from '../shared/cubeFaces';
import type { ValidationIssue } from '../types';
import type { BigCube } from './cube';

/** Her merkez parçası yalnızca kendi yörüngesinde dolaşır; orada her renkten dört tane bulunur. */
const checkCenters = ({ centerOrbits }: BigCube, state: State): ValidationIssue[] =>
  centerOrbits.flatMap(orbit =>
    COLOR_IDS.flatMap((color, c) => {
      const places = orbit.filter(s => state[s] === c);
      return places.length > orbit.length / COLOR_IDS.length
        ? [{ key: 'issues.centerCount', params: { color, count: places.length }, stickers: places }]
        : [];
    }),
  );

export function validateBigCube(cube: BigCube, state: State): ValidationIssue[] {
  const colors = checkColors(state, COLOR_IDS);
  if (colors.length > 0) {
    return colors;
  }
  const wings = cube.wingLevels.flatMap((slots, level) => {
    const read = cube.readWings(state, level);
    return checkPieces(
      read.map(piece => (piece === undefined ? undefined : { piece })),
      slots,
      'Edge',
    );
  });
  const faces = cube.fixedCenters ? undefined : cube.colorsFrom(state, 'DBL');
  const pieces = [
    ...(faces ? checkPieces(cube.readCorners(state), cube.corners, 'Corner') : []),
    ...wings,
    ...checkCenters(cube, state),
  ];
  if (pieces.length > 0) {
    return pieces;
  }
  if (faces) {
    // Yarımların ve merkezlerin her dizilişi mümkündür; tek kural köşe dönüşlerinin toplamıdır.
    const twist = cube.readCorners(state, faces).reduce((sum, c) => sum + c!.turn, 0);
    return twist % 3 === 0 ? [] : [{ key: 'issues.twistedCorner', stickers: [] }];
  }
  // Köşeler, kenarların ortadaki parçaları ve sabit merkezler birlikte tam bir 3x3'tür.
  return validateCube3(cube.toCube3(state)).map(issue => ({
    ...issue,
    stickers: issue.stickers.map(cube.mainSticker),
  }));
}
