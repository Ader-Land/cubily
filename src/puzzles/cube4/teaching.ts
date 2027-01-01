import { parseAlgorithm, turnToken } from '../../engine/notation';
import type { State } from '../../engine/types';
import { cube3Core } from '../cube3/core';
import {
  cornerPlaces,
  cornerTwists,
  holdWhiteDown,
  middleLayer,
  whiteCorners,
  whiteCross,
  yellowCross,
  yellowEdges,
} from '../cube3/teaching';
import { validateCube3 } from '../cube3/validate';
import { COLOR_IDS, FACE } from '../shared/cubeFaces';
import { TeachingRun } from '../shared/teachingRun';
import type { TeachingStep } from '../types';
import { cube4Core } from './core';
import { fromCube3, isReduced, PARTNER, readWings, slotStickers, toCube3, WINGS } from './pieces';

/** Önce merkezler ve kenarlar toplanır, sonra küp 3x3 gibi çözülür. */
export const CUBE4_STAGES = [
  'firstCenters',
  'sideCenters',
  'edgePairs',
  'whiteCross',
  'whiteCorners',
  'middleLayer',
  'flipParity',
  'yellowCross',
  'yellowEdges',
  'swapParity',
  'cornerPlaces',
  'cornerTwists',
] as const;

const WHITE = FACE.U;
const YELLOW = FACE.D;

/** Derslerde de kullanılan algoritmalar. */
export const ALGORITHMS = {
  /** Öndeki (ya da alttaki) yüzün sağ sütununu üste taşır, üsttekilerin kalanını korur. */
  pairFront: "Rw U2 Rw'",
  oneFront: "Rw U Rw'",
  pairBottom: 'Rw2 U2 Rw2',
  oneBottom: 'Rw2 U Rw2',
  /** Ön yüzün iki yanında aynı hizada duran eş yarımları birleştirir, başka kenarı ayırmaz. */
  edgePair: "Dw R F' U R' F Dw'",
  /** Üst öndeki kenarı yerinde ters çevirir. */
  flipParity: "Rw' U2 Lw F2 Lw' F2 Rw2 U2 Rw U2 Rw' U2 F2 Rw2 F2",
  /** Üst katın ön ve arka kenarlarının yerini değiştirir. */
  swapParity: 'Rw2 F2 U2 Rw2 R2 U2 F2 Rw2',
} as const;

const LABELS = cube4Core.solved.map((_, i) => i);
const turns = (name: string) => [0, 1, 3, 2].map(a => (a ? [turnToken(name, a, 4)] : []));
const byLength = (a: readonly string[], b: readonly string[]) => a.length - b.length;
const countOn = (state: State, face: string, color: number) =>
  slotStickers(face).filter(s => state[s] === color).length;
const isWhole = (state: State, face: string) =>
  countOn(state, face, state[slotStickers(face)[0]]) === 4;

// --- Merkezler ---

interface CenterMove {
  text: string;
  /** Taşınan parçaların geldiği yüz. */
  from: 'F' | 'D';
  algorithm: string;
  /** Parçaların hamleden önceki yerleri. */
  sources: readonly number[];
  /** Üst yüzün hamleden sonraki dört merkezinin hamleden önceki yerleri. */
  top: readonly number[];
}

const centerMove = (text: string, from: 'F' | 'D', algorithm: string): CenterMove => {
  const moved = cube4Core.apply(LABELS, parseAlgorithm(algorithm));
  const top = slotStickers('U').map(s => moved[s]);
  return { text, from, algorithm, top, sources: top.filter(s => slotStickers(from).includes(s)) };
};
const CENTER_MOVES: readonly CenterMove[] = [
  centerMove('centerPairFront', 'F', ALGORITHMS.pairFront),
  centerMove('centerOneFront', 'F', ALGORITHMS.oneFront),
  centerMove('centerPairBottom', 'D', ALGORITHMS.pairBottom),
  centerMove('centerOneBottom', 'D', ALGORITHMS.oneBottom),
];

/**
 * Üst yüzü `color` rengiyle tamamlar. `from`: bozulabilecek yüzler. `spins`: küpün, bitmiş
 * merkezleri kaybetmeden çevrilebildiği yönler.
 */
