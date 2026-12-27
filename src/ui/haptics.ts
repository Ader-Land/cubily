import { Vibration } from 'react-native';
import { getSaved } from '../storage/savedCubes';

const play = (pattern: number | number[]) => {
  if (getSaved().settings.vibrate) {
    Vibration.vibrate(pattern);
  }
};

/** Katman yerine oturdu. */
export const tick = () => play(12);
/** Beklenen hamle bu değildi. */
export const buzz = () => play([0, 30, 70, 30]);
/** Küp çözüldü. */
export const cheer = () => play([0, 40, 80, 40, 80, 120]);
