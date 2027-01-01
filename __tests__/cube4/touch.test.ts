import { cube4 } from '../../src/puzzles/cube4';
import { createCamera, facesEye, project } from '../../src/render/camera';
import { buildTurnShape } from '../../src/render/mesh';
import { buildLayers, gripLayer, turnAmount } from '../../src/render/turning';
import { judge } from '../../src/screens/learn/practice';

const { core, angle } = cube4;
const { stickers } = core.geometry;
const layers = buildLayers(core, cube4.playFamilies);
const camera = createCamera(angle.yaw, angle.pitch, Math.sqrt(12), 380, 380);

function drag(sticker: number, dx: number, dy: number): string {
  const grip = gripLayer(camera, layers, stickers[sticker].center, sticker, dx, dy)!;
  const direction = Math.sign(dx * grip.x + dy * grip.y);
  return layers[grip.layer].tokens[turnAmount(direction, 4)];
}

test.each([
  // Ön yüz 32..47, sağ yüz 16..31; her satırda dört kare.
  [35, 0, -50, 'R'],
  [34, 0, -50, 'Rw'],
  [33, 0, 50, 'Lw'],
  [32, 0, 50, 'L'],
  [32, -50, 0, 'U'],
  [36, -50, 0, 'Uw'],
  [40, 50, 0, 'Dw'],
  [44, 50, 0, 'D'],
  [16, 0, 50, 'F'],
  [17, 0, 50, 'Fw'],
  [18, 0, -50, 'Bw'],
  [19, 0, -50, 'B'],
])('%i. kareden (%i, %i) sürüklemek %s yapar', (sticker, dx, dy, token) => {
  expect(drag(sticker, dx, dy)).toBe(token);
});

test('görünen her kareden dış sıra tek, iç sıra çift kat çevrilir; her yön bir hamledir', () => {
  const seen = stickers.filter(s => facesEye(camera, s.normal, s.center));
  expect(seen).toHaveLength(48);
  const reached = new Set<string>();
  for (const { index, center } of seen) {
    const found = new Set<string>();
    for (const layer of layers.filter(l => l.pull[index])) {
      const pull = layer.pull[index]!;
      const [x, y] = project(camera, center);
      const [px, py] = project(camera, center.map((c, i) => c + pull[i] * 0.1) as never);
      for (const way of [1, -1]) {
        found.add(drag(index, (px - x) * way, (py - y) * way));
      }
    }
    expect(found.size).toBe(4);
    found.forEach(t => reached.add(t.replace("'", '')));
  }
  expect([...reached].sort()).toEqual([...cube4.playFamilies].sort());
});

test('çizilen dönüş motorun hamlesiyle aynı parçaları oynatır', () => {
  for (const { token, source } of core.turns.values()) {
    const { groups, arrow } = buildTurnShape(core, token);
    source.forEach((from, to) => from !== to && expect(groups[to]).toBe(1));
    expect(arrow.points.length).toBeGreaterThanOrEqual(6);
    expect(arrow.points.every(Number.isFinite)).toBe(true);
  }
});

test('alıştırma tek ve çift katı karıştırmaz', () => {
  expect(judge(core, 'Rw', 0, 'Rw').result).toBe('done');
  expect(judge(core, 'R', 0, 'Rw').result).toBe('wrong');
  expect(judge(core, "Rw'", 0, 'Rw').result).toBe('wrong');
});
