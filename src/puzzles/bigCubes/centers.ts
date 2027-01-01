import { parseAlgorithm, turnToken } from '../../engine/notation';
import type { State } from '../../engine/types';
import { COLOR_IDS, FACE } from '../shared/cubeFaces';
import type { TeachingRun } from '../shared/teachingRun';
import type { BigCube } from './cube';

const WHITE = FACE.U;
const YELLOW = FACE.D;
const SIDES = [FACE.R, FACE.F, FACE.L, FACE.B];

const quarters = (name: string) => [0, 1, 3, 2].map(a => (a ? [turnToken(name, a, 4)] : []));
const byLength = (a: readonly string[], b: readonly string[]) => a.length - b.length;

/** Önden bakınca birlikte yukarı ya da aşağı giden iç sütunlar. */
interface Columns {
  up: string;
  down: string;
  twice: string;
  /** Dıştan kaçıncı sütunlar olduğu; soldakiler eksi, tam orta 0. */
  at: readonly number[];
}

function columnsOf({ depth, fixedCenters }: BigCube): Columns[] {
  const names = [{ name: '@w', levels: [2] }];
  for (let d = 3; d <= depth; d++) {
    names.push({ name: `${d}@`, levels: [d] });
    names.push({ name: `${d}@w`, levels: Array.from({ length: d - 1 }, (_, i) => i + 2) });
  }
  const right = names.map(({ name, levels }) => {
    const r = name.replace('@', 'R');
    return { up: r, down: `${r}'`, twice: `${r}2`, at: levels };
  });
  const left = names.map(({ name, levels }) => {
    const l = name.replace('@', 'L');
    return { up: `${l}'`, down: l, twice: `${l}2`, at: levels.map(d => -d) };
  });
  const middle = fixedCenters ? [{ up: "M'", down: 'M', twice: 'M2', at: [0] }] : [];
  return [...right, ...middle, ...left];
}

interface CenterMove {
  text: string;
  /** Parçaların geldiği yüz. */
  from: 'F' | 'D';
  moves: readonly string[];
  /** Üst yüzün hamleden sonraki merkezlerinin hamleden önceki yerleri. */
  top: readonly number[];
}

/**
 * Üst yüze merkez taşıyan hamleler. Hepsi üst yüz ile `from` yüzü arasında parça değiştirir,
 * öbür dört yüzün merkezlerine dokunmaz.
 */
function buildMoves(cube: BigCube): CenterMove[] {
  const { core, centers, slotStickers, n } = cube;
  const labels = core.solved.map((_, i) => i);
  const faceOf = (s: number) => Math.floor(s / (n * n));
  const moves: CenterMove[] = [];
  const add = (text: string, from: 'F' | 'D', algorithm: string) => {
    const tokens = parseAlgorithm(algorithm);
    const after = core.apply(labels, tokens);
    const touched = new Set(centers.filter(s => faceOf(after[s]) !== faceOf(s)).map(faceOf));
    if ([...touched].every(face => face === FACE.U || face === FACE[from]) && touched.size > 0) {
      moves.push({ text, from, moves: tokens, top: slotStickers('U').map(s => after[s]) });
    }
  };
  const columns = columnsOf(cube);
  const right = columns.filter(c => c.at[0] >= 0);
  for (const { up, down, twice, at } of right) {
    if (at[0] > 0) {
      add('centerBar', 'F', `${up} U2 ${down}`);
      add('centerBarBottom', 'D', `${twice} U2 ${twice}`);
    }
    for (const turn of ['U', "U'"]) {
      add('centerTurn', 'F', `${up} ${turn} ${down}`);
      add('centerTurnBottom', 'D', `${twice} ${turn} ${twice}`);
    }
  }
  for (const a of right) {
    for (const b of columns.filter(c => !c.at.some(d => a.at.includes(d)))) {
      for (const [turn, back] of [
        ['U', "U'"],
        ["U'", 'U'],
      ]) {
        const single = (p: string, q: string, r: string, t: string) =>
          [p, turn, q, back, r, turn, t].join(' ');
        add('centerSingle', 'F', single(a.up, b.up, a.down, b.down));
        add('centerSingleBottom', 'D', single(a.twice, b.twice, a.twice, b.twice));
      }
    }
  }
  return moves;
}

interface Candidate {
  move: CenterMove;
  prepare: readonly string[];
  /** Üst yüze gelen ve üst yüzden giden parçaların, hazırlıktan önceki yerleri. */
  coming: Uint16Array;
  leaving: Uint16Array;
  /** Gelenlerin hepsi işe yararsa parça başına düşen hamle; daha iyisi olamaz. */
  least: number;
}

/**
 * Parça başına en az hamle isteyebilecek olan başta. `spins`: küpün, bitmiş merkezleri
 * kaybetmeden çevrilebildiği yönler.
 */
function buildCandidates(
  { core, slotStickers }: BigCube,
  moves: readonly CenterMove[],
  spins: readonly (readonly string[])[],
): Candidate[] {
  const labels = core.solved.map((_, i) => i);
  const up = slotStickers('U');
  const isUp = labels.map(s => up.includes(s));
  const exchanged = moves.map(({ top }) => ({
    coming: top.filter(s => !isUp[s]),
    leaving: up.filter(s => !top.includes(s)),
  }));
  return ['F', 'D']
    .flatMap(from =>
      spins.flatMap(spin =>
        quarters('U').flatMap(top =>
          quarters(from).flatMap(side => {
            const prepare = [...spin, ...top, ...side];
            const ready = core.apply(labels, prepare);
            return moves.flatMap((move, m): Candidate[] => {
              const { coming, leaving } = exchanged[m];
              const least = (prepare.length + move.moves.length) / coming.length;
              const placed = (list: readonly number[]) => Uint16Array.from(list, s => ready[s]);
              return move.from === from
                ? [{ move, prepare, coming: placed(coming), leaving: placed(leaving), least }]
                : [];
            });
          }),
        ),
      ),
    )
    .sort((a, b) => a.least - b.least);
}

