import { createBigCubePuzzle } from '../bigCubes';

export const { cube, puzzle: cube7, solveFastSync } = createBigCubePuzzle({
  id: 'cube7',
  n: 7,
  scrambleLength: 100,
  limits: {
    centers: { width: 10, looks: 20, touching: 0.7, oddCost: 4 },
    edges: { width: 5 },
  },
});
