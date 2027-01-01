/** Tabloların uygulamaya gömülen, sıkıştırılmış hali. `scripts/build-tables.mjs` üretir. */
export interface PackedTables {
  stage1: string;
  stage2: string;
  quads: string;
  centers3: string;
  centers4: string;
  matches: string;
  matchCenters: string;
  outerMoves: string;
}
