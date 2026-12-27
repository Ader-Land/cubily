import { Canvas, createPicture, Picture } from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import { StyleSheet, type StyleProp, View, type ViewStyle } from 'react-native';
import { type SharedValue, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import type { State } from '../engine/types';
import type { PuzzleDefinition } from '../puzzles/types';
import { useTheme } from '../theme/theme';
import { DEFAULT_PITCH, DEFAULT_YAW } from './camera';
import { drawPuzzle, type PuzzleModel, type PuzzleStyle, type Scene, sceneAt, toRgb } from './drawPuzzle';
import { buildFaces } from './mesh';
import { buildTimeline, type Timeline } from './timeline';

/** Küpün değişmeyen çizim verisi. */
export function useMesh(puzzle: PuzzleDefinition): PuzzleModel {
  return useMemo(() => {
    const corners = puzzle.core.geometry.stickers.flatMap(s => s.outline);
    return {
      faces: buildFaces(puzzle.core.geometry),
      radius: Math.max(...corners.map(p => Math.hypot(...p))),
      colors: puzzle.colors.map(c => toRgb(c.hex)),
    };
  }, [puzzle]);
}

interface SceneCanvasProps {
  puzzle: PuzzleDefinition;
  scene: SharedValue<Scene>;
  yaw: SharedValue<number>;
  pitch: SharedValue<number>;
  size: SharedValue<{ width: number; height: number }>;
}

/** Verilen görüntüyü çizer. Dokunmaya karşılık vermez. */
export function SceneCanvas({ puzzle, scene, yaw, pitch, size }: SceneCanvasProps) {
  const { colors } = useTheme();
  const mesh = useMesh(puzzle);
  const paint = useMemo<PuzzleStyle>(
    () => ({
      body: toRgb(colors.body),
      inside: toRgb(colors.bodyInside),
      blank: toRgb(colors.blank),
      mark: toRgb(colors.mark),
      markEdge: toRgb(colors.markEdge),
    }),
    [colors],
  );

  const picture = useDerivedValue(() => {
    const { width, height } = size.value;
    const frame = { width, height, yaw: yaw.value, pitch: pitch.value };
    const now = scene.value;
    return createPicture(canvas => {
      'worklet';
      if (width > 0) {
        drawPuzzle(canvas, mesh, paint, now, frame);
      }
    });
  });

  return (
    <Canvas style={styles.canvas} onSize={size}>
      <Picture picture={picture} />
    </Canvas>
  );
}

export interface PuzzlePictureProps extends Omit<SceneCanvasProps, 'scene'> {
  timeline: Timeline;
  /** `Timeline` üzerindeki yer: tam sayı hamlenin başı, kesir dönüşün ilerleyişi. */
  clock: SharedValue<number>;
  hint: SharedValue<boolean>;
}

/** Zaman çizgisinin o anki görüntüsü. */
export function PuzzlePicture({ timeline, clock, hint, ...canvas }: PuzzlePictureProps) {
  const scene = useDerivedValue(() => sceneAt(timeline, clock.value, hint.value));
  return <SceneCanvas {...canvas} scene={scene} />;
}

interface PuzzleStillProps {
  puzzle: PuzzleDefinition;
  state: State;
  style?: StyleProp<ViewStyle>;
}

/** Kartlarda duran, dokunulmayan küp. */
export function PuzzleStill({ puzzle, state, style }: PuzzleStillProps) {
  const timeline = useMemo(() => buildTimeline(puzzle.core, state, []), [puzzle, state]);
  const clock = useSharedValue(0);
  const hint = useSharedValue(false);
  const yaw = useSharedValue(DEFAULT_YAW);
  const pitch = useSharedValue(DEFAULT_PITCH);
  const size = useSharedValue({ width: 0, height: 0 });
  return (
    <View style={style} pointerEvents="none" importantForAccessibility="no-hide-descendants">
      <PuzzlePicture {...{ puzzle, timeline, clock, hint, yaw, pitch, size }} />
    </View>
  );
}

const styles = StyleSheet.create({ canvas: { flex: 1 } });
