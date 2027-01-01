import {
  buildCornerMoves,
  buildDistances,
  buildEdge8Moves,
  buildFlipMoves,
  buildSlice4Moves,
  buildSliceMoves,
  buildTwistMoves,
  FLIP_SIZE,
  MOVE_COUNT,
  PERM4_SIZE,
  PERM8_SIZE,
  PHASE2_MOVES,
  SLICE_SIZE,
  TWIST_SIZE,
} from './coordinates';
import { encodeBase64, packDistances, packUint16 } from '../../shared/packing';
import type { PackedTables } from './packed';

/** Hesabı uzun süren tabloları üretir. Uygulama bunu çalıştırmaz, hazır dosyayı okur. */
export function buildPackedTables(): PackedTables {
  const twist = buildTwistMoves();
  const flip = buildFlipMoves();
  const slice = buildSliceMoves();
  const slice4 = buildSlice4Moves();
  const corner = buildCornerMoves();
  const edge = buildEdge8Moves();
  const phase1 = (size: number, moves: Uint16Array) =>
    encodeBase64(packDistances(buildDistances(size, moves, SLICE_SIZE, slice, MOVE_COUNT)));
  const phase2 = (moves: Uint16Array) =>
    encodeBase64(
      packDistances(buildDistances(PERM8_SIZE, moves, PERM4_SIZE, slice4, PHASE2_MOVES.length)),
    );
  return {
    twistSlice: phase1(TWIST_SIZE, twist),
    flipSlice: phase1(FLIP_SIZE, flip),
    cornerSlice: phase2(corner),
    edgeSlice: phase2(edge),
    twistMoves: encodeBase64(packUint16(twist)),
    flipMoves: encodeBase64(packUint16(flip)),
    sliceMoves: encodeBase64(packUint16(slice)),
    cornerMoves: encodeBase64(packUint16(corner)),
    edgeMoves: encodeBase64(packUint16(edge)),
  };
}
