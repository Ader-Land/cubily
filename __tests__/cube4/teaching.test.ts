import { seededRandom } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { cube4 } from '../../src/puzzles/cube4';
import { isReduced, readWings, slotStickers, toCube3, WINGS, PARTNER } from '../../src/puzzles/cube4/pieces';
import { COLOR_IDS } from '../../src/puzzles/shared/cubeFaces';
import { validateCube3 } from '../../src/puzzles/cube3/validate';
import { randomCube4 } from './helpers';

const { core } = cube4;
const [WHITE, YELLOW] = [0, 3];
const at = (s: State, slot: string) => slotStickers(slot).map(p => s[p]);
const whole = (s: State, face: string, color = at(s, face)[0]) => at(s, face).every(c => c === color);
const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
const fits = (s: State, ...slots: string[]) =>
  slots.every(slot => {
    const colors = at(s, slot);
    const each = colors.length / slot.length;
    return [...slot].every((face, k) =>
      colors.slice(k * each, (k + 1) * each).every(c => c === at(s, face)[0]),
    );
  });
const CROSS = ['DF', 'DR', 'DB', 'DL'];
const LAYER = [...CROSS, 'DFR', 'DRB', 'DBL', 'DLF'];
const TWO = [...LAYER, 'FR', 'RB', 'BL', 'LF'];
const TOP = ['UF', 'UR', 'UB', 'UL'];
const issues = (s: State) => validateCube3(toCube3(s)).map(i => i.key);
const yellowUp = (s: State) => TOP.filter(slot => at(s, slot)[0] === YELLOW).length;
const placed = (s: State, slot: string) =>
  [...slot].every(face => at(s, slot).includes(at(s, face)[0]));

const GOALS: Record<string, (s: State) => boolean> = {
  firstCenters: s => whole(s, 'U', YELLOW) && whole(s, 'D', WHITE),
  sideCenters: s => FACES.every(f => whole(s, f)),
  edgePairs: isReduced,
  whiteCross: s => at(s, 'D')[0] === WHITE && fits(s, ...CROSS),
  whiteCorners: s => fits(s, ...LAYER),
  middleLayer: s => fits(s, ...TWO),
  flipParity: s => fits(s, ...TWO) && yellowUp(s) % 2 === 0 && !issues(s).includes('issues.flippedEdge'),
  yellowCross: s => fits(s, ...TWO) && yellowUp(s) === 4,
  yellowEdges: s => fits(s, ...TWO, ...TOP),
  swapParity: s => fits(s, ...TWO, ...TOP) && issues(s).length === 0,
  cornerPlaces: s =>
    fits(s, ...TWO, ...TOP) && ['UFR', 'URB', 'UBL', 'ULF'].every(slot => placed(s, slot)),
  cornerTwists: s => core.isSolved(s),
};

