import { createLessonKit } from '../shared/lessonKit';
import type { Lesson, LessonCase } from '../types';
import { EDGES, pyraminxCore, slotStickers, VERTICES } from './core';
import { ALGORITHMS } from './teaching';

/** Derslerde sarı alttadır. */
const HOME = pyraminxCore.solved;
const BOTTOM = { color: 'yellow' };
const { show, before, example, placing, lesson } = createLessonKit({
  id: 'pyraminx',
  core: pyraminxCore,
  home: HOME,
  always: [],
  slotStickers,
});

const CORNERS = VERTICES.flatMap(v => [v, v.toLowerCase()]);
const painted = (...slots: string[]) => show(slots.flatMap(slotStickers));
const step = (name: string) => `pyraminx.steps.${name}`;
const fromLeft = (lessonCase: LessonCase): LessonCase => ({ ...lessonCase, fromLeft: true });

const basics = () =>
  lesson('basics', 'cube.basics', HOME, [
    example('pyraminx.examples.layer', HOME, 'R'),
    example('pyraminx.examples.backwards', HOME, "U'"),
    example('pyraminx.examples.tip', HOME, 'u'),
    example('pyraminx.examples.sequence', HOME, ALGORITHMS.edgeLeft),
  ]);

function tips(): Lesson {
  const end = painted(...CORNERS);
  const turn = (moves: string, start = before(end, moves)) =>
    example(step('tip'), start, moves, slotStickers(moves[0]));
  return lesson('tips', 'pyraminx.stages.tips', end, [turn('u'), turn("r'")]);
}

function centers(): Lesson {
  const end = painted(...CORNERS);
  const last = before(end, "L'");
  return lesson('centers', 'pyraminx.stages.centers', end, [
    example(step('center'), before(last, 'R'), 'R', slotStickers('R'), BOTTOM),
    example(step('center'), last, "L'", slotStickers('L'), BOTTOM),
  ]);
}

function firstEdges(): Lesson {
  const end = painted('L', 'l', 'R', 'r', 'B', 'b', 'LR', 'LB', 'RB');
  // Sağdan inecek kenar sola alınıp öyle indirilince yerinde, ama ters kalır.
  const stuck = pyraminxCore.apply(
    before(end, ALGORITHMS.edgeRight),
    `U ${ALGORITHMS.edgeLeft}`,
  );
  return lesson('firstEdges', 'pyraminx.stages.firstEdges', end, [
    fromLeft(placing(step('edgeLeft'), ALGORITHMS.edgeLeft, end, 'LR', BOTTOM)),
    placing(step('edgeRight'), ALGORITHMS.edgeRight, end, 'LR', BOTTOM),
    example(step('edgeOut'), stuck, ALGORITHMS.edgeLeft, slotStickers('LR'), BOTTOM),
  ]);
}

function lastEdges(): Lesson {
  const flipped = before(HOME, ALGORITHMS.flip);
  const { shiftRight, shiftLeft, flip } = ALGORITHMS;
  return lesson('lastEdges', 'pyraminx.stages.lastEdges', painted(...CORNERS, ...EDGES), [
    placing(step('shiftRight'), shiftRight, HOME, 'UR'),
    placing(step('shiftLeft'), shiftLeft, flipped, 'UL'),
    example(step('flip'), flipped, flip),
  ]);
}

export const PYRAMINX_LESSONS: readonly Lesson[] = [
  basics(),
  tips(),
  centers(),
  firstEdges(),
  lastEdges(),
];
