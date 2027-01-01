import type { Vec3 } from '../../src/engine/vec';
import { skewb } from '../../src/puzzles/skewb';
import { CENTERS, slotStickers } from '../../src/puzzles/skewb/core';
import { createCamera, project } from '../../src/render/camera';
import { buildFaces, buildTurnShape } from '../../src/render/mesh';
import { pointOnFace } from '../../src/render/pick';
import { buildLayers, gripLayer, settleTurns, turnAmount } from '../../src/render/turning';
import { judge } from '../../src/screens/learn/practice';

const { core, angle } = skewb;
const faces = buildFaces(core.geometry);
const layers = buildLayers(core, skewb.playFamilies);
const camera = createCamera(angle.yaw, angle.pitch, 2.6, 380, 380);
const mix = (a: Vec3, b: Vec3, t: number) => a.map((x, i) => x + (b[i] - x) * t) as unknown as Vec3;

/** Çıkartmanın bir noktasından öbürüne sürükleyip hızla bırakınca yapılacak hamle. */
function drag(sticker: number, from: Vec3, to: Vec3): string {
  const a = project(camera, from);
  const b = project(camera, to);
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const touch = pointOnFace(camera, faces[sticker], a[0], a[1]);
  const grip = gripLayer(camera, layers, faces[sticker].center, sticker, dx, dy, touch)!;
  const turned = dx * grip.x + dy * grip.y;
  const { tokens, order } = layers[grip.layer];
  return tokens[turnAmount(settleTurns(turned, Math.sign(turned) * 20, order), order)];
}

test('dokunulan nokta yüzün üstünde doğru bulunur', () => {
  for (const s of [CENTERS[0], CENTERS[1], CENTERS[2], ...slotStickers('UFR')]) {
    for (const t of [0, 0.5, 0.9]) {
      const point = mix(faces[s].center, core.geometry.stickers[s].outline[0], t);
      const [x, y] = project(camera, point);
      pointOnFace(camera, faces[s], x, y).forEach((v, i) => expect(v).toBeCloseTo(point[i]));
    }
  }
});

test('ön merkezden sürükleyince parmağa yakın köşe döner', () => {
  const front = CENTERS[2];
  const at = (x: number, y: number): Vec3 => [x, y, 1.5];
  // Aynı yön, iki ayrı yarı: sağ üstten tutunca sağ üst köşe, sol alttan tutunca sol alt köşe.
  expect(drag(front, at(0.4, 0.4), at(-0.2, 1))).toBe('R');
  expect(drag(front, at(-0.4, -0.4), at(-1, 0.2))).toBe("f'");
  expect(drag(front, at(-0.4, 0.4), at(0.2, 1))).toBe("F'");
  expect(drag(front, at(0.4, -0.4), at(1, 0.2))).toBe('r');
});

test('köşeden sürüklemek kendisini ya da komşu köşeyi çevirir, sürükleme yönünde', () => {
  const [, front] = slotStickers('UFR');
  const { center } = faces[front];
  const along = (x: number, y: number): Vec3 => [center[0] + x, center[1] + y, center[2]];
  const moves = [
    drag(front, center, along(-0.6, 0.6)),
    drag(front, center, along(0.6, -0.6)),
    // Üst kenara yakın tutunca soldaki, yan kenara yakın tutunca alttaki köşe.
    drag(front, along(-0.2, 0.2), along(-0.8, -0.4)),
    drag(front, along(0.2, -0.2), along(-0.4, -0.8)),
  ];
  expect(moves).toEqual(['R', "R'", 'F', "r'"]);
});

test('çizilen dönüş motorun hamlesiyle aynı yere varır, ok bütün yüzleri dolaşır', () => {
  for (const { token, source, family } of core.turns.values()) {
    const { groups, arrow, angle: turned, caps } = buildTurnShape(core, token);
    source.forEach((from, to) => from !== to && expect(groups[to]).toBe(1));
    const whole = family.order === 4;
    expect(groups.filter(g => g === 1)).toHaveLength(whole ? 30 : 15);
    expect(caps).toHaveLength(whole ? 0 : 2);
    expect(caps.every(c => c.outline.length === 18)).toBe(true);
    expect(Math.abs(turned)).toBeLessThan(Math.PI + 0.01);
    expect(arrow.points.length).toBeGreaterThanOrEqual(18);
    expect(arrow.points.every(Number.isFinite)).toBe(true);
  }
});

test('alıştırma üst ve alt köşeyi karıştırmaz', () => {
  expect(judge(core, 'R', 0, 'R').result).toBe('done');
  expect(judge(core, "R'", 0, 'R').result).toBe('wrong');
  expect(judge(core, 'r', 0, 'R').result).toBe('wrong');
});
