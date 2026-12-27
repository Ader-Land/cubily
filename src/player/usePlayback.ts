import { useCallback, useRef, useState } from 'react';
import {
  Easing,
  ReduceMotion,
  useAnimatedReaction,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { saveSettings, SPEEDS, useSaved } from '../storage/savedCubes';
import { type Plan, segmentAt } from './plan';

const MS_PER_MOVE = 850;
const EPSILON = 1e-4;

/** Çözümü oynatır. Zamanın kendisi arayüz iş parçacığında akar, React yalnızca sırayı bilir. */
export function usePlayback(plan: Plan) {
  const clock = useSharedValue(0);
  const hint = useSharedValue(true);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const { speed } = useSaved().settings;
  /** Süren animasyonun hedefi; duruyorsa tanımsız. */
  const target = useRef<number | undefined>(undefined);
  const count = plan.timeline.tokens.length;

  useAnimatedReaction(
    () => Math.floor(clock.value + EPSILON),
    (now, before) => {
      if (now !== before) {
        scheduleOnRN(setIndex, now);
      }
    },
  );

  const settle = useCallback(() => {
    target.current = undefined;
    setPlaying(false);
  }, []);

  const run = (to: number, rate: number = speed) => {
    const distance = Math.abs(to - clock.value);
    if (distance < EPSILON) {
      settle();
      return;
    }
    target.current = to;
    hint.value = false;
    clock.value = withTiming(
      to,
      {
        duration: (distance * MS_PER_MOVE) / rate,
        easing: Easing.linear,
        // Dönüşü görmek bu ekranın amacı; sistemin hareket azaltma ayarı onu atlatmamalı.
        reduceMotion: ReduceMotion.Never,
      },
      finished => {
        'worklet';
        if (finished) {
          hint.value = true;
          scheduleOnRN(settle);
        }
      },
    );
  };

  const jump = useCallback(
    (to: number) => {
      clock.value = to;
      hint.value = true;
      settle();
    },
    [clock, hint, settle],
  );

  const step = (direction: 1 | -1) => {
    const now = clock.value;
    const base =
      direction === 1 ? Math.floor(now + EPSILON) : Math.ceil(now - EPSILON);
    // Hızlı basışlar birikir; yön değişirse ya da oynatma sürüyorsa bulunulan yerden sayılır.
    const pending = target.current;
    const queued =
      !playing && pending !== undefined && Math.sign(pending - now) === direction;
    const from = queued ? pending : base;
    setPlaying(false);
    run(Math.max(0, Math.min(count, from + direction)));
  };

  const toggle = () => {
    if (playing) {
      // Yarım kalan dönüşü bitirip durur.
      setPlaying(false);
      run(Math.ceil(clock.value - EPSILON));
      return;
    }
    let from = Math.floor(clock.value + EPSILON);
    if (from >= count) {
      clock.value = 0;
      from = 0;
    }
    const segment = segmentAt(plan.segments, from);
    if (segment) {
      setPlaying(true);
      run(segment.to);
    }
  };

  const changeSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    saveSettings({ speed: next });
    if (target.current !== undefined) {
      run(target.current, next);
    }
  };

  return { clock, hint, index: Math.min(index, count), playing, speed, jump, step, toggle, changeSpeed };
}
