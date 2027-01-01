import { seededRandom } from '../../src/engine/random';
import type { State } from '../../src/engine/types';
import tr from '../../src/i18n/tr.json';
import { validateCube3 } from '../../src/puzzles/cube3/validate';
import { COLOR_IDS } from '../../src/puzzles/shared/cubeFaces';
import { BIG_CUBES, randomBigCube } from './helpers';

const [WHITE, YELLOW] = [0, 3];
const CROSS = ['DF', 'DR', 'DB', 'DL'];
const LAYER = [...CROSS, 'DFR', 'DRB', 'DBL', 'DLF'];
const TWO = [...LAYER, 'FR', 'RB', 'BL', 'LF'];
const TOP = ['UF', 'UR', 'UB', 'UL'];
const EDGES = [...TOP, ...CROSS, 'FR', 'RB', 'BL', 'LF'];
const CORNERS = ['UFR', 'URB', 'UBL', 'ULF'];
const FACES = [...'URFDLB'];

/** Öğretici çözümün her adımını, anlatılanla karşılaştırarak yürütür. */
export function testTeaching(n: number, cubes: number, longest: number): void {
  const { cube, puzzle } = BIG_CUBES.find(c => c.n === n)!;
  const { core } = puzzle;
  const { slotStickers } = cube;
  const at = (s: State, slot: string) => slotStickers(slot).map(p => s[p]);
  const whole = (s: State, face: string, color = at(s, face)[0]) =>
    at(s, face).every(c => c === color);
  const joined = (s: State, slot: string) => {
    const own = at(s, slot);
    return own.every((c, i) => c === own[i - (i % (n - 2))]);
  };
  const fits = (s: State, ...slots: string[]) =>
    slots.every(slot => {
      const colors = at(s, slot);
      const each = colors.length / slot.length;
      return [...slot].every((face, k) =>
        colors.slice(k * each, (k + 1) * each).every(c => c === at(s, face)[0]),
      );
    });
  const issues = (s: State) => validateCube3(cube.toCube3(s)).map(i => i.key);
  const yellowUp = (s: State) => TOP.filter(slot => at(s, slot)[0] === YELLOW).length;
  const placed = (s: State, slot: string) =>
    [...slot].every(face => at(s, slot).includes(at(s, face)[0]));
  const reduced = (s: State) =>
    FACES.every(f => whole(s, f)) && EDGES.every(slot => joined(s, slot));

  const GOALS: Record<string, (s: State) => boolean> = {
    firstCenters: s => whole(s, 'U', YELLOW) && whole(s, 'D', WHITE),
    sideCenters: s => FACES.every(f => whole(s, f)),
    edgePairs: reduced,
    whiteCross: s => at(s, 'D')[0] === WHITE && fits(s, ...CROSS),
    whiteCorners: s => fits(s, ...LAYER),
    middleLayer: s => fits(s, ...TWO),
    flipParity: s => fits(s, ...TWO) && yellowUp(s) % 2 === 0,
    yellowCross: s => fits(s, ...TWO) && yellowUp(s) === 4,
    yellowEdges: s => fits(s, ...TWO, ...TOP),
    swapParity: s => fits(s, ...TWO, ...TOP) && issues(s).length === 0,
    cornerPlaces: s => fits(s, ...TWO, ...TOP) && CORNERS.every(slot => placed(s, slot)),
    cornerTwists: s => core.isSolved(s),
  };

  test(`${cubes} rastgele küpü aşama aşama çözer, anlatılan yerleşim doğrudur`, () => {
    const random = seededRandom(1999 + n);
    const used = new Set<string>();
    const stages = new Set<string>();
    const lengths: number[] = [];
    for (let i = 0; i < cubes; i++) {
      let state = randomBigCube(cube, random);
      let count = 0;
      let last = 0;
      const steps = puzzle.solveTeaching(state);
      steps.forEach((step, k) => {
        const name = step.text.key.replace('bigCubes.steps.', '');
        if (name !== step.text.key) {
          used.add(name);
        }
        const moves = [...step.prepare, ...step.moves];
        expect(moves.length).toBeGreaterThan(0);
        expect(step.focus).not.toContain(-1);
        const ready = core.apply(state, step.prepare);
        const next = core.apply(ready, step.moves);
        const color = COLOR_IDS.indexOf(step.text.params?.color as (typeof COLOR_IDS)[number]);
        const gain = step.text.params?.count as number;
        if (name.startsWith('center')) {
          expect(step.focus.length).toBeGreaterThan(0);
          expect(step.focus.every(p => state[p] === color)).toBe(true);
          const before = at(ready, 'U').filter(c => c === color).length;
          expect(at(next, 'U').filter(c => c === color)).toHaveLength(before + gain);
          expect(gain).toBeGreaterThan(0);
        } else if (name === 'holdSides' || name === 'nextCenter') {
          expect([at(ready, 'L')[0], at(ready, 'R')[0]].sort()).toEqual([WHITE, YELLOW]);
          expect(name === 'holdSides' || whole(ready, 'B')).toBe(true);
        } else if (name.startsWith('edge')) {
          expect(FACES.every(f => whole(next, f))).toBe(true);
          expect(name === 'edgeGather' || name === 'edgeSwap' || gain > 0).toBe(true);
        } else if (name === 'flipParity') {
          expect(yellowUp(ready) % 2).toBe(1);
          expect([at(ready, 'UF')[0] === YELLOW, at(next, 'UF')[0]]).toEqual([false, YELLOW]);
        } else if (name === 'swapParity') {
          expect(fits(ready, ...TWO, ...TOP)).toBe(true);
          expect(issues(ready)).toEqual(['issues.swappedPieces']);
        }

        state = next;
        count += moves.length;
        const stage = puzzle.stages.indexOf(step.stage);
        expect(stage).toBeGreaterThanOrEqual(last);
        last = stage;
        if (steps[k + 1]?.stage !== step.stage) {
          stages.add(step.stage);
          expect([step.stage, GOALS[step.stage](state)]).toEqual([step.stage, true]);
        }
      });
      expect(core.isSolved(state)).toBe(true);
      lengths.push(count);
    }
    const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    console.info(`hamle: ort ${mean.toFixed(0)}, en çok ${Math.max(...lengths)}`);
    expect(Math.max(...lengths)).toBeLessThan(longest);
    // Yazılan her adım metni kullanılır; parite yalnızca çift sayılı küplerde çıkar.
    const texts = Object.keys(tr.bigCubes.steps).filter(
      name => n % 2 === 0 || !name.endsWith('Parity'),
    );
    expect([...used].sort()).toEqual(texts.sort());
    expect([...stages].sort()).toEqual([...puzzle.stages].sort());
  }, 90000);

  test('çözülmüş ve toplanmış küplerde gereksiz adım yoktur', () => {
    expect(puzzle.solveTeaching(core.solved)).toEqual([]);
    expect(puzzle.solveTeaching(core.apply(core.solved, 'x y'))).toEqual([]);
    const steps = puzzle.solveTeaching(core.apply(core.solved, "R U F'"));
    expect(steps[0].stage).toBe('whiteCross');
  });
}
