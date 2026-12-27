import { cube3 } from '../../src/puzzles/cube3';
import { createCamera, DEFAULT_PITCH, DEFAULT_YAW, facesEye, project } from '../../src/render/camera';
import { buildLayers, gripLayer, settleTurns, turnAmount } from '../../src/render/turning';
import { judge } from '../../src/screens/learn/practice';

const { core } = cube3;
const { stickers } = core.geometry;
const layers = buildLayers(core, cube3.playFamilies);
const camera = createCamera(DEFAULT_YAW, DEFAULT_PITCH, 2.6, 380, 380);
const QUARTER = Math.PI / 2;

/** Çıkartmadan sürüklenince yapılacak hamle. */
function drag(sticker: number, dx: number, dy: number): string {
  const grip = gripLayer(camera, layers, stickers[sticker].center, sticker, dx, dy)!;
  const direction = Math.sign(dx * grip.x + dy * grip.y);
  return layers[grip.layer].tokens[turnAmount(direction, 4)];
}

test.each([
  // Ön yüz: 18..26, sağ yüz: 9..17, üst yüz: 0..8.
  [20, 0, -50, 'R'],
  [20, 0, 50, "R'"],
  [18, 0, 50, 'L'],
  [19, 0, 50, 'M'],
  [18, -50, 0, 'U'],
  [24, 50, 0, 'D'],
  [22, 50, 0, 'E'],
  [9, 0, 50, 'F'],
  [11, 0, -50, 'B'],
  [10, 0, 50, 'S'],
])('%i. kareden (%i, %i) sürüklemek %s yapar', (sticker, dx, dy, token) => {
  expect(drag(sticker, dx, dy)).toBe(token);
});

test('görünen her kare, içinden geçen iki katmanı da kendi yönünde çevirir', () => {
  const seen = stickers.filter(s => facesEye(camera, s.normal, s.center));
  expect(seen).toHaveLength(27);
  for (const { index, center } of seen) {
    const passing = layers.filter(l => l.pull[index]);
    expect(passing).toHaveLength(2);
    for (const layer of passing) {
      const pull = layer.pull[index]!;
      const [x, y] = project(camera, center);
      const [px, py] = project(camera, [
        center[0] + pull[0] * 0.1,
        center[1] + pull[1] * 0.1,
        center[2] + pull[2] * 0.1,
      ]);
      for (const way of [1, -1]) {
        const [dx, dy] = [(px - x) * way, (py - y) * way];
        const grip = gripLayer(camera, layers, center, index, dx, dy)!;
        expect(layers[grip.layer]).toBe(layer);
        expect(Math.sign(dx * grip.x + dy * grip.y)).toBe(way);
      }
    }
  }
});

test('dönen katman, motorun hamlesiyle aynı renkleri verir', () => {
  const labels = core.solved.map((_, i) => i);
  for (const { tokens, sources, order } of layers) {
    for (let turns = -2; turns <= 2; turns++) {
      const amount = turnAmount(turns, order);
      const moved = sources[amount].map(i => labels[i]);
      expect(moved).toEqual(amount === 0 ? labels : core.apply(labels, [tokens[amount]]));
    }
  }
});

test('bırakılan katman en yakın çeyreğe, fiskeyle bir sonrakine oturur', () => {
  expect(settleTurns(QUARTER * 0.4, 0, 4)).toBe(0);
  expect(settleTurns(QUARTER * 0.6, 0, 4)).toBe(1);
  expect(settleTurns(-QUARTER * 1.6, 0, 4)).toBe(-2);
  expect(settleTurns(QUARTER * 0.2, 6, 4)).toBe(1);
  expect(settleTurns(QUARTER * 0.2, 100, 4)).toBe(1);
  expect(settleTurns(QUARTER * 0.6, -6, 4)).toBe(0);
  // Hızlı bırakmak çeyreği yarım tura kaçırmaz.
  expect(settleTurns(QUARTER * 1.3, 100, 4)).toBe(1);
  expect(settleTurns(-QUARTER * 1.3, -100, 4)).toBe(-1);
});

test('küpün bir kenarı boyunca hızlı sürüklemek tam bir çeyrek turdur', () => {
  // Ön yüzün sağ sütunu, alt kenardan üst kenara; ucundan biraz taşsa da.
  const from = project(camera, [1, -1.5, 1.5]);
  const to = project(camera, [1, 1.5, 1.5]);
  for (const reach of [0.6, 1, 1.35]) {
    const [dx, dy] = [(to[0] - from[0]) * reach, (to[1] - from[1]) * reach];
    const grip = gripLayer(camera, layers, stickers[26].center, 26, dx, dy)!;
    const angle = dx * grip.x + dy * grip.y;
    const turns = settleTurns(angle, Math.sign(angle) * 20, 4);
    expect(layers[grip.layer].tokens[turnAmount(turns, 4)]).toBe('R');
  }
});

test('alıştırma doğru, yarım ve yanlış hamleyi ayırır', () => {
  expect(judge(core, 'R', 0, 'R').result).toBe('done');
  expect(judge(core, 'R', 0, "R'").result).toBe('wrong');
  expect(judge(core, 'R', 0, 'R2').result).toBe('wrong');
  expect(judge(core, 'R', 0, 'M').result).toBe('wrong');
  expect(judge(core, 'R2', 0, 'R2').result).toBe('done');
  const half = judge(core, 'R2', 0, "R'");
  expect(half).toEqual({ result: 'partial', amount: 3 });
  expect(judge(core, 'R2', half.amount, "R'").result).toBe('done');
  expect(judge(core, 'R2', half.amount, 'U')).toEqual({ result: 'wrong', amount: 3 });
});
