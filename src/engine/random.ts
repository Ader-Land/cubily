/* eslint-disable no-bitwise */
import type { PuzzleCore } from './puzzleCore';

export type Random = () => number;

/** Aynı tohumla hep aynı diziyi üretir (mulberry32). */
export function seededRandom(seed: number): Random {
  let a = Math.floor(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randomInt = (random: Random, limit: number): number => Math.floor(random() * limit);

/** `families` içinden, aynı katmanı art arda çevirmeyen rastgele karıştırma. */
export function scramble(
  core: PuzzleCore,
  families: readonly string[],
  length: number,
  random: Random = Math.random,
): string[] {
  const tokens = [...core.turns.values()].filter(t => families.includes(t.family.name));
  const result: string[] = [];
  let last = '';
  while (result.length < length) {
    const turn = tokens[randomInt(random, tokens.length)];
    if (turn.family.name !== last || families.length === 1) {
      result.push(turn.token);
      last = turn.family.name;
    }
  }
  return result;
}
