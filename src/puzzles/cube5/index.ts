import { createBigCubePuzzle } from '../bigCubes';

export const { cube, puzzle: cube5, solveFastSync } = createBigCubePuzzle({
  id: 'cube5',
  n: 5,
  scrambleLength: 60,
  limits: {
    centers: { width: 40, looks: 15, touching: 0.6, oddCost: 8 },
    edges: { width: 10 },
  },
});
