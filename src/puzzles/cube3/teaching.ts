import { parseAlgorithm, turnToken } from '../../engine/notation';
import type { State } from '../../engine/types';
import type { TeachingStep } from '../types';
import { CENTERS, CORNERS, cubieMove, EDGES, slotStickers } from './cubies';
import { FACE } from '../shared/cubeFaces';
import { cube3Core } from './core';

export const CUBE3_STAGES = [
  'whiteCross',
  'whiteCorners',
  'middleLayer',
  'yellowCross',
  'yellowEdges',
  'cornerPlaces',
  'cornerTwists',
] as const;

const WHITE = FACE.U;
const YELLOW = FACE.D;

/** Derslerde de kullanılan algoritmalar. */
export const ALGORITHMS = {
  cornerRight: "R U R'",
  cornerFront: "F' U' F",
  cornerTop: "R U2 R' U' R U R'",
  edgeRight: "U R U' R' U' F' U F",
  edgeLeft: "U' L' U L U F U' F'",
  yellowCross: "F R U R' U' F'",
  yellowEdges: "R U R' U R U2 R' U",
  cornerCycle: "U R U' L' U R' U' L",
  cornerTwist: "R' D' R D",
} as const;

/** Hiçbir aşama bu kadar adım sürmez; sürerse çözücüde hata vardır. */
const MAX_STEPS_PER_STAGE = 24;

const center = (state: State, face: number) => state[CENTERS[face]];
const turns = (name: string, amount: number) => (amount ? [turnToken(name, amount, 4)] : []);

const byLength = (a: string[], b: string[]) => a.length - b.length;
const QUARTERS = [0, 1, 3, 2];
const U_TURNS = QUARTERS.map(u => turns('U', u));
const Y_TURNS = QUARTERS.map(y => turns('y', y));
/** Küpü yana çevirip üst katı döndürerek ulaşılabilen 16 duruş, kısadan uzuna. */
const U_AND_Y_TURNS = Y_TURNS.flatMap(y => U_TURNS.map(u => [...y, ...u])).sort(byLength);

type Test = (state: State) => boolean;

/** Küpü adım adım çözerken yapılanları yazar. Metinler `id` bölümünden okunur. */
export class TeachingRun {
  state: State;
  readonly steps: TeachingStep[] = [];
  private readonly id: string;

  constructor(state: State, id: string) {
    this.state = state;
    this.id = id;
  }

  /** Şartı sağlayan en kısa hazırlığı bulur. */
  find(options: readonly string[][], test: Test): string[] | undefined {
    return options.find(option => test(cube3Core.apply(this.state, option)));
  }

  step(
    stage: string,
    text: string,
    prepare: string[],
    algorithm: string,
    target?: string,
    params?: Record<string, number>,
  ): void {
    const ready = cube3Core.apply(this.state, prepare);
    const moves = parseAlgorithm(algorithm);
    this.steps.push({
      stage,
      text: { key: `${this.id}.steps.${text}`, ...(params && { params }) },
      prepare,
      moves,
      focus: target ? this.locate(slotStickers(target).map(s => ready[s])) : [],
    });
    this.state = cube3Core.apply(ready, moves);
  }

  /** Küp verilen yöne çevrilmiş olarak başlıyorsa, çevirmeyi ilk adım olarak yazar. */
  holdFirst(stage: string, text: string, hold: string[], target: string): void {
    this.state = cube3Core.apply(this.state, cube3Core.invert(hold));
    this.step(stage, text, hold, '', target);
  }

  /** Verilen renklerdeki parçanın şu an bulunduğu yer. */
  private locate(colors: readonly number[]): readonly number[] {
    const wanted = [...colors].sort().join();
    return [...CORNERS, ...EDGES].find(
      slot => slot.map(s => this.state[s]).sort().join() === wanted,
    )!;
  }

  repeat(done: Test, next: () => void): void {
    for (let i = 0; !done(this.state); i++) {
      if (i === MAX_STEPS_PER_STAGE) {
        throw new Error('Öğretici çözüm ilerlemiyor');
      }
      next();
    }
  }
}

/** `slot` içindeki parça, bulunduğu yüzlerin merkezleriyle aynı renkte mi? */
function fits(slot: string): Test {
  const places = slotStickers(slot);
  const faces = places.map(s => cube3Core.geometry.stickers[s].face);
  return state => places.every((s, i) => state[s] === center(state, faces[i]));
}

const all =
  (tests: readonly Test[]): Test =>
  state =>
    tests.every(test => test(state));

const [UF_U, UF_F] = slotStickers('UF');
const [UFR_U, UFR_F, UFR_R] = slotStickers('UFR');
const TOP_EDGES = ['UB', 'UR', 'UF', 'UL'].map(slot => slotStickers(slot)[0]);
const TOP_CORNERS = ['UFR', 'URB', 'UBL', 'ULF'];
const SIDES = ['F', 'R', 'B', 'L'];

