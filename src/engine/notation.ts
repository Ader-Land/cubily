export function turnToken(name: string, amount: number, order: number): string {
  const backwards = amount * 2 > order;
  const count = backwards ? order - amount : amount;
  return name + (count > 1 ? count : '') + (backwards ? "'" : '');
}

/** Hamle adı rakamla başlayabilir: `3Rw2`, adı `3Rw` olan katmanın iki dönüşüdür. */
export function parseToken(token: string): { name: string; count: number } {
  const match = /^(\d*[A-Za-z]+)(\d*)('?)$/.exec(token);
  if (!match) {
    throw new Error(`Geçersiz hamle: ${token}`);
  }
  const count = match[2] === '' ? 1 : Number(match[2]);
  return { name: match[1], count: match[3] ? -count : count };
}

export const parseAlgorithm = (text: string): string[] => text.split(/\s+/).filter(Boolean);

export const formatAlgorithm = (tokens: readonly string[]): string => tokens.join(' ');
