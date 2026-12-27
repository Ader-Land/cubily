import React from 'react';
import { Pressable, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';
import { Txt } from '../theme/Txt';
import { useTheme } from '../theme/theme';

interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Ekrandaki asıl iş. */
  main?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({ label, onPress, disabled = false, main, style }: ButtonProps) {
  const { colors } = useTheme();
  const strong = main && !disabled;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: strong ? colors.accent : colors.raised },
        pressed && styles.pressed,
        style,
      ]}
    >
      <Txt
        variant="label"
        numberOfLines={1}
        maxFontSizeMultiplier={1.15}
        quiet={disabled}
        style={strong && { color: colors.onAccent }}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 52,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.65 },
});
