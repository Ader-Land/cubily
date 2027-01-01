import React from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { type SharedValue, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { PuzzleDefinition } from '../puzzles/types';
import { createCamera, MAX_PITCH } from './camera';
import type { Scene } from './drawPuzzle';
import { pointOnFace, stickerAt } from './pick';
import { SceneCanvas, useMesh } from './PuzzlePicture';
import { gripLayer, settleTurns } from './turning';
import { type Board, OUTSIDE } from './useBoard';

const RADIANS_PER_POINT = 0.009;
const DRAG_SLOP = 6;

interface PuzzlePlayProps {
  puzzle: PuzzleDefinition;
  board: Board;
  yaw: SharedValue<number>;
  pitch: SharedValue<number>;
  /** Katmanlar çevrilebilir mi? Kapalıyken yalnızca bakış açısı değişir. */
  enabled: boolean;
  onTurn: (token: string) => void;
  /** Bakış açısı değişince. */
  onTurned: () => void;
  label: string;
  style?: StyleProp<ViewStyle>;
}

/** Elle çevrilen küp: karesinden sürükleyince katman, boşluktan sürükleyince küpün tamamı döner. */
export function PuzzlePlay(props: PuzzlePlayProps) {
  const { puzzle, board, yaw, pitch, enabled, onTurn, onTurned, label, style } = props;
  const { layers, state, focus, arrow, layer, angle, touched, grip, settle, finish } = board;
  const { faces, radius } = useMesh(puzzle);
  const size = useSharedValue({ width: 0, height: 0 });

  const scene = useDerivedValue<Scene>(() => {
    // Dönen katman yokken de okunur: veri ilk dokunuşta değil, ekran açılırken hazırlanır.
    const all = layers.value;
    const turning = layer.value >= 0;
    return {
      state: state.value,
      focus: focus.value,
      turn: turning ? { shape: all[layer.value].shape, angle: angle.value } : undefined,
      arrow: turning ? undefined : arrow.value,
    };
  });

  const pan = usePanGesture({
    minDistance: DRAG_SLOP,
    maxPointers: 1,
    onBegin: event => {
      'worklet';
      const { width, height } = size.value;
      const camera = createCamera(yaw.value, pitch.value, radius, width, height);
      touched.value = enabled ? stickerAt(camera, faces, event.x, event.y) : OUTSIDE;
      grip.value = undefined;
    },
    onUpdate: event => {
      'worklet';
      if (touched.value === OUTSIDE) {
        yaw.value += event.changeX * RADIANS_PER_POINT;
        const next = pitch.value + event.changeY * RADIANS_PER_POINT;
        pitch.value = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, next));
        return;
      }
      if (touched.value < 0) {
        return;
      }
      const dx = event.translationX;
      const dy = event.translationY;
      if (grip.value === undefined) {
        // Önceki dönüş hâlâ oturuyorsa bitirilir, art arda hızlı çevrilebilir.
        finish();
        const { width, height } = size.value;
        const camera = createCamera(yaw.value, pitch.value, radius, width, height);
        const face = faces[touched.value];
        const touch = pointOnFace(camera, face, event.x - dx, event.y - dy);
        const next = gripLayer(camera, layers.value, face.center, touched.value, dx, dy, touch);
        if (!next) {
          return;
        }
        grip.value = next;
        layer.value = next.layer;
      }
      angle.value = dx * grip.value.x + dy * grip.value.y;
    },
    onDeactivate: event => {
      'worklet';
      if (touched.value === OUTSIDE) {
        scheduleOnRN(onTurned);
      } else if (grip.value !== undefined) {
        const speed = event.velocityX * grip.value.x + event.velocityY * grip.value.y;
        grip.value = undefined;
        settle(settleTurns(angle.value, speed, layers.value[layer.value].order), onTurn);
      }
    },
    onFinalize: () => {
      'worklet';
      // Sürükleme yarıda kesildiyse katman en yakın yere oturur.
      if (grip.value !== undefined) {
        grip.value = undefined;
        settle(settleTurns(angle.value, 0, layers.value[layer.value].order), onTurn);
      }
    },
    runOnJS: false,
  });

  return (
    <GestureDetector gesture={pan}>
      <View style={style} accessible accessibilityRole="image" accessibilityLabel={label}>
        <SceneCanvas {...{ puzzle, scene, yaw, pitch, size }} />
      </View>
    </GestureDetector>
  );
}
