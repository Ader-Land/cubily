import type { State } from '../../engine/types';
import { cubeBasics } from '../shared/cubeFaces';
import { InvalidStateError, type PuzzleDefinition } from '../types';
import { createBigCube } from './cube';
import { createFastSolver, type FastLimits } from './fast/solver';
import { createLessons } from './lessons';
import { createTeaching } from './teaching';
import { validateBigCube } from './validate';

const OUTER = ['U', 'R', 'F', 'D', 'L', 'B'];

interface Options {
  id: string;
  n: number;
  scrambleLength: number;
  /** Kısa çözümün araması; büyüdükçe çözüm kısalır, bekleme uzar. */
  limits: FastLimits;
}

/** 5x5 ve daha büyük küplerin ortak tanımı. */
export function createBigCubePuzzle({ id, n, scrambleLength, limits }: Options) {
  const cube = createBigCube(n);
  const fast = createFastSolver(cube, limits);
  const teaching = createTeaching(cube);
  const validate = (state: State) => validateBigCube(cube, state);
  const assertValid = (state: State) => {
    const issues = validate(state);
    if (issues.length > 0) {
      throw new InvalidStateError(issues);
    }
  };
  const turned = [...OUTER, ...OUTER.map(name => `${name}w`)];
  for (let d = 3; d <= cube.depth; d++) {
    turned.push(...OUTER.map(name => `${d}${name}w`));
  }
  const puzzle: PuzzleDefinition = {
    // Tek sayılı küpler sabit merkezlerine bakarak tutulur, 6x6 ise 4x4 gibi.
    ...cubeBasics(id, cube.fixedCenters ? 'bigCubes' : 'cube4'),
    core: cube.core,
    scrambleFamilies: turned,
    scrambleLength,
    // Dıştan kaçıncı sıradan tutulursa o kadar kat birlikte döner; tam orta sıra tek başına.
    playFamilies: [...turned, ...(cube.fixedCenters ? ['M', 'E', 'S'] : [])],
    stages: teaching.stages,
    stageTexts: 'bigCubes',
    lessons: createLessons(cube),
    validate,
    prepareFast: fast.prepare,
    solveFast: async state => {
      assertValid(state);
      return fast.solveAsync(state);
    },
    solveTeaching: state => {
      assertValid(state);
      return teaching.solve(state);
    },
  };
  return { cube, puzzle, solveFastSync: fast.solveSync };
}
