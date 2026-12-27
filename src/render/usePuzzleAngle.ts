import { useCallback } from 'react';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { type Angle, DEFAULT_ANGLE, nearestAngle } from './camera';

/** Küpe bakılan açı. `lookAt` küpü kısa yoldan verilen açıya çevirir. */
export function usePuzzleAngle(initial: Angle = DEFAULT_ANGLE) {
  const yaw = useSharedValue(initial.yaw);
  const pitch = useSharedValue(initial.pitch);
  const lookAt = useCallback(
    (angle: Angle) => {
      yaw.value = withTiming(nearestAngle(angle.yaw, yaw.value));
      pitch.value = withTiming(angle.pitch);
    },
    [yaw, pitch],
  );
  return { yaw, pitch, lookAt };
}
