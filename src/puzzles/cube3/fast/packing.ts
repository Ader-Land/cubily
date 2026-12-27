/* eslint-disable no-bitwise */
/** Tabloların uygulamaya gömülen, sıkıştırılmış hali. `scripts/build-cube3-tables.mjs` üretir. */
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

export function decodeBase64(text: string): Uint8Array {
  const values = new Uint8Array(128);
  for (let i = 0; i < 64; i++) {
    values[ALPHABET.charCodeAt(i)] = i;
  }
  const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0;
  const bytes = new Uint8Array((text.length / 4) * 3 - padding);
  for (let i = 0, out = 0; i < text.length; i += 4) {
    const chunk =
      (values[text.charCodeAt(i)] << 18) |
      (values[text.charCodeAt(i + 1)] << 12) |
      (values[text.charCodeAt(i + 2)] << 6) |
      values[text.charCodeAt(i + 3)];
    bytes[out++] = chunk >> 16;
    bytes[out++] = (chunk >> 8) & 255;
    bytes[out++] = chunk & 255;
  }
  return bytes;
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

export function unpackDistances(packed: Uint8Array, length: number): Uint8Array {
  const distances = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    distances[i] = (packed[i >> 1] >> ((i & 1) * 4)) & 15;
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
export const unpackUint16 = (bytes: Uint8Array): Uint16Array => new Uint16Array(bytes.buffer);