/** Çözülmüş ya da bozuk, doğrulanmış her küpü başlangıç yöntemiyle çözer. */
export function solveTeachingCube3(state: State): TeachingStep[] {
  const run = new TeachingRun(state, 'cube3');
  if (cube3Core.isSolved(state)) {
    return [];
  }
  holdWhiteDown(run);
  whiteCross(run);
  whiteCorners(run);
  middleLayer(run);
  yellowCross(run);
  yellowEdges(run);
  cornerPlaces(run);
  cornerTwists(run);
  return run.steps;
}

function holdWhiteDown(run: TeachingRun): void {
  const options = [[], ['x2'], ['x'], ["x'"], ['z'], ["z'"]];
  const prepare = run.find(options, s => center(s, FACE.D) === WHITE)!;
  if (prepare.length > 0) {
    run.step('whiteCross', 'holdWhiteDown', prepare, '');
  }
}

/** Önce sarı merkezin çevresine beyaz kenarları dizer (papatya), sonra yerlerine indirir. */
function whiteCross(run: TeachingRun): void {
  const crossDone = all(SIDES.map(f => fits(`D${f}`)));
  if (crossDone(run.state)) {
    return;
  }
  const petalFree: Test = s => s[UF_U] !== WHITE;
  const whiteAt = (slot: string): Test => {
    const [first] = slotStickers(slot);
    return s => s[first] === WHITE && petalFree(s);
  };
  // İlk harf, beyaz çıkartmanın baktığı yüzdür.
  const cases = [
    { slot: 'RF', text: 'petalFromRight', moves: "F'" },
    { slot: 'LF', text: 'petalFromLeft', moves: 'F' },
    { slot: 'DF', text: 'petalFromBottom', moves: 'F2' },
    { slot: 'FU', text: 'petalFlippedTop', moves: 'F' },
    { slot: 'FD', text: 'petalFlippedBottom', moves: 'F' },
  ];
  run.repeat(
    s => TOP_EDGES.every(e => s[e] === WHITE),
    () => {
      for (const { slot, text, moves } of cases) {
        const prepare = run.find(U_AND_Y_TURNS, whiteAt(slot));
        if (prepare) {
          run.step('whiteCross', text, prepare, moves, slot);
          return;
        }
      }
      throw new Error('Beyaz kenar bulunamadı');
    },
  );
  run.repeat(crossDone, () => {
    const prepare = run.find(
      U_AND_Y_TURNS,
      s => s[UF_U] === WHITE && s[UF_F] === center(s, FACE.F),
    )!;
    run.step('whiteCross', 'petalDown', prepare, 'F2', 'UF');
  });
}

export function whiteCorners(run: TeachingRun): void {
  const cornerFits = fits('DFR');
  /** Üstteki köşe, tam altındaki boş yere mi ait? */
  const aboveHome: Test = s => {
    const colors = [s[UFR_U], s[UFR_F], s[UFR_R]];
    return [WHITE, center(s, FACE.F), center(s, FACE.R)].every(c => colors.includes(c));
  };
  run.repeat(all(['DFR', 'DRB', 'DBL', 'DLF'].map(fits)), () => {
    const prepare = run.find(U_AND_Y_TURNS, aboveHome);
    if (!prepare) {
      const stuck = slotStickers('DFR');
      const turn = run.find(
        Y_TURNS,
        s => stuck.some(p => s[p] === WHITE) && !cornerFits(s),
      )!;
      run.step('whiteCorners', 'cornerOut', turn, ALGORITHMS.cornerRight, 'DFR');
      return;
    }
    const ready = cube3Core.apply(run.state, prepare);
    if (ready[UFR_R] === WHITE) {
      run.step('whiteCorners', 'cornerRight', prepare, ALGORITHMS.cornerRight, 'UFR');
    } else if (ready[UFR_F] === WHITE) {
      run.step('whiteCorners', 'cornerFront', prepare, ALGORITHMS.cornerFront, 'UFR');
    } else {
      run.step('whiteCorners', 'cornerTop', prepare, ALGORITHMS.cornerTop, 'UFR');
    }
  });
}

function middleLayer(run: TeachingRun): void {
  const edgeFits = fits('FR');
  const goesTo =
    (side: number): Test =>
    s =>
      s[UF_F] === center(s, FACE.F) && s[UF_U] === center(s, side);
  run.repeat(all(['FR', 'RB', 'BL', 'LF'].map(fits)), () => {
    const prepare = run.find(U_AND_Y_TURNS, s => goesTo(FACE.R)(s) || goesTo(FACE.L)(s));
    if (!prepare) {
      const stuck = slotStickers('FR');
      const turn = run.find(
        Y_TURNS,
        s => stuck.every(p => s[p] !== YELLOW) && !edgeFits(s),
      )!;
      run.step('middleLayer', 'edgeOut', turn, ALGORITHMS.edgeRight, 'FR');
    } else if (goesTo(FACE.R)(cube3Core.apply(run.state, prepare))) {
      run.step('middleLayer', 'edgeRight', prepare, ALGORITHMS.edgeRight, 'UF');
    } else {
      run.step('middleLayer', 'edgeLeft', prepare, ALGORITHMS.edgeLeft, 'UF');
    }
  });
}

