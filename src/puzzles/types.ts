import type { PuzzleCore } from '../engine/puzzleCore';
import type { State } from '../engine/types';

/** Arayüz metnine başvuru; metinler src/i18n içindedir. */
export interface Message {
  key: string;
  params?: Readonly<Record<string, string | number>>;
}

export interface ValidationIssue extends Message {
  /** Sorunlu çıkartma yerleri; ekranda işaretlenir. */
  stickers: readonly number[];
}

export interface TeachingStep {
  /** `PuzzleDefinition.stages` içindeki aşama. */
  stage: string;
  text: Message;
  /** Parçayı doğru yere getiren hazırlık hamleleri. */
  prepare: readonly string[];
  /** Adımın asıl hamleleri. */
  moves: readonly string[];
  /** Adımın başında, ilgilenilen parçanın çıkartma yerleri. */
  focus: readonly number[];
}

/** Renk girişinde sırayla gösterilen yüz. */
export interface EntryFace {
  /** `Geometry.faces` içindeki sırası. */
  face: number;
  name: Message;
  /** Bu yüze bakarken küpün nasıl tutulacağı. */
  hold: Message;
}

export interface PuzzleDefinition {
  id: string;
  name: Message;
  /** Renkler girilirken ve çözüme başlarken küpün nasıl tutulacağı. */
  hold: Message;
  /** Hamlenin sözle anlatımı. */
  describeTurn(token: string): Message;
  core: PuzzleCore;
  /** Yüz sırasıyla renkler. */
  colors: readonly { id: string; hex: string }[];
  entryFaces: readonly EntryFace[];
  /** Karıştırmada kullanılan katmanlar. */
  scrambleFamilies: readonly string[];
  scrambleLength: number;
  stages: readonly string[];
  /** Sorun yoksa boş liste. */
  validate(state: State): ValidationIssue[];
  /** Kısa çözüm için gereken veriyi önceden yükler; ilk çözüm bekletmez. */
  prepareFast?(): Promise<void>;
  /** Kısa çözüm. Uzun hesabı parçalara böler, ekranı dondurmaz. */
  solveFast?(state: State): Promise<string[]>;
  /** İnsan yöntemiyle, açıklamalı çözüm. */
  solveTeaching(state: State): TeachingStep[];
}

export class InvalidStateError extends Error {
  readonly issues: readonly ValidationIssue[];

  constructor(issues: readonly ValidationIssue[]) {
    super(`Geçersiz küp: ${issues.map(i => i.key).join(', ')}`);
    this.name = 'InvalidStateError';
    this.issues = issues;
  }
}
