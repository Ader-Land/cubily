import type { PuzzleCore } from '../../engine/puzzleCore';
import type { State } from '../../engine/types';
import { ALGORITHMS as ON_CUBE3 } from '../cube3/teaching';
import type { Lesson } from '../types';
import type { createLessonKit } from './lessonKit';
import type { ParityAlgorithms } from './likeCube3';

interface Options {
  /** Metinlerin durduğu bölüm. */
  id: string;
  core: PuzzleCore;
  /** Beyaz altta, sarı üstte duran çözülmüş küp. */
  home: State;
  /** Merkezleri hep boyalı gösteren ders yardımcısı. */
  kit: ReturnType<typeof createLessonKit>;
  slotStickers: (slot: string) => readonly number[];
  /** 3x3'te çıkmayan iki durum; yalnızca çift sayılı küplerde vardır. */
  parity?: ParityAlgorithms;
}

/** Merkezler ve kenarlar bittikten sonrası: 3x3'ün adımları, daha çok katlı bir küpte. */
export function likeCube3Lessons(options: Options): Lesson[] {
  const { id, core, home, kit, slotStickers, parity } = options;
  const places = (...slots: string[]) => slots.flatMap(slotStickers);
  /** Kenarın yalnızca ilk yüze bakan çıkartmaları. */
  const facing = (slot: string) => slotStickers(slot).slice(0, slotStickers(slot).length / 2);

  const cross = places('DF', 'DR', 'DB', 'DL');
  const firstLayer = [...cross, ...places('DFR', 'DRB', 'DBL', 'DLF')];
  const twoLayers = [...firstLayer, ...places('FR', 'RB', 'BL', 'LF')];
  const layers = kit.show(twoLayers);
  const yellow = kit.show([...twoLayers, ...['UF', 'UR', 'UB', 'UL'].flatMap(facing)]);

  function likeCube3(): Lesson {
    const { yellowCross } = ON_CUBE3;
    return kit.lesson('likeCube3', `${id}.lessons.likeCube3.name`, layers, [
      kit.placing(`${id}.examples.edgeDown`, 'F2', kit.show(cross), 'DF'),
      kit.placing('cube3.steps.cornerRight', ON_CUBE3.cornerRight, kit.show(firstLayer), 'DFR'),
      kit.placing('cube3.steps.edgeRight', ON_CUBE3.edgeRight, layers, 'FR'),
      kit.example('cube3.steps.crossLine', kit.before(yellow, yellowCross), yellowCross),
    ]);
  }

  function flipParity(moves: string): Lesson {
    // Ters kenarın sarısı öne bakar; yan rengi bu aşamada önemsizdir.
    return kit.lesson('flipParity', `${id}.stages.flipParity`, yellow, [
      kit.example(`${id}.steps.flipParity`, kit.before(yellow, moves), moves, facing('FU')),
    ]);
  }

  function swapParity(moves: string): Lesson {
    const edges = ON_CUBE3.yellowEdges;
    // Kenarlar yerinde, sağdaki iki köşe birbirinin yerinde.
    const start = core.apply(home, `${moves} U ${edges} U2 ${edges} ${ON_CUBE3.cornerCycle}`);
    const between = core.apply(start, `${moves} y`);
    return kit.lesson('swapParity', `${id}.stages.swapParity`, home, [
      kit.example(`${id}.steps.swapParity`, start, moves, places('UF', 'UB')),
      kit.example(`${id}.examples.edgesAgain`, between, edges, places('UF', 'UB')),
    ]);
  }

  return [
    likeCube3(),
    ...(parity ? [flipParity(parity.flipParity), swapParity(parity.swapParity)] : []),
  ];
}