function yellowCross(run: TeachingRun): void {
  const [back, right, front, left] = TOP_EDGES;
  const yellow = (s: State, ...places: number[]) => places.every(p => s[p] === YELLOW);
  run.repeat(
    s => yellow(s, back, right, front, left),
    () => {
      const line = run.find(U_TURNS, s => yellow(s, left, right));
      const corner = run.find(U_TURNS, s => yellow(s, left, back));
      const text = line ? 'crossLine' : corner ? 'crossCorner' : 'crossDot';
      run.step('yellowCross', text, line ?? corner ?? [], ALGORITHMS.yellowCross);
    },
  );
}

function yellowEdges(run: TeachingRun): void {
  const edge = Object.fromEntries(SIDES.map(f => [f, fits(`U${f}`)]));
  const done = all(Object.values(edge));
  run.repeat(done, () => {
    const align = run.find(U_TURNS, done);
    if (align) {
      run.step('yellowEdges', 'edgesAlign', align, '');
      return;
    }
    const neighbours = run.find(U_AND_Y_TURNS, s => edge.B(s) && edge.R(s));
    if (neighbours) {
      run.step('yellowEdges', 'edgesNeighbours', neighbours, ALGORITHMS.yellowEdges);
    } else {
      const opposite = run.find(U_AND_Y_TURNS, s => edge.F(s) && edge.B(s))!;
      run.step('yellowEdges', 'edgesOpposite', opposite, ALGORITHMS.yellowEdges);
    }
  });
}

/** Köşe, yönü yanlış olsa da doğru yerde mi? */
function cornerInPlace(slot: string): Test {
  const places = slotStickers(slot);
  const faces = places.map(s => cube3Core.geometry.stickers[s].face);
  return state => {
    const colors = places.map(s => state[s]);
    return faces.every(f => colors.includes(center(state, f)));
  };
}

/** `freeTop`: üst katta korunacak kenar yoktur (2x2), köşeler üst kat çevrilerek de hizalanabilir. */
export function cornerPlaces(run: TeachingRun, freeTop = false): void {
  const inPlace = TOP_CORNERS.map(cornerInPlace);
  const onlyFirst: Test = s => inPlace[0](s) && !inPlace.slice(1).some(test => test(s));
  const done = all(inPlace);
  run.repeat(done, () => {
    const align = freeTop && run.find(U_TURNS, done);
    if (align) {
      run.step('cornerPlaces', 'cornersAlign', align, '');
      return;
    }
    const prepare = run.find(freeTop ? U_AND_Y_TURNS : Y_TURNS, onlyFirst);
    if (prepare) {
      run.step('cornerPlaces', 'cornersOneRight', prepare, ALGORITHMS.cornerCycle, 'UFR');
    } else {
      run.step('cornerPlaces', 'cornersNoneRight', [], ALGORITHMS.cornerCycle);
    }
  });
}

export function cornerTwists(run: TeachingRun): void {
  const tops = TOP_CORNERS.map(slot => slotStickers(slot)[0]);
  run.repeat(
    s => tops.every(p => s[p] === YELLOW),
    () => {
      const prepare = run.find(U_TURNS, s => s[UFR_U] !== YELLOW)!;
      const ready = cube3Core.apply(run.state, prepare);
      // Köşe, algoritmanın iki tekrarında bir adım döner.
      const times = ready[UFR_R] === YELLOW ? TWIST_IF_RIGHT : 6 - TWIST_IF_RIGHT;
      const algorithm = Array(times).fill(ALGORITHMS.cornerTwist).join(' ');
      run.step('cornerTwists', 'cornerTwist', prepare, algorithm, 'UFR', { times });
    },
  );
  const align = run.find(U_TURNS, all(TOP_CORNERS.map(fits)))!;
  if (align.length > 0) {
    run.step('cornerTwists', 'finish', align, '');
  }
}

/** Sarısı sağa bakan köşeyi düzeltmek için gereken tekrar; yönü küpün kendisinden hesaplanır. */
const TWIST_IF_RIGHT = (() => {
  const corner = CORNERS.findIndex(c => c.includes(UFR_U));
  const twice = parseAlgorithm(`${ALGORITHMS.cornerTwist} ${ALGORITHMS.cornerTwist}`);
  let slot = corner;
  let place = CORNERS[corner].indexOf(UFR_R);
  for (const token of twice) {
    const move = cubieMove(token);
    const next = move.cornerFrom.indexOf(slot);
    place = (place + move.cornerTurn[next]) % 3;
    slot = next;
  }
  return CORNERS[slot][place] === UFR_U ? 2 : 4;
})();
