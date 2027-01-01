import type { PuzzleCore } from '../engine/puzzleCore';
import type { State } from '../engine/types';
import type { Angle } from '../render/camera';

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

/** Dersteki tek bir durum: önce izlenir, sonra elle yapılır. */
export interface LessonCase {
  text: Message;
  /** Konuyla ilgisiz çıkartmalar boyasızdır (-1). */
  start: State;
  moves: readonly string[];
  focus: readonly number[];
  /** İlgili kareler solda kalıyorsa küp öbür yandan gösterilir. */
  fromLeft?: boolean;
}

export interface Lesson {
  id: string;
  name: Message;
  /** Dersin sonunda ne yapılabileceği, tek cümle. */
  goal: Message;
  intro: readonly Message[];
  /** Anlatımın yanında duran küp. */
  picture: State;
  cases: readonly LessonCase[];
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
  /** Küpün en iyi göründüğü bakış. */
  angle: Angle;
  /** Hamlenin sözle anlatımı. */
  describeTurn(token: string): Message;
  core: PuzzleCore;
  /** Yüz sırasıyla renkler. */
  colors: readonly { id: string; hex: string }[];
  entryFaces: readonly EntryFace[];
  /** Karıştırmada kullanılan katmanlar. */
  scrambleFamilies: readonly string[];
  scrambleLength: number;
  /** Parmakla çevrilebilen katmanlar. */
  playFamilies: readonly string[];
  stages: readonly string[];
  /** Aşama adlarının yazdığı bölüm; verilmezse küpün kendi bölümüdür. */
  stageTexts?: string;
  /** Öğrenilme sırasıyla. */
  lessons: readonly Lesson[];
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
