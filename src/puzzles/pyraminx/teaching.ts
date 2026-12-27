import { parseAlgorithm, turnToken } from '../../engine/notation';
import type { State } from '../../engine/types';
import { all, TeachingRun, type Test } from '../shared/teachingRun';
import type { TeachingStep } from '../types';
import { COLOR_IDS, FACE, faceColors, pyraminxCore, slotStickers, type Vertex } from './core';
import { readTwist, tipMoves } from './solver';

export const PYRAMINX_STAGES = ['tips', 'centers', 'firstEdges', 'lastEdges'] as const;

export const ALGORITHMS = {
  /** Üstte solda duran kenarı ön yüzün altına indirir. */
  edgeLeft: "R U' R'",
  /** Aynısının aynadaki hali: kenar üstte sağdadır. */
  edgeRight: "L' U L",
  /** Üstteki üç kenarı birer sıra kaydırır. */
  shiftRight: "R U R' U R U R'",
  shiftLeft: "L' U' L U' L' U' L",
  /** Öndeki iki üst kenarı yerinde ters çevirir. */
  flip: "R' L R L' U L' U' L",
} as const;

const BOTTOM: readonly Vertex[] = ['L', 'R', 'B'];
const BOTTOM_EDGES = ['LR', 'LB', 'RB'];
const TOP_EDGES = ['UL', 'UR', 'UB'];
/** Piramidi çevirmenin ve sonra üst katı çevirmenin yolları, kısadan uzuna. */
const HOLDS = [[], ['y'], ["y'"]];
const SETUPS = HOLDS.flatMap(hold => [[], ['U'], ["U'"]].map(top => [...hold, ...top])).sort(
  (a, b) => a.length - b.length,
);

/** Parça, durduğu yüzlerin renklerini taşıyor mu? */
const inPlace =
  (slot: string): Test =>
  state => {
    const colors = faceColors(state);
    return slotStickers(slot).every(s => state[s] === colors[pyraminxCore.solved[s]]);
  };

/** `target` yerindeki kenar `source` yerine mi ait? Yönü önemli değildir. */
const belongs = (state: State, target: string, source: string): boolean => {
  const colors = faceColors(state);
  const own = slotStickers(target).map(s => state[s]);
  return slotStickers(source).every(s => own.includes(colors[pyraminxCore.solved[s]]));
};

function tips(run: TeachingRun): void {
  for (const move of tipMoves(run.state)) {
    run.step('tips', 'tip', [], move, slotStickers(move[0]));
  }
}

/** Alt yüzün rengi her çözümde başka olabilir; metinlerde adıyla geçer. */
const bottomColor = (state: State) => ({ color: COLOR_IDS[faceColors(state)[FACE.D]] });

function centers(run: TeachingRun): void {
  for (const v of BOTTOM) {
    const twist = readTwist(run.state, v, faceColors(run.state));
    if (twist !== 0) {
      const params = bottomColor(run.state);
      run.step('centers', 'center', [], turnToken(v, 3 - twist, 3), slotStickers(v), params);
    }
  }
}

function firstEdges(run: TeachingRun): void {
  const params = bottomColor(run.state);
  const done = (state: State) => BOTTOM_EDGES.filter(slot => inPlace(slot)(state)).length;
  run.repeat(all(BOTTOM_EDGES.map(inPlace)), () => {
    const now = done(run.state);
    const options = SETUPS.flatMap(prepare =>
      (['edgeLeft', 'edgeRight'] as const).map(name => ({ prepare, name })),
    );
    const next = options.find(
      ({ prepare, name }) =>
        done(run.after([...prepare, ...parseAlgorithm(ALGORITHMS[name])])) > now,
    );
    if (next) {
      const { prepare, name } = next;
      const from = slotStickers(name === 'edgeLeft' ? 'UL' : 'UR');
      run.step('firstEdges', name, prepare, ALGORITHMS[name], from, params);
      return;
    }
    // Üstte alt kata ait kenar kalmadı: yanlış duran biri yukarı alınır.
    const wrong = run.find(HOLDS, state => !inPlace('LR')(state))!;
    run.step('firstEdges', 'edgeOut', wrong, ALGORITHMS.edgeLeft, slotStickers('LR'), params);
  });
}

function lastEdges(run: TeachingRun): void {
  const twist = readTwist(run.state, 'U', faceColors(run.state));
  if (twist !== 0) {
    const turn = turnToken('U', 3 - twist, 3);
    run.step('lastEdges', 'topCenter', [], turn, slotStickers('U'));
  }
  if (TOP_EDGES.every(e => !belongs(run.state, e, e))) {
    const name = belongs(run.state, 'UL', 'UR') ? 'shiftRight' : 'shiftLeft';
    const from = slotStickers(name === 'shiftRight' ? 'UL' : 'UR');
    run.step('lastEdges', name, [], ALGORITHMS[name], from);
  }
  if (!pyraminxCore.isSolved(run.state)) {
    const hold = run.find(HOLDS, inPlace('UB'))!;
    run.step('lastEdges', 'flip', hold, ALGORITHMS.flip);
  }
}

export function solveTeachingPyraminx(state: State): TeachingStep[] {
  const run = new TeachingRun(pyraminxCore, state, 'pyraminx');
  tips(run);
  centers(run);
  firstEdges(run);
  lastEdges(run);
  return run.steps;
}

