import React from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { createCamera, MAX_PITCH } from './camera';
import { stickerAt } from './pick';
import { PuzzlePicture, type PuzzlePictureProps, useMesh } from './PuzzlePicture';

const RADIANS_PER_POINT = 0.009;
/** Dokunurken parmak biraz kayar; bundan kısa hareket sürükleme sayılmaz. */
const TAP_SLOP = 12;

export interface PuzzleViewProps extends Omit<PuzzlePictureProps, 'size'> {
  onTurned?: () => void;
  /** Verilirse çıkartmalara dokunulabilir. */
  onPick?: (sticker: number) => void;
  label: string;
  style?: StyleProp<ViewStyle>;
}

/** Her türden küpü çizer; sürükleyince bakış açısı değişir. */
export function PuzzleView({ onTurned, onPick, label, style, ...picture }: PuzzleViewProps) {
  const { puzzle, yaw, pitch } = picture;
  const { faces, radius } = useMesh(puzzle);
  const size = useSharedValue({ width: 0, height: 0 });

  const pan = usePanGesture({
    minDistance: onPick ? TAP_SLOP : 4,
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

  const tap = useTapGesture({
    enabled: onPick !== undefined,
    maxDistance: TAP_SLOP,
    onActivate: event => {
      'worklet';
      const { width, height } = size.value;
      const camera = createCamera(yaw.value, pitch.value, radius, width, height);
      const sticker = stickerAt(camera, faces, event.x, event.y);
      if (onPick && sticker >= 0) {
        scheduleOnRN(onPick, sticker);
      }
    },
    runOnJS: false,
  });

  return (
    <GestureDetector gesture={useCompetingGestures(pan, tap)}>
      <View style={style} accessible accessibilityRole="image" accessibilityLabel={label}>
        <PuzzlePicture {...picture} size={size} />
      </View>
    </GestureDetector>
  );
}