function fillTop(
  run: TeachingRun,
  stage: string,
  color: number,
  from: readonly string[],
  spins: readonly string[][],
): void {
  run.repeat(
    s => countOn(s, 'U', color) === 4,
    () => {
      const before = countOn(run.state, 'U', color);
      let best: { move: CenterMove; prepare: string[]; cost: number } | undefined;
      for (const move of CENTER_MOVES.filter(m => from.includes(m.from))) {
        for (const spin of spins) {
          for (const top of turns('U')) {
            for (const side of turns(move.from)) {
              const prepare = [...spin, ...top, ...side];
              const ready = run.after(prepare);
              const gain = move.top.filter(s => ready[s] === color).length - before;
              const cost = (prepare.length + 3) / gain;
              // Metinde anlatıldığı gibi, taşınan parçaların hepsi istenen renkte olmalı.
              if (gain === move.sources.length && (!best || cost < best.cost)) {
                best = { move, prepare, cost };
              }
            }
          }
        }
      }
      const { move, prepare } = best!;
      run.step(stage, move.text, prepare, move.algorithm, move.sources, {
        color: COLOR_IDS[color],
      });
    },
  );
}

const STRAIGHT = [[]];

function firstCenters(run: TeachingRun): void {
  const holds = [[], ['x'], ["x'"], ['z'], ["z'"], ['x2']];
  const count = holds.map(hold => countOn(run.after(hold), 'U', WHITE));
  const hold = holds[count.indexOf(Math.max(...count))];
  if (hold.length > 0) {
    run.step('firstCenters', 'holdWhiteUp', hold, '', slotStickers('U'));
  }
  fillTop(run, 'firstCenters', WHITE, ['F', 'D'], turns('y'));
  run.step('firstCenters', 'turnOver', ['x2'], '');
  fillTop(run, 'firstCenters', YELLOW, ['F'], turns('y'));
}

/** Sağında `right`, arkasında `back` rengi duran küpün üst rengi; köşelerdeki sıradan bellidir. */
function topColor(right: number, back: number): number {
  for (const tilt of ['', 'x', "x'", 'x2', 'z', "z'"]) {
    for (const spin of turns('y')) {
      const held = cube4Core.apply(cube4Core.solved, parseAlgorithm([tilt, ...spin].join(' ')));
      if (held[slotStickers('R')[0]] === right && held[slotStickers('B')[0]] === back) {
        return held[slotStickers('U')[0]];
      }
    }
  }
  throw new Error('Bu iki renk yan yana duramaz');
}

/** Beyaz ve sarı iki yanda dururken kalan dört merkez, üst yüzde sırayla yapılır. */
function sideCenters(run: TeachingRun): void {
  const colorAt = (face: string) => run.state[slotStickers(face)[0]];
  const sides = [FACE.R, FACE.F, FACE.L, FACE.B];
  const holds = [[], ['x'], ["x'"], ['x2']].map(roll => ['z', ...roll]);
  const choices = holds
    .flatMap(hold => sides.map(color => ({ hold, color })))
    .map(choice => ({ ...choice, count: countOn(run.after(choice.hold), 'U', choice.color) }))
    .sort((a, b) => b.count - a.count || byLength(a.hold, b.hold));
  const { hold, color } = choices[0];
  run.step('sideCenters', 'holdSides', hold, '', [], { color: COLOR_IDS[color] });
  fillTop(run, 'sideCenters', color, ['F', 'D'], [[], ['y2']]);
  for (const from of [['F', 'D'], ['F']]) {
    const next = topColor(colorAt('R'), colorAt('U'));
    run.step('sideCenters', 'nextCenter', ['x'], '', [], { color: COLOR_IDS[next] });
    fillTop(run, 'sideCenters', next, from, STRAIGHT);
  }
}

// --- Kenarlar ---

const OUTER_TURNS = ['U', 'R', 'F', 'D', 'L', 'B'].flatMap(name => turns(name).slice(1).flat());
const wingAt = (s: number) => WINGS.findIndex(w => w.includes(s));
/** Ön yüzün sol ve sağ kenarındaki yarımlar: üstteki çift, alttaki çift. */
const FRONT_ROWS = (() => {
  const inFront = (slot: string) =>
    slotStickers(slot)
      .slice(0, 2)
      .sort((a, b) => a - b);
  const [left, right] = [inFront('FL'), inFront('FR')];
  return left.map((s, row) => [s, right[row]] as const);
})();

