import type { PuzzleCore } from '../../engine/puzzleCore';

export interface Judged {
  result: 'done' | 'partial' | 'wrong';
  /** Çok turlu hamlede (R2) şimdiye kadar yapılan tur. */
  amount: number;
}

/** Yapılan dönüş, beklenen hamle mi? R2, iki ayrı R ile de yapılabilir. */
export function judge(
  core: PuzzleCore,
  expected: string,
  amount: number,
  token: string,
): Judged {
  const wanted = core.turn(expected);
  const made = core.turn(token);
  if (made.family !== wanted.family) {
    return { result: 'wrong', amount };
  }
  const { order } = wanted.family;
  const now = (amount + made.amount) % order;
  if (now === wanted.amount) {
    return { result: 'done', amount: 0 };
  }
  const single = wanted.amount === 1 || wanted.amount === order - 1;
  return single ? { result: 'wrong', amount } : { result: 'partial', amount: now };
}
