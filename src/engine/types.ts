import type { Vec3 } from './vec';

export interface Face {
  /** Yüzün kısa adı, örneğin "U". */
  id: string;
  normal: Vec3;
}

export interface Sticker {
  index: number;
  /** Çözülmüş küpte bulunduğu yüzün sırası. */
  face: number;
  piece: number;
  normal: Vec3;
  center: Vec3;
  /** Çizim için köşe noktaları. */
  outline: readonly Vec3[];
}

export interface Piece {
  index: number;
  center: Vec3;
  stickers: readonly number[];
}

export interface Geometry {
  faces: readonly Face[];
  pieces: readonly Piece[];
  stickers: readonly Sticker[];
}

/** Aynı eksende dönen bir katman (R, M, x...). Eksen üzerindeki derinliği [from, to] olan parçalar döner. */
export interface TurnFamily {
  name: string;
  /** Birim vektör. Dönüş, eksenin ucundan bakınca saat yönündedir. */
  axis: Vec3;
  /** Tam tur için gereken dönüş sayısı: küpte 4, Pyraminx'te 3, Megaminx'te 5. */
  order: number;
  from: number;
  to: number;
}

export interface Turn {
  /** Yazılışı: R, R2, R'. */
  token: string;
  family: TurnFamily;
  amount: number;
  /** Eksen etrafında radyan, sağ el kuralına göre. */
  angle: number;
  pieces: readonly number[];
  /** Dönüşten sonra i. yere gelen çıkartmanın önceki yeri. */
  source: readonly number[];
}

/** Her çıkartma yerinin rengi. Renk, o rengin çözülmüş küpteki yüzünün sırasıdır. */
export type State = readonly number[];
