import { DEFAULT_ANGLE } from '../../render/camera';

/** Yüz sıraları (U R F D L B). Çözülmüş küpte renk de aynı sayıdır: 0 beyaz, 3 sarı. */
export const FACE = { U: 0, R: 1, F: 2, D: 3, L: 4, B: 5 } as const;
export const FACE_NAMES = ['U', 'R', 'F', 'D', 'L', 'B'] as const;
/** Yüz sırasıyla renk adları. */
export const COLOR_IDS = ['white', 'red', 'green', 'yellow', 'orange', 'blue'] as const;
const HEX = ['#FFFFFF', '#C41E3A', '#009B48', '#FFD500', '#FF5800', '#0051BA'];

/** Karşılıklı yüzler ve renkler bu sıralamada üçer aralıklıdır: beyaz-sarı, kırmızı-turuncu, yeşil-mavi. */
export const opposite = (face: number): number => (face + 3) % 6;

/** Bütün n x n x n küplerde aynı olan tanımlar. `texts`: küpün nasıl tutulacağının yazdığı bölüm. */
export const cubeBasics = (id: string, texts = id) => ({
  id,
  name: { key: `${id}.name` },
  hold: { key: `${texts}.hold` },
  angle: DEFAULT_ANGLE,
  describeTurn: (token: string) => ({ key: `cube.turns.${token}` }),
  colors: COLOR_IDS.map((color, face) => ({ id: color, hex: HEX[face] })),
  entryFaces: (['F', 'R', 'B', 'L', 'U', 'D'] as const).map(face => ({
    face: FACE[face],
    name: { key: `cube.faces.${face}` },
    hold: { key: `${texts}.faces.${face}` },
  })),
  scrambleFamilies: ['U', 'R', 'F', 'D', 'L', 'B'],
});
