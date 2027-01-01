import { parseAlgorithm } from '../../engine/notation';
import type { PuzzleCore } from '../../engine/puzzleCore';
import type { State } from '../../engine/types';
import type { Message, TeachingStep } from '../types';

export type Test = (state: State) => boolean;

export const all =
  (tests: readonly Test[]): Test =>
  state =>
    tests.every(test => test(state));

/** Hiçbir aşama bu kadar adım sürmez (7x7'nin kenarları 50'yi bulur); sürerse çözücüde hata vardır. */
const MAX_STEPS_PER_STAGE = 100;

/** Küpü adım adım çözerken yapılanları yazar. Metinler `id` bölümünden okunur. */
export class TeachingRun {
  state: State;
  readonly steps: TeachingStep[] = [];
  readonly core: PuzzleCore;
  private readonly id: string;

  constructor(core: PuzzleCore, state: State, id: string) {
    this.core = core;
    this.state = state;
    this.id = id;
  }

  after(moves: readonly string[]): State {
    return this.core.apply(this.state, moves);
  }

  /** Şartı sağlayan en kısa hazırlığı bulur. */
  find(options: readonly string[][], test: Test): string[] | undefined {
    return options.find(option => test(this.after(option)));
  }

  /** `target`: hazırlıktan sonra ilgilenilen parçanın durduğu çıkartma yerleri. */
  step(
    stage: string,
    text: string,
    prepare: readonly string[],
    algorithm: string,
    target: readonly number[] = [],
    params?: Message['params'],
  ): void {
    const moves = parseAlgorithm(algorithm);
    const origin = this.core.apply(
      this.state.map((_, i) => i),
      prepare,
    );
    this.steps.push({
      stage,
      text: { key: `${this.id}.steps.${text}`, ...(params && { params }) },
      prepare,
      moves,
      focus: target.map(place => origin[place]),
    });
    this.state = this.after([...prepare, ...moves]);
  }

  /** Başka yerde hazırlanmış bir adımı ekler. */
  add(step: TeachingStep): void {
    this.steps.push(step);
    this.state = this.after([...step.prepare, ...step.moves]);
  }

  /** Küp verilen yöne çevrilmiş olarak başlıyorsa, çevirmeyi ilk adım olarak yazar. */
  holdFirst(stage: string, text: string, hold: readonly string[], target: readonly number[]): void {
    this.state = this.after(this.core.invert(hold));
    this.step(stage, text, hold, '', target);
  }

  repeat(done: Test, next: () => void): void {
    for (let i = 0; !done(this.state); i++) {
      if (i === MAX_STEPS_PER_STAGE) {
        throw new Error('Öğretici çözüm ilerlemiyor');
      }
      next();
    }
  }
}