/** İki yarımı ön yüzün iki yanında aynı hizaya getiren en kısa yollar: `önceki[a * 24 + b]`. */
const routes = (() => {
  let found: Map<number, readonly string[]> | undefined;
  return () => {
    if (found) {
      return found;
    }
    found = new Map();
    const moves = OUTER_TURNS.map(token => {
      const { source } = cube4Core.turn(token);
      // Geri geri gidilir: hamleden sonra `i` yerinde olan, önce `from[i]` yerindeydi.
      return { token, from: WINGS.map(w => wingAt(source[w[0]])) };
    });
    let frontier = FRONT_ROWS.flatMap(([a, b]) => [
      wingAt(a) * 24 + wingAt(b),
      wingAt(b) * 24 + wingAt(a),
    ]);
    frontier.forEach(key => found!.set(key, []));
    while (frontier.length > 0) {
      const next: number[] = [];
      for (const key of frontier) {
        for (const { token, from } of moves) {
          const previous = from[Math.floor(key / 24)] * 24 + from[key % 24];
          if (!found.has(previous)) {
            found.set(previous, [token, ...found.get(key)!]);
            next.push(previous);
          }
        }
      }
      frontier = next;
    }
    return found;
  };
})();

function edgePairs(run: TeachingRun): void {
  run.repeat(isReduced, () => {
    const wings = readWings(run.state);
    const apart = wings.flatMap((w, a) => {
      const b = wings.indexOf(PARTNER[w!]);
      return a < b && b !== PARTNER[a] ? [routes().get(a * 24 + b)!] : [];
    });
    const prepare = [...apart].sort(byLength)[0];
    const ready = readWings(run.after(prepare));
    const row = FRONT_ROWS.find(([a, b]) => ready[wingAt(a)] === PARTNER[ready[wingAt(b)]!])!;
    run.step(
      'edgePairs',
      'edgePair',
      prepare,
      ALGORITHMS.edgePair,
      row.flatMap(s => WINGS[wingAt(s)]),
    );
  });
}

// --- 3x3 gibi ---

/** 3x3'ün aşamalarını bu küpte yapar. `stage` verilirse adımlar o aşamaya yazılır. */
function asCube3(run: TeachingRun, play: (inner: TeachingRun) => void, stage?: string): void {
  const inner = new TeachingRun(cube3Core, toCube3(run.state), 'cube3');
  play(inner);
  for (const step of inner.steps) {
    run.add({ ...step, ...(stage && { stage }), focus: fromCube3(step.focus) });
  }
}

const hasIssue = (run: TeachingRun, key: string) =>
  validateCube3(toCube3(run.state)).some(issue => issue.key === key);

export function solveTeachingCube4(state: State): TeachingStep[] {
  if (cube4Core.isSolved(state)) {
    return [];
  }
  const run = new TeachingRun(cube4Core, state, 'cube4');
  if (!['U', 'R', 'F', 'D', 'L', 'B'].every(face => isWhole(state, face))) {
    firstCenters(run);
    sideCenters(run);
  }
  edgePairs(run);
  asCube3(run, inner => {
    holdWhiteDown(inner);
    whiteCross(inner);
    whiteCorners(inner);
    middleLayer(inner);
  });
  if (hasIssue(run, 'issues.flippedEdge')) {
    const [top] = slotStickers('UF');
    const prepare = run.find(turns('U'), s => s[top] !== YELLOW)!;
    run.step('flipParity', 'flipParity', prepare, ALGORITHMS.flipParity, slotStickers('UF'));
  }
  asCube3(run, yellowCross);
  asCube3(run, yellowEdges);
  if (hasIssue(run, 'issues.swappedPieces')) {
    run.step('swapParity', 'swapParity', [], ALGORITHMS.swapParity, [
      ...slotStickers('UF'),
      ...slotStickers('UB'),
    ]);
    asCube3(run, yellowEdges, 'swapParity');
  }
  asCube3(run, cornerPlaces);
  asCube3(run, cornerTwists);
  return run.steps;
}
