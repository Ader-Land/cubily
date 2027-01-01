import { useMemo } from 'react';
import {
  cancelAnimation,
  ReduceMotion,
  type SharedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import type { State } from '../engine/types';
import type { PuzzleDefinition } from '../puzzles/types';
import { buildTurnShape, type TurnShape } from './mesh';
import { buildLayers, type Grip, type Layer, turnAmount } from './turning';

const MS_PER_STEP = 200;
const NONE = -1;
/** `touched`: parmak küpün dışında, ya da sürüklemesi yarıda kesildi. */
export const OUTSIDE = -1;
export const DROPPED = -2;

export interface Board {
  /**
   * Büyük küplerde veri çoktur. Paylaşılan değerde durur ki arayüz iş parçacığında tek kopyası
   * olsun; her işlev kendi kopyasını alsaydı ilk sürükleme onları beklerken kaybolurdu.
   */
  layers: SharedValue<readonly Layer[]>;
  state: SharedValue<State>;
  /** İşaretli çıkartmalar; hamlelerle birlikte yer değiştirir. */
  focus: SharedValue<readonly number[]>;
  arrow: SharedValue<TurnShape['arrow'] | undefined>;
  /** Dönmekte olan katman; yoksa -1. */
  layer: SharedValue<number>;
  angle: SharedValue<number>;
  /** Parmağın bastığı çıkartma; `OUTSIDE` ya da `DROPPED`. */
  touched: SharedValue<number>;
  /** Parmağın tuttuğu katman. */
  grip: SharedValue<Grip | undefined>;
  /** Katmanı `turns` tur açısına oturtur, sonra hamleyi işler. */
  settle: (turns: number, onDone?: (token: string) => void) => void;
  /** Süren dönüş varsa hemen bitirir. */
  finish: () => void;
  load: (state: State, focus?: readonly number[]) => void;
  /** Hamleyi göstererek yapar. */
  turn: (token: string) => void;
  /** Hamlenin okunu gösterir; verilmezse oku kaldırır. */
  point: (token?: string) => void;
}

/**
 * Parmakla çevrilen küp. Durum arayüz iş parçacığında yaşar: dönüş bitince katman
 * ve renkler aynı karede değişir, küp göz kırpmaz.
 */
export function useBoard(puzzle: PuzzleDefinition, initial: State, marked: readonly number[] = []): Board {
  const built = useMemo(() => buildLayers(puzzle.core, puzzle.playFamilies), [puzzle]);
  const layers = useSharedValue<readonly Layer[]>(built);
  const state = useSharedValue<State>(initial);
  const focus = useSharedValue<readonly number[]>(marked);
  const arrow = useSharedValue<TurnShape['arrow'] | undefined>(undefined);
  const layer = useSharedValue(NONE);
  const angle = useSharedValue(0);
  const touched = useSharedValue(OUTSIDE);
  const grip = useSharedValue<Grip | undefined>(undefined);
  /** Oturma hareketi sürerken varılacak tur sayısı. */
  const target = useSharedValue<number | undefined>(undefined);

  return useMemo(() => {
    const commit = () => {
      'worklet';
      const turns = target.value;
      if (layer.value === NONE || turns === undefined) {
        return;
      }
      const { order, sources } = layers.value[layer.value];
      const amount = turnAmount(turns, order);
      const source = sources[amount];
      const before = state.value;
      if (amount > 0) {
        state.value = source.map(from => before[from]);
        focus.value = focus.value.map(place => source.indexOf(place));
      }
      layer.value = NONE;
      angle.value = 0;
      target.value = undefined;
    };

    /** Araya düğmeyle bir hamle girince parmağın tuttuğu katman bırakılır. */
    const drop = () => {
      'worklet';
      grip.value = undefined;
      if (touched.value !== OUTSIDE) {
        touched.value = DROPPED;
      }
    };

    const finish = () => {
      'worklet';
      cancelAnimation(angle);
      commit();
    };

    const settle = (turns: number, onDone?: (token: string) => void) => {
      'worklet';
      const { order, tokens } = layers.value[layer.value];
      const end = (turns * 2 * Math.PI) / order;
      const token = tokens[turnAmount(turns, order)];
      target.value = turns;
      // Haber hemen verilir; dönüş yarıda kesilip bitirilse de hamle sırası şaşmaz.
      if (onDone && token !== '') {
        scheduleOnRN(onDone, token);
      }
      const steps = Math.abs(end - angle.value) / ((2 * Math.PI) / order);
      angle.value = withTiming(
        end,
        { duration: MS_PER_STEP * Math.max(0.4, steps), reduceMotion: ReduceMotion.Never },
        finished => {
          'worklet';
          if (finished) {
            commit();
          }
        },
      );
    };

    const load = (next: State, nextFocus: readonly number[] = []) =>
      scheduleOnUI(() => {
        'worklet';
        drop();
        cancelAnimation(angle);
        layer.value = NONE;
        angle.value = 0;
        target.value = undefined;
        arrow.value = undefined;
        state.value = next;
        focus.value = nextFocus;
      });

    const turn = (token: string) => {
      const index = built.findIndex(l => l.tokens.includes(token));
      const { order, tokens } = built[index];
      const amount = tokens.indexOf(token);
      const turns = amount * 2 > order ? order - amount : -amount;
      scheduleOnUI(() => {
        'worklet';
        drop();
        finish();
        layer.value = index;
        angle.value = 0;
        settle(turns);
      });
    };

    const point = (token?: string) => {
      arrow.value = token ? buildTurnShape(puzzle.core, token).arrow : undefined;
    };

    return {
      ...{ layers, state, focus, arrow, layer, angle, touched, grip },
      ...{ settle, finish, load, turn, point },
    };
  }, [puzzle, built, layers, state, focus, arrow, layer, angle, touched, grip, target]);
}