test('400 rastgele küpü aşama aşama çözer, anlatılan yerleşim doğrudur', () => {
  const random = seededRandom(1999);
  const used = new Set<string>();
  const stages = new Set<string>();
  const lengths: number[] = [];
  for (let i = 0; i < 400; i++) {
    let state = randomCube4(random);
    let count = 0;
    let last = 0;
    const steps = cube4.solveTeaching(state);
    steps.forEach((step, n) => {
      const name = step.text.key.replace('cube4.steps.', '');
      if (name !== step.text.key) {
        used.add(name);
      }
      expect(step.focus).not.toContain(-1);
      const moves = [...step.prepare, ...step.moves];
      expect(moves.length).toBeGreaterThan(0);

      const ready = core.apply(state, step.prepare);
      const next = core.apply(ready, step.moves);
      const color = COLOR_IDS.indexOf(step.text.params?.color as (typeof COLOR_IDS)[number]);
      const colored = step.focus.map(p => state[p]);
      if (name.startsWith('center')) {
        const pieces = name.startsWith('centerPair') ? 2 : 1;
        expect(colored).toEqual(Array(pieces).fill(color));
        const before = at(ready, 'U').filter(c => c === color).length;
        expect(at(next, 'U').filter(c => c === color)).toHaveLength(before + pieces);
      } else if (name === 'holdSides' || name === 'nextCenter') {
        expect([at(ready, 'L')[0], at(ready, 'R')[0]].sort()).toEqual([WHITE, YELLOW]);
        // Renk, köşelerin gösterdiği sıraya uyar: sonunda bütün küp çözülür.
        expect(name === 'holdSides' || whole(ready, 'B')).toBe(true);
      } else if (name === 'edgePair') {
        const wings = readWings(state);
        const [a, b] = [0, 2].map(k => wings[WINGS.findIndex(w => w.includes(step.focus[k]))]!);
        expect(PARTNER[a]).toBe(b);
        // Öne bakan renkler aynıdır.
        const front = slotStickers('FL').slice(0, 2).concat(slotStickers('FR').slice(0, 2));
        const labels = core.apply(core.solved.map((_, s) => s), step.prepare);
        const facing = front.filter(s => step.focus.includes(labels[s])).map(s => ready[s]);
        expect(facing).toHaveLength(2);
        expect(facing[0]).toBe(facing[1]);
      } else if (name === 'flipParity') {
        expect(yellowUp(ready) % 2).toBe(1);
        expect(at(ready, 'UF')[0]).not.toBe(YELLOW);
        expect(at(next, 'UF')[0]).toBe(YELLOW);
      } else if (name === 'swapParity') {
        expect(fits(ready, ...TWO, ...TOP)).toBe(true);
        expect(issues(ready)).toEqual(['issues.swappedPieces']);
      }

      state = next;
      count += moves.length;
      const stage = cube4.stages.indexOf(step.stage);
      expect(stage).toBeGreaterThanOrEqual(last);
      last = stage;
      if (steps[n + 1]?.stage !== step.stage) {
        stages.add(step.stage);
        expect([step.stage, GOALS[step.stage](state)]).toEqual([step.stage, true]);
      }
    });
    expect(core.isSolved(state)).toBe(true);
    lengths.push(count);
  }
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  console.info(`hamle: ort ${mean.toFixed(0)}, en çok ${Math.max(...lengths)}`);
  expect([...used].sort()).toEqual(Object.keys(tr.cube4.steps).sort());
  expect([...stages].sort()).toEqual([...cube4.stages].sort());
}, 60000);

test('çözülmüş ve toplanmış küplerde gereksiz adım yoktur, aşamaların adı yazılmıştır', () => {
  expect(cube4.solveTeaching(core.solved)).toEqual([]);
  expect(cube4.solveTeaching(core.apply(core.solved, 'x y'))).toEqual([]);
  const steps = cube4.solveTeaching(core.apply(core.solved, "R U F'"));
  expect(steps[0].stage).toBe('whiteCross');
  expect(Object.keys(tr.cube4.stages)).toEqual([...cube4.stages]);
});

test('köşe algoritması en çok iki kez yapılınca tam iki doğru köşe görünür', () => {
  // Dersteki belirti: kenarlar yerinde, köşelerin sırası tek.
  const corners = ['UFR', 'URB', 'UBL', 'ULF'];
  const cycle = "U R U' L' U R' U' L";
  const edges = "R U R' U R U2 R' U";
  const right = (s: State) => corners.filter(slot => placed(s, slot)).length;
  const seen = new Set<string>();
  let frontier = [core.apply(core.solved, 'x2 Rw2 F2 U2 Rw2 R2 U2 F2 Rw2')];
  for (let depth = 0; depth < 3; depth++) {
    frontier = frontier.flatMap(s => ['', 'U', 'U2', "U'"].map(u => core.apply(s, `${u} ${edges}`)));
    for (const s of frontier.flatMap(x => ['', 'U', 'U2', "U'"].map(u => core.apply(x, u)))) {
      if (fits(s, ...TWO, ...TOP)) {
        const once = core.apply(s, cycle);
        expect([s, once, core.apply(once, cycle)].map(right)).toContain(2);
        seen.add(s.join());
      }
    }
  }
  expect(seen.size).toBeGreaterThan(5);
});
