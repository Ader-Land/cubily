import { parseAlgorithm } from '../../engine/notation';
import type { State } from '../../engine/types';
import { FACE } from '../shared/cubeFaces';
import { all, TeachingRun, type Test } from '../shared/teachingRun';
import type { TeachingStep } from '../types';
import { CENTERS, skewbCore, slotStickers } from './core';

export const SKEWB_STAGES = ['whiteCorners', 'topCorners', 'centers'] as const;

const WHITE = FACE.U;
const YELLOW = FACE.D;

/**
 * Beyaz köşeyi sağ ön alta getiren yollar. `from`: köşenin durduğu yer, ilk harf beyazın
 * baktığı yüzdür. Hiçbiri diğer üç alt köşeyi ve alttaki merkezi bozmaz.
 */
export const CORNER_CASES = {
  leftSide: { from: 'LUF', moves: "R'" },
  backSide: { from: 'BUR', moves: 'R' },
  leftFront: { from: 'FUL', moves: "F R' F'" },
  backRight: { from: 'RUB', moves: "B' R B" },
  leftUp: { from: 'UFL', moves: "R B' R B" },
  backUp: { from: 'UBR', moves: "R' F R' F'" },
  twistedFront: { from: 'FDR', moves: "R' B' R B" },
  twistedRight: { from: 'RDF', moves: "R F R' F'" },
} as const;
type CornerCase = keyof typeof CORNER_CASES;
const CASES = Object.keys(CORNER_CASES) as CornerCase[];

/** Üstteki dört köşeyi birer adım döndüren dörtlü. */
const FOUR = "R' F R F'";
export const ALGORITHMS = {
  cornerOut: 'R',
  four: FOUR,
  /** Aynı dörtlü önce sağ önde, sonra tam karşısında: üst -> ön -> arka -> üst. */
  centerCycle: `${FOUR} L' B L B'`,
  /** Dörtlü üç kez: üst ile ön, sağ ile sol yer değiştirir, arka yerinde kalır. */
  centerSwap: `${FOUR} ${FOUR} ${FOUR}`,
} as const;

const HOLDS = [[], ['y'], ["y'"], ['y2']];
const WHITE_DOWN = [[], ['x2'], ['x'], ["x'"], ['z'], ["z'"]];
/** Alt köşeler ve üstteki karşılıkları, küpün çevresinde sırayla. */
const BOTTOM = ['DFR', 'DRB', 'DBL', 'DLF'].map(slotStickers);
const TOP = ['UFR', 'URB', 'UBL', 'ULF'].map(slotStickers);

/** Alttaki köşelerden birini esas alınca yerinde duran köşe sayısı; en iyi seçim. */
function placedBelow(state: State): number {
  const down = BOTTOM.map(([white]) => state[white] === WHITE);
  const fits = BOTTOM.map((_, base) => {
    if (!down[base]) {
      return 0;
    }
    // Beyazın çevresindeki dört renk hep aynı sıradadır: esas köşeden başlayıp sayılır.
    const around = sidesFrom(state, base);
    return BOTTOM.filter(
      ([, left, right], i) =>
        down[i] && state[left] === around[i] && state[right] === around[(i + 1) % 4],
    ).length;
  });
  return Math.max(...fits);
}

/** Ön, sağ, arka ve sol yüzün rengi; `base` köşesi yerinde sayılır. */
function sidesFrom(state: State, base: number): number[] {
  const [, left, right] = BOTTOM[base];
  const colors = Array<number>(4);
  colors[base] = state[left];
  colors[(base + 1) % 4] = state[right];
  colors[(base + 2) % 4] = (state[left] + 3) % 6;
  colors[(base + 3) % 4] = (state[right] + 3) % 6;
  return colors;
}

const yellowUp: Test = state => TOP.every(([up]) => state[up] === YELLOW);

function whiteCorners(run: TeachingRun): void {
  const hold = run.find(WHITE_DOWN, s => s[CENTERS[FACE.D]] === WHITE)!;
  if (hold.length > 0) {
    run.step('whiteCorners', 'holdWhiteDown', hold, '', [CENTERS[FACE.D]]);
  }
  run.repeat(
    state => placedBelow(state) === 4,
    () => {
      const placed = placedBelow(run.state);
      const options = HOLDS.flatMap(prepare => CASES.map(name => ({ prepare, name })))
        .map(o => ({ ...o, moves: parseAlgorithm(CORNER_CASES[o.name].moves) }))
        .filter(({ prepare, moves }) => placedBelow(run.after([...prepare, ...moves])) > placed)
        .sort((a, b) => a.prepare.length + a.moves.length - b.prepare.length - b.moves.length);
      if (options.length > 0) {
        const [{ prepare, name }] = options;
        const { from, moves } = CORNER_CASES[name];
        run.step('whiteCorners', name, prepare, moves, slotStickers(from));
        return;
      }
      // Geriye kalan beyaz köşeler altta, birbirinin yerinde: biri yukarı alınır.
      const out = parseAlgorithm(ALGORITHMS.cornerOut);
      const prepare = run.find(HOLDS, state => {
        const white = BOTTOM[0].some(s => state[s] === WHITE);
        return white && placedBelow(skewbCore.apply(state, out)) === placed;
      })!;
      run.step('whiteCorners', 'cornerOut', prepare, ALGORITHMS.cornerOut, slotStickers('DFR'));
    },
  );
}

function topCorners(run: TeachingRun): void {
  const four = parseAlgorithm(ALGORITHMS.four);
  const [front] = slotStickers('FUR');
  run.repeat(yellowUp, () => {
    const last = run.find(HOLDS, state => yellowUp(skewbCore.apply(state, four)));
    if (last) {
      run.step('topCorners', 'fourSideways', last, ALGORITHMS.four);
    } else {
      // İki köşe yanlış: dörtlü bir kez yapılınca dördü de yana döner.
      const prepare = run.find(HOLDS, state => state[front] === YELLOW)!;
      run.step('topCorners', 'twoSideways', prepare, ALGORITHMS.four, slotStickers('UFR'));
    }
  });
}

/**
 * Üstteki merkez ait olduğu yüze iner. Karşısındaki merkez doğruysa onu yerinden etmeyen
 * yol seçilir; yoksa iki merkez birbirini sürekli yerinden eder.
 */
function centers(run: TeachingRun): void {
  const top = CENTERS[FACE.U];
  const front = CENTERS[FACE.F];
  const home = (state: State) => sidesFrom(state, 0)[0];
  const frontWrong: Test = state => state[front] !== home(state);
  const backWrong: Test = state => state[CENTERS[FACE.B]] !== sidesFrom(state, 0)[2];
  run.repeat(
    state => skewbCore.isSolved(state),
    () => {
      if (run.state[top] === YELLOW) {
        const prepare = run.find(HOLDS, all([frontWrong, backWrong])) ?? run.find(HOLDS, frontWrong)!;
        run.step('centers', 'centerUp', prepare, ALGORITHMS.centerCycle, [front]);
        return;
      }
      const prepare = run.find(HOLDS, state => state[top] === home(state))!;
      const name = backWrong(run.after(prepare)) ? 'centerCycle' : 'centerSwap';
      run.step('centers', name, prepare, ALGORITHMS[name], [top]);
    },
  );
}

export function solveTeachingSkewb(state: State): TeachingStep[] {
  if (skewbCore.isSolved(state)) {
    return [];
  }
  const run = new TeachingRun(skewbCore, state, 'skewb');
  whiteCorners(run);
  topCorners(run);
  centers(run);
  return run.steps;
}
