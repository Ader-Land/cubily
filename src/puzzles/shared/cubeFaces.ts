import type { State } from '../../engine/types';
import { BLANK } from '../entry';
import type { ValidationIssue } from '../types';

/** Yüz sıraları (U R F D L B). Çözülmüş küpte renk de aynı sayıdır: 0 beyaz, 3 sarı. */
export const FACE = { U: 0, R: 1, F: 2, D: 3, L: 4, B: 5 } as const;
export const FACE_NAMES = ['U', 'R', 'F', 'D', 'L', 'B'] as const;
/** Yüz sırasıyla renk adları. */
export const COLOR_IDS = ['white', 'red', 'green', 'yellow', 'orange', 'blue'] as const;
const HEX = ['#FFFFFF', '#C41E3A', '#009B48', '#FFD500', '#FF5800', '#0051BA'];

/** Karşılıklı yüzler ve renkler bu sıralamada üçer aralıklıdır: beyaz-sarı, kırmızı-turuncu, yeşil-mavi. */
export const opposite = (face: number): number => (face + 3) % 6;

/** Bütün n x n x n küplerde aynı olan tanımlar. */
export const cubeBasics = (id: string) => ({
  id,
  name: { key: `${id}.name` },
  hold: { key: `${id}.hold` },
  describeTurn: (token: string) => ({ key: `cube.turns.${token}` }),
  colors: COLOR_IDS.map((color, face) => ({ id: color, hex: HEX[face] })),
  entryFaces: (['F', 'R', 'B', 'L', 'U', 'D'] as const).map(face => ({
    face: FACE[face],
    name: { key: `cube.faces.${face}` },
    hold: { key: `${id}.faces.${face}` },
  })),
  scrambleFamilies: ['U', 'R', 'F', 'D', 'L', 'B'],
});

/** Boş kare ya da sayısı tutmayan renk varsa söyler. Her renk eşit sayıdadır. */
export function checkColors(state: State): ValidationIssue[] {
  const blank = state.flatMap((c, i) => (c > BLANK && c < COLOR_IDS.length ? [] : [i]));
  if (blank.length > 0) {
    return [{ key: 'cube.issues.blank', params: { count: blank.length }, stickers: blank }];
  }
  const expected = state.length / COLOR_IDS.length;
  return COLOR_IDS.flatMap((color, c): ValidationIssue[] => {
    const places = state.flatMap((x, i) => (x === c ? [i] : []));
    return places.length === expected
      ? []
      : [
          {
            key: 'cube.issues.colorCount',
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
    read[i] ? [] : [{ key: `cube.issues.unknown${kind}`, stickers }],
  );
  const duplicate = slots.flatMap((_, piece) => {
    const places = slots.filter((__, i) => read[i]?.piece === piece);
    return places.length > 1
      ? [{ key: `cube.issues.duplicate${kind}`, stickers: places.flat() }]
      : [];
  });
  return [...unknown, ...duplicate];
}
