import { PuzzleCore } from '../../engine/puzzleCore';
import type { State } from '../../engine/types';
import { add, cross, dot } from '../../engine/vec';
import {
  CENTERS as CENTERS_ON_CUBE3,
  CORNERS as CORNERS_ON_CUBE3,
  readCubies,
} from '../cube3/cubies';
import {
  createCubeGeometry,
  cubeTurnFamilies,
  sliceTurnFamilies,
  wideTurnFamilies,
} from '../shared/cubeGeometry';
import { FACE, FACE_NAMES, opposite } from '../shared/cubeFaces';

const SIZE_OF = { center: 1, edge: 2, corner: 3 } as const;
const FACE_COLORS = [0, 1, 2, 3, 4, 5];

/**
 * 5x5 ve daha büyük küplerin parçaları. Merkezler toplanıp her kenarın parçaları eşlenince
 * küp 3x3'e iner (`toCube3`).
 */
export function createBigCube(n: number) {
  /** Dıştan kaçıncı katmana kadar hamle olduğu; tek sayılı küpte tam orta katman sabit kalır. */
  const depth = Math.floor(n / 2);
  const inner = Array.from({ length: depth - 2 }, (_, i) => i + 3);
  const core = new PuzzleCore(createCubeGeometry(n), [
    ...cubeTurnFamilies(n),
    ...wideTurnFamilies(n),
    ...inner.flatMap(d => [...wideTurnFamilies(n, d), ...sliceTurnFamilies(n, d)]),
  ]);
  const { stickers, pieces } = core.geometry;
  const faceOf = (s: number) => stickers[s].face;
  const rowOf = (s: number) => Math.floor((s % (n * n)) / n);
  const colOf = (s: number) => s % n;
  const ofKind = (kind: keyof typeof SIZE_OF) =>
    pieces.filter(p => p.stickers.length === SIZE_OF[kind]).map(p => p.stickers);

  /** Merkez çıkartmaları, yüz yüz. */
  const centers = ofKind('center')
    .flat()
    .sort((a, b) => a - b);

  /** Yüzün ortasına göre çeyrek turlarda değişmeyen yer; aynı yörüngedeki parçalar yer değiştirebilir. */
  const orbitOf = (s: number): number => {
    let [r, c] = [rowOf(s), colOf(s)];
    let least = s;
    for (let i = 0; i < 4; i++) {
      [r, c] = [c, n - 1 - r];
      least = Math.min(least, r * n + c);
    }
    return least;
  };
  const orbits = new Map<number, number[]>();
  for (const s of centers) {
    orbits.set(orbitOf(s), [...(orbits.get(orbitOf(s)) ?? []), s]);
  }

  /** Bir kenarın parçasının, köşeye en yakın olandan (2) ortaya doğru katman sırası. */
  const levelOf = (edge: readonly number[]) => {
    const [row, col] = [rowOf(edge[0]), colOf(edge[0])];
    const along = row === 0 || row === n - 1 ? col : row;
    return Math.min(along, n - 1 - along) + 1;
  };
  /**
   * Kenar yarımlarının yerleri. Yarımlar ayna görüntüsüdür ve hiçbir hamle bunu değiştirmez:
   * iki çıkartmasından hep aynısı başta yazılır, renklerin sırası parçayı belirler.
   */
  const edges = ofKind('edge');
  const wings = edges
    .filter(e => levelOf(e) <= n / 2)
    .map(([a, b]): readonly [number, number] => {
      const [p, q] = [stickers[a].normal, stickers[b].normal];
      const along = dot(add(stickers[a].center, stickers[b].center), cross(p, q));
      return along > 0 ? [a, b] : [b, a];
    });
  /** Yarımlar katman katman; her katmanda 24 yer vardır. */
  const wingLevels = Array.from({ length: depth - 1 }, (_, i) =>
    wings.filter(w => levelOf(w) === i + 2),
  );

  const facesOf = (places: readonly number[]) =>
    places
      .map(s => FACE_NAMES[faceOf(s)])
      .sort()
      .join('');
  const corners = ofKind('corner');
  /** 3x3'ün köşe sırasıyla köşe yerleri; çıkartmaları da aynı sıradadır. */
  const cornerSlots: number[][] = CORNERS_ON_CUBE3.map(slot => {
    const faces = slot.map(s => Math.floor(s / 9));
    const own = corners.find(c => c.every(s => faces.includes(faceOf(s))))!;
    return faces.map(f => own.find(s => faceOf(s) === f)!);
  });

  const bySlot = new Map<string, number[]>();
  for (const piece of [...edges, ...corners]) {
    bySlot.set(facesOf(piece), [...(bySlot.get(facesOf(piece)) ?? []), ...piece]);
  }
  /**
   * Bir yerin çıkartmaları, istenen yüz sırasıyla: `UFR` köşesinin üç, `UF` kenarının önce ilk
   * yüzdeki sonra ikinci yüzdeki, tek harf `U` yüzünün bütün merkez çıkartmaları.
   */
  function slotStickers(slot: string): number[] {
    const faces = [...slot].map(name => FACE[name as keyof typeof FACE]);
    if (faces.length === 1) {
      return centers.filter(s => faceOf(s) === faces[0]);
    }
    const own = bySlot.get([...slot].sort().join(''));
    if (!own) {
      throw new Error(`Böyle bir yer yok: ${slot}`);
    }
    return faces.flatMap(face => own.filter(s => faceOf(s) === face).sort((a, b) => a - b));
  }

  /** 3x3'ün çıkartmalarının bu küpteki karşılığı; aradaki katmanların hepsi ortaya düşer. */
  const shrink = (k: number) => (k === 0 ? 0 : k === n - 1 ? 2 : 1);
  const onCube3 = stickers.map(
    (_, s) => faceOf(s) * 9 + shrink(rowOf(s)) * 3 + shrink(colOf(s)),
  );
  /** Aynı yere düşenlerden ortadaki esas alınır: tek sayılı küpte o parça 3x3'teki parçanın kendisidir. */
  const mainOnCube3 = Array.from({ length: 54 }, (_, place) => {
    const own = onCube3.flatMap((q, s) => (q === place ? [s] : []));
    return own[Math.floor(own.length / 2)];
  });
  const toCube3 = (state: State): State => mainOnCube3.map(s => state[s]);
  /** 3x3 çıkartmalarının bu küpteki yerleri. */
  const fromCube3 = (places: readonly number[]): number[] =>
    places.flatMap(p => onCube3.flatMap((q, s) => (q === p ? [s] : [])));

  const wingHomes = wingLevels.map(
    level => new Map(level.map(([a, b], i) => [faceOf(a) * 6 + faceOf(b), i])),
  );
  /** Katmandaki her yerde duran yarımın asıl yeri; renkleri bir arada bulunmuyorsa tanımsız. */
  const readWings = (state: State, level: number): (number | undefined)[] =>
    wingLevels[level].map(([a, b]) => wingHomes[level].get(state[a] * 6 + state[b]));

  /** Köşeleri 3x3'ün okuyucusuyla okur; dönüşleri yüzlerin rengine (`colors`) göre ölçülür. */
  function readCorners(state: State, colors: readonly number[] = FACE_COLORS) {
    const cube3 = [...toCube3(state)];
    CENTERS_ON_CUBE3.forEach((s, face) => (cube3[s] = colors[face]));
    return readCubies(cube3).corners;
  }

  /** Çift sayılı küpte sabit merkez yoktur; yüzlerin rengi yerinde sayılan bir köşeden okunur. */
  function colorsFrom(state: State, corner: string): number[] {
    const colors = Array<number>(6).fill(0);
    for (const s of slotStickers(corner)) {
      colors[faceOf(s)] = state[s];
      colors[opposite(faceOf(s))] = opposite(state[s]);
    }
    return colors;
  }

  return {
    n,
    depth,
    core,
    centers,
    /** Çift sayılı küpte orta parça yoktur, tek sayılıda her yüzün tam ortası sabittir. */
    fixedCenters: n % 2 === 1,
    /** Birbiriyle yer değiştirebilen merkezler; sabit merkezler dışında her grup 24 tanedir. */
    centerOrbits: [...orbits.values()].filter(o => o.length === 24),
    wingLevels,
    corners: cornerSlots,
    slotStickers,
    toCube3,
    fromCube3,
    /** 3x3 çıkartmasının bu küpteki karşılıklarından ortadaki. */
    mainSticker: (place: number) => mainOnCube3[place],
    readWings,
    readCorners,
    colorsFrom,
  };
}

export type BigCube = ReturnType<typeof createBigCube>;
