/* eslint-disable no-bitwise */
/** Dizilişin sözlük sırasındaki yeri; sıralı dizilişte 0. */
export function rankPermutation(perm: readonly number[]): number {
  let rank = 0;
  for (let i = 0; i < perm.length; i++) {
    let smaller = 0;
    for (let j = i + 1; j < perm.length; j++) {
      smaller += perm[j] < perm[i] ? 1 : 0;
    }
    rank = rank * (perm.length - i) + smaller;
  }
  return rank;
}

export function unrankPermutation(rank: number, size: number): number[] {
  const digits: number[] = [];
  let rest = rank;
  for (let base = 1; base <= size; base++) {
    digits.unshift(rest % base);
    rest = Math.floor(rest / base);
  }
  const left = Array.from({ length: size }, (_, i) => i);
  return digits.map(d => left.splice(d, 1)[0]);
}

/** Sıra dizisini `base` tabanında tek sayıya çevirir. */
export const packDigits = (digits: readonly number[], base: number): number =>
  digits.reduce((value, d) => value * base + d, 0);

export function unpackDigits(value: number, base: number, count: number): number[] {
  const digits: number[] = [];
  let rest = value;
  for (let i = 0; i < count; i++) {
    digits.unshift(rest % base);
    rest = Math.floor(rest / base);
  }
  return digits;
}

/** Dizilişi sıralamak için gereken yer değiştirme sayısı tek mi (1), çift mi (0)? */
export function permutationParity(p: readonly number[]): number {
  let parity = 0;
  for (let i = 0; i < p.length; i++) {
    for (let j = 0; j < i; j++) {
      parity ^= p[j] > p[i] ? 1 : 0;
    }
  }
  return parity;
}