const once = <T>(build: () => T) => {
  let value: T | undefined;
  return () => (value ??= build());
};

/** Merkezleri yüz yüz toplayan iki aşama: önce beyaz ve sarı, sonra kalan dördü. */
export function createCenterStages(cube: BigCube) {
  const { core, slotStickers, fixedCenters } = cube;
  const moves = once(() => buildMoves(cube));
  const free = once(() => buildCandidates(cube, moves(), quarters('y')));
  const halves = once(() => buildCandidates(cube, moves(), [[], ['y2']]));

  const faces = ['U', 'R', 'F', 'D', 'L', 'B'].map(slotStickers);
  const middleOf = (face: number) => faces[face][Math.floor(faces[face].length / 2)];
  const countOn = (state: State, face: number, color: number) =>
    faces[face].filter(s => state[s] === color).length;
  const isWhole = (state: State, face: number) =>
    countOn(state, face, state[faces[face][0]]) === faces[face].length;

  /** Üst yüzü `color` rengiyle tamamlar. */
  function fillTop(run: TeachingRun, stage: string, color: number, options: readonly Candidate[]) {
    run.repeat(
      s => countOn(s, FACE.U, color) === faces[FACE.U].length,
      () => {
        const { state } = run;
        let best: Candidate | undefined;
        let bestCost = Infinity;
        let bestGain = 0;
        for (const option of options) {
          if (option.least >= bestCost) {
            break;
          }
          const { coming, leaving } = option;
          let gain = 0;
          for (let i = 0; i < coming.length; i++) {
            gain += (state[coming[i]] === color ? 1 : 0) - (state[leaving[i]] === color ? 1 : 0);
          }
          const cost = (option.prepare.length + option.move.moves.length) / gain;
          if (gain > 0 && cost < bestCost) {
            best = option;
            bestCost = cost;
            bestGain = gain;
          }
        }
        if (!best) {
          throw new Error('Merkez tamamlanamadı');
        }
        const { move, prepare } = best;
        const ready = run.after(prepare);
        const coming = move.top.filter(
          s => faces[FACE[move.from]].includes(s) && ready[s] === color,
        );
        run.step(stage, move.text, prepare, move.moves.join(' '), coming, {
          color: COLOR_IDS[color],
          count: bestGain,
        });
      },
    );
  }

  /** Sağında `right`, arkasında `back` rengi duran küpün üst rengi; renklerin sırası hep aynıdır. */
  function topColor(right: number, back: number): number {
    for (const tilt of ['', 'x', "x'", 'x2', 'z', "z'"]) {
      for (const spin of quarters('y')) {
        const held = core.apply(core.solved, parseAlgorithm([tilt, ...spin].join(' ')));
        if (held[middleOf(FACE.R)] === right && held[middleOf(FACE.B)] === back) {
          return held[middleOf(FACE.U)];
        }
      }
    }
    throw new Error('Bu iki renk yan yana duramaz');
  }

  function firstCenters(run: TeachingRun): void {
    const holds = [[], ['x'], ["x'"], ['z'], ["z'"], ['x2']];
    const count = holds.map(hold => {
      const held = run.after(hold);
      // Ortası sabitse yüzün rengi bellidir; değilse en çok beyazı olan yüz seçilir.
      return fixedCenters
        ? Number(held[middleOf(FACE.U)] === WHITE)
        : countOn(held, FACE.U, WHITE);
    });
    const hold = holds[count.indexOf(Math.max(...count))];
    if (hold.length > 0) {
      run.step('firstCenters', 'holdWhiteUp', hold, '', faces[FACE.U]);
    }
    fillTop(run, 'firstCenters', WHITE, free());
    run.step('firstCenters', 'turnOver', ['x2'], '');
    fillTop(run, 'firstCenters', YELLOW, free().filter(c => c.move.from === 'F'));
  }

  /** Beyaz ve sarı iki yanda dururken kalan dört merkez, üst yüzde sırayla yapılır. */
  function sideCenters(run: TeachingRun): void {
    const colorAt = (face: number) => run.state[middleOf(face)];
    const holds = [[], ['x'], ["x'"], ['x2']].map(roll => ['z', ...roll]);
    const choices = holds
      .flatMap(hold => {
        const held = run.after(hold);
        const colors = fixedCenters ? [held[middleOf(FACE.U)]] : SIDES;
        return colors.map(color => ({ hold, color, count: countOn(held, FACE.U, color) }));
      })
      .sort((a, b) => b.count - a.count || byLength(a.hold, b.hold));
    const { hold, color } = choices[0];
    run.step('sideCenters', 'holdSides', hold, '', [], { color: COLOR_IDS[color] });
    fillTop(run, 'sideCenters', color, halves());
    const still = halves().filter(c => !c.prepare.includes('y2'));
    for (const options of [still, still.filter(c => c.move.from === 'F')]) {
      const next = topColor(colorAt(FACE.R), colorAt(FACE.U));
      run.step('sideCenters', 'nextCenter', ['x'], '', [], { color: COLOR_IDS[next] });
      fillTop(run, 'sideCenters', next, options);
    }
  }

  return (run: TeachingRun): void => {
    if (!faces.every((_, face) => isWhole(run.state, face))) {
      firstCenters(run);
      sideCenters(run);
    }
  };
}
