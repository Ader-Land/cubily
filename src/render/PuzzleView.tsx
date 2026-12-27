import { Canvas, createPicture, Picture } from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import { StyleSheet, type StyleProp, View, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { type SharedValue, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { PuzzleDefinition } from '../puzzles/types';
import { useTheme } from '../theme/theme';
import { MAX_PITCH } from './camera';
import { drawPuzzle, type PuzzleModel, type PuzzleStyle, toRgb } from './drawPuzzle';
import { buildFaces } from './mesh';
import type { Timeline } from './timeline';

const RADIANS_PER_POINT = 0.009;

export interface PuzzleViewProps {
  puzzle: PuzzleDefinition;
  timeline: Timeline;
  /** `Timeline` üzerindeki yer: tam sayı hamlenin başı, kesir dönüşün ilerleyişi. */
  clock: SharedValue<number>;
  hint: SharedValue<boolean>;
  yaw: SharedValue<number>;
  pitch: SharedValue<number>;
  onTurned?: () => void;
  label: string;
  style?: StyleProp<ViewStyle>;
}

/** Her türden küpü çizer; sürükleyince bakış açısı değişir. */
export function PuzzleView(props: PuzzleViewProps) {
  const { puzzle, timeline, clock, hint, yaw, pitch, onTurned, label, style } = props;
  const { colors } = useTheme();
  const size = useSharedValue({ width: 0, height: 0 });

  const model = useMemo<PuzzleModel>(() => {
    const faces = buildFaces(puzzle.core.geometry);
    const corners = puzzle.core.geometry.stickers.flatMap(s => s.outline);
    return {
      faces,
      radius: Math.max(...corners.map(p => Math.hypot(...p))),
      colors: puzzle.colors.map(c => toRgb(c.hex)),
      timeline,
    };
  }, [puzzle, timeline]);

  const paint = useMemo<PuzzleStyle>(
    () => ({
      body: toRgb(colors.body),
      inside: toRgb(colors.bodyInside),
      mark: toRgb(colors.mark),
      markEdge: toRgb(colors.markEdge),
    }),
    [colors],
  );

  const picture = useDerivedValue(() => {
    const { width, height } = size.value;
    const frame = {
      width,
      height,
      clock: clock.value,
      yaw: yaw.value,
      pitch: pitch.value,
      hint: hint.value,
    };
    return createPicture(canvas => {
      'worklet';
      if (width > 0) {
        drawPuzzle(canvas, model, paint, frame);
      }
    });
  });

  const pan = usePanGesture({
    minDistance: 4,
    onUpdate: event => {
      'worklet';
      yaw.value += event.changeX * RADIANS_PER_POINT;
      const next = pitch.value + event.changeY * RADIANS_PER_POINT;
      pitch.value = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, next));
    },
    onDeactivate: () => {
      'worklet';
      if (onTurned) {
        scheduleOnRN(onTurned);
      }
    },
    runOnJS: false,
  });

  return (
    <GestureDetector gesture={pan}>
      <View style={style} accessible accessibilityRole="image" accessibilityLabel={label}>
        <Canvas style={styles.canvas} onSize={size}>
          <Picture picture={picture} />
        </Canvas>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ canvas: { flex: 1 } });
