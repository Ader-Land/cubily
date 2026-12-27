import { pyraminx } from '../../src/puzzles/pyraminx';
import { at, slotStickers, VERTICES } from '../../src/puzzles/pyraminx/core';
import { createCamera, facesEye, project } from '../../src/render/camera';
import { buildTurnShape } from '../../src/render/mesh';
import { buildLayers, gripLayer, settleTurns, turnAmount } from '../../src/render/turning';
import { judge } from '../../src/screens/learn/practice';

const { core, angle } = pyraminx;
const { stickers } = core.geometry;
const layers = buildLayers(core, pyraminx.playFamilies);
const camera = createCamera(angle.yaw, angle.pitch, 2.75, 380, 380);

/** Çıkartmadan sürükleyip hızla bırakınca yapılacak hamle. */
function drag(sticker: number, dx: number, dy: number): string {
  const grip = gripLayer(camera, layers, stickers[sticker].center, sticker, dx, dy)!;
  const turned = dx * grip.x + dy * grip.y;
  const { tokens, order } = layers[grip.layer];
  return tokens[turnAmount(settleTurns(turned, Math.sign(turned) * 20, order), order)];
}

test('açılış bakışında ön ve sağ yüzün bütün çıkartmaları görünür', () => {
  const seen = stickers.filter(s => facesEye(camera, s.normal, s.center));
  expect([...new Set(seen.map(s => s.face))]).toEqual([0, 1]);
  expect(seen).toHaveLength(18);
});

test('uçtan sürüklemek yalnızca ucu, merkezden sürüklemek katı çevirir', () => {
  expect(drag(at('u', 'F'), -60, 0)).toBe('u');
  expect(drag(at('u', 'F'), 60, 0)).toBe("u'");
  expect(drag(at('U', 'F'), -60, 0)).toBe('U');
  expect(drag(at('r', 'F'), 30, -60)).toBe('r');
  expect(drag(at('R', 'F'), 30, -60)).toBe('R');
  expect(drag(at('l', 'F'), 0, 60)).toBe('l');
  expect(drag(at('L', 'F'), 0, -60)).toBe("L'");
});

test('kenardan sürükleyince yönüne göre iki kattan biri döner', () => {
  expect(drag(at('UL', 'F'), -60, 0)).toBe('U');
  expect(drag(at('UL', 'F'), 0, 60)).toBe('L');
  expect(drag(at('UR', 'F'), 60, 0)).toBe("U'");
});

test('kat, yüzün bir ucundan öbür ucuna sürüklenince de bir kez döner', () => {
  const from = project(camera, stickers[at('UL', 'F')].outline[2]);
  const to = project(camera, stickers[at('UR', 'F')].outline[1]);
  for (const reach of [0.5, 1, 1.2]) {
    expect(drag(at('UR', 'F'), (to[0] - from[0]) * reach, (to[1] - from[1]) * reach)).toBe("U'");
  }
});

test('çizilen dönüş motorun hamlesiyle aynı yere varır, ok katı çevreler', () => {
  for (const { token, source } of core.turns.values()) {
    const { groups, arrow, angle: turned, caps } = buildTurnShape(core, token);
    source.forEach((from, to) => from !== to && expect(groups[to]).toBe(1));
    expect(Math.abs(turned)).toBeCloseTo((2 * Math.PI) / 3);
    // Her çıkartmanın ortasında ve komşusuyla birleştiği kenarda birer nokta.
    const ring = token.startsWith('y') || /[ULRB]/.test(token) ? 9 : 3;
    expect(arrow.points).toHaveLength(ring * 2 * 3);
    expect(arrow.moving).toBe(groups.filter(g => g === 1).length);
    expect(caps).toHaveLength(token.startsWith('y') ? 0 : 2);
  }
  for (const v of VERTICES) {
    const { groups } = buildTurnShape(core, v.toLowerCase());
    expect(groups.flatMap((g, i) => (g === 1 ? [i] : []))).toEqual(slotStickers(v.toLowerCase()));
  }
});

test('alıştırma ucu ve katı karıştırmaz', () => {
  expect(judge(core, 'R', 0, 'R').result).toBe('done');
  expect(judge(core, "R'", 0, 'R').result).toBe('wrong');
  expect(judge(core, 'u', 0, 'U').result).toBe('wrong');
});
