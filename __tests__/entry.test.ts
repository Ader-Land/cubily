import { seededRandom } from '../src/engine/random';
import { puzzles } from '../src/puzzles';
import { cube3 } from '../src/puzzles/cube3';
import {
  BLANK,
  blankState,
  clear,
  colorsLeft,
  entryCount,
  fixedStickers,
  paint,
  select,
  startEntry,
  undo,
} from '../src/puzzles/entry';
import type { PuzzleDefinition } from '../src/puzzles/types';
import {
  createCamera,
  DEFAULT_PITCH,
  DEFAULT_YAW,
  faceAngle,
  facesEye,
  nearestAngle,
  pieceAngle,
  project,
} from '../src/render/camera';
import { buildFaces } from '../src/render/mesh';
import { stickerAt } from '../src/render/pick';
import { randomCube } from './cube3/helpers';

const { geometry } = cube3.core;
const cube = randomCube(seededRandom(5));

test('yalnızca merkezler baştan boyalıdır', () => {
  expect(fixedStickers(cube3).flatMap((f, i) => (f ? [i] : []))).toEqual([4, 13, 22, 31, 40, 49]);
  expect(entryCount(cube3, blankState(cube3))).toEqual({ done: 6, total: 54 });
  expect(entryCount(cube3, blankState(cube3), 2)).toEqual({ done: 1, total: 9 });
});

test('sırayla boyanan küp, girilen küpün aynısıdır', () => {
  let entry = startEntry(cube3);
  const faces: number[] = [];
  while (entry.cursor !== undefined) {
    const { face } = geometry.stickers[entry.cursor];
    if (faces[faces.length - 1] !== face) {
      faces.push(face);
    }
    entry = paint(cube3, entry, cube[entry.cursor]);
  }
  // Ön, sağ, arka, sol, üst, alt: hiçbir yüze geri dönülmez.
  expect(faces).toEqual([2, 1, 5, 4, 0, 3]);
  expect(entry.state).toEqual(cube);
  expect(colorsLeft(cube3, entry.state)).toEqual([0, 0, 0, 0, 0, 0]);
  expect(cube3.validate(entry.state)).toEqual([]);
});

test('ortadan başlanınca yüzün atlanan karelerine döner', () => {
  let entry = select(startEntry(cube3), 25);
  for (let i = 0; i < 3; i++) {
    entry = paint(cube3, entry, 0);
  }
  expect(entry.cursor).toBe(19);
});

test('geri alma, silmeyi de geri alır', () => {
  const first = paint(cube3, startEntry(cube3), 1);
  const second = paint(cube3, first, 3);
  const cleared = clear(cube3, second);
  expect(cleared.state).toEqual(blankState(cube3));
  expect(undo(cleared)).toEqual(second);
  expect(undo(undo(cleared))).toEqual(first);
  expect(undo(startEntry(cube3))).toEqual(startEntry(cube3));
});

test('dolu küpte boyanan kare değişir, seçim kalkar', () => {
  const entry = paint(cube3, select(startEntry(cube3, cube), 0), (cube[0] + 1) % 6);
  expect(entry.state[0]).toBe((cube[0] + 1) % 6);
  expect(entry.cursor).toBeUndefined();
  expect(paint(cube3, entry, 0)).toBe(entry);
  expect(entry.state).not.toContain(BLANK);
});

const radiusOf = ({ core }: PuzzleDefinition) =>
  Math.max(...core.geometry.stickers.flatMap(s => s.outline).map(p => Math.hypot(...p)));

test.each(
  puzzles.flatMap(puzzle =>
    puzzle.entryFaces.map(f => [puzzle.id, puzzle.core.geometry.faces[f.face].id, puzzle, f.face] as const),
  ),
)('%s: %s yüzüne dönünce o yüz öne gelir, her yerine dokunulabilir', (_, __, puzzle, face) => {
  const { stickers, faces } = puzzle.core.geometry;
  const { yaw, pitch } = faceAngle(faces[face].normal);
  const camera = createCamera(yaw, pitch, radiusOf(puzzle), 380, 400);
  const mesh = buildFaces(puzzle.core.geometry);
  const own = stickers.filter(s => s.face === face);
  for (const { index, center, normal } of own) {
    expect(facesEye(camera, normal, center)).toBe(true);
    const [x, y] = project(camera, center);
    expect(stickerAt(camera, mesh, x, y)).toBe(index);
  }
  // Giriş sırası ekrandaki okuma sırasıdır: her yer ya öncekinin sağında ya da altındadır.
  const at = own.map(s => project(camera, s.center));
  at.slice(1).forEach(([x, y], i) => {
    expect(x > at[i][0] + 5 || y > at[i][1] + 5).toBe(true);
  });
});

test('küpün dışına dokunmak bir şey seçmez', () => {
  const camera = createCamera(DEFAULT_YAW, DEFAULT_PITCH, 2.6, 400, 400);
  expect(stickerAt(camera, buildFaces(geometry), 3, 3)).toBe(-1);
});

test('görünüm kısa yoldan döner', () => {
  expect(nearestAngle(0, 6.1)).toBeCloseTo(2 * Math.PI);
  expect(nearestAngle(Math.PI, -3)).toBeCloseTo(-Math.PI);
  expect(nearestAngle(-0.6, 0.4)).toBeCloseTo(-0.6);
});

test.each(puzzles.map(p => [p.id, p] as const))(
  '%s: sorunlu parça, bütün çıkartmaları görünecek şekilde gösterilir',
  (_, puzzle) => {
    const { pieces, stickers } = puzzle.core.geometry;
    for (const piece of pieces) {
      const own = piece.stickers.map(i => stickers[i]);
      const { yaw, pitch } = pieceAngle(own.map(s => s.normal));
      const camera = createCamera(yaw, pitch, radiusOf(puzzle), 380, 400);
      expect(own.every(s => facesEye(camera, s.normal, s.center))).toBe(true);
    }
  },
);
