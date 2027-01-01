import { createBigCubePuzzle } from '../bigCubes';

export const { cube, puzzle: cube6, solveFastSync } = createBigCubePuzzle({
  id: 'cube6',
  n: 6,
  scrambleLength: 80,
  limits: {
    centers: { width: 12, looks: 20, touching: 0.7, oddCost: 8 },
    edges: { width: 8 },
  },
});
