import { createCamera, facesEye, project } from '../../src/render/camera';
import { buildTurnShape } from '../../src/render/mesh';
import { buildLayers, gripLayer, turnAmount } from '../../src/render/turning';
import { judge } from '../../src/screens/learn/practice';
import { BIG_CUBES } from './helpers';

describe.each(BIG_CUBES)('$n x $n', ({ n, puzzle }) => {
  const { core, angle } = puzzle;
  const { stickers } = core.geometry;
  const layers = buildLayers(core, puzzle.playFamilies);
  const camera = createCamera(angle.yaw, angle.pitch, (Math.sqrt(3) * n) / 2, 380, 380);

  function drag(sticker: number, dx: number, dy: number): string {
    const grip = gripLayer(camera, layers, stickers[sticker].center, sticker, dx, dy)!;
    const direction = Math.sign(dx * grip.x + dy * grip.y);
    return layers[grip.layer].tokens[turnAmount(direction, 4)];
  }

  test('ön yüzde her sütun, dıştan kaçıncıysa o kadar katı çevirir', () => {
    const front = 2 * n * n;
    const row = Array.from({ length: n }, (_, col) => drag(front + col, 0, -50));
    const expected = {
      5: ["L'", "Lw'", "M'", 'Rw', 'R'],
      6: ["L'", "Lw'", "3Lw'", '3Rw', 'Rw', 'R'],
      7: ["L'", "Lw'", "3Lw'", "M'", '3Rw', 'Rw', 'R'],
    }[n];
    expect(row).toEqual(expected);
  });

  test('görünen karelerden bütün katlar çevrilir; her yön bir hamledir', () => {
    const seen = stickers.filter(s => facesEye(camera, s.normal, s.center));
    expect(seen).toHaveLength(3 * n * n);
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
    expect([...reached].sort()).toEqual([...puzzle.playFamilies].sort());
  });

  test('çizilen dönüş motorun hamlesiyle aynı parçaları oynatır', () => {
    for (const { token, source } of core.turns.values()) {
      const { groups, arrow } = buildTurnShape(core, token);
      expect(source.every((from, to) => from === to || groups[to] === 1)).toBe(true);
      expect(arrow.points.length).toBeGreaterThanOrEqual(6);
      expect(arrow.points.every(Number.isFinite)).toBe(true);
    }
  });

  test('alıştırma kat sayısını karıştırmaz', () => {
    const wide = n > 5 ? '3Rw' : 'Rw';
    expect(judge(core, wide, 0, wide).result).toBe('done');
    expect(judge(core, 'R', 0, wide).result).toBe('wrong');
    expect(judge(core, `${wide}'`, 0, wide).result).toBe('wrong');
  });
});
