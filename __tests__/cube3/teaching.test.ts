import { seededRandom } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { cube3 } from '../../src/puzzles/cube3';
import { CENTERS, slotStickers } from '../../src/puzzles/cube3/cubies';
import { randomCube } from './helpers';

const { core } = cube3;
const YELLOW = 3;

const fits = (state: State, slot: string) =>
  slotStickers(slot).every(
    s => state[s] === state[CENTERS[core.geometry.stickers[s].face]],
  );
const allFit = (state: State, slots: string) => slots.split(' ').every(s => fits(state, s));
const yellowUp = (state: State, slots: string) =>
  slots.split(' ').every(s => state[slotStickers(s)[0]] === YELLOW);

const cross = (s: State) => allFit(s, 'DF DR DB DL');
const firstLayer = (s: State) => cross(s) && allFit(s, 'DFR DRB DBL DLF');
const twoLayers = (s: State) => firstLayer(s) && allFit(s, 'FR RB BL LF');
const topEdges = 'UF UR UB UL';
const placed = (s: State, slot: string) => {
  const places = slotStickers(slot);
  const homes = places.map(p => s[CENTERS[core.geometry.stickers[p].face]]);
  return homes.every(c => places.some(p => s[p] === c));
};

/** Her aşama bittiğinde gerçekten doğru olması gerekenler. */
const GOALS: Record<string, (s: State) => boolean> = {
  whiteCross: cross,
  whiteCorners: firstLayer,
  middleLayer: twoLayers,
  yellowCross: s => twoLayers(s) && yellowUp(s, topEdges),
  yellowEdges: s => twoLayers(s) && allFit(s, topEdges),
  cornerPlaces: s =>
    twoLayers(s) &&
    allFit(s, topEdges) &&
    ['UFR', 'URB', 'UBL', 'ULF'].every(c => placed(s, c)),
  cornerTwists: s => core.isSolved(s),
};

function check(start: State): number {
  let state = start;
  let moves = 0;
  const steps = cube3.solveTeaching(start);
  steps.forEach((step, i) => {
    if (step.focus.length > 0) {
      expect(new Set(step.focus.map(s => core.geometry.stickers[s].piece)).size).toBe(1);
    }
    const all = [...step.prepare, ...step.moves];
    expect(all.length).toBeGreaterThan(0);
    state = core.apply(state, all);
    moves += all.length;
    const next = steps[i + 1];
    if (next?.stage !== step.stage) {
      if (!GOALS[step.stage](state)) {
        throw new Error(`${step.stage} aşaması tamamlanmadı: ${start.join('')}`);
      }
      if (next) {
        const { stages } = cube3;
        expect(stages.indexOf(next.stage)).toBeGreaterThan(stages.indexOf(step.stage));
      }
    }
  });
  expect(core.isSolved(state)).toBe(true);
  return moves;
}

test('1.000 rastgele küpü aşama aşama çözer', () => {
  const random = seededRandom(3003);
  const used = new Set<string>();
  const moves: number[] = [];
  for (let i = 0; i < 1000; i++) {
    const state = randomCube(random);
    moves.push(check(state));
    cube3.solveTeaching(state).forEach(s => used.add(s.text.key));
  }
  const mean = moves.reduce((a, b) => a + b, 0) / moves.length;
  console.info(`hamle: ort ${mean.toFixed(0)}, en çok ${Math.max(...moves)}`);
  // Yazılan her açıklama gerçekten kullanılıyor, kullanılan her açıklama da yazılmış.
  expect([...used].sort()).toEqual(
    Object.keys(tr.cube3.steps)
      .map(k => `cube3.steps.${k}`)
      .sort(),
  );
}, 120000);

test('küp başta nasıl tutulursa tutulsun çözer', () => {
  const state = randomCube(seededRandom(11));
  for (const turn of ['x', "x'", 'x2', 'z', "z'", "x y'", 'z2 y']) {
    check(core.apply(state, turn));
  }
});

test('hazır olan aşamaları atlar', () => {
  expect(cube3.solveTeaching(core.solved)).toEqual([]);
  // Beyaz altta tutulan, yalnızca son katı karışık küp.
  const held = core.apply(core.solved, 'x2');
  const stages = cube3.solveTeaching(core.apply(held, "R U R' U R U2 R'")).map(s => s.stage);
  expect(stages).not.toContain('whiteCross');
  expect(stages).not.toContain('middleLayer');
});

test('bütün aşamaların adı yazılmış', () => {
  expect(Object.keys(tr.cube3.stages)).toEqual(cube3.stages);
});
