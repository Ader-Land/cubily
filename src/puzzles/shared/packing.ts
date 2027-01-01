/* eslint-disable no-bitwise */
/** Uygulamaya gömülen tabloların sıkıştırılması. `scripts/build-tables.mjs` kullanır. */
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function encodeBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const chunk = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const left = bytes.length - i;
    parts.push(
      ALPHABET[chunk >> 18] +
        ALPHABET[(chunk >> 12) & 63] +
        (left > 1 ? ALPHABET[(chunk >> 6) & 63] : '=') +
        (left > 2 ? ALPHABET[chunk & 63] : '='),
    );
  }
  return parts.join('');
}

const VALUES = new Uint8Array(128);
for (let i = 0; i < 64; i++) {
  VALUES[ALPHABET.charCodeAt(i)] = i;
}

/**
 * Uzun tablolar parça parça açılır, aralardaki `yield` ekrana sıra bırakır. Döngüler ayrı
 * işlevlerdedir: telefonda `function*` içindeki döngü çok daha yavaş çalışır.
 */
const STEP = 1 << 15;

function decodeRange(text: string, bytes: Uint8Array, from: number, to: number): void {
  for (let i = from, out = (from / 4) * 3; i < to; i += 4) {
    const chunk =
      (VALUES[text.charCodeAt(i)] << 18) |
      (VALUES[text.charCodeAt(i + 1)] << 12) |
      (VALUES[text.charCodeAt(i + 2)] << 6) |
      VALUES[text.charCodeAt(i + 3)];
    bytes[out++] = chunk >> 16;
    bytes[out++] = (chunk >> 8) & 255;
    bytes[out++] = chunk & 255;
  }
}

function* decodeInSteps(text: string): Generator<void, Uint8Array> {
  const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0;
  const bytes = new Uint8Array((text.length / 4) * 3 - padding);
  for (let from = 0; from < text.length; from += STEP) {
    decodeRange(text, bytes, from, Math.min(from + STEP, text.length));
    yield;
  }
  return bytes;
}

export function decodeBase64(text: string): Uint8Array {
  const steps = decodeInSteps(text);
  let step = steps.next();
  while (!step.done) {
    step = steps.next();
  }
  return step.value;
}

/** Uzaklıklar 15'i geçmez, iki tanesi bir bayta sığar. */
export function packDistances(distances: Uint8Array): Uint8Array {
  const packed = new Uint8Array(Math.ceil(distances.length / 2));
  distances.forEach((d, i) => {
    if (d > 15) {
      throw new Error(`Uzaklık 4 bite sığmıyor: ${d}`);
    }
    packed[i >> 1] |= d << ((i & 1) * 4);
  });
  return packed;
}

function unpackRange(packed: Uint8Array, distances: Uint8Array, from: number, to: number): void {
  for (let i = from, at = from >> 1; i < to; i += 2, at++) {
    const two = packed[at];
    distances[i] = two & 15;
    distances[i + 1] = two >> 4;
  }
}

export function* distancesInSteps(text: string, length: number): Generator<void, Uint8Array> {
  const packed = yield* decodeInSteps(text);
  const distances = new Uint8Array(length);
  for (let from = 0; from < length; from += STEP) {
    unpackRange(packed, distances, from, Math.min(from + STEP, length));
    yield;
  }
  return distances;
}

export function packUint16(values: Uint16Array): Uint8Array {
  const bytes = new Uint8Array(values.length * 2);
  values.forEach((v, i) => {
    bytes[i * 2] = v & 255;
    bytes[i * 2 + 1] = v >> 8;
  });
  return bytes;
}

/** Baytlar küçük uç önce yazılır; telefonların ve bilgisayarların işlemcileri de öyle okur. */
export function* uint16InSteps(text: string): Generator<void, Uint16Array> {
  const bytes = yield* decodeInSteps(text);
  return new Uint16Array(bytes.buffer);
}
