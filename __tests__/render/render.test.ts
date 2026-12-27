import { PuzzleCore } from '../../src/engine/puzzleCore';
import { seededRandom } from '../../src/engine/random';
import { dot, type Vec3 } from '../../src/engine/vec';
import { cube3 } from '../../src/puzzles/cube3';
import { createCubeGeometry, cubeTurnFamilies } from '../../src/puzzles/shared/cubeGeometry';
import {
  createCamera,
  DEFAULT_PITCH,
  DEFAULT_YAW,
  facesEye,
  groupOrder,
  project,
  spin,
} from '../../src/render/camera';
import { buildFaces, buildTurnShape } from '../../src/render/mesh';
import { buildTimeline, followStickers } from '../../src/render/timeline';
import { randomCube } from '../cube3/helpers';

const cube = (n: number) => new PuzzleCore(createCubeGeometry(n), cubeTurnFamilies(n));
const view = createCamera(DEFAULT_YAW, DEFAULT_PITCH, 2.6, 400, 400);
const faceName = (i: number) => 'URFDLB'[Math.floor(i / 9)];
const vec = (points: readonly number[], i: number) => points.slice(i * 3, i * 3 + 3) as unknown as Vec3;

test('başlangıç görünümünde üst, ön ve sağ yüz görünür', () => {
  const faces = buildFaces(cube3.core.geometry);
  const seen = faces.flatMap((f, i) => (facesEye(view, f.normal, f.center) ? [faceName(i)] : []));
  expect([...new Set(seen)]).toEqual(['U', 'R', 'F']);
  // Üst yüz yukarıda, sağ yüz ön yüzün sağında çizilir.
  const [[, upY], [rightX], [frontX, frontY]] = [4, 13, 22].map(i => project(view, faces[i].center));
  expect(upY).toBeLessThan(frontY);
  expect(rightX).toBeGreaterThan(frontX);
});

test('küp her açıdan ekrana sığar', () => {
  const points = cube3.core.geometry.stickers.flatMap(s => s.outline.flat());
  const radius = Math.sqrt(3) * 1.5;
  for (let yaw = 0; yaw < 6.3; yaw += 0.3) {
    for (let pitch = -1.3; pitch <= 1.3; pitch += 0.2) {
      const screen = project(createCamera(yaw, pitch, radius, 360, 500), points);
      expect(Math.min(...screen)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...screen.filter((_, i) => i % 2 === 0))).toBeLessThanOrEqual(360);
    }
  }
});

describe.each([2, 3, 4, 5])('%i katmanlı küpün dönüşü', n => {
  const core = cube(n);

  test('çizilen dönüş, motorun hamlesiyle aynı yere varır', () => {
    for (const { token, source } of core.turns.values()) {
      const { axis, angle, groups } = buildTurnShape(core, token);
      const { stickers } = core.geometry;
      source.forEach((from, target) => {
        const start = stickers[from].center;
        const end = groups[from] === 1 ? spin(start, axis, angle) : start;
        stickers[target].center.forEach((x, i) => expect(end[i]).toBeCloseTo(x));
      });
    }
  });

  test('iç yüzler kesme düzleminin tamamını kaplar', () => {
    for (const [token, count] of [
      ['R', 2],
      ["U'", 2],
      ['y', 0],
    ] as const) {
      const { caps, axis, from } = buildTurnShape(core, token);
      expect(caps).toHaveLength(count);
      for (const cap of caps) {
        const points = cap.outline.length / 3;
        expect(points).toBe(4 * n);
        for (let i = 0; i < points; i++) {
          expect(dot(vec(cap.outline, i), axis)).toBeCloseTo(from);
        }
      }
    }
  });
});

test.each(['R', "R'", 'U', 'F', 'L', "D'", 'B', 'y', "x'"])(
  'ok, %s hamlesinin döndüğü yöne bakar',
  token => {
    const { arrow, axis, angle } = buildTurnShape(cube3.core, token);
    const count = arrow.points.length / 3;
    for (let i = 0; i < count; i++) {
      const here = vec(arrow.points, i);
      const next = vec(arrow.points, (i + 1) % count);
      const ahead = spin(here, axis, Math.sign(angle) * 0.01);
      const step = next.map((x, k) => x - here[k]) as unknown as Vec3;
      const turn = ahead.map((x, k) => x - here[k]) as unknown as Vec3;
      expect(dot(step, turn)).toBeGreaterThan(0);
    }
  },
);

test('ters ve yarım hamleler kısa yoldan döner', () => {
  const angle = (token: string) => buildTurnShape(cube3.core, token).angle;
  expect(angle('R')).toBeCloseTo(-Math.PI / 2);
  expect(angle("R'")).toBeCloseTo(Math.PI / 2);
  expect(Math.abs(angle('R2'))).toBeCloseTo(Math.PI);
});

test('uzaktaki katman grubu önce çizilir', () => {
  expect(groupOrder(9, 0.5, 1.5)).toEqual([0, 1, 2]);
  expect(groupOrder(-9, 0.5, 1.5)).toEqual([2, 1, 0]);
  expect(groupOrder(0.7, 0.5, 1.5)).toEqual([0, 2, 1]);
});

test('zaman çizgisi her hamlenin durumunu tutar, izlenen parça kaybolmaz', () => {
  const start = randomCube(seededRandom(4));
  const tokens = ["R", "U'", 'F2', 'y'];
  const { states } = buildTimeline(cube3.core, start, tokens.map(token => ({ token, focus: [] })));
  expect(states).toHaveLength(5);
  expect(states[4]).toEqual(cube3.core.apply(start, tokens));
  let places = [8, 9, 20];
  const colors = places.map(p => start[p]);
  tokens.forEach((token, i) => {
    places = followStickers(cube3.core, places, token);
    expect(places.map(p => states[i + 1][p])).toEqual(colors);
  });
});
