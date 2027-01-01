import { encodeBase64, packDistances, packUint16 } from '../../shared/packing';
import {
  matchCenterDistances,
  matchDistances,
  matchMoves,
  OUTER_SIZE,
  quadDistances,
  stage1Distances,
  stage2Distances,
  stage3CenterDistances,
  stage4CenterDistances,
} from './coordinates';
import type { PackedTables } from './packed';

/** Hesabı uzun süren tabloları üretir. Uygulama bunu çalıştırmaz, hazır dosyayı okur. */
export function buildPackedTables(): PackedTables {
  const outer = matchMoves(0, 8, OUTER_SIZE);
  const pack = (distances: Uint8Array) => encodeBase64(packDistances(distances));
  return {
    stage1: pack(stage1Distances()),
    stage2: pack(stage2Distances()),
    quads: pack(quadDistances()),
    centers3: pack(stage3CenterDistances()),
    centers4: pack(stage4CenterDistances()),
    matches: pack(matchDistances(outer)),
    matchCenters: pack(matchCenterDistances(outer)),
    outerMoves: encodeBase64(packUint16(outer)),
  };
}
