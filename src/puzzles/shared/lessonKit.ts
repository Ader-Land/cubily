import { parseAlgorithm } from '../../engine/notation';
import type { PuzzleCore } from '../../engine/puzzleCore';
import type { State } from '../../engine/types';
import { BLANK } from '../entry';
import type { Lesson, LessonCase, Message } from '../types';

interface LessonKitOptions {
  /** Metinlerin durduğu bölüm. */
  id: string;
  core: PuzzleCore;
  /** Derslerde küpün tutulduğu gibi duran çözülmüş hali. */
  home: State;
  /** Her örnekte boyalı kalan çıkartmalar. */
  always: readonly number[];
  slotStickers: (slot: string) => readonly number[];
}

/** Ders örnekleri sondan başa kurulur: varılacak durumdan algoritma geri alınır. */
export function createLessonKit({ id, core, home, always, slotStickers }: LessonKitOptions) {
  const labels = core.solved.map((_, i) => i);

  /** Yalnızca konuyla ilgili çıkartmaları boyalı bırakır. */
  const show = (visible: readonly number[]): State =>
    home.map((c, i) => (visible.includes(i) || always.includes(i) ? c : BLANK));

  /** Hamleler yapılınca `end` durumuna varan başlangıç. */
  const before = (end: State, moves: string): State =>
    core.apply(end, core.invert(parseAlgorithm(moves)));

  /** Hamlelerin sonunda `slot` yerine gelecek parçanın baştaki yeri. */
  function comingTo(slot: string, moves: string): number[] {
    const start = before(labels, moves);
    return slotStickers(slot).map(place => start.indexOf(place));
  }

  const example = (
    key: string,
    start: State,
    moves: string,
    focus: readonly number[] = [],
    params?: Message['params'],
  ): LessonCase => ({
    text: { key, ...(params && { params }) },
    start,
    moves: parseAlgorithm(moves),
    focus,
  });

  /** Algoritmanın `slot` yerine oturttuğu parça. */
  const placing = (
    key: string,
    moves: string,
    end: State,
    slot: string,
    params?: Message['params'],
  ): LessonCase => example(key, before(end, moves), moves, comingTo(slot, moves), params);

  /** `next` durumuna götüren, `test` şartına uyan başlangıç; ara çevirmeler denenerek bulunur. */
  function leadingTo(next: State, moves: string, test: (s: State) => boolean): State {
    const setups = ['', 'U', "U'", 'U2'].flatMap(u => ['', 'y', "y'", 'y2'].map(y => `${y} ${u}`));
    const start = setups.map(setup => before(next, `${moves} ${setup}`)).find(test);
    if (!start) {
      throw new Error(`Ders örneği kurulamadı: ${moves}`);
    }
    return start;
  }

  const lesson = (
    name: string,
    title: string,
    picture: State,
    cases: readonly LessonCase[],
  ): Lesson => ({
    id: name,
    name: { key: title },
    goal: { key: `${id}.lessons.${name}.goal` },
    intro: ['first', 'second'].map(part => ({ key: `${id}.lessons.${name}.${part}` })),
    picture,
    cases,
  });

  /** İlk ders: hamlelerin yazılışı. */
  const basics = (): Lesson =>
    lesson('basics', 'cube.basics', core.solved, [
      example('cube.examples.moveRight', core.solved, 'R'),
      example('cube.examples.moveBackwards', core.solved, "U'"),
      example('cube.examples.moveTwice', core.solved, 'F2'),
      example('cube.examples.moveSequence', core.solved, "R U R' U'"),
    ]);

  return { show, before, example, placing, leadingTo, lesson, basics };
}
