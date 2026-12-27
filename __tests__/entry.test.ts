import { seededRandom } from '../src/engine/random';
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

test.each(cube3.entryFaces.map(f => [geometry.faces[f.face].id, f.face]))(
  '%s yüzüne dönünce o yüz öne gelir, her karesine dokunulabilir',
  (_, face) => {
    const { yaw, pitch } = faceAngle(geometry.faces[face as number].normal);
    const camera = createCamera(yaw, pitch, Math.sqrt(3) * 1.5, 380, 400);
    const faces = buildFaces(geometry);
    const own = geometry.stickers.filter(s => s.face === face);
    for (const { index, center, normal } of own) {
      expect(facesEye(camera, normal, center)).toBe(true);
      const [x, y] = project(camera, center);
      expect(stickerAt(camera, faces, x, y)).toBe(index);
    }
    // Giriş sırası ekrandaki okuma sırasıdır: soldan sağa, yukarıdan aşağı.
    const at = (i: number) => project(camera, own[i].center);
    expect(at(2)[0]).toBeGreaterThan(at(0)[0]);
    expect(at(6)[1]).toBeGreaterThan(at(0)[1]);
  },
);

test('küpün dışına dokunmak bir şey seçmez', () => {
  const camera = createCamera(DEFAULT_YAW, DEFAULT_PITCH, 2.6, 400, 400);
  expect(stickerAt(camera, buildFaces(geometry), 3, 3)).toBe(-1);
});

test('görünüm kısa yoldan döner', () => {
  expect(nearestAngle(0, 6.1)).toBeCloseTo(2 * Math.PI);
  expect(nearestAngle(Math.PI, -3)).toBeCloseTo(-Math.PI);
  expect(nearestAngle(-0.6, 0.4)).toBeCloseTo(-0.6);
});

test('sorunlu parça, bütün çıkartmaları görünecek şekilde gösterilir', () => {
  for (const piece of geometry.pieces) {
    const own = piece.stickers.map(i => geometry.stickers[i]);
    const { yaw, pitch } = pieceAngle(own.map(s => s.normal));
    const camera = createCamera(yaw, pitch, Math.sqrt(3) * 1.5, 380, 400);
    expect(own.every(s => facesEye(camera, s.normal, s.center))).toBe(true);
  }
});
