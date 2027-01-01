/** Tabloların uygulamaya gömülen, sıkıştırılmış hali. `scripts/build-tables.mjs` üretir. */
export interface PackedTables {
  twistSlice: string;
  flipSlice: string;
  cornerSlice: string;
  edgeSlice: string;
  twistMoves: string;
  flipMoves: string;
  sliceMoves: string;
  cornerMoves: string;
  edgeMoves: string;
}
