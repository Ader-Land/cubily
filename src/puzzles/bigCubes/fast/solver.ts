import { parseAlgorithm, parseToken, turnToken } from '../../../engine/notation';
import type { State } from '../../../engine/types';
import {
  prepareFast as prepareCube3,
  solveInSteps as solveCube3InSteps,
} from '../../cube3/fast/solver';
import { validateCube3 } from '../../cube3/validate';
import { permutationParity } from '../../shared/permutations';
import { runInSlices } from '../../shared/slices';
import type { BigCube } from '../cube';
import { wingSwap } from '../edges';
import { PARITY } from '../teaching';
import { type CenterLimits, createCenterSearch, type Node, tokensTo } from './centerSearch';
import { createEdgeSearch, type EdgeLimits } from './edgeSearch';

export interface FastLimits {
  centers: CenterLimits;
  edges: EdgeLimits;
}

const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
/** Orta katmanlar, yönünü aldıkları yüzle. */
const MIDDLES: Readonly<Record<string, string>> = { E: 'D', M: 'L', S: 'F' };
/** İlk renk çifti hep dikey eksende toplanır; üç eksen, küp bu üç biçimde tutularak denenir. */
const HOLDS = ['', 'x', 'z'];

/**
 * Kısa çözüm: merkezler, kenarlar ve kalan 3x3. En kısası değildir; her uzunlukta en iyi
 * birkaç durumu tutarak ilerler, bu yüzden hazır tablo istemez.
 */
export function createFastSolver(cube: BigCube, limits: FastLimits) {
  const { core, fixedCenters, centerOrbits, slotStickers } = cube;
  const centers = FACES.map(slotStickers);
  const colorsIn = (state: State) => centers.map(own => state[own[Math.floor(own.length / 2)]]);
  /** Renklerin yüzlere yerleşebileceği 24 yol. */
  const layouts = ['', 'x', "x'", 'x2', 'z', "z'"].flatMap(tilt =>
    ['', 'y', "y'", 'y2'].map(spin => colorsIn(core.apply(core.solved, `${tilt} ${spin}`))),
  );

  const searches = { centers: createCenterSearch(cube), edges: createEdgeSearch(cube) };

  /** Küp `rotation` ile çevrilmişken yazılan hamlelerin, çevrilmemiş küpteki karşılığı. */
  function unrotated(tokens: readonly string[], rotation: string): string[] {
    const from = colorsIn(core.apply(core.solved, rotation)).map(color => FACES[color]);
    return tokens.map(token => {
      const { name, count } = parseToken(token);
      const face = name.replace(/[^URFDLBMES]/g, '');
      const now = from[FACES.indexOf(MIDDLES[face] ?? face)];
      if (!MIDDLES[face]) {
        return turnToken(name.replace(face, now), (count + 4) % 4, 4);
      }
      const middle = Object.keys(MIDDLES).find(m => {
        const at = FACES.indexOf(MIDDLES[m]);
        return at % 3 === FACES.indexOf(now) % 3;
      })!;
      const same = MIDDLES[middle] === now;
      return turnToken(middle, ((same ? count : -count) + 4) % 4, 4);
    });
  }

  function* solveCenters(state: State): Generator<void, string[]> {
    const search = searches.centers;
    /** Başlangıçlar: çevrilmiş küp ve her yüze gelecek renk. */
    const starts = HOLDS.flatMap(rotation => {
      const held = core.apply(state, rotation);
      const faces = fixedCenters
        ? [colorsIn(held)]
        : [0, 1, 2].map(axis => layouts.find(layout => layout[0] % 3 === axis)!);
      return faces.map(own => ({ rotation, held, faces: own }));
    });
    const masksOf = (held: State, colors: readonly number[]) =>
      centerOrbits.map(orbit =>
        orbit.reduce((mask, s, i) => mask + (colors.includes(held[s]) ? 2 ** i : 0), 0),
      );
    const parity = cube.wingLevels.reduce((sum, _, level) => {
      const wings = cube.readWings(state, level).map(w => w!);
      return sum + permutationParity(wings) * 2 ** level;
    }, 0);
    const wanted = (stage: number, faces: readonly number[]) =>
      [[0, 3], [1, 4], [0, 1, 2]][stage].map(face => faces[face]);

    let nodes: Node[] = starts.map(({ held, faces }, start) => ({
      tokens: [],
      length: 0,
      start,
      masks: masksOf(held, wanted(0, faces)),
      parity,
    }));
    for (let stage = 0; ; stage++) {
      const node = yield* search.search(stage, nodes, limits.centers);
      const { rotation, held, faces } = starts[node.start];
      const path = tokensTo(node);
      if (stage === 2) {
        const tokens = unrotated(path, rotation);
        return node.parity === 0 ? tokens : [...tokens, ...parseAlgorithm(wingSwap(node.parity))];
      }
      const now = core.apply(held, path);
      // Sabit merkez yoksa kalan eksenler ya da karşılıklı yüzler birbiriyle değişebilir.
      const choices = fixedCenters
        ? [faces]
        : layouts.filter(layout =>
            [0, 1, 2].slice(0, stage + 1).every(axis => layout[axis] % 3 === faces[axis] % 3),
          );
      nodes = choices.map(own => ({
        ...node,
        start: starts.push({ rotation, held, faces: own }) - 1,
        masks: masksOf(now, wanted(stage + 1, own)),
      }));
      yield;
    }
  }

  function* solve(state: State): Generator<void, string[]> {
    if (core.isSolved(state)) {
      return [];
    }
    yield;
    const start = yield* solveCenters(state);
    const centered = core.apply(state, start);
    const isCube3 = (tokens: readonly string[]) =>
      validateCube3(cube.toCube3(core.apply(centered, tokens))).length === 0;
    const paired = yield* searches.edges.search(centered, limits.edges, isCube3);
    const middle = isCube3(paired) ? paired : [...paired, ...parseAlgorithm(PARITY.swapParity)];
    const end = yield* solveCube3InSteps(cube.toCube3(core.apply(centered, middle)), {});
    return core.simplify([...start, ...middle, ...end]);
  }

  return {
    /** Durum önceden doğrulanmış olmalı. */
    solveAsync: (state: State) => runInSlices(solve(state)),
    solveSync(state: State): string[] {
      const steps = solve(state);
      let step = steps.next();
      while (!step.done) {
        step = steps.next();
      }
      return step.value;
    },
    async prepare(): Promise<void> {
      await runInSlices(searches.centers.prepare());
      await runInSlices(searches.edges.prepare());
      // Çözüm 3x3 çözücüsüyle biter.
      await prepareCube3();
    },
  };
}
