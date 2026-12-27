import { Appearance, useColorScheme } from 'react-native';
import type { Settings } from '../storage/savedCubes';

/**
 * Zemin, küp çözenlerin kullandığı serin gri mattır. Vurgu rengi mordur, çünkü küpün
 * altı renginden hiçbirine benzemez: ekranda mor olan her şey küpün değil, bizim işaretimizdir.
 */
const light = {
  mat: '#DEE3EA',
  raised: '#F3F5F8',
  ink: '#1C2029',
  quiet: '#535C6B',
  accent: '#5A2A86',
  onAccent: '#FFFFFF',
  body: '#17191E',
  bodyInside: '#3A3F49',
  blank: '#5C6472',
  key: '#F3F5F8',
  onKey: '#1C2029',
  keyOff: '#4A505C',
  mark: '#5A2A86',
  markEdge: '#FFFFFF',
};

const dark: typeof light = {
  ...light,
  mat: '#272C35',
  raised: '#363D49',
  ink: '#F0F3F7',
  quiet: '#AEB7C4',
  accent: '#CDB3F5',
  onAccent: '#2B1046',
  body: '#0E1013',
  bodyInside: '#454B57',
};

export type Colors = typeof light;

export function useTheme(): { colors: Colors; dark: boolean } {
  const isDark = useColorScheme() === 'dark';
  return { colors: isDark ? dark : light, dark: isDark };
}

/** Telefonun temasını izler ya da seçilen temada kalır. */
export const applyTheme = (theme: Settings['theme']): void =>
  Appearance.setColorScheme(theme === 'system' ? 'auto' : theme);

export const fonts = { regular: 'Lexend-Regular', strong: 'Lexend-SemiBold' } as const;
