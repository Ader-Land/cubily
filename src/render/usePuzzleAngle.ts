import { useCallback } from 'react';
import { useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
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
  /** Kutlama: küp, son katman oturunca kendi çevresinde bir kez döner. */
  const turnAround = useCallback(() => {
    yaw.value = withDelay(250, withTiming(yaw.value + 2 * Math.PI, { duration: 1100 }));
  }, [yaw]);
  return { yaw, pitch, lookAt, turnAround };
}
