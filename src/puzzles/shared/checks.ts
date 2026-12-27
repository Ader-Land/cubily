import type { State } from '../../engine/types';
import { BLANK } from '../entry';
import type { ValidationIssue } from '../types';

/** Boş yer ya da sayısı tutmayan renk varsa söyler. Her renk eşit sayıdadır. */
export function checkColors(state: State, colorIds: readonly string[]): ValidationIssue[] {
  const blank = state.flatMap((c, i) => (c > BLANK && c < colorIds.length ? [] : [i]));
  if (blank.length > 0) {
    return [{ key: 'issues.blank', params: { count: blank.length }, stickers: blank }];
  }
  const expected = state.length / colorIds.length;
  return colorIds.flatMap((color, c): ValidationIssue[] => {
    const places = state.flatMap((x, i) => (x === c ? [i] : []));
    return places.length === expected
      ? []
      : [
          {
            key: 'issues.colorCount',
            params: { color, count: places.length, expected },
            // Eksik rengin nerede olması gerektiği bilinmez; fazla olanlardan biri yanlıştır.
            stickers: places.length > expected ? places : [],
          },
        ];
  }).sort((a, b) => b.stickers.length - a.stickers.length);
}

/** Var olmayan ya da iki kez görünen parçalar. `slots`: parçaların durduğu yerlerin çıkartmaları. */
export function checkPieces(
  read: readonly ({ piece: number } | undefined)[],
  slots: readonly (readonly number[])[],
  kind: 'Corner' | 'Edge',
): ValidationIssue[] {
  const unknown = slots.flatMap((stickers, i) =>
    read[i] ? [] : [{ key: `issues.unknown${kind}`, stickers }],
  );
  const duplicate = slots.flatMap((_, piece) => {
    const places = slots.filter((__, i) => read[i]?.piece === piece);
    return places.length > 1
      ? [{ key: `issues.duplicate${kind}`, stickers: places.flat() }]
      : [];
  });
  return [...unknown, ...duplicate];
}
