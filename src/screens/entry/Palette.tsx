import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { PuzzleDefinition } from '../../puzzles/types';
import { Txt } from '../../theme/Txt';
import { useTheme } from '../../theme/theme';

/** Rengin üstündeki yazı okunsun diye koyu ya da açık seçilir. */
function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
  return r * 0.3 + g * 0.59 + b * 0.11 > 125 ? '#17191E' : '#FFFFFF';
}

interface PaletteProps {
  puzzle: PuzzleDefinition;
  /** Her renkten daha kaç kare girilebileceği. */
  left: readonly number[];
  disabled: boolean;
  onPick: (color: number) => void;
}

/** Renkler, küpün bir sırası gibi yan yana durur; üstlerinde kalan kare sayısı yazar. */
export function Palette({ puzzle, left, disabled, onPick }: PaletteProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={[styles.row, { backgroundColor: colors.body }]}>
      {puzzle.colors.map(({ id, hex }, color) => {
        const count = left[color];
        const label = count < 0 ? 'entry.colorOver' : 'entry.color';
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={t(label, { color: t(`colors.${id}`), count: Math.abs(count) })}
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={() => onPick(color)}
            style={({ pressed }) => [
              styles.tile,
              { backgroundColor: hex },
              (pressed || disabled) && styles.dim,
            ]}
          >
            <Txt variant="label" maxFontSizeMultiplier={1.2} style={{ color: inkOn(hex) }}>
              {count < 0 ? `+${-count}` : count}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 5, padding: 5, borderRadius: 16 },
  tile: { flex: 1, height: 56, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.6 },
});
