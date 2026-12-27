import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Txt } from '../theme/Txt';
import { useTheme } from '../theme/theme';

interface SegmentsProps<T> {
  label: string;
  options: readonly { value: T; label: string }[];
  selected: T;
  onSelect: (value: T) => void;
}

/** Birkaç seçenekten biri. */
export function Segments<T extends string | number>(props: SegmentsProps<T>) {
  const { label, options, selected, onSelect } = props;
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.row, { backgroundColor: colors.raised }]}
    >
      {options.map(option => {
        const active = option.value === selected;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            onPress={() => onSelect(option.value)}
            style={[styles.option, active && { backgroundColor: colors.accent }]}
          >
            <Txt
              variant="label"
              maxFontSizeMultiplier={1.2}
              style={active && { color: colors.onAccent }}
            >
              {option.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderRadius: 14, padding: 4, gap: 4 },
  option: { flex: 1, minHeight: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
